// Licensed under the MIT License
// https://github.com/craigahobbs/craigahobbs.github.io/blob/main/LICENSE

import {MockAudioContext, MockWorker} from './mocks.js';
import {Output} from '../lib/audio.js';
import {Voices} from '../lib/voice.js';
import {strict as assert} from 'node:assert';
import test from 'node:test';


// The voices' module URLs
const workerURL = 'https://example.com/lib/voiceWorker.js';
const picovoxURL = 'https://example.com/picovox/lib/index.js';


// Create the voices, in an audio output that's started
function voicesNew() {
    const output = new Output({'AudioContext': MockAudioContext});
    output.start();
    return new Voices({'window': {'Worker': MockWorker}, output, workerURL, picovoxURL});
}


// Reply to a line with a block of its speech - the block's buffer source
function replySamples(voices, id, length) {
    const {nodes} = voices.output.context;
    const nodeCount = nodes.length;
    const samples = new Float32Array(length).fill(id / 10);
    voices.worker.reply({id, samples});
    return nodes.slice(nodeCount);
}


// A line of dialogue
function line(text, actor = 'helen', emotion = 'neutral', radio = false) {
    return {text, actor, emotion, 'rate': 1, radio};
}


test('Voices', () => {
    const voices = voicesNew();
    assert.equal(voices.worker, null);
    assert.equal(voices.lines.size, 0);
});


test('Voices.say', () => {
    const voices = voicesNew();
    voices.say(line('Hello.', 'helen', 'happy'), 5);
    const {worker} = voices;
    assert.ok(worker instanceof MockWorker);
    assert.equal(worker.url, workerURL);
    assert.deepEqual(worker.options, {'type': 'module'});

    // A line with no voice actor is said in the default voice - and the worker is created once
    voices.say({'text': 'Hi.', 'actor': null, 'emotion': 'neutral', 'rate': 1.2, 'radio': false}, 6);
    assert.equal(voices.worker, worker);
    assert.deepEqual(worker.messages, [
        {'id': 1, 'text': 'Hello.', 'voice': 'helen', 'style': 'happy', 'rate': 1, 'sampleRate': 44100, picovoxURL},
        {'id': 2, 'text': 'Hi.', 'voice': 'male', 'style': 'neutral', 'rate': 1.2, 'sampleRate': 44100, picovoxURL}
    ]);
    assert.deepEqual([...voices.lines.keys()], [1, 2]);
});


test('Voices.onMessage', () => {
    const voices = voicesNew();
    const {voice} = voices.output;
    voices.say(line('One two.'), 5);

    // The line's blocks play one after another, from its time, in the voice bus
    const [source] = replySamples(voices, 1, 22050);
    assert.equal(source.kind, 'bufferSource');
    assert.deepEqual([source.buffer.numberOfChannels, source.buffer.length, source.buffer.sampleRate], [1, 22050, 44100]);
    assert.deepEqual(source.buffer.channels[0], new Float32Array(22050).fill(0.1));
    assert.deepEqual(source.connections, [voice]);
    assert.equal(source.startTime, 5);
    const [sourceNext] = replySamples(voices, 1, 11025);
    assert.equal(sourceNext.startTime, 5.5);

    // The line is said once it's all synthesized and its blocks have played
    voices.worker.reply({'id': 1, 'done': true});
    assert.deepEqual([...voices.lines.keys()], [1]);
    source.ended();
    assert.deepEqual([...voices.lines.keys()], [1]);
    sourceNext.ended();
    assert.equal(voices.lines.size, 0);

    // A reply for a line that's said is ignored
    assert.deepEqual(replySamples(voices, 1, 100), []);
});


test('Voices.onMessage, radio', () => {
    const voices = voicesNew();
    const {radio} = voices.output;
    voices.say(line('Copy that.', 'james', 'neutral', true), 5);

    // A line heard over the radio plays through the radio's band filter
    const [source] = replySamples(voices, 1, 4410);
    assert.deepEqual(source.connections, [radio]);
    assert.equal(source.startTime, 5);
});


test('Voices.onMessage, late', () => {
    const voices = voicesNew();
    voices.say(line('Late.'), 1);

    // A block that's late plays as soon as it can - the blocks after it follow it
    voices.output.context.currentTime = 2;
    const [source] = replySamples(voices, 1, 4410);
    assert.equal(source.startTime, 2.05);
    const [sourceNext] = replySamples(voices, 1, 4410);
    assert.equal(sourceNext.startTime, 2.15);
});


test('Voices.onMessage, overlap', () => {
    const voices = voicesNew();
    voices.say(line('First.'), 1);
    voices.say(line('Second.', 'robert'), 1.25);

    // Lines play at their own times, even as they overlap
    const [first] = replySamples(voices, 1, 22050);
    const [second] = replySamples(voices, 2, 22050);
    const [firstNext] = replySamples(voices, 1, 22050);
    assert.deepEqual([first.startTime, second.startTime, firstNext.startTime], [1, 1.25, 1.5]);
    assert.deepEqual(first.buffer.channels[0], new Float32Array(22050).fill(0.1));
    assert.deepEqual(second.buffer.channels[0], new Float32Array(22050).fill(0.2));
});


test('Voices.onMessage, done', () => {
    const voices = voicesNew();
    voices.say(line('Played.'), 0);
    voices.say(line(''), 0);

    // A line whose blocks have played is said when it's all synthesized
    const [source] = replySamples(voices, 1, 100);
    source.ended();
    assert.deepEqual([...voices.lines.keys()], [1, 2]);
    voices.worker.reply({'id': 1, 'done': true});
    assert.deepEqual([...voices.lines.keys()], [2]);

    // A line with no speech is said at once
    voices.worker.reply({'id': 2, 'done': true});
    assert.equal(voices.lines.size, 0);
});


test('Voices.onMessage, error', () => {
    const voices = voicesNew();
    voices.say(line('Error.'), 0);
    voices.say(line('Fine.'), 0);
    voices.worker.reply({'id': 1, 'error': 'Synthesis failed'});
    assert.deepEqual([...voices.lines.keys()], [2]);

    // The failed line's blocks are ignored
    assert.deepEqual(replySamples(voices, 1, 100), []);
    assert.equal(replySamples(voices, 2, 100).length, 1);
});


test('Voices.onMessage, unknown line', () => {
    const voices = voicesNew();
    voices.say(line('Known.'), 0);
    assert.deepEqual(replySamples(voices, 7, 100), []);
    voices.worker.reply({'id': 7, 'done': true});
    voices.worker.reply({'id': 7, 'error': 'Unknown'});
    assert.deepEqual([...voices.lines.keys()], [1]);
});


test('Voices.stop', () => {
    const voices = voicesNew();

    // Voices with no worker have nothing to stop
    voices.stop();
    assert.equal(voices.worker, null);

    // The lines' blocks that are playing or scheduled are stopped, and the worker stops synthesizing
    voices.say(line('One.'), 1);
    voices.say(line('Two.'), 2);
    const [first] = replySamples(voices, 1, 44100);
    const [second] = replySamples(voices, 2, 44100);
    voices.output.context.currentTime = 1.5;
    voices.stop();
    assert.deepEqual(voices.worker.messages.slice(2), [{'stop': true}]);
    assert.deepEqual([first.stopTime, first.onended, second.stopTime, second.onended], [1.5, null, 1.5, null]);
    assert.equal(voices.lines.size, 0);

    // The stopped lines' blocks that were in flight are ignored
    assert.deepEqual(replySamples(voices, 1, 100), []);

    // A line said after the stop plays
    voices.say(line('Three.'), 3);
    assert.equal(voices.worker.messages[3].id, 3);
    assert.equal(replySamples(voices, 3, 100)[0].startTime, 3);
});


test('Voices, worker error', () => {
    const voices = voicesNew();
    voices.say(line('Before.'), 1);
    const {worker} = voices;
    const [source] = replySamples(voices, 1, 44100);

    // The worker's error stops the lines, and the worker is terminated
    worker.fail();
    assert.deepEqual(worker.messages.slice(1), [{'stop': true}]);
    assert.equal(worker.terminated, true);
    assert.equal(source.stopTime, 0);
    assert.equal(voices.worker, null);
    assert.equal(voices.lines.size, 0);

    // The next line creates a new worker
    voices.say(line('After.'), 2);
    assert.notEqual(voices.worker, worker);
    assert.deepEqual(voices.worker.messages.map((message) => [message.id, message.text]), [[2, 'After.']]);
    assert.equal(worker.messages.length, 2);
});
