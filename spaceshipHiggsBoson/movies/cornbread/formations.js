// Licensed under the MIT License
// https://github.com/craigahobbs/craigahobbs.github.io/blob/main/LICENSE

/**
 * The Space Cadets' formations - the patterns their saucers fly, and each scene's timeline of them, on the music's bars.
 *
 * A pattern places each saucer about the cadets' lead (their actor), about the flagship, or about a point in the world
 * (the table, or a sortie around the scenery and back). The saucers blend from one pattern to the next over a bar or
 * more - eased in and out (a smootherstep, so that neither their speeds nor their accelerations jump), swooping over
 * or under the flagship and each other as they go - and may peel off one after another. Each saucer faces the cadets'
 * way, or the flagship's (or at the table, the table), so that none turns about as it blends, and leans into its turns.
 * When the cadets cheer, they hop on the snare.
 *
 * @module movies/cornbread/formations
 */

import {facingMatrix, matApply, matScale, vecAdd, vecCross, vecDot, vecLength, vecNormalize, vecScale, vecSub} from '../../lib/math3d.js';
import {gravyBiscuits, saucerColors, tableSettings} from './models.js';
import {rhythmPulse} from '../../lib/rhythm.js';
import {smoothstep} from '../../lib/surfaces.js';


/**
 * A saucer's place
 *
 * @typedef {Object} SaucerPlace
 * @property {number[]} position - Its position
 * @property {number[]} facing - The direction it faces
 * @property {number[]} lean - Its lean - the direction its top tips toward, by the angle (radians)
 */


/**
 * An orientation matrix - facing a direction, leaning, and scaled
 *
 * @param {number[]} facing - The direction it faces
 * @param {number[]} lean - The direction its top tips toward, by the angle (radians)
 * @param {number} scale - The scale
 * @returns {number[]}
 */
export function orientationMatrix(facing, lean, scale) {
    const up = vecNormalize(vecAdd([0, 1, 0], lean));
    const side = vecNormalize(vecCross(facing, up));
    const forward = vecCross(up, side);
    return matScale([forward[0], up[0], side[0], forward[1], up[1], side[1], forward[2], up[2], side[2]], scale);
}


/**
 * The lean into a turn - toward the turn's inside, level, by an angle that grows with the turn's sideways acceleration,
 * up to a limit
 *
 * @param {number[]} acceleration - The acceleration
 * @param {number[]} facing - The direction it faces
 * @returns {number[]} The lean - the direction its top tips toward, by the angle (radians)
 */
export function bankLean(acceleration, facing) {
    const sideways = vecSub(acceleration, vecScale(facing, vecDot(acceleration, facing)));
    const level = [sideways[0], 0, sideways[2]];
    return vecScale(level, Math.min(1 / bankGravity, bankLimit / Math.max(vecLength(level), 1e-9)));
}


// The sideways acceleration that leans by a radian, and the most a lean leans
const bankGravity = 12;
const bankLimit = 0.6;


/**
 * The formations' timelines, by scene - each its keys, in order: the "bar" it begins on, its "pattern", the bars it
 * "blend"s from the pattern before it over (1 by default), the seconds each saucer's blend "stagger"s after the one
 * before it (0 by default), the heights each saucer "swoop"s to as it blends (up, each higher than the one before, by
 * default - a blend's swoops are chosen to keep the saucers clear of each other, the flagship, the table, and the camera),
 * and the pattern's arguments. A pattern on a path about an anchor (an orbit, crossing rings, a rose, or a figure eight)
 * is about a point in the world (its "center"), or about the flagship (at its "offset").
 *
 * @type {Object}
 */
export const formationTimelines = {
    'transmission': [
        {'bar': 0, 'pattern': 'vee'},
        {'bar': 12, 'pattern': 'orbit', 'radius': 22, 'length': 40, 'bars': 8, 'rise': 2, 'blend': 2},
        {'bar': 16, 'pattern': 'crossing', 'radius': 16, 'bars': 4, 'blend': 1.5},
        {'bar': 20, 'pattern': 'abreast', 'blend': 1.5},
        {'bar': 22, 'pattern': 'orbit', 'offset': [35, 14, -30], 'radius': 8, 'bars': 1.5, 'blend': 1.5, 'stagger': 0.25},
        {'bar': 25, 'pattern': 'echelon', 'side': 1, 'blend': 2, 'stagger': 0.25, 'swoop': [-4.5, 9.7, 11.9, 14.1, 16.3, 18.5]},
        {'bar': 28, 'pattern': 'scissors'},
        {'bar': 30.5, 'pattern': 'rose', 'radius': 18, 'bars': 6, 'height': 6, 'blend': 1.5},
        {'bar': 34, 'pattern': 'vee', 'blend': 1.5},
        {'bar': 40, 'pattern': 'orbit', 'radius': 22, 'bars': 6, 'blend': 2, 'swoop': [6, 9.7, 11.9, 14.1, 16.3, 18.5]},
        {'bar': 44, 'pattern': 'figureEight', 'offset': [-12, 3, 0], 'blend': 2},
        {'bar': 48, 'pattern': 'abreast', 'swoop': [6, 9.7, 11.9, 14.1, 16.3, 18.5]},
        {'bar': 52, 'pattern': 'crossing', 'radius': 20, 'bars': 3, 'tilt': 35, 'blend': 1.5},
        {'bar': 56, 'pattern': 'corkscrew', 'swoop': [7.5, 15, 11.9, 12, 16.3, 18.5]},
        {'bar': 60, 'pattern': 'orbit', 'radius': 9, 'bars': 1, 'blend': 1.5},
        {'bar': 64, 'pattern': 'vee', 'blend': 2, 'swoop': [7.5, 9.7, 11.9, 14.1, 15, 18.5]},
        {'bar': 68, 'pattern': 'ladder', 'blend': 2},
        {'bar': 72, 'pattern': 'crossing', 'radius': 14, 'bars': 4, 'blend': 2},
        {'bar': 76, 'pattern': 'braid', 'swoop': [4.5, 9.7, 11.9, 14.1, 16.3, 18.5]},
        {'bar': 80, 'pattern': 'loops', 'swoop': [7.5, 7.5, 11.9, 14.1, 16.3, 18.5]},
        {'bar': 84, 'pattern': 'orbit', 'offset': [-40, 18, 35], 'radius': 10, 'bars': 2, 'blend': 1.5, 'stagger': 0.3,
            'swoop': [7.5, 9.7, 11.9, 22.5, 16.3, 18.5]},
        {'bar': 86.5, 'pattern': 'abreast', 'spacing': 7, 'blend': 1.5, 'stagger': 0.3, 'swoop': [6, 9.7, 11.9, 14.1, 16.3, 18.5]},
        {'bar': 89, 'pattern': 'vee'}
    ],
    'cranberry': [
        {'bar': 0, 'pattern': 'vee'},
        {'bar': 6, 'pattern': 'echelon', 'side': -1, 'blend': 2},
        {'bar': 10, 'pattern': 'column', 'sway': 2},
        {'bar': 14, 'pattern': 'crossing', 'radius': 14, 'bars': 4, 'blend': 2, 'swoop': [9, 9.7, 11.9, 14.1, 16.3, 18.5]},
        {'bar': 18, 'pattern': 'vee', 'blend': 1.5},
        {'bar': 20, 'pattern': 'orbit', 'radius': 13, 'bars': 4},
        {'bar': 24, 'pattern': 'rose', 'radius': 16, 'bars': 8, 'height': 6, 'blend': 2},
        {'bar': 28, 'pattern': 'vee', 'blend': 1.5},
        {'bar': 32, 'pattern': 'corkscrew', 'swoop': [7.5, 9.7, 11.9, 14.1, 18, 18.5]},
        {'bar': 36, 'pattern': 'orbit', 'offset': [30, 12, -40], 'radius': 9, 'bars': 1.5, 'blend': 1.5, 'stagger': 0.3,
            'swoop': [6, 9.7, 11.9, 14.1, 16.3, 18.5]},
        {'bar': 39, 'pattern': 'vee', 'blend': 1.5, 'stagger': 0.3},
        {'bar': 44, 'pattern': 'figureEight', 'offset': [-12, 3, 0], 'blend': 2},
        {'bar': 49, 'pattern': 'echelon', 'side': -1, 'blend': 2, 'swoop': [7.5, 9.7, 11.9, 14.1, 12, 18.5]},
        {'bar': 56, 'pattern': 'loops', 'swoop': [7.5, 9.7, 9, 12, 16.3, 18.5]},
        {'bar': 60, 'pattern': 'diamond', 'swoop': [1.5, 9.7, 11.9, 14.1, 1.5, 18.5]},
        {'bar': 64, 'pattern': 'crossing', 'radius': 18, 'bars': 4, 'blend': 1.5},
        {'bar': 68, 'pattern': 'orbit', 'offset': [-30, 15, 40], 'radius': 10, 'bars': 2, 'blend': 1.5, 'stagger': 0.3},
        {'bar': 70.5, 'pattern': 'vee', 'blend': 1.5, 'stagger': 0.3, 'swoop': [3, 9.7, 11.9, 14.1, 16.3, 18.5]}
    ],
    'gravy': [
        {'bar': 0, 'pattern': 'column', 'sway': 2.5},
        {'bar': 6.5, 'pattern': 'vee'},
        {'bar': 12, 'pattern': 'crossing', 'offset': [-4, 6, 0], 'radius': 13, 'bars': 3, 'blend': 2},
        {'bar': 16, 'pattern': 'corkscrew', 'blend': 1.5, 'swoop': [12, 9.7, 11.9, 14.1, 15, 18.5]},
        {'bar': 20, 'pattern': 'rose', 'radius': 14, 'bars': 6, 'height': 6, 'blend': 2, 'swoop': [7.5, 9.7, 11.9, 14.1, 18, 18.5]},
        {'bar': 24, 'pattern': 'orbit', 'radius': 13, 'bars': 4, 'blend': 1.5},
        {'bar': 32, 'pattern': 'braid', 'swoop': [7.5, 9.7, 13.5, 14.1, 18, 18.5]},
        {'bar': 36, 'pattern': 'abreast', 'swoop': [12, 9.7, 9, 14.1, 15, 18.5]},
        {'bar': 40, 'pattern': 'vee'},
        {'bar': 44, 'pattern': 'orbit', 'radius': 9, 'bars': 1, 'blend': 1.5},
        {'bar': 46, 'pattern': 'orbit', 'center': [0, 120, -390], 'radius': 60, 'bars': 4, 'blend': 2, 'stagger': 0.15},
        {'bar': 56, 'pattern': 'loops', 'blend': 6, 'stagger': 0.2, 'swoop': [7.5, 10.5, 11.9, 14.1, 16.3, 18.5]},
        {'bar': 62, 'pattern': 'crossing', 'offset': [0, 5, 0], 'radius': 18, 'bars': 2, 'blend': 1.5},
        {'bar': 66, 'pattern': 'orbit', 'center': gravyBiscuits[0].center, 'radius': 22, 'bars': 2, 'blend': 1.5, 'stagger': 0.1},
        {'bar': 69, 'pattern': 'orbit', 'radius': 13, 'bars': 4, 'blend': 2.5},
        {'bar': 72, 'pattern': 'column', 'sway': 2.5},
        {'bar': 76, 'pattern': 'rose', 'radius': 15, 'bars': 4, 'height': 6, 'blend': 2},
        {'bar': 80, 'pattern': 'pack'},
        {'bar': 88, 'pattern': 'abreast'},
        {'bar': 96, 'pattern': 'burst'}
    ],
    'cornbread': [
        {'bar': 0, 'pattern': 'vee'},
        {'bar': 6, 'pattern': 'column', 'sway': 3, 'lead': 'cadets'},
        {'bar': 10, 'pattern': 'orbit', 'center': [0, 9, 0], 'radius': 24, 'bars': 4, 'blend': 2, 'stagger': 0.4,
            'swoop': [9, 9.7, 11.9, 14.1, 19.5, 18.5]},
        {'bar': 14, 'pattern': 'orbit', 'center': [0, 6, 0], 'radius': 13, 'bars': 2, 'turn': -1, 'blend': 2},
        {'bar': 16, 'pattern': 'crossing', 'center': [0, 9, 0], 'radius': 18, 'bars': 4, 'blend': 2},
        {'bar': 20, 'pattern': 'rose', 'center': [0, 6, 0], 'radius': 18, 'bars': 8, 'blend': 2},
        {'bar': 24, 'pattern': 'seats', 'blend': 2, 'stagger': 1, 'swoop': [6, 9.7, 11.9, 14.1, 16.3, 18.5]},
        {'bar': 30, 'pattern': 'orbit', 'center': [0, 10, 0], 'radius': 20, 'bars': 4, 'blend': 2, 'stagger': 0.6,
            'swoop': [7.5, 6, 11.9, 14.1, 16.3, 18.5]},
        {'bar': 34, 'pattern': 'figureEight', 'center': [0, 9, 0], 'length': 26, 'width': 14, 'bars': 4, 'blend': 2},
        {'bar': 37.5, 'pattern': 'vee', 'blend': 2},
        {'bar': 42, 'pattern': 'orbit', 'radius': 13, 'bars': 4},
        {'bar': 44, 'pattern': 'corkscrew', 'swoop': [7.5, 9.7, 11.9, 14.1, 18, 18.5]},
        {'bar': 46, 'pattern': 'abreast', 'swoop': [7.5, 12, 11.9, 14.1, 16.3, 18.5]},
        {'bar': 143 / 3, 'pattern': 'orbit', 'center': [0, 7, 0], 'radius': 12, 'bars': 1.5, 'blend': 4 / 3, 'stagger': 0.6,
            'swoop': [7.5, 9, 11.9, 14.1, 16.3, 18.5]},
        {'bar': 51, 'pattern': 'crossing', 'center': [0, 9, 0], 'radius': 22, 'bars': 3, 'tilt': 30, 'blend': 2},
        {'bar': 56, 'pattern': 'rose', 'center': [0, 7, 0], 'radius': 13, 'bars': 4, 'blend': 1.5,
            'swoop': [7.5, 9.7, 11.9, 14.1, 13.5, 18.5]},
        {'bar': 60, 'pattern': 'orbit', 'center': [0, 12, 0], 'radius': 26, 'bars': 4, 'blend': 2},
        {'bar': 64, 'pattern': 'crossing', 'center': [0, 8, 0], 'radius': 15, 'bars': 2, 'blend': 1.5},
        {'bar': 68, 'pattern': 'orbit', 'center': [0, 9, 0], 'radius': 20, 'bars': 4, 'blend': 2}
    ],
    'fanfare': [
        {'bar': 0, 'pattern': 'orbit', 'center': [0, 9, 0], 'radius': 20, 'bars': 4, 'phase': 0.75},
        {'bar': 8, 'pattern': 'orbit', 'center': [0, 16, 0], 'radius': 34, 'bars': 6, 'blend': 2, 'swoop': [7.5, 9, 11.9, 13.5, 16.3, 22.5]}
    ]
};


/**
 * The saucers' places on a formations' timeline
 *
 * @param {Object[]} timeline - The timeline - see
 *     [formationTimelines]{@link module:movies/cornbread/formations.formationTimelines}
 * @param {Object} actors - The frame's actors - the "cadets", the "flagship", and the "table" (for the "seats" pattern)
 * @param {module:lib/rhythm~Rhythm} rhythm - The music's rhythm
 * @param {number} time - The scene time, in seconds
 * @returns {module:movies/cornbread/formations~SaucerPlace[]} Each saucer's place
 */
export function formationPlaces(timeline, actors, rhythm, time) {
    const ixKey = Math.max(0, timeline.findLastIndex((key) => key.bar * rhythm.barSeconds <= time));

    // Cheering, they hop on the snare - up and down, from rest to rest
    let hop = 0;
    if ('cheer' in actors.cadets.beats) {
        const pulse = rhythmPulse(rhythm, 'snare', time, 1);
        hop = 0.9 * Math.sin(Math.PI * Math.min(1, -Math.log(Math.max(pulse, 1e-12)) / 0.4)) ** 2;
    }
    return saucerColors.map((color, ixSaucer) => {
        const place = keyPlace({timeline, actors, rhythm, time}, ixKey, ixSaucer);
        return {...place, 'position': vecAdd(place.position, [0, hop * (ixSaucer % 2 ? 1 : 0.6), 0])};
    });
}


// A saucer's place at a timeline's key - blended from its place at the key before, while it blends
function keyPlace(context, ixKey, ixSaucer) {
    const {timeline, rhythm, time} = context;
    const key = timeline[ixKey];
    const start = key.bar * rhythm.barSeconds;
    const place = patterns[key.pattern]({...context, key, 'since': time - start}, ixSaucer);
    const blendStart = start + (key.stagger ?? 0) * ixSaucer;
    const blend = ixKey > 0 ? smootherstep((time - blendStart) / ((key.blend ?? 1) * rhythm.barSeconds)) : 1;
    if (blend >= 1) {
        return place;
    }
    const before = keyPlace(context, ixKey - 1, ixSaucer);
    const mix = (vecA, vecB) => vecAdd(vecScale(vecA, 1 - blend), vecScale(vecB, blend));

    // It swoops as it goes, each saucer to its own height (the key's "swoop", or up, each higher than the one before), so
    // that its way from one pattern to the next passes over or under the flagship and the other saucers
    const rise = Math.sin(Math.PI * blend);
    const swoop = (key.swoop?.[ixSaucer] ?? 7.5 + 2.2 * ixSaucer) * rise * (2 - rise);
    return {
        'position': vecAdd(mix(before.position, place.position), [0, swoop, 0]),
        'facing': vecNormalize(mix(before.facing, place.facing)),
        'lean': mix(before.lean, place.lean)
    };
}


// A blend's weight at its progress - a smootherstep, so that a saucer's speed and its acceleration change smoothly
function smootherstep(progress) {
    const fraction = Math.max(0, Math.min(1, progress));
    return fraction ** 3 * (fraction * (6 * fraction - 15) + 10);
}


// A place about an actor - an offset and a lean in its coordinates (its front +x, its top +y, and its side +z) - and
// leaning into the actor's turns
function about(actor, offset, lean) {
    const matrix = facingMatrix(actor.facing);
    return {
        'position': vecAdd(actor.position, matApply(matrix, offset)),
        'facing': actor.facing,
        'lean': vecAdd(matApply(matrix, lean), bankLean(actor.acceleration, actor.facing))
    };
}


// A pattern on a path about its anchor - its path is a function of the pattern's context and a saucer's index that
// returns the saucer's offset from the anchor at the context's time. About a point in the world (the key's "center"),
// a saucer faces the cadets' way; about the flagship (at the key's "offset"), it faces the flagship's way. They lean
// into their turns.
function anchoredPattern(pathFn) {
    return (context, ixSaucer) => {
        const {actors, key, time} = context;
        const [before, now, after] = [time - 0.05, time, time + 0.05].map((pathTime) => pathFn({...context, 'time': pathTime}, ixSaucer));
        const acceleration = vecScale(vecAdd(vecSub(before, now), vecSub(after, now)), 400);
        if ('center' in key) {
            const {facing} = actors.cadets;
            return {'position': vecAdd(key.center, now), facing, 'lean': bankLean(acceleration, facing)};
        }
        const {flagship} = actors;
        const flagshipAcceleration = vecAdd(flagship.acceleration, matApply(facingMatrix(flagship.facing), acceleration));
        return about({...flagship, 'acceleration': flagshipAcceleration}, vecAdd(key.offset ?? [0, 0, 0], now), [0, 0, 0]);
    };
}


// A saucer's formation numbers - its side (1 or -1), its rank (1 to 3, out from the lead), and its bob
function saucerNumbers(time, ixSaucer) {
    return {'side': ixSaucer % 2 ? -1 : 1, 'rank': Math.floor(ixSaucer / 2) + 1, 'bob': Math.sin(1.7 * time + ixSaucer)};
}


// A saucer's idle wobble - a lean, a little this way and that
function wobble(time, ixSaucer) {
    return [0.05 * Math.sin(1.1 * time + ixSaucer), 0, 0.05 * Math.cos(0.9 * time + 2 * ixSaucer)];
}


// A pattern's turning angle - a turn every so many bars, each saucer a sixth of a turn after the one before
function turning(context, bars, ixSaucer) {
    return 2 * Math.PI * context.time / (bars * context.rhythm.barSeconds) + ixSaucer * Math.PI / 3;
}


// The patterns, by name - each a function of the pattern's context and a saucer's index that returns its place
const patterns = {
    // A V behind the cadets' lead
    'vee': ({actors, time}, ixSaucer) => {
        const {side, rank, bob} = saucerNumbers(time, ixSaucer);
        return about(actors.cadets, [-4.5 * rank, 0.5 * bob - 0.6 * rank, side * 4 * rank], wobble(time, ixSaucer));
    },

    // A diagonal line, stepping back and out to one side of the cadets' lead
    'echelon': ({actors, time, key}, ixSaucer) => {
        const {bob} = saucerNumbers(time, ixSaucer);
        const step = ixSaucer + 1;
        return about(actors.cadets, [-3.5 * step, 0.4 * bob - 0.5 * step, key.side * 3.5 * step], wobble(time, ixSaucer));
    },

    // A diamond - ahead, behind, and four around between - turning about the cadets' lead's way
    'diamond': (context, ixSaucer) => {
        const angle = turning(context, 8, 0) + ixSaucer * Math.PI / 2;
        const ring = [0, 4.5 * Math.cos(angle), 4.5 * Math.sin(angle)];
        const around = vecAdd([-8, 0, 0], ring);
        const offset = [[-3, 0, 0], [-13, 0, 0], around, around, around, around][ixSaucer];
        return about(context.actors.cadets, offset, vecScale(ring, ixSaucer > 1 ? -0.06 : 0));
    },

    // Single file behind the flagship (or the cadets' lead), swaying side to side, each a little after the one before
    'column': (context, ixSaucer) => {
        const {actors, time, key} = context;
        const {bob} = saucerNumbers(time, ixSaucer);
        const sway = Math.sin(turning(context, 2, 0) - 0.7 * ixSaucer);
        return about(actors[key.lead ?? 'flagship'], [-9 - 4.5 * ixSaucer, 0.4 * bob, key.sway * sway], [0, 0, -0.1 * key.sway * sway]);
    },

    // Two columns behind the flagship, weaving around each other
    'braid': (context, ixSaucer) => {
        const {side, rank} = saucerNumbers(context.time, ixSaucer);
        const angle = turning(context, 2, 0) - 0.8 * rank;
        return about(context.actors.flagship, [-2 - 6 * rank, 1.3 * side * Math.cos(angle), 7 * side * Math.sin(angle)],
            [0, 0, -0.35 * side * Math.sin(angle)]);
    },

    // A line abreast of the flagship - three on each side, so far apart
    'abreast': ({actors, time, key}, ixSaucer) => {
        const {side, rank, bob} = saucerNumbers(time, ixSaucer);
        return about(actors.flagship, [-1.2 - 0.6 * rank, 0.4 * bob, side * (5 + (key.spacing ?? 4) * rank)], wobble(time, ixSaucer));
    },

    // A ring about the anchor - turning once in so many "bars" (its "turn" is 1, or -1 the other way, from its "phase",
    // in turns), so wide ("radius", and "length" along the anchor's x), and rising and falling ("rise")
    'orbit': anchoredPattern((context, ixSaucer) => {
        const {key} = context;
        const angle = (key.turn ?? 1) * turning(context, key.bars, ixSaucer) + 2 * Math.PI * (key.phase ?? 0);
        const offsetY = (key.rise ?? 1.2) * Math.sin(2 * angle + ixSaucer);
        return [(key.length ?? key.radius) * Math.cos(angle), offsetY, -key.radius * Math.sin(angle)];
    }),

    // Crossing rings - three saucers one way about a ring tilted one way, and three the other way about a ring tilted
    // the other way ("tilt", in degrees), so that they cross over and under each other where the rings cross
    'crossing': anchoredPattern((context, ixSaucer) => {
        const {key} = context;
        const {side, rank} = saucerNumbers(context.time, ixSaucer);
        const angle = side * turning(context, key.bars, 2 * rank) + (1 - side) * Math.PI / 6;
        const tilt = side * (key.tilt ?? 25) * Math.PI / 180;
        const across = -key.radius * Math.sin(angle);
        return [key.radius * Math.cos(angle), -across * Math.sin(tilt), across * Math.cos(tilt)];
    }),

    // A rose - three petals through the anchor, traced once in so many "bars", so wide ("radius"), each saucer a little
    // after the one before and higher (from "height"), so that they cross over each other above the anchor
    'rose': anchoredPattern((context, ixSaucer) => {
        const {key} = context;
        const angle = turning(context, 2 * key.bars, 0) + ixSaucer * Math.PI / 9;
        const radius = key.radius * Math.cos(3 * angle);
        return [radius * Math.cos(angle), (key.height ?? 0) + 1.6 * ixSaucer, -radius * Math.sin(angle)];
    }),

    // A figure eight about the anchor, so long ("length") and wide ("width"), traced once in so many "bars", crossing
    // at its middle - each saucer at its own height there - and rising and falling
    'figureEight': anchoredPattern((context, ixSaucer) => {
        const {key} = context;
        const angle = turning(context, key.bars ?? 8, ixSaucer);
        const offsetY = 3 * Math.cos(2 * angle) + 1.6 * (ixSaucer - 2.5);
        return [(key.length ?? 30) * Math.sin(angle), offsetY, (key.width ?? 20) * Math.sin(2 * angle)];
    }),

    // Scissors - two lines of three swing out wide to their sides, and cross behind the flagship, one over the other
    'scissors': (context, ixSaucer) => {
        const {side, rank} = saucerNumbers(context.time, ixSaucer);
        const angle = turning(context, 4, 0);
        const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
        return about(context.actors.flagship, [-10 - 5 * rank, 2.5 * side * sin, 26 * side * cos], [0, 0, -0.3 * side * cos]);
    },

    // A ladder - a tower behind the flagship, swaying
    'ladder': (context, ixSaucer) => {
        const sway = Math.sin(turning(context, 4, 0) - 0.5 * ixSaucer);
        return about(context.actors.flagship, [-14, -5 + 4 * ixSaucer, 4 * sway], [0, 0, -0.15 * sway]);
    },

    // A helix in the flagship's wake, turning about it
    'corkscrew': (context, ixSaucer) => {
        const angle = turning(context, 2, ixSaucer);
        const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
        return about(context.actors.flagship, [-9 - 2.2 * ixSaucer, 6 * cos, 6 * sin], [0, 0, -0.35 * sin]);
    },

    // Loops over and under the flagship, on both its sides
    'loops': (context, ixSaucer) => {
        const {side, rank} = saucerNumbers(context.time, ixSaucer);
        const angle = turning(context, 2, ixSaucer);
        const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
        return about(context.actors.flagship, [11 * cos - 3, 7 * sin, side * (2.5 + rank)], [-0.3 * cos, 0, 0]);
    },

    // A racing pack about the cadets' lead, jostling
    'pack': ({actors, time}, ixSaucer) => {
        const {side, rank, bob} = saucerNumbers(time, ixSaucer);
        const jostle = Math.sin(1.3 * time + ixSaucer);
        return about(actors.cadets, [-5.5 * rank + 0.8 * Math.sin(0.9 * time + 2 * ixSaucer), 0.6 * bob, side * (3 + 1.5 * jostle)],
            [0, 0, -0.25 * side * jostle]);
    },

    // A bomb burst - from abreast of the flagship, up and out
    'burst': ({actors, time, since}, ixSaucer) => {
        const {side, rank, bob} = saucerNumbers(time, ixSaucer);
        const offset = [-1.2 - 0.6 * rank + 16 * since, 0.4 * bob + (3 + 3 * rank) * since, side * (5 + 4 * rank) * (1 + 0.6 * since)];
        return about(actors.flagship, offset, [0, 0, 0.4 * side * smoothstep(0, 1, since)]);
    },

    // At the dinner table - each at its seat, facing the table
    'seats': ({actors, time}, ixSaucer) => {
        const seat = tableSettings.seats[ixSaucer];
        const position = vecAdd(actors.table.position, vecAdd(seat, [0, 0.5 + 0.12 * Math.sin(1.3 * time + ixSaucer), 0]));
        return {position, 'facing': [0, 0, -Math.sign(seat[2])], 'lean': wobble(time, ixSaucer)};
    }
};

