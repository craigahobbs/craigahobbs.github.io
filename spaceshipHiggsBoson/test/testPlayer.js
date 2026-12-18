// Licensed under the MIT License
// https://github.com/craigahobbs/craigahobbs.github.io/blob/main/LICENSE

import {FilmPlayer, dialogueAt} from '../lib/player.js';
import {Output, soundEffects} from '../lib/audio.js';
import {filmModel, filmVariables, reel} from '../lib/film.js';
import {MockAudioContext} from './mocks.js';
import {strict as assert} from 'node:assert';
import {cinemaReel} from '../lib/cinema.js';
import test from 'node:test';


// An audio context that a browser doesn't let start until the page is clicked
class BlockedAudioContext extends MockAudioContext {
    constructor(options) {
        super(options);
        this.resumeError = true;
    }
}


// Create a film player of a reel (the film's) - its audio output, fake voices and music ("calls" are their calls, in
// order), and the page's clock ("clock.now", in milliseconds)
function playerNew(AudioContext = MockAudioContext, filmReel = reel) {
    const output = new Output({AudioContext});
    const calls = [];
    const voices = {
        'say': (line, when) => {
            calls.push(['say', line.text, when]);
        },
        'stop': () => {
            calls.push(['voices.stop']);
        }
    };
    const music = {
        'play': (cue, offset, when) => {
            calls.push(['music.play', cue, offset, when]);
        },
        'stop': () => {
            calls.push(['music.stop']);
        }
    };
    const clock = {'now': 0};
    const player = new FilmPlayer({'reel': filmReel, 'variablesFn': filmVariables, output, voices, music, 'clockFn': () => clock.now});
    return {player, output, calls, clock};
}


// A film of sound cues - its own sound effect, a stock one held for its cue's duration, and an unknown one
const soundFilm = {
    'title': 'Sounds',
    'effects': {'zap': {'layers': [{'source': 'square', 'frequency': 880, 'volume': 0.5, 'release': 0.2}]}},
    'scenes': [
        {
            'name': 'sounds', 'title': 'Sounds',
            'shots': [{'duration': 10, 'framing': 'wide', 'set': 'stage', 'camera': {'move': 'static'}}],
            'sounds': [
                {'at': 1, 'sound': 'hum', 'duration': 6, 'volume': 0.5, 'pan': -0.5},
                {'at': 4, 'sound': 'zap'},
                {'at': 4.5, 'sound': 'unknown'}
            ]
        }
    ]
};


// Tick the film player at an audio context's time - the calls of the voices and the music during the tick
function tickAt(player, calls, time) {
    const callCount = calls.length;
    player.output.context.currentTime = time;
    player.tick();
    return calls.slice(callCount);
}


test('dialogueAt', () => {
    assert.equal(dialogueAt(reel, 0), false);
    assert.equal(dialogueAt(reel, 3), true);
    assert.equal(dialogueAt(reel, 7.99), true);
    assert.equal(dialogueAt(reel, 8), false);
    assert.equal(dialogueAt(reel, 9), true);
    assert.equal(dialogueAt(reel, 319), false);
});


test('FilmPlayer', () => {
    const {player, output} = playerNew();
    assert.equal(player.reel, reel);
    assert.equal(player.time, 0);
    assert.equal(player.playing, false);
    assert.equal(player.sound, true);
    assert.equal(player.waiting, false);
    assert.equal(output.context, null);
});


test('FilmPlayer.waiting', () => {
    const {player, output, calls} = playerNew(BlockedAudioContext);

    // The film with sound waits for the browser to let the audio start - its time doesn't move
    player.play();
    assert.equal(output.running, false);
    assert.equal(player.waiting, true);
    assert.deepEqual(tickAt(player, calls, 5), []);
    assert.equal(player.time, 0);

    // The film doesn't wait with its sound off, or paused
    player.setSound(false);
    assert.equal(player.waiting, false);
    player.setSound(true);
    assert.equal(player.waiting, true);
    player.pause();
    assert.equal(player.waiting, false);

    // The page is clicked - the audio starts, and the film plays
    output.context.resumeError = false;
    player.play();
    assert.equal(player.waiting, false);
    assert.deepEqual(tickAt(player, calls, 5), [['music.play', 'title', 0, 5]]);
    assert.deepEqual(tickAt(player, calls, 6.5), [['say', 'Every human who has ever lived has lived under one sun.', 8]]);
});


test('FilmPlayer.play', () => {
    const {player, output} = playerNew();

    // Playing the film starts its sound
    player.play();
    assert.equal(player.playing, true);
    assert.equal(output.running, true);

    // The film plays from its time - and the finished film restarts
    player.seek(50);
    player.play();
    assert.equal(player.time, 50);
    player.seek(reel.duration);
    player.play();
    assert.equal(player.time, 0);
    assert.equal(player.playing, true);
});


test('FilmPlayer.play, sound off', () => {
    const {player, output, calls, clock} = playerNew();
    player.setSound(false);
    player.play();
    assert.equal(player.playing, true);
    assert.equal(output.context, null);

    // The film's clock is the page's
    clock.now = 5000;
    player.tick();
    assert.equal(player.time, 0);
    clock.now = 6500;
    player.tick();
    assert.equal(player.time, 1.5);

    // The film's sound doesn't play - and the music isn't ducked under its dialogue
    assert.deepEqual(calls, []);
    assert.equal(output.isDucked, false);
});


test('FilmPlayer.pause', () => {
    const {player, output, calls} = playerNew();
    player.play();
    tickAt(player, calls, 0);
    tickAt(player, calls, 3.5);
    assert.equal(output.isDucked, true);

    // The film stops, and so does its sound
    const callCount = calls.length;
    player.pause();
    assert.equal(player.playing, false);
    assert.deepEqual(calls.slice(callCount), [['voices.stop'], ['music.stop']]);
    assert.equal(output.isDucked, false);

    // The paused film's time doesn't move
    assert.deepEqual(tickAt(player, calls, 5), []);
    assert.equal(player.time, 3.5);

    // It plays on from its time - the line that was being said isn't said again
    player.play();
    assert.deepEqual(tickAt(player, calls, 10), [['music.play', 'title', 3.5, 10]]);
    assert.deepEqual(tickAt(player, calls, 10.5), []);
    assert.equal(player.time, 4);
});


test('FilmPlayer.seek', () => {
    const {player, output, calls} = playerNew();
    player.seek(-5);
    assert.equal(player.time, 0);
    player.seek(500);
    assert.equal(player.time, reel.duration);

    // Moving the playing film stops its sound, and its sound starts from the new time
    player.seek(0);
    player.play();
    tickAt(player, calls, 0);
    output.playEffect(soundEffects.beep, 1);
    const [beep] = output.context.nodes.filter((node) => node.kind === 'oscillator');
    const callCount = calls.length;
    player.seek(84);
    assert.equal(player.time, 84);
    assert.deepEqual(calls.slice(callCount), [['voices.stop'], ['music.stop']]);
    assert.equal(beep.stopTime, 0);
    assert.equal(output.sources.size, 0);

    // The lines are filled with the film's variables - and the drive and its bubble's hum resume
    assert.deepEqual(tickAt(player, calls, 1), [
        ['music.play', 'outbound', 8, 1],
        ['say', 'Velocity 0.70 c and climbing.', 1.5]
    ]);
    assert.ok(output.sources.size > 0);
    assert.equal(player.time, 84);
    tickAt(player, calls, 2);
    assert.equal(player.time, 85);
});


test('FilmPlayer.setSound', () => {
    const {player, output, calls, clock} = playerNew();

    // Turning the paused film's sound on doesn't start the audio
    player.setSound(true);
    assert.equal(output.context, null);
    assert.deepEqual(calls, []);

    // Turning the playing film's sound off stops it - and its clock is the page's
    player.play();
    tickAt(player, calls, 0);
    tickAt(player, calls, 1);
    const callCount = calls.length;
    player.setSound(false);
    assert.equal(player.sound, false);
    assert.deepEqual(calls.slice(callCount), [['voices.stop'], ['music.stop']]);
    assert.equal(output.isDucked, false);
    clock.now = 2000;
    assert.deepEqual(tickAt(player, calls, 50), []);
    clock.now = 4000;
    assert.deepEqual(tickAt(player, calls, 50), []);
    assert.equal(player.time, 3);

    // Turning the playing film's sound on starts the audio, and the sound plays from the film's time - the line that
    // starts then is said
    output.context.state = 'suspended';
    player.setSound(true);
    assert.equal(player.sound, true);
    assert.equal(output.running, true);
    assert.deepEqual(tickAt(player, calls, 50), [
        ['music.play', 'title', 3, 50],
        ['say', 'Every human who has ever lived has lived under one sun.', 50]
    ]);
    assert.equal(output.isDucked, true);
    assert.deepEqual(tickAt(player, calls, 54.5), [['say', 'This is the story of the ship that changed that.', 56]]);
    assert.equal(player.time, 7.5);
});


test('FilmPlayer.restart', () => {
    const {player, output, calls} = playerNew();

    // There's no sound to stop before the audio starts
    output.duck(true);
    player.restart();
    assert.deepEqual(calls, []);
    assert.equal(output.isDucked, false);

    // The sound is stopped
    output.start();
    output.duck(true);
    player.restart();
    assert.deepEqual(calls, [['voices.stop'], ['music.stop']]);
    assert.equal(output.isDucked, false);

    // There's no sound to stop with the sound off
    player.sound = false;
    output.duck(true);
    player.restart();
    assert.deepEqual(calls, [['voices.stop'], ['music.stop']]);
    assert.equal(output.isDucked, false);
});


test('FilmPlayer.tick', () => {
    const {player, output, calls} = playerNew();

    // The film doesn't move until it's played
    player.tick();
    assert.deepEqual(calls, []);
    assert.equal(player.time, 0);
    player.play();

    // The first tick anchors the film's time to the audio's, and schedules the sound that starts soon
    assert.deepEqual(tickAt(player, calls, 100), [['music.play', 'title', 0, 100]]);
    assert.equal(player.time, 0);
    assert.equal(output.isDucked, false);

    // The sound is scheduled up to two seconds ahead, once
    assert.deepEqual(tickAt(player, calls, 100.5), []);
    assert.equal(player.time, 0.5);
    assert.deepEqual(tickAt(player, calls, 101.5), [['say', 'Every human who has ever lived has lived under one sun.', 103]]);
    assert.deepEqual(tickAt(player, calls, 101.5), []);

    // The music is ducked under the dialogue
    assert.deepEqual(tickAt(player, calls, 103.25), []);
    assert.equal(player.time, 3.25);
    assert.equal(output.isDucked, true);
    assert.deepEqual(output.music.gain.events, [['target', 0.45, 103.25, 0.15]]);

    // The next scene's line and music cue
    assert.deepEqual(tickAt(player, calls, 107.5), [['say', 'This is the story of the ship that changed that.', 109]]);
    assert.deepEqual(tickAt(player, calls, 114.6), [
        ['say', "Humanity's first starship takes shape in Earth orbit.", 116.5],
        ['music.play', 'construction', 0, 116]
    ]);
    assert.equal(output.isDucked, false);
});


test('FilmPlayer.tick, sound effects', () => {
    const {player, output, calls} = playerNew(MockAudioContext, cinemaReel(soundFilm));
    const effects = [];
    output.playEffect = (effect, when, options) => {
        effects.push([effect, when, options]);
    };

    // The sound cues are scheduled - the film's own sound effects and the stock ones, with their cues' durations,
    // volumes, and places - and an unknown sound effect is ignored
    player.play();
    assert.deepEqual(tickAt(player, calls, 10), []);
    assert.deepEqual(effects, [[soundEffects.hum, 11, {'duration': 6, 'volume': 0.5, 'pan': -0.5, 'offset': 0}]]);
    tickAt(player, calls, 13);
    assert.deepEqual(effects.slice(1), [
        [soundFilm.effects.zap, 14, {'duration': null, 'volume': 1, 'pan': 0, 'offset': 0}]
    ]);
    assert.equal(effects.length, 2);

    // A held sound that's playing when the film moves resumes mid-way - a sound that's finished, or that isn't held,
    // doesn't
    for (const [time, resumed] of [[3, [[soundEffects.hum, 20, {'duration': 6, 'volume': 0.5, 'pan': -0.5, 'offset': 2}]]], [8, []]]) {
        effects.length = 0;
        player.seek(time);
        player.play();
        tickAt(player, calls, 20);
        assert.deepEqual(effects.filter(([, , {offset}]) => offset !== 0), resumed);
    }
    player.seek(4.2);
    player.play();
    effects.length = 0;
    tickAt(player, calls, 30);
    assert.deepEqual(effects.map(([effect]) => effect), [soundEffects.hum]);

    // The film's sound effects play on its audio output
    const {output: filmOutput, calls: filmCalls, player: filmPlayer} = playerNew();
    filmPlayer.seek(30);
    filmPlayer.play();
    assert.deepEqual(tickAt(filmPlayer, filmCalls, 0), [['music.play', 'construction', 14, 0]]);
    assert.ok(filmOutput.sources.size > 0);
    assert.equal(filmOutput.isDucked, true);
});


test('FilmPlayer.tick, start slack', () => {
    // The music cue that starts as the film starts plays - and the cue before it doesn't
    const {player, calls} = playerNew();
    player.seek(16);
    player.play();
    assert.deepEqual(tickAt(player, calls, 0), [
        ['say', "Humanity's first starship takes shape in Earth orbit.", 0.5],
        ['music.play', 'construction', 0, 0]
    ]);

    // The line that starts as the film starts is said
    player.seek(16.5);
    player.play();
    assert.deepEqual(tickAt(player, calls, 10), [
        ['music.play', 'construction', 0.5, 10],
        ['say', "Humanity's first starship takes shape in Earth orbit.", 10]
    ]);
});


test('FilmPlayer.tick, no music', () => {
    const silentFilm = {...filmModel, 'scenes': filmModel.scenes.map((scene) => ({...scene, 'music': []}))};
    const {player, calls} = playerNew(MockAudioContext, cinemaReel(silentFilm));
    player.seek(8);
    player.play();

    // A film without music starts only its dialogue
    assert.deepEqual(tickAt(player, calls, 0), [['say', 'This is the story of the ship that changed that.', 1]]);
});


test('FilmPlayer.tick, end', () => {
    const {player, output, calls} = playerNew();
    player.seek(379);
    player.play();
    assert.deepEqual(tickAt(player, calls, 0), [['music.play', 'end', 31, 0]]);

    // The film stops at its end - and nothing more is scheduled
    output.duck(true);
    assert.deepEqual(tickAt(player, calls, 5), []);
    assert.equal(player.time, reel.duration);
    assert.equal(player.playing, false);
    assert.equal(output.isDucked, false);

    // The finished film plays from its start
    player.play();
    assert.deepEqual(tickAt(player, calls, 10), [['music.play', 'title', 0, 10]]);
});
