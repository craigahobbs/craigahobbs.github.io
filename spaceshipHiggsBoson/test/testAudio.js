// Licensed under the MIT License
// https://github.com/craigahobbs/craigahobbs.github.io/blob/main/LICENSE

import {Output, effectHits, sampleRate, soundEffects} from '../lib/audio.js';
import {MockAudioContext} from './mocks.js';
import {strict as assert} from 'node:assert';
import {cinemaTypes} from '../lib/cinema.js';
import {schemaValidate} from 'bare-script/lib/include.js';
import test from 'node:test';


// Create an audio output that's started - its context and its nodes
function startedOutput() {
    const output = new Output({'AudioContext': MockAudioContext});
    output.start();
    return output;
}


// Play a sound effect - the nodes that it creates
function effectNodes(output, effect, when, options) {
    const nodeCount = output.context.nodes.length;
    output.playEffect(effect, when, options);
    return output.context.nodes.slice(nodeCount);
}


// A sound effect of one layer
function layerEffect(layer) {
    return {'layers': [{'source': 'sine', 'frequency': 440, 'volume': 0.5, 'release': 1, ...layer}]};
}


test('sampleRate', () => {
    assert.equal(sampleRate, 44100);
});


test('Output', () => {
    const output = new Output({'AudioContext': MockAudioContext});
    assert.equal(output.context, null);
    assert.equal(output.music, null);
    assert.equal(output.voice, null);
    assert.equal(output.radio, null);
    assert.equal(output.effects, null);
    assert.equal(output.isDucked, false);
    assert.equal(output.running, false);
});


test('Output.start', () => {
    const output = startedOutput();
    const {context} = output;
    assert.deepEqual(context.options, {'latencyHint': 'playback', sampleRate});
    assert.equal(context.state, 'running');
    assert.deepEqual(
        context.nodes.map((node) => node.kind),
        ['gain', 'gain', 'gain', 'dynamicsCompressor', 'biquadFilter', 'biquadFilter', 'gain']
    );
    const [main, music, voice, limiter, radio, radioBand, effects] = context.nodes;

    // The buses - the music, the voices (louder, and limited), and the sound effects - mix into the main gain
    assert.deepEqual(main.connections, [context.destination]);
    assert.equal(output.music, music);
    assert.equal(music.gain.value, 1);
    assert.deepEqual(music.connections, [main]);
    assert.equal(output.voice, voice);
    assert.equal(voice.gain.value, 2);
    assert.deepEqual(voice.connections, [limiter]);
    assert.deepEqual(
        [limiter.threshold.value, limiter.knee.value, limiter.ratio.value, limiter.attack.value, limiter.release.value],
        [-3, 0, 20, 0.002, 0.1]
    );
    assert.deepEqual(limiter.connections, [main]);

    // The radio is band-limited, into the voices
    assert.equal(output.radio, radio);
    assert.deepEqual([radio.type, radio.frequency.value], ['highpass', 400]);
    assert.deepEqual(radio.connections, [radioBand]);
    assert.deepEqual([radioBand.type, radioBand.frequency.value], ['lowpass', 3000]);
    assert.deepEqual(radioBand.connections, [voice]);
    assert.equal(output.effects, effects);
    assert.deepEqual(effects.connections, [main]);

    // Starting it again resumes its context
    context.state = 'suspended';
    output.start();
    assert.equal(output.context, context);
    assert.equal(context.nodes.length, 7);
    assert.equal(context.state, 'running');
});


test('Output.start, audio session', () => {
    // A phone's silent switch doesn't mute the film - its sound is media
    const audioSession = {'type': 'auto'};
    const output = new Output({'AudioContext': MockAudioContext, 'navigator': {audioSession}});
    output.start();
    assert.equal(audioSession.type, 'playback');

    // A browser without an audio session
    const plainOutput = new Output({'AudioContext': MockAudioContext, 'navigator': {}});
    plainOutput.start();
    assert.equal(plainOutput.running, true);
});


test('Output.setVolume', () => {
    // Before the output starts, the volume is its main gain's
    const output = new Output({'AudioContext': MockAudioContext});
    assert.equal(output.volume, 1);
    output.setVolume(0.5);
    output.start();
    assert.equal(output.main, output.context.nodes[0]);
    assert.equal(output.main.gain.value, 0.5);
    assert.deepEqual(output.main.gain.events, []);

    // Then it changes quickly
    output.context.currentTime = 3;
    output.setVolume(0.25);
    assert.equal(output.volume, 0.25);
    assert.deepEqual(output.main.gain.events, [['target', 0.25, 3, 0.02]]);
});


test('Output.start, ducked', () => {
    const output = new Output({'AudioContext': MockAudioContext});
    output.duck(true);
    output.start();
    assert.equal(output.music.gain.value, 0.45);
    assert.deepEqual(output.music.gain.events, []);
});


test('Output.start, resume error', async () => {
    // A context that the browser doesn't let start
    class BlockedAudioContext extends MockAudioContext {
        constructor(options) {
            super(options);
            this.resumeError = true;
        }
    }
    const output = new Output({'AudioContext': BlockedAudioContext});
    output.start();
    await Promise.resolve();
    assert.equal(output.context.state, 'suspended');
    assert.equal(output.running, false);
});


test('Output.running', () => {
    const output = new Output({'AudioContext': MockAudioContext});
    assert.equal(output.running, false);
    output.start();
    assert.equal(output.running, true);
    output.context.state = 'suspended';
    assert.equal(output.running, false);
});


test('Output.time', () => {
    const output = startedOutput();
    assert.equal(output.time, 0);
    output.context.currentTime = 12.5;
    assert.equal(output.time, 12.5);
});


test('Output.duck', () => {
    const output = new Output({'AudioContext': MockAudioContext});

    // Before it's started, the ducking is remembered
    output.duck(true);
    assert.equal(output.isDucked, true);
    output.duck(false);
    assert.equal(output.isDucked, false);

    // Once it's started, the music's gain moves smoothly - and only when the ducking changes
    output.start();
    output.context.currentTime = 3;
    output.duck(true);
    output.duck(true);
    output.context.currentTime = 5;
    output.duck(false);
    output.duck(false);
    assert.equal(output.isDucked, false);
    assert.deepEqual(output.music.gain.events, [['target', 0.45, 3, 0.15], ['target', 1, 5, 0.15]]);
});


test('effectHits', () => {
    // A layer sounds once, at its delay - its envelope's attack and hold default to 0
    const layer = {'source': 'sine', 'frequency': 440, 'volume': 0.5, 'delay': 0.25, 'release': 1};
    assert.deepEqual(effectHits({'layers': [layer]}, null), [
        {layer, 'start': 0.25, 'attack': 0, 'hold': 0, 'release': 1, 'volume': 0.5, 'pitch': 1}
    ]);

    // Its duration doesn't change a layer that isn't sustained
    const heldLayer = {...layer, 'attack': 0.5, 'hold': 2};
    assert.deepEqual(effectHits({'layers': [heldLayer]}, 10), [
        {'layer': heldLayer, 'start': 0.25, 'attack': 0.5, 'hold': 2, 'release': 1, 'volume': 0.5, 'pitch': 1}
    ]);

    // A sustained layer holds for the sound's duration - or for its own hold, without one
    const sustainedLayer = {...heldLayer, 'sustain': true};
    assert.deepEqual(effectHits({'layers': [sustainedLayer]}, 10), [
        {'layer': sustainedLayer, 'start': 0.25, 'attack': 0.5, 'hold': 8.25, 'release': 1, 'volume': 0.5, 'pitch': 1}
    ]);
    assert.equal(effectHits({'layers': [sustainedLayer]}, null)[0].hold, 2);
    assert.equal(effectHits({'layers': [sustainedLayer]}, 1)[0].hold, 0);
});


test('effectHits, repeat', () => {
    // A repeating layer hits its count of times, at its interval
    const layer = {'source': 'noise', 'volume': 0.5, 'release': 0.1, 'repeat': {'count': 3, 'interval': 0.5}};
    assert.deepEqual(
        effectHits({'layers': [layer]}, null).map((hit) => [hit.start, hit.volume, hit.pitch]),
        [[0, 0.5, 1], [0.5, 0.5, 1], [1, 0.5, 1]]
    );

    // A sustained repeating layer repeats for the sound's duration
    const sustainedLayer = {...layer, 'sustain': true};
    assert.equal(effectHits({'layers': [sustainedLayer]}, 3).length, 6);
    assert.equal(effectHits({'layers': [sustainedLayer]}, 0.05).length, 1);

    // Its hits' times, pitches, and volumes vary randomly within their bounds - the same each time, and differently
    // for each layer
    const varyLayer = {...layer, 'repeat': {'count': 50, 'interval': 0.1, 'jitter': 0.5, 'vary': 0.6}};
    const hits = effectHits({'layers': [varyLayer, varyLayer]}, null);
    assert.equal(hits.length, 100);
    hits.slice(0, 50).forEach((hit, ixHit) => {
        assert.ok(hit.start >= Math.max(0, 0.1 * ixHit - 0.025) && hit.start <= 0.1 * ixHit + 0.025);
        assert.ok(hit.pitch >= 0.7 && hit.pitch <= 1.3);
        assert.ok(hit.volume > 0.2 && hit.volume <= 0.5);
    });
    assert.notEqual(new Set(hits.slice(0, 50).map((hit) => hit.pitch)).size, 1);
    assert.notDeepEqual(hits.slice(0, 50).map((hit) => hit.pitch), hits.slice(50).map((hit) => hit.pitch));
    assert.deepEqual(effectHits({'layers': [varyLayer, varyLayer]}, null), hits);
});


test('Output.playEffect', () => {
    const output = startedOutput();
    const [sound, oscillator, envelope] = effectNodes(output, soundEffects.beep, 2);

    // The sound plays into the sound effects, at its volume
    assert.equal(sound.kind, 'gain');
    assert.equal(sound.gain.value, 1);
    assert.deepEqual(sound.connections, [output.effects]);

    // Each hit is a source, shaped by its envelope - a short attack from a near-silent floor, and its release
    assert.equal(oscillator.kind, 'oscillator');
    assert.equal(oscillator.type, 'sine');
    assert.deepEqual(oscillator.frequency.events, [['set', 880, 2]]);
    assert.deepEqual(oscillator.connections, [envelope]);
    assert.equal(oscillator.startTime, 2);
    assert.equal(oscillator.stopTime, 2.175);
    assert.equal(envelope.kind, 'gain');
    assert.deepEqual(envelope.gain.events, [['set', 0.0001, 2], ['exponential', 0.3, 2.005], ['exponential', 0.0001, 2.175]]);
    assert.deepEqual(envelope.connections, [sound]);
    assert.deepEqual([...output.sources], [oscillator]);

    // The effect is forgotten when it ends
    oscillator.ended();
    assert.equal(output.sources.size, 0);
});


test('Output.playEffect, late', () => {
    // A sound that's late plays at once
    const output = startedOutput();
    output.context.currentTime = 4;
    const [, oscillator, envelope] = effectNodes(output, soundEffects.click, 1);
    assert.equal(oscillator.type, 'square');
    assert.deepEqual(oscillator.frequency.events, [['set', 1200, 4]]);
    assert.equal(oscillator.startTime, 4);
    assert.equal(oscillator.stopTime, 4.035);
    assert.deepEqual(envelope.gain.events, [['set', 0.0001, 4], ['exponential', 0.2, 4.005], ['exponential', 0.0001, 4.035]]);
});


test('Output.playEffect, envelope', () => {
    // An attack, a hold, and a release, after a delay
    const output = startedOutput();
    const effect = layerEffect({'delay': 0.5, 'attack': 0.25, 'hold': 1, 'release': 0.5});
    const [, oscillator, envelope] = effectNodes(output, effect, 1);
    assert.deepEqual([oscillator.startTime, oscillator.stopTime], [1.5, 3.25]);
    assert.deepEqual(
        envelope.gain.events,
        [['set', 0.0001, 1.5], ['exponential', 0.5, 1.75], ['set', 0.5, 2.75], ['exponential', 0.0001, 3.25]]
    );

    // An oscillator's pitch sweeps over its hit - and an oscillator without a frequency plays 440 hertz
    const [, sweep] = effectNodes(output, layerEffect({'frequency': 100, 'frequencyEnd': 400}), 1);
    assert.deepEqual(sweep.frequency.events, [['set', 100, 1], ['exponential', 400, 2]]);
    const [, tone] = effectNodes(output, {'layers': [{'source': 'triangle', 'volume': 0.5, 'release': 1}]}, 1);
    assert.deepEqual([tone.type, tone.frequency.events], ['triangle', [['set', 440, 1]]]);
});


test('Output.playEffect, noise and filter', () => {
    const output = startedOutput();
    const effect = {
        'layers': [
            {
                'source': 'noise', 'filter': {'type': 'bandpass', 'frequency': 400, 'frequencyEnd': 1600, 'resonance': 3},
                'volume': 0.5, 'release': 2
            }
        ]
    };
    const [sound, source, filter, envelope] = effectNodes(output, effect, 1);

    // The noise loops, through the filter - its frequency sweeps over the hit
    assert.equal(source.kind, 'bufferSource');
    assert.equal(source.loop, true);
    assert.deepEqual(source.connections, [filter]);
    assert.deepEqual([source.startTime, source.stopTime], [1, 3]);
    assert.equal(filter.kind, 'biquadFilter');
    assert.deepEqual([filter.type, filter.Q.value], ['bandpass', 3]);
    assert.deepEqual(filter.frequency.events, [['set', 400, 1], ['exponential', 1600, 3]]);
    assert.deepEqual(filter.connections, [envelope]);
    assert.deepEqual(envelope.connections, [sound]);

    // A filter's resonance defaults to 1
    const [, lowpass] = effectNodes(output, soundEffects.thud, 1).slice(3);
    assert.deepEqual([lowpass.type, lowpass.Q.value, lowpass.frequency.events], ['lowpass', 1, [['set', 350, 1]]]);

    // The noise is three seconds of white noise, the same each time
    const {buffer} = source;
    assert.deepEqual([buffer.numberOfChannels, buffer.length, buffer.sampleRate], [1, 3 * sampleRate, sampleRate]);
    const [samples] = buffer.channels;
    assert.deepEqual([...samples.slice(0, 3)], [0.027740156278014183, -0.648517370223999, -0.6894804835319519]);
    assert.ok(samples.every((sample) => sample >= -1 && sample < 1));
    assert.ok(Math.abs(samples.reduce((sum, sample) => sum + sample, 0) / samples.length) < 0.01);
    const [, otherSource] = effectNodes(startedOutput(), effect, 1);
    assert.notEqual(otherSource.buffer, buffer);
    assert.deepEqual(otherSource.buffer.channels, buffer.channels);

    // The noise buffer is made once
    const [, sourceAgain] = effectNodes(output, effect, 3);
    assert.equal(sourceAgain.buffer, buffer);
});


test('Output.playEffect, wobble', () => {
    const output = startedOutput();

    // A volume wobble is a tremolo - a low-frequency oscillator moves the gain after the envelope
    const tremoloEffect = layerEffect({'wobble': {'target': 'volume', 'rate': 4, 'depth': 0.5}});
    const [sound, source, envelope, lfo, depth, tremolo] = effectNodes(output, tremoloEffect, 1);
    assert.deepEqual([lfo.kind, lfo.frequency.value, lfo.startTime, lfo.stopTime], ['oscillator', 4, 1, 2]);
    assert.deepEqual(lfo.connections, [depth]);
    assert.equal(depth.gain.value, 0.25);
    assert.deepEqual(depth.connections, [tremolo.gain]);
    assert.equal(tremolo.gain.value, 0.75);
    assert.deepEqual(source.connections, [envelope]);
    assert.deepEqual(envelope.connections, [tremolo]);
    assert.deepEqual(tremolo.connections, [sound]);
    assert.deepEqual([...output.sources], [lfo, source]);
    lfo.ended();
    assert.deepEqual([...output.sources], [source]);

    // A pitch wobble is a vibrato - of an oscillator's frequency, or of noise's playback rate
    const vibratoEffect = layerEffect({'frequency': 200, 'wobble': {'target': 'pitch', 'rate': 5, 'depth': 0.1}});
    const [, oscillator, , , vibrato] = effectNodes(output, vibratoEffect, 1);
    assert.equal(vibrato.gain.value, 20);
    assert.deepEqual(vibrato.connections, [oscillator.frequency]);
    const noiseEffect = layerEffect({'source': 'noise', 'wobble': {'target': 'pitch', 'rate': 5, 'depth': 0.1}});
    const [, noise, , , noiseVibrato] = effectNodes(output, noiseEffect, 1);
    assert.equal(noiseVibrato.gain.value, 0.1);
    assert.deepEqual(noiseVibrato.connections, [noise.playbackRate]);

    // A filter wobble moves the filter's frequency - a layer without a filter has none to move
    const filterEffect = layerEffect({
        'source': 'noise', 'filter': {'type': 'lowpass', 'frequency': 1000}, 'wobble': {'target': 'filter', 'rate': 0.5, 'depth': 0.4}
    });
    const [, , filter, , , filterDepth] = effectNodes(output, filterEffect, 1);
    assert.equal(filterDepth.gain.value, 400);
    assert.deepEqual(filterDepth.connections, [filter.frequency]);
    const unfilteredEffect = layerEffect({'wobble': {'target': 'filter', 'rate': 0.5, 'depth': 0.4}});
    const [, , unfilteredEnvelope, , unfilteredDepth] = effectNodes(output, unfilteredEffect, 1);
    assert.deepEqual(unfilteredDepth.connections, []);
    assert.equal(unfilteredEnvelope.connections.length, 1);
});


test('Output.playEffect, volume and pan', () => {
    const output = startedOutput();
    const [sound, panner] = effectNodes(output, soundEffects.beep, 1, {'volume': 0.25, 'pan': -0.5});
    assert.equal(sound.gain.value, 0.25);
    assert.deepEqual(sound.connections, [panner]);
    assert.deepEqual([panner.kind, panner.pan.value], ['stereoPanner', -0.5]);
    assert.deepEqual(panner.connections, [output.effects]);
});


test('Output.playEffect, duration', () => {
    // A sustained layer holds for the sound's duration
    const output = startedOutput();
    const effect = layerEffect({'attack': 0.5, 'hold': 1, 'release': 0.5, 'sustain': true});
    const [, oscillator, envelope] = effectNodes(output, effect, 1, {'duration': 10});
    assert.deepEqual([oscillator.startTime, oscillator.stopTime], [1, 11]);
    assert.deepEqual(
        envelope.gain.events,
        [['set', 0.0001, 1], ['exponential', 0.5, 1.5], ['set', 0.5, 10.5], ['exponential', 0.0001, 11]]
    );
});


test('Output.playEffect, offset', () => {
    // A sound resumed mid-way - its hits that are over, or fading, are skipped, and the one that's holding fades in,
    // from its sweep's value at the time
    const output = startedOutput();
    output.context.currentTime = 5;
    const effect = {
        'layers': [
            {'source': 'sine', 'frequency': 100, 'volume': 0.5, 'release': 0.5},
            {'source': 'sine', 'frequency': 100, 'volume': 0.5, 'attack': 1, 'hold': 2, 'release': 2},
            {
                'source': 'sine', 'frequency': 100, 'frequencyEnd': 400, 'volume': 0.5, 'attack': 1, 'hold': 2, 'release': 1,
                'sustain': true
            }
        ]
    };
    const [, oscillator, envelope] = effectNodes(output, effect, 5, {'duration': 8, 'offset': 4});
    assert.equal(output.sources.size, 1);
    assert.deepEqual([oscillator.startTime, oscillator.stopTime], [5, 9]);
    assert.deepEqual(oscillator.frequency.events, [['set', 200, 5], ['exponential', 400, 9]]);
    assert.deepEqual(
        envelope.gain.events,
        [['set', 0.0001, 5], ['exponential', 0.5, 5.005], ['set', 0.5, 8], ['exponential', 0.0001, 9]]
    );
});


test('Output.playEffect, ignored', () => {
    // An output that isn't started plays nothing
    const output = new Output({'AudioContext': MockAudioContext});
    output.playEffect(soundEffects.beep, 0);
    assert.equal(output.context, null);
    assert.equal(output.sources.size, 0);
});


test('Output.stopEffects', () => {
    const output = startedOutput();
    const [, beep] = effectNodes(output, soundEffects.beep, 1);
    const [, rumble, , , lfo] = effectNodes(output, soundEffects.rumble, 2);
    output.context.currentTime = 1.5;
    output.stopEffects();
    assert.equal(output.sources.size, 0);
    assert.deepEqual([beep.stopTime, rumble.stopTime, lfo.stopTime], [1.5, 1.5, 1.5]);
    assert.deepEqual([beep.onended, rumble.onended, lfo.onended], [null, null, null]);

    // Nothing is playing
    output.stopEffects();
    assert.equal(output.sources.size, 0);
});


test('soundEffects', () => {
    // The stock sound effects are valid, and each plays
    assert.deepEqual(Object.keys(soundEffects), [
        'beep', 'blip', 'click', 'chime', 'quindar', 'static', 'alarm', 'heartbeat', 'thud', 'clank', 'clatter', 'shatter',
        'explosion', 'whoosh', 'hiss', 'wind', 'hum', 'rumble', 'servo', 'creak', 'powerUp', 'powerDown', 'crackle', 'rain',
        'thunder'
    ]);
    const output = startedOutput();
    for (const [name, effect] of Object.entries(soundEffects)) {
        assert.deepEqual(schemaValidate(cinemaTypes, 'CinemaEffect', effect), effect, name);
        assert.ok(effectNodes(output, effect, 1).length > 2, name);
        assert.ok(effectNodes(output, effect, 1, {'duration': 4}).length > 2, name);
    }
});
