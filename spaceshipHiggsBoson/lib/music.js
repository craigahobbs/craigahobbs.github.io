// Licensed under the MIT License
// https://github.com/craigahobbs/craigahobbs.github.io/blob/main/LICENSE

/**
 * The film's music - it plays the score's cues with picosong, in the audio output. A cue's audio is rendered when it's
 * played - from the start of the form's section it's played from, so that a cue played from mid-way (when the film
 * starts, or moves) starts as soon as that section renders up to the time, not after the whole cue before it renders -
 * and it's kept, to play again. A cue that starts fades out the cue before it.
 *
 * @module lib/music
 */

import {SongPlayback, load, renderAudio, songSeconds} from 'picosong/lib/index.js';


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
        const {audio, start} = this.cueAudio(cue, offset);
        if (offset - start >= audio.length / audio.sampleRate) {
            return;
        }
        const {context} = this.output;
        const gain = context.createGain();
        gain.connect(this.output.music);
        const playback = new SongPlayback(audio, {context, 'destination': gain, 'offset': offset - start, when});
        this.playing = {playback, gain};
    }

    // A cue's audio to play from a time, and the cue's time that the audio starts at - the cue's kept rendering, if it
    // starts before the form's section that the time is in and has rendered up to the section, or else a rendering from
    // the section's start (and the kept rendering stops, so that the new one renders as fast as it can)
    cueAudio(cue, offset) {
        const song = this.score[cue];
        const starts = song.form.map((entry, ixEntry) => songSeconds({...song, 'form': song.form.slice(0, ixEntry)}));
        const ixSection = Math.max(0, starts.findLastIndex((start) => start <= offset));
        const kept = this.audios.get(cue);
        if (kept !== undefined) {
            if (kept.start <= starts[ixSection] && kept.start + kept.audio.frames / kept.audio.sampleRate >= starts[ixSection]) {
                return kept;
            }
            kept.audio.stop();
        }
        const rendering = {'audio': renderAudio({...song, 'form': song.form.slice(ixSection)}), 'start': starts[ixSection]};
        this.audios.set(cue, rendering);
        return rendering;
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
