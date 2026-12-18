// Licensed under the MIT License
// https://github.com/craigahobbs/craigahobbs.github.io/blob/main/LICENSE

/**
 * The film's music - it plays the score's cues with picosong, in the audio output. Each cue's audio is rendered once,
 * when it's first played, and a cue that starts fades out the cue before it.
 *
 * @module lib/music
 */

import {SongPlayback, load, renderAudio} from 'picosong/lib/index.js';


// How long a cue takes to fade out when the next starts, or when the music stops, in seconds (time constants)
const crossFadeSeconds = 0.35;
const stopFadeSeconds = 0.05;


/**
 * The film's music
 */
export class Music {
    /**
     * Create the music
     *
     * @param {module:lib/audio.Output} output - The audio output
     * @param {Object} score - The score's cues' song models, by cue name
     */
    constructor(output, score) {
        this.output = output;
        this.score = score;
        this.audios = new Map();
        this.playing = null;
    }

    /**
     * Load the score's instruments - so that its cues start at once
     *
     * @returns {Promise}
     */
    load() {
        return Promise.all(Object.values(this.score).map((song) => load(song)));
    }

    /**
     * Play a cue - the cue that's playing fades out as it starts
     *
     * @param {string} cue - The cue's name
     * @param {number} offset - The time of the cue to play from, in seconds
     * @param {number} when - The audio context's time at which to start
     */
    play(cue, offset, when) {
        this.fade(when, crossFadeSeconds);
        let audio = this.audios.get(cue);
        if (audio === undefined) {
            audio = renderAudio(this.score[cue]);
            this.audios.set(cue, audio);
        }
        if (offset >= audio.length / audio.sampleRate) {
            return;
        }
        const {context} = this.output;
        const gain = context.createGain();
        gain.connect(this.output.music);
        const playback = new SongPlayback(audio, {context, 'destination': gain, offset, when});
        this.playing = {playback, gain};
    }

    /**
     * Stop the music
     */
    stop() {
        this.fade(this.output.context.currentTime, stopFadeSeconds);
    }

    // Fade out the cue that's playing, from a time, and stop it when it's silent
    fade(when, seconds) {
        if (this.playing !== null) {
            const {playback, gain} = this.playing;
            const {context} = this.output;
            const start = Math.max(when, context.currentTime);
            gain.gain.setTargetAtTime(0, start, seconds);
            setTimeout(() => playback.stop(), (start - context.currentTime + 6 * seconds) * 1000);
            this.playing = null;
        }
    }
}
