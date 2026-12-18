// Licensed under the MIT License
// https://github.com/craigahobbs/craigahobbs.github.io/blob/main/LICENSE

import {strict as assert} from 'node:assert';
import test from 'node:test';
import {voiceWorker} from '../lib/voiceWorker.js';


// The PicoVox module's URL
const picovoxURL = 'https://example.com/picovox/lib/index.js';


// A fake worker scope - "messages" are the replies it's posted, and "send(data)" sends it a message
function scopeNew() {
    const scope = {'messages': [], 'listeners': []};
    scope.addEventListener = (type, listener) => {
        scope.listeners.push([type, listener]);
    };
    scope.postMessage = (message) => {
        scope.messages.push(message);
    };
    scope.send = (data) => {
        for (const [, listener] of scope.listeners) {
            listener({data});
        }
    };
    return scope;
}


// A fake PicoVox module - its stream's blocks are a block for each of the text's words (each sample the word's length),
// and "calls" are the stream's calls. A word "fail" fails the stream.
function picovoxNew() {
    const picovox = {'calls': []};
    picovox.stream = async function* stream(text, options) {
        picovox.calls.push([text, options]);
        for (const word of text.split(' ')) {
            await Promise.resolve();
            if (word === 'fail') {
                throw new Error('Synthesis failed');
            }
            yield new Float32Array(2).fill(word.length);
        }
    };
    return picovox;
}


// Start a voice worker with a fake PicoVox module - its scope, its PicoVox module, and the URLs that it imported
function workerNew() {
    const scope = scopeNew();
    const picovox = picovoxNew();
    const imports = [];
    voiceWorker(scope, (url) => {
        imports.push(url);
        return url === picovoxURL ? Promise.resolve(picovox) : Promise.reject(new Error(`Cannot import ${url}`));
    });
    return {scope, picovox, imports};
}


// A line message
function line(id, text, url = picovoxURL) {
    return {id, text, 'voice': 'helen', 'style': 'neutral', 'rate': 1, 'sampleRate': 44100, 'picovoxURL': url};
}


// Wait for the worker's tasks until it's posted a number of replies
async function replies(scope, count) {
    while (scope.messages.length < count) {
        await new Promise((resolve) => {
            setTimeout(resolve, 0);
        });
    }
    return scope.messages;
}


// A reply's block of samples
function samples(id, ...values) {
    return {id, 'samples': new Float32Array(values)};
}


test('voiceWorker', async () => {
    const {scope, picovox, imports} = workerNew();
    assert.deepEqual(scope.listeners.map(([type]) => type), ['message']);

    // The lines are synthesized in order, a block at a time - the second waits for the first
    scope.send(line(1, 'Go for it'));
    scope.send(line(2, 'Copy'));
    assert.deepEqual(await replies(scope, 6), [
        samples(1, 2, 2),
        samples(1, 3, 3),
        samples(1, 2, 2),
        {'id': 1, 'done': true},
        samples(2, 4, 4),
        {'id': 2, 'done': true}
    ]);
    assert.deepEqual(imports, [picovoxURL, picovoxURL]);
    assert.deepEqual(picovox.calls, [
        ['Go for it', {'voice': 'helen', 'style': 'neutral', 'rate': 1, 'sampleRate': 44100}],
        ['Copy', {'voice': 'helen', 'style': 'neutral', 'rate': 1, 'sampleRate': 44100}]
    ]);

    // A line that's sent once the worker is idle is synthesized, too
    scope.send({...line(3, 'Roger'), 'voice': 'robert', 'style': 'happy', 'rate': 1.2, 'sampleRate': 22050});
    assert.deepEqual((await replies(scope, 8)).slice(6), [samples(3, 5, 5), {'id': 3, 'done': true}]);
    assert.deepEqual(picovox.calls[2], ['Roger', {'voice': 'robert', 'style': 'happy', 'rate': 1.2, 'sampleRate': 22050}]);
});


test('voiceWorker, stop', async () => {
    const {scope} = workerNew();

    // A stop cancels the line that's being synthesized, between its blocks, and the lines that are waiting
    scope.send(line(1, 'one two three'));
    scope.send(line(2, 'waiting'));
    await replies(scope, 1);
    scope.send({'stop': true});

    // A line that's sent after the stop is synthesized
    scope.send(line(3, 'next'));
    assert.deepEqual(await replies(scope, 3), [samples(1, 3, 3), samples(3, 4, 4), {'id': 3, 'done': true}]);

    // A stop when nothing's being synthesized
    scope.send({'stop': true});
    scope.send(line(4, 'last'));
    assert.deepEqual((await replies(scope, 5)).slice(3), [samples(4, 4, 4), {'id': 4, 'done': true}]);
});


test('voiceWorker, error', async () => {
    const {scope, imports} = workerNew();

    // A line that can't be synthesized - or whose module can't be imported - replies its error, and the next line is
    // synthesized
    scope.send(line(1, 'ok fail never'));
    scope.send(line(2, 'lost', 'https://example.com/missing.js'));
    scope.send(line(3, 'fine'));
    assert.deepEqual(await replies(scope, 5), [
        samples(1, 2, 2),
        {'id': 1, 'error': 'Synthesis failed'},
        {'id': 2, 'error': 'Cannot import https://example.com/missing.js'},
        samples(3, 4, 4),
        {'id': 3, 'done': true}
    ]);
    assert.deepEqual(imports, [picovoxURL, 'https://example.com/missing.js', picovoxURL]);
});


test('voiceWorker, import', async () => {
    // The worker imports PicoVox by its URL
    const scope = scopeNew();
    voiceWorker(scope);
    const moduleURL = `data:text/javascript,${encodeURIComponent(
        'export async function* stream(text, {rate}) { yield new Float32Array([text.length, rate]); }'
    )}`;
    scope.send(line(1, 'Hello', moduleURL));
    assert.deepEqual(await replies(scope, 2), [samples(1, 5, 1), {'id': 1, 'done': true}]);
});
