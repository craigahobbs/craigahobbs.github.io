// Licensed under the MIT License
// https://github.com/craigahobbs/craigahobbs.github.io/blob/main/LICENSE

/**
 * The voice worker - it synthesizes the dialogue's speech with PicoVox, in a web worker, where the neural network's
 * work doesn't hold up the page
 *
 * @module lib/voiceWorker
 */


// Wait for the worker's next task - a message that's sent to the worker (a stop, or another line) is handled between a
// speech's blocks
function nextTask() {
    return new Promise((resolve) => {
        setTimeout(resolve, 0);
    });
}


/**
 * Start the voice worker - it synthesizes the lines that it's sent, in order, a block at a time, and replies with each
 * block as it's synthesized.
 *
 * A message is a line - its "id", its "text", its "voice", "style", and "rate", the "sampleRate", and the URL of
 * PicoVox's module ("picovoxURL" - a worker has no import map) - or "stop", which stops the lines that are being
 * synthesized or waiting. The replies are a line's "id" and a block of its "samples" (a Float32Array), its "id" and
 * "done", or its "id" and its "error" message.
 *
 * @param {Object} scope - The worker's global scope
 * @param {function} [importFn] - The module import function, importFn(url)
 */
export function voiceWorker(scope, importFn = (url) => import(url)) {
    const queue = [];
    let generation = 0;
    let isRunning = false;

    // Synthesize the lines in the queue, in order
    const run = async () => {
        isRunning = true;
        while (queue.length) {
            const line = queue.shift();
            const {id, text, voice, style, rate, sampleRate} = line;
            try {
                const {stream} = await importFn(line.picovoxURL);
                for await (const samples of stream(text, {voice, style, rate, sampleRate})) {
                    if (line.generation !== generation) {
                        break;
                    }
                    scope.postMessage({id, samples});
                    await nextTask();
                }
                if (line.generation === generation) {
                    scope.postMessage({id, 'done': true});
                }
            } catch (error) {
                scope.postMessage({id, 'error': error.message});
            }
        }
        isRunning = false;
    };

    scope.addEventListener('message', (event) => {
        const message = event.data;
        if ('stop' in message) {
            generation += 1;
            queue.length = 0;
        } else {
            queue.push({...message, generation});
            if (!isRunning) {
                run();
            }
        }
    });
}


// Start the worker, in a worker
/* node:coverage ignore next 3 */
if (typeof globalThis.WorkerGlobalScope !== 'undefined' && globalThis instanceof globalThis.WorkerGlobalScope) {
    voiceWorker(globalThis);
}
