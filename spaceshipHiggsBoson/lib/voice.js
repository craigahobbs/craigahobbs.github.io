// Licensed under the MIT License
// https://github.com/craigahobbs/craigahobbs.github.io/blob/main/LICENSE

/**
 * The film's voices - they say the dialogue aloud, each line in its speaker's voice actor's voice, with its emotion,
 * at its time. The speech is synthesized by PicoVox, a block at a time, in a web worker
 * ([module:lib/voiceWorker]{@link module:lib/voiceWorker}), and its blocks play in the audio output as they're
 * synthesized - lines may overlap.
 *
 * @module lib/voice
 */

import {sampleRate} from './audio.js';


// How soon after it's synthesized that a late block can start, in seconds
const speechLead = 0.05;


/**
 * The film's voices
 */
export class Voices {
    /**
     * Create the voices - the worker is created when the first line is said
     *
     * @param {Object} options - The options
     * @param {Window} options.window - The window - its Worker class
     * @param {module:lib/audio.Output} options.output - The audio output
     * @param {string} options.workerURL - The URL of the voice worker's module
     * @param {string} options.picovoxURL - The URL of PicoVox's module
     */
    constructor({window, output, workerURL, picovoxURL}) {
        this.window = window;
        this.output = output;
        this.workerURL = workerURL;
        this.picovoxURL = picovoxURL;
        this.worker = null;
        this.lineCount = 0;
        this.lines = new Map();
    }

    /**
     * Say a line of dialogue
     *
     * @param {Object} line - The line - its "text", its voice "actor" (null for the default voice), its "emotion", its
     *     speaking "rate", and "radio" (true if it's heard over the radio)
     * @param {number} when - The audio context's time at which to start it
     */
    say(line, when) {
        if (this.worker === null) {
            const worker = new this.window.Worker(this.workerURL, {'type': 'module'});
            worker.addEventListener('message', (event) => this.onMessage(event.data));
            worker.addEventListener('error', () => {
                this.stop();
                worker.terminate();
                this.worker = null;
            });
            this.worker = worker;
        }
        this.lineCount += 1;
        const id = this.lineCount;
        this.lines.set(id, {'nextTime': when, 'radio': line.radio, 'sources': new Set(), 'isSynthesized': false});
        this.worker.postMessage({
            id,
            'text': line.text,
            'voice': line.actor ?? 'male',
            'style': line.emotion,
            'rate': line.rate,
            sampleRate,
            'picovoxURL': this.picovoxURL
        });
    }

    /**
     * Stop the lines that are being said or waiting to be
     */
    stop() {
        if (this.worker !== null) {
            this.worker.postMessage({'stop': true});
        }
        for (const line of this.lines.values()) {
            for (const source of line.sources) {
                source.onended = null;
                source.stop();
            }
        }
        this.lines.clear();
    }

    // The worker's message handler - a block of a line is played at the line's time, after the blocks before it, or
    // as soon as it can be, if it's late
    onMessage(reply) {
        const line = this.lines.get(reply.id) ?? null;
        if (line === null) {
            return;
        }
        if ('error' in reply) {
            this.lines.delete(reply.id);
        } else if ('done' in reply) {
            line.isSynthesized = true;
            this.onEnded(reply.id, line);
        } else {
            const {context, radio, voice} = this.output;
            const buffer = context.createBuffer(1, reply.samples.length, sampleRate);
            buffer.copyToChannel(reply.samples, 0);
            const source = context.createBufferSource();
            source.buffer = buffer;
            source.connect(line.radio ? radio : voice);
            source.onended = () => {
                line.sources.delete(source);
                this.onEnded(reply.id, line);
            };
            line.nextTime = Math.max(line.nextTime, context.currentTime + speechLead);
            source.start(line.nextTime);
            line.nextTime += reply.samples.length / sampleRate;
            line.sources.add(source);
        }
    }

    // A block of a line has played - the line is over when it's all synthesized and played
    onEnded(id, line) {
        if (line.isSynthesized && !line.sources.size) {
            this.lines.delete(id);
        }
    }
}
