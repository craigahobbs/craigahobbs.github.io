// Licensed under the MIT License
// https://github.com/craigahobbs/craigahobbs.github.io/blob/main/LICENSE

/**
 * The movie interface - what a movie gives the player ([module:lib/app]{@link module:lib/app}) - and its checks.
 *
 * A movie is a module that exports a movie object: its film's reel (the film model, in the
 * [cinema model]{@link module:lib/cinema}), its score, its sets (the scene of each frame), and what its pages show -
 * its sets' names, its actors' billing, and its speakers' roles. A page plays it with the player:
 *
 * ```javascript
 * import {App} from './lib/app.js';
 * import {movie} from './movie.js';
 * new App(window, movie).main();
 * ```
 *
 * @module lib/movie
 */

import {addUnique} from './cinema.js';
import {soundEffects} from './audio.js';


/**
 * A movie
 *
 * @typedef {Object} Movie
 * @property {string} name - The movie's name - its pages' playback state's key in the session storage
 * @property {module:lib/cinema~Reel} reel - The film's reel - [cinemaReel]{@link module:lib/cinema.cinemaReel} of its
 *     film model. The film's title is the page's.
 * @property {Object} score - The score's music cues' song models (picosong), by cue name
 * @property {function} sceneFn - The 3D scene of a frame - sceneFn(frame, level), where the level is the detail level
 *     (an index of [qualityLevels]{@link module:lib/models.qualityLevels})
 * @property {Object} setNames - The sets' names, by set (the storyboard's and the cast page's)
 * @property {Object} billing - The actors' billing, by actor (the cast page's) - each its screen "name", its "role", and
 *     its "portraitFn" (a function that returns its portrait's scene)
 * @property {Object} roles - The speakers' roles, by speaker (the cast page's)
 * @property {?function} variablesFn - The film's variables - variablesFn(frame), the values of its titles' and its
 *     dialogue's "{name}" placeholders - or null for none
 * @property {?function} telemetryFn - The heads-up display's telemetry text - telemetryFn(frame) - or null for none
 * @property {?function} aboutFn - The about page's element model - aboutFn(stills, width) - or null for no about page
 * @property {?Object} viewer - The viewer page - its subject in 3D - or null for none: its overlay's "label", its
 *     "sceneFn(view, level)" (the view's "yaw", "pitch", "zoom", "spin", "time", "drive", and "labels"), and its
 *     "hudFn(ctx, drive, width, bottom, status)", which draws its heads-up display
 */


// The scenes' cues, by type, and their nouns
const cueNouns = {'dialogue': 'line', 'titles': 'title', 'sounds': 'sound cue', 'music': 'music cue'};


/**
 * A movie's errors - what the player can't play or show: a set without a name, an actor without billing, a speaker
 * without a voice or a role, a sound cue whose sound effect isn't the film's or a stock one, and a music cue that isn't
 * in the score - and a cue (dialogue, a title, a sound, or music) that begins after its scene ends. Unused score cues
 * and film sound effects are errors too.
 *
 * @param {module:lib/movie~Movie} movie - The movie
 * @returns {string[]} The errors - none if the movie is good
 */
export function movieErrors(movie) {
    const {film} = movie.reel;
    const effects = {...soundEffects, ...film.effects};
    const voices = film.voices ?? {};
    const errors = [];
    const cues = new Set();
    const sounds = new Set();
    film.scenes.forEach((scene, ixScene) => {
        const where = `Scene "${scene.name}"`;
        const {duration} = movie.reel.scenes[ixScene];
        for (const shot of scene.shots) {
            if (!(shot.set in movie.setNames)) {
                addUnique(errors, `${where}: the set "${shot.set}" has no name`);
            }
        }
        for (const actor of scene.cast ?? []) {
            if (!(actor.name in movie.billing)) {
                addUnique(errors, `${where}: the actor "${actor.name}" has no billing`);
            }
        }
        for (const line of scene.dialogue ?? []) {
            if (!(line.speaker in voices)) {
                addUnique(errors, `${where}: the speaker "${line.speaker}" has no voice`);
            }
            if (!(line.speaker in movie.roles)) {
                addUnique(errors, `${where}: the speaker "${line.speaker}" has no role`);
            }
        }
        for (const cue of scene.sounds ?? []) {
            sounds.add(cue.sound);
            if (!(cue.sound in effects)) {
                addUnique(errors, `${where}: the sound effect "${cue.sound}" is unknown`);
            }
        }
        for (const cue of scene.music ?? []) {
            cues.add(cue.cue);
            if (!(cue.cue in movie.score)) {
                addUnique(errors, `${where}: the music cue "${cue.cue}" isn't in the score`);
            }
        }
        for (const [type, noun] of Object.entries(cueNouns)) {
            for (const cue of scene[type] ?? []) {
                if (cue.at >= duration) {
                    errors.push(`${where}: the ${noun} at ${cue.at} s begins after the scene ends (${duration} s)`);
                }
            }
        }
    });
    for (const cue of Object.keys(movie.score)) {
        if (!cues.has(cue)) {
            errors.push(`The score's cue "${cue}" isn't used`);
        }
    }
    for (const effect of Object.keys(film.effects ?? {})) {
        if (!sounds.has(effect)) {
            errors.push(`The film's sound effect "${effect}" isn't used`);
        }
    }
    return errors;
}
