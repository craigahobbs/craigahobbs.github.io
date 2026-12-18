// Licensed under the MIT License
// https://github.com/craigahobbs/craigahobbs.github.io/blob/main/LICENSE

/**
 * The film player - the film's clock, and its sound: the dialogue, the sound effects, and the score, scheduled ahead
 * on the audio clock so that they play on time.
 *
 * The film's sound cues play the film's own sound effects, and the audio output's stock sound effects. A sustained
 * sound (an engine, a hum) that's playing when the film starts or moves resumes mid-way, as the music does.
 *
 * With its sound on, the film's clock is the audio output's - a film with sound waits until the audio output runs (a
 * browser may not let audio start until the page is clicked). With its sound off, the film's clock is the page's.
 *
 * @module lib/player
 */

import {cinemaLines, cinemaMusic, cinemaMusicAt, cinemaSounds} from './cinema.js';
import {soundEffects} from './audio.js';


// How far ahead the sound is scheduled, in seconds
const lookahead = 2;


// A line, sound, or cue that starts this soon before the film starts or moves plays, too (seconds)
const startSlack = 0.05;


/**
 * Is a line of dialogue being said at a film time?
 *
 * @param {module:lib/cinema~Reel} reel - The reel
 * @param {number} time - The film time, in seconds
 * @returns {boolean}
 */
export function dialogueAt(reel, time) {
    return reel.film.scenes.some((scene, ixScene) => {
        const sceneTime = time - reel.scenes[ixScene].start;
        return (scene.dialogue ?? []).some((line) => sceneTime >= line.at && sceneTime < line.at + line.duration);
    });
}


/**
 * The film player
 *
 * @property {number} time - The film time, in seconds
 * @property {boolean} playing - If true, the film is playing
 * @property {boolean} sound - If true, the film's sound is on
 */
export class FilmPlayer {
    /**
     * Create a film player
     *
     * @param {Object} options - The options
     * @param {module:lib/cinema~Reel} options.reel - The film's reel
     * @param {?function} options.variablesFn - The film's variables function
     * @param {module:lib/audio.Output} options.output - The audio output
     * @param {Object} options.voices - The voices - see [Voices]{@link module:lib/voice.Voices}
     * @param {Object} options.music - The music - see [Music]{@link module:lib/music.Music}
     * @param {function} options.clockFn - The page's clock function, in milliseconds (e.g. performance.now)
     */
    constructor({reel, variablesFn, output, voices, music, clockFn}) {
        this.reel = reel;
        this.variablesFn = variablesFn;
        this.output = output;
        this.voices = voices;
        this.music = music;
        this.clockFn = clockFn;
        this.effects = {...soundEffects, ...reel.film.effects};
        this.time = 0;
        this.playing = false;
        this.sound = true;
        this.anchor = null;
        this.scheduledTo = 0;
    }

    /**
     * Is the film waiting for its sound to start (the page to be clicked)?
     *
     * @type {boolean}
     */
    get waiting() {
        return this.playing && this.sound && !this.output.running;
    }

    /**
     * Play the film - the finished film restarts. Call it from a click, so that the browser lets the audio start.
     */
    play() {
        if (this.time >= this.reel.duration) {
            this.time = 0;
        }
        this.playing = true;
        this.anchor = null;
        if (this.sound) {
            this.output.start();
        }
    }

    /**
     * Pause the film
     */
    pause() {
        this.playing = false;
        this.restart();
    }

    /**
     * Move the film to a time
     *
     * @param {number} time - The film time, in seconds
     */
    seek(time) {
        this.time = Math.max(0, Math.min(this.reel.duration, time));
        this.restart();
    }

    /**
     * Turn the film's sound on or off. Call it from a click, so that the browser lets the audio start.
     *
     * @param {boolean} sound - If true, the sound is on
     */
    setSound(sound) {
        this.restart();
        this.sound = sound;
        if (sound && this.playing) {
            this.output.start();
        }
    }

    // Stop the sound and re-anchor the film's clock
    restart() {
        this.anchor = null;
        if (this.sound && this.output.context !== null) {
            this.voices.stop();
            this.output.stopEffects();
            this.music.stop();
        }
        this.output.duck(false);
    }

    /**
     * Advance the film to the clock's time, and schedule its sound
     */
    tick() {
        if (!this.playing || this.waiting) {
            return;
        }

        // Anchor the film's time to the clock - and start the sound from it
        const now = this.sound ? this.output.time : this.clockFn() / 1000;
        if (this.anchor === null) {
            this.anchor = {'film': this.time, now};
            // The music cue and the sustained sounds that are playing resume mid-way - a cue that starts within the
            // slack is scheduled below
            if (this.sound) {
                this.scheduledTo = this.time - startSlack;
                const cue = cinemaMusicAt(this.reel, this.time);
                if (cue !== null && cue.time <= this.scheduledTo) {
                    this.music.play(cue.cue, this.time - cue.time, now);
                }
                for (const sound of cinemaSounds(this.reel, -1, this.scheduledTo)) {
                    if (sound.duration !== null && sound.time + sound.duration > this.time) {
                        this.playSound(sound, now, this.time - sound.time);
                    }
                }
            }
        }
        this.time = this.anchor.film + now - this.anchor.now;
        if (this.time >= this.reel.duration) {
            this.time = this.reel.duration;
            this.playing = false;
            this.anchor = null;
        }

        // Schedule the sound that starts soon, and duck the music under the dialogue
        if (this.sound) {
            const horizon = this.time + lookahead;
            if (horizon > this.scheduledTo && this.anchor !== null) {
                const audioTime = (time) => this.anchor.now + time - this.anchor.film;
                for (const line of cinemaLines(this.reel, this.scheduledTo, horizon, this.variablesFn)) {
                    this.voices.say(line, audioTime(line.time));
                }
                for (const sound of cinemaSounds(this.reel, this.scheduledTo, horizon)) {
                    this.playSound(sound, audioTime(sound.time), 0);
                }
                for (const cue of cinemaMusic(this.reel, this.scheduledTo, horizon)) {
                    this.music.play(cue.cue, 0, audioTime(cue.time));
                }
                this.scheduledTo = horizon;
            }
            this.output.duck(dialogueAt(this.reel, this.time));
        }
    }

    // Play a sound cue, from a time into it - an unknown sound effect is ignored
    playSound(sound, when, offset) {
        const effect = this.effects[sound.sound] ?? null;
        if (effect !== null) {
            const {duration, volume, pan} = sound;
            this.output.playEffect(effect, when, {duration, volume, pan, offset});
        }
    }
}
