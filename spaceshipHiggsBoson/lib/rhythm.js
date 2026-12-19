// Licensed under the MIT License
// https://github.com/craigahobbs/craigahobbs.github.io/blob/main/LICENSE

/**
 * The rhythm of a music cue - its form's sections, its drums' hits, and its loudness, beat by beat - so that a movie's
 * pictures can move with its music: cut at a section, flash on a snare, or swell with the chorus.
 *
 * @module lib/rhythm
 */

import {songSteps, stepMs} from 'picosong/lib/steps.js';


/**
 * A music cue's rhythm
 *
 * @typedef {Object} Rhythm
 * @property {number} beatSeconds - A beat's length, in seconds
 * @property {number} barSeconds - A bar's length, in seconds
 * @property {number} duration - The cue's length, in seconds
 * @property {Object[]} sections - The form's sections, in order - each its "name", "level" (null for none), "bar" (the
 *     number of bars before it), "bars", "start" (seconds), and "duration" (seconds)
 * @property {Object} hits - Each drum's hit times, in seconds, in order, by drum ("kick", "snare", "hihat", "crash",
 *     "lowTom", ...)
 * @property {number[]} levels - Each beat's loudness, 0 to 1 - the volume of the notes and hits that begin in it, of the
 *     loudest beat's
 */


/**
 * A music cue's rhythm
 *
 * @param {Object} song - The cue's song model
 * @returns {module:lib/rhythm~Rhythm}
 */
export function rhythmNew(song) {
    const stepSeconds = stepMs(song) / 1000;
    const beatSeconds = stepSeconds * song.stepsPerBeat;
    const barSeconds = beatSeconds * song.beatsPerBar;

    // The form's sections
    const sections = [];
    let bar = 0;
    for (const entry of song.form) {
        const bars = song.sections[entry.section].chords.length;
        sections.push({
            'name': entry.section, 'level': entry.level ?? null, bar, bars, 'start': bar * barSeconds, 'duration': bars * barSeconds
        });
        bar += bars;
    }

    // The drums' hits, and the beats' loudness
    const hits = {};
    const levels = new Array(bar * song.beatsPerBar).fill(0);
    songSteps(song).forEach((events, ixStep) => {
        const ixBeat = Math.floor(ixStep / song.stepsPerBeat);
        for (const event of events) {
            levels[ixBeat] += event.volume;
            if (event.instrument === null) {
                const drum = event.sound[4].toLowerCase() + event.sound.slice(5);
                hits[drum] ??= [];
                hits[drum].push(ixStep * stepSeconds);
            }
        }
    });
    const loudest = Math.max(...levels);
    return {beatSeconds, barSeconds, 'duration': bar * barSeconds, sections, hits, 'levels': levels.map((level) => level / loudest)};
}


/**
 * A drum's pulse at a time - 1 at a hit, and fading (exponentially) until the next
 *
 * @param {module:lib/rhythm~Rhythm} rhythm - The rhythm
 * @param {string} drum - The drum (a drum without hits never pulses)
 * @param {number} time - The cue's time, in seconds
 * @param {number} decay - The pulse's time constant, in seconds
 * @returns {number}
 */
export function rhythmPulse(rhythm, drum, time, decay) {
    const times = rhythm.hits[drum] ?? [];

    // The last hit at or before the time - a binary search
    let low = 0;
    let high = times.length;
    while (low < high) {
        const middle = (low + high) >> 1;
        if (times[middle] <= time) {
            low = middle + 1;
        } else {
            high = middle;
        }
    }
    return low > 0 ? Math.exp(-(time - times[low - 1]) / decay) : 0;
}


/**
 * The music's loudness at a time, 0 to 1 - its beats' loudness, eased from the middle of each beat to the next
 *
 * @param {module:lib/rhythm~Rhythm} rhythm - The rhythm
 * @param {number} time - The cue's time, in seconds
 * @returns {number}
 */
export function rhythmLevel(rhythm, time) {
    const {levels} = rhythm;
    const position = Math.max(0, Math.min(levels.length - 1, time / rhythm.beatSeconds - 0.5));
    const ixBeat = Math.floor(position);
    const fraction = position - ixBeat;
    const next = levels[Math.min(levels.length - 1, ixBeat + 1)];
    return levels[ixBeat] + (next - levels[ixBeat]) * fraction * fraction * (3 - 2 * fraction);
}


/**
 * The section at a time
 *
 * @param {module:lib/rhythm~Rhythm} rhythm - The rhythm
 * @param {number} time - The cue's time, in seconds
 * @returns {Object} The section - see [Rhythm]{@link module:lib/rhythm~Rhythm}'s "sections"
 */
export function rhythmSection(rhythm, time) {
    const {sections} = rhythm;
    return sections.findLast((section) => section.start <= time) ?? sections[0];
}
