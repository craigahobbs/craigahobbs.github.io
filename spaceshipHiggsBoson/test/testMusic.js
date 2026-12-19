// Licensed under the MIT License
// https://github.com/craigahobbs/craigahobbs.github.io/blob/main/LICENSE

import {SongAudio, SongPlayback, parseSongMarkdown, renderLength} from 'picosong/lib/index.js';
import {MockAudioContext} from './mocks.js';
import {Music} from '../lib/music.js';
import {Output} from '../lib/audio.js';
import {strict as assert} from 'node:assert';
import test from 'node:test';


// A tiny score - two cues of a bar each, and a cue of three bars, each its own section
function cueSong(name, note) {
    return parseSongMarkdown(`\
# Song: ${name}
genre: Cinematic
bpm: 120
beatsPerBar: 4
stepsPerBeat: 2

## Voices
lead: piano 0.5

## part
chords: C
lead: ${note} - - - . . . .

## Form
part
`, {'validate': false}).song;
}
const score = {
    'one': cueSong('One', 'C4'),
    'two': cueSong('Two', 'G4'),
    'three': parseSongMarkdown(`\
# Song: Three
genre: Cinematic
bpm: 120
beatsPerBar: 4
stepsPerBeat: 2

## Voices
lead: piano 0.5

## first
chords: C
lead: C4 - - - . . . .

## second
chords: F
lead: F4 - - - . . . .

## Form
first
second
first
`, {'validate': false}).song
};


// A cue's audio, rendered - silence, so many seconds of it
function silence(seconds) {
    const audio = new SongAudio(44100 * seconds);
    audio.add([new Float32Array(44100 * seconds), new Float32Array(44100 * seconds)]);
    audio.end();
    return audio;
}


// Create the music, in an audio output that's started - its cues' audio is a second of silence (there's no Web Audio to
// render the score under Node)
function musicNew() {
    const output = new Output({'AudioContext': MockAudioContext});
    output.start();
    const music = new Music(output, score);
    for (const cue of ['one', 'two']) {
        music.audios.set(cue, {'audio': silence(1), 'start': 0});
    }
    return music;
}


// Play a cue - its gain node, and the buffer source of its playback's first block
async function playCue(music, cue, offset, when) {
    music.play(cue, offset, when);
    const {gain} = music.playing;
    await Promise.resolve();
    return {gain, 'source': music.output.context.nodes.find((node) => node.kind === 'bufferSource' && node.connections[0] === gain)};
}


test('Music', () => {
    const output = new Output({'AudioContext': MockAudioContext});
    const music = new Music(output, score);
    assert.equal(music.output, output);
    assert.equal(music.score, score);
    assert.equal(music.playing, null);
});


test('Music.load', async () => {
    const output = new Output({'AudioContext': MockAudioContext});
    const music = new Music(output, score);
    assert.deepEqual(await music.load(), [undefined, undefined, undefined]);
});


test('Music.play', (testContext) => {
    testContext.mock.timers.enable({'apis': ['setTimeout']});
    const output = new Output({'AudioContext': MockAudioContext});
    output.start();
    const music = new Music(output, score);

    // A cue's audio is rendered when it's first played - it plays in a gain of its own, into the music bus
    music.play('one', 1.5, 2);
    const {playback, gain} = music.playing;
    assert.ok(playback instanceof SongPlayback);
    assert.equal(playback.context, output.context);
    assert.equal(playback.destination, gain);
    assert.equal(playback.offset, 1.5);
    assert.equal(playback.nextTime, 2);
    assert.equal(playback.audio.length, renderLength(score.one));
    assert.equal(gain.kind, 'gain');
    assert.deepEqual(gain.connections, [output.music]);

    // A cue's audio is rendered once
    music.play('two', 0, 3);
    music.play('one', 0, 4);
    assert.equal(music.playing.playback.audio, playback.audio);
    assert.deepEqual([...music.audios.keys()], ['one', 'two']);
    assert.notEqual(music.audios.get('two').audio, playback.audio);
});


test('Music.play, mid-way', (testContext) => {
    testContext.mock.timers.enable({'apis': ['setTimeout']});
    const output = new Output({'AudioContext': MockAudioContext});
    output.start();
    const music = new Music(output, score);

    // Played from mid-way, a cue is rendered from the start of the form's section the time is in
    music.play('three', 4.5, 1);
    const fromThird = music.playing.playback;
    assert.equal(fromThird.offset, 0.5);
    assert.equal(fromThird.audio.length, renderLength({...score.three, 'form': score.three.form.slice(2)}));
    assert.equal(music.audios.get('three').start, 4);

    // Played from later in the section, the rendering is played again
    music.play('three', 5, 2);
    assert.equal(music.playing.playback.audio, fromThird.audio);
    assert.equal(music.playing.playback.offset, 1);

    // Played from an earlier section, it's rendered from that section - and the kept rendering stops
    music.play('three', 2.5, 3);
    assert.equal(music.playing.playback.offset, 0.5);
    assert.notEqual(music.playing.playback.audio, fromThird.audio);
    assert.equal(music.audios.get('three').start, 2);
    assert.equal(fromThird.audio.error.message, 'The song is not rendered');

    // A rendering from the start that's rendered past a section's start plays from it
    music.audios.set('three', {'audio': silence(6), 'start': 0});
    music.play('three', 4.5, 4);
    assert.equal(music.playing.playback.offset, 4.5);
    assert.equal(music.playing.playback.audio, music.audios.get('three').audio);
});


test('Music.play, crossfade', async (testContext) => {
    testContext.mock.timers.enable({'apis': ['setTimeout']});
    const music = musicNew();
    const {context} = music.output;
    context.currentTime = 10;
    const one = await playCue(music, 'one', 0, 10);
    assert.deepEqual([one.source.startTime, one.source.buffer.length], [10, 44100]);

    // The next cue fades out the cue that's playing as it starts - and stops it once it's silent
    const two = await playCue(music, 'two', 0.5, 12);
    assert.deepEqual([two.source.startTime, two.source.buffer.length], [12, 22050]);
    assert.deepEqual(two.gain.connections, [music.output.music]);
    assert.deepEqual(one.gain.gain.events, [['target', 0, 12, 0.35]]);
    testContext.mock.timers.tick(4000);
    assert.equal(one.source.stopTime, null);
    context.currentTime = 14.2;
    testContext.mock.timers.tick(200);
    assert.equal(one.source.stopTime, 14.2);
    assert.equal(two.source.stopTime, null);
    assert.deepEqual(two.gain.gain.events, []);
});


test('Music.play, past the end', async (testContext) => {
    testContext.mock.timers.enable({'apis': ['setTimeout']});
    const music = musicNew();
    const {nodes} = music.output.context;
    const one = await playCue(music, 'one', 0, 0);

    // A cue played from its end plays nothing - and the cue that's playing fades out
    const nodeCount = nodes.length;
    music.play('two', 1, 0.5);
    assert.equal(music.playing, null);
    assert.equal(nodes.length, nodeCount);
    assert.deepEqual(one.gain.gain.events, [['target', 0, 0.5, 0.35]]);

    // A cue played from just before its end plays
    const two = await playCue(music, 'two', 0.99, 1);
    assert.equal(two.source.startTime, 1);
    assert.equal(two.source.buffer.length, 441);
});


test('Music.stop', async (testContext) => {
    testContext.mock.timers.enable({'apis': ['setTimeout']});
    const music = musicNew();
    const {context} = music.output;
    const one = await playCue(music, 'one', 0, 1);

    // The cue that's playing fades out quickly, from now, and stops once it's silent
    context.currentTime = 2;
    music.stop();
    assert.equal(music.playing, null);
    assert.deepEqual(one.gain.gain.events, [['target', 0, 2, 0.05]]);
    testContext.mock.timers.tick(250);
    assert.equal(one.source.stopTime, null);
    testContext.mock.timers.tick(100);
    assert.equal(one.source.stopTime, 2);

    // Stopping the music that's stopped does nothing
    music.stop();
    assert.deepEqual(one.gain.gain.events, [['target', 0, 2, 0.05]]);
});
