// Licensed under the MIT License
// https://github.com/craigahobbs/craigahobbs.github.io/blob/main/LICENSE

/**
 * The Cornbread movie's sets - each frame's scene, its set dressed and its cast placed, and moving with the music: the
 * neon grid scrolls with the tempo, the broadcast's rings ring out on the beat, the glows swell with the chorus, and
 * the fireworks burst on the cymbals. Each scene's music cue has the scene's name, and begins with it, so a frame's
 * scene time is its cue's time.
 *
 * @module movies/cornbread/sets
 */

import {bankLean, formationPlaces, formationTimelines, orientationMatrix} from './formations.js';
import {
    cornbreadGradients, cornbreadMeshes, cornbreadSurface, flagshipDish, flagshipPoints, gravyBiscuits, gridCell, mountains, pyramidApex,
    randomNew, saucerColors, sunPhases, tableSettings
} from './models.js';
import {
    facingMatrix, matApply, matMul, matRotX, matRotY, matScale, vecAdd, vecLength, vecNormalize, vecScale, vecSub
} from '../../lib/math3d.js';
import {qualityLevels, sceneAddStarfield} from '../../lib/models.js';
import {rhythmLevel, rhythmNew, rhythmPulse, rhythmSection} from '../../lib/rhythm.js';
import {sceneAddGlow, sceneAddMesh, sceneAddPath, sceneAddPoint, sceneNew, sceneSetSky} from '../../lib/scene.js';
import {score} from './score.js';
import {smoothstep} from '../../lib/surfaces.js';


/**
 * The score's cues' rhythms, by cue (and scene) name
 *
 * @type {Object}
 */
export const rhythms = Object.fromEntries(Object.entries(score).map(([name, song]) => [name, rhythmNew(song)]));


/**
 * The sets' names
 *
 * @type {Object}
 */
export const cornbreadSetNames = {
    'deepSpace': 'Deep space, on the Space Patrol\'s beat',
    'synthwave': 'The neon grid',
    'nebula': 'The Cranberry Jam Nebula',
    'gravy': 'The gravy planet',
    'feast': 'The dinner table'
};


/**
 * The scene of a frame
 *
 * @param {module:lib/cinema~Frame} frame - The frame
 * @param {number} level - The detail level
 * @returns {module:lib/scene~Scene}
 */
export function cornbreadScene(frame, level) {
    const set = {
        frame,
        'quality': qualityLevels[level],
        'meshes': cornbreadMeshes(level),
        'rhythm': rhythms[frame.scene],
        'time': frame.sceneTime
    };
    return setFns[frame.set](set);
}


// The sets' scene functions, by set name
const setFns = {
    'deepSpace': deepSpaceSet,
    'synthwave': synthwaveSet,
    'nebula': nebulaSet,
    'gravy': gravySet,
    'feast': feastSet
};


//
// The cast
//


// The identity matrix
const identity = [1, 0, 0, 0, 1, 0, 0, 0, 1];


// An actor's model matrix - turned to face its facing, and scaled
function actorMatrix(actor) {
    return matScale(facingMatrix(actor.facing), actor.scale);
}


// A point on a circle - its center, the directions of its axes, its radius, and the angle from its first axis
function circlePoint(center, axisA, axisB, radius, angle) {
    return vecAdd(center, vecAdd(vecScale(axisA, radius * Math.cos(angle)), vecScale(axisB, radius * Math.sin(angle))));
}


// Add a planet to a scene - its globe, turned, and covered by its surface
function addPlanet(set, scene, planet, angle, surfaceName) {
    sceneAddMesh(scene, set.meshes.globe, matScale(matRotY(angle), planet.radius), planet.center, cornbreadSurface(surfaceName));
}


// The saucers' glows' gradients - each its color's
const saucerGradients = saucerColors.map((color) => [[0, [255, 255, 255], 0.9], [0.3, color, 0.6], [1, color, 0]]);


/**
 * The flagship's pose - swaying to the rhythm in its path, like a waltz, and leaning into its turns
 *
 * @param {Object} rhythm - The scene's music's rhythm
 * @param {number} time - The scene time, in seconds
 * @param {Object} actor - The flagship's actor
 * @returns {Object} Its "position", and its "matrix" (oriented and scaled)
 */
export function flagshipPose(rhythm, time, actor) {
    // The sway, like a waltz - side to side over every two bars, leaning into it, and down on each bar's downbeat and
    // up through the bar; it lilts, quick through the downbeat and lingering after, and is fuller with the music
    const bars = time / rhythm.barSeconds;
    const lilt = bars + 0.4 * Math.sin(2 * Math.PI * bars) / (2 * Math.PI);
    const swing = (0.7 + 0.3 * rhythmLevel(rhythm, time)) * actor.scale;
    const facing = facingMatrix(actor.facing);
    const offset = [0, -0.2 * swing * Math.cos(2 * Math.PI * lilt), 0.5 * swing * Math.sin(Math.PI * lilt)];
    const sway = matApply(facing, [0, 0, -0.1 * swing * Math.sin(Math.PI * lilt)]);
    return {
        'position': vecAdd(actor.position, matApply(facing, offset)),
        'matrix': orientationMatrix(actor.facing, vecAdd(bankLean(actor.acceleration, actor.facing), sway), actor.scale)
    };
}


/**
 * Add the flagship to a scene - its mesh, in its pose (see [flagshipPose]{@link module:movies/cornbread/sets.flagshipPose}),
 * its engines' exhaust and glow, its navigation lights and its beacon, and its broadcast's rings
 *
 * @param {Object} set - The set
 * @param {module:lib/scene~Scene} scene - The scene
 * @param {Object} actor - The flagship's actor
 * @param {number} thrust - The engines' thrust, 0 to 1 (and more, at warp)
 * @param {number} broadcast - The broadcast's strength, 0 to 1 - 0 for none
 * @returns {number[]} Its tractor beam's emitter's position
 */
export function addFlagship(set, scene, actor, thrust, broadcast) {
    const {rhythm, time, meshes} = set;
    const {position, matrix} = flagshipPose(rhythm, time, actor);
    const point = (local) => vecAdd(position, matApply(matrix, local));
    sceneAddMesh(scene, meshes.flagship, matrix, position);

    // The engines' exhaust and glow - longer with more thrust, and flickering with the music
    const flicker = 0.85 + 0.15 * rhythmLevel(rhythm, time);
    flagshipPoints.nozzles.forEach((nozzle, ixNozzle) => {
        const length = (0.5 + 1.5 * Math.min(thrust, 1.6)) * (0.92 + 0.08 * Math.sin(37 * time + 2 * ixNozzle));
        sceneAddMesh(scene, meshes.exhaust, matMul(matrix, [length, 0, 0, 0, 1, 0, 0, 0, 1]), point(nozzle));
        const radius = actor.scale * (0.6 + 0.9 * Math.min(thrust, 1.2)) * flicker;
        sceneAddGlow(scene, point(vecAdd(nozzle, [-0.4, 0, 0])), radius, cornbreadGradients.neonCyan, 0.3, Math.min(1, 0.4 + thrust));
    });

    // The navigation lights - blinking on the beat - and the beacon, flashing on each beat
    const blink = Math.exp(-((time / rhythm.beatSeconds) % 2) * 2.5);
    const [port, starboard] = flagshipPoints.wingtips;
    sceneAddGlow(scene, point(port), actor.scale * 0.35, 'navRed', 0.1, blink);
    sceneAddGlow(scene, point(starboard), actor.scale * 0.35, 'navGreen', 0.1, blink);
    const flash = (0.5 + 0.5 * Math.cos(2 * Math.PI * time / rhythm.beatSeconds)) ** 6;
    sceneAddGlow(scene, point(flagshipPoints.beacon), actor.scale * 0.6, 'navRed', 0.1, flash);

    // The broadcast's rings - one rings out from the dish every other beat, and spreads and fades
    if (broadcast > 0) {
        const center = point(vecAdd(flagshipDish.center, vecScale(flagshipDish.axis, 1)));
        const axis = vecNormalize(matApply(matrix, flagshipDish.axis));
        const across = vecNormalize(matApply(facingMatrix(axis), [0, 1, 0]));
        const along = vecNormalize(matApply(facingMatrix(axis), [0, 0, 1]));
        const interval = 2 * rhythm.beatSeconds;
        for (let ixRing = 0; ixRing < 2; ixRing++) {
            const age = time % interval + ixRing * interval;
            const radius = actor.scale * (0.8 + 4 * age);
            const ringCenter = vecAdd(center, vecScale(axis, actor.scale * 2.5 * age));
            const points = [];
            for (let ixPoint = 0; ixPoint < 48; ixPoint++) {
                points.push(circlePoint(ringCenter, across, along, radius, 2 * Math.PI * ixPoint / 48));
            }
            const alpha = broadcast * 0.9 * Math.max(0, 1 - age / (2 * interval));
            sceneAddPath(scene, points, {'color': [255, 90, 210, alpha], 'width': 2.5});
        }
    }
    return point(flagshipPoints.emitter);
}


/**
 * The cadets' saucers' places in the frame's scene - on its formations' timeline
 *
 * @param {Object} set - The set
 * @returns {module:movies/cornbread/formations~SaucerPlace[]}
 */
export function cadetsPlaces(set) {
    return formationPlaces(formationTimelines[set.frame.scene], set.frame.actors, set.rhythm, set.time);
}


/**
 * Add the cadets' saucers to a scene - each its mesh, leaning, its rim's lights, spinning, and its glow beneath,
 * pulsing with the hi-hat
 *
 * @param {Object} set - The set
 * @param {module:lib/scene~Scene} scene - The scene
 * @param {module:movies/cornbread/formations~SaucerPlace[]} places - The saucers' places
 * @param {number} scale - The saucers' scale
 */
export function addSaucers(set, scene, places, scale) {
    const {meshes, time} = set;
    const pulse = rhythmPulse(set.rhythm, 'hihat', time, 0.15);
    places.forEach((place, ixSaucer) => {
        const matrix = orientationMatrix(place.facing, place.lean, scale);
        sceneAddMesh(scene, meshes.saucers[ixSaucer], matrix, place.position);
        sceneAddMesh(scene, meshes.rimLights, matMul(matrix, matRotY(2.4 * time + ixSaucer)), place.position);
        const glowCenter = vecAdd(place.position, matApply(matrix, [0, -0.45, 0]));
        sceneAddGlow(scene, glowCenter, scale * (1.1 + 0.5 * pulse), saucerGradients[ixSaucer], 0.2, 0.55 + 0.45 * pulse);
    });
}


// The motes' places in their cube - each 0 to 1 on each axis
const motePoints = motePointsNew();


// Make the motes' places
function motePointsNew() {
    const random = randomNew(2718);
    return Array.from({'length': 80}, () => [random(), random(), random()]);
}


/**
 * Add the motes drifting about the camera - dust, sugar, or spray: a cube of them about the eye that wraps, so that
 * they're always near, fading toward its edges and close to the eye. The camera moves through them.
 *
 * @param {Object} set - The set
 * @param {module:lib/scene~Scene} scene - The scene
 * @param {number} span - The cube's size
 * @param {number} size - A mote's radius
 * @param {Object[]} gradient - The motes' gradient
 * @param {number[]} drift - The motes' drift, a second
 */
export function addMotes(set, scene, span, size, gradient, drift) {
    const {eye} = set.frame.camera;
    for (const mote of motePoints.slice(0, 2 * set.quality.particles)) {
        const position = mote.map((value, axis) => {
            const offset = value * span + drift[axis] * set.time - eye[axis];
            return eye[axis] + ((offset % span) + span) % span - span / 2;
        });
        const distance = vecLength(vecSub(position, eye));
        const fade = smoothstep(0.04 * span, 0.12 * span, distance) * (1 - smoothstep(0.3 * span, 0.5 * span, distance));
        if (fade > 0) {
            sceneAddGlow(scene, position, size, gradient, 0, fade);
        }
    }
}


/**
 * Add the shooting stars - one every so often, streaking across the sky ahead of the camera
 *
 * @param {Object} set - The set
 * @param {module:lib/scene~Scene} scene - The scene
 * @param {number} period - The seconds between them
 * @param {number[]} color - Their color
 */
export function addShootingStars(set, scene, period, color) {
    const {eye, target} = set.frame.camera;
    const index = Math.floor(set.time / period);
    const progress = (set.time / period - index) / 0.35;
    if (progress < 1) {
        const random = randomNew(1 + index);
        const matrix = facingMatrix(vecSub(target, eye));
        const start = vecAdd(eye, matApply(matrix, [2500, 900 * (0.3 + 0.7 * random()), 2400 * (random() - 0.5)]));
        const direction = matApply(matrix, vecNormalize([0.2 * random() - 0.1, -0.35, Math.sign(random() - 0.5)]));
        const head = vecAdd(start, vecScale(direction, 900 * progress));
        const tail = vecAdd(head, vecScale(direction, -260 * Math.min(1, 3 * progress)));
        const alpha = Math.sin(Math.PI * progress);
        sceneAddPath(scene, [tail, head], {'color': [...color, alpha], 'width': 2, 'soft': true, 'open': true});
        sceneAddGlow(scene, head, 14, 'particle', 0, alpha);
    }
}


// Add the stars streaking past - lines along a direction around a point, longer at warp
function addStreaks(scene, center, direction, warp, color) {
    const random = randomNew(42);
    const unit = vecNormalize(direction);
    const across = vecNormalize(matApply(facingMatrix(unit), [0, 1, 0]));
    const along = vecNormalize(matApply(facingMatrix(unit), [0, 0, 1]));
    const length = 4 + 60 * warp;
    for (let ixStreak = 0; ixStreak < 60; ixStreak++) {
        const angle = 2 * Math.PI * random();
        const radius = 12 + 70 * random();
        const ahead = (400 * random() - 200 * warp * 3) % 200 + 100;
        const start = circlePoint(vecAdd(center, vecScale(unit, ahead)), across, along, radius, angle);
        const alpha = Math.min(1, warp) * (0.35 + 0.5 * random());
        sceneAddPath(scene, [start, vecAdd(start, vecScale(unit, -length))], {'color': [...color, alpha], 'width': 1.5, 'open': true});
    }
}


//
// The lead-in - deep space
//


// The red planet, far off in deep space
const deepPlanet = {'center': [-2600, -400, -6500], 'radius': 900};


// The deep space set - the Space Patrol's flagship comes out of the stars, broadcasting its message, and the cadets'
// lights answer, all across the sky; at the fanfare, it goes to warp
function deepSpaceSet(set) {
    const {frame, time, quality} = set;
    const scene = sceneNew(frame.camera, [0.4, 0.5, 0.75]);
    sceneAddStarfield(scene, quality, 0);
    sceneSetSky(scene, cornbreadSurface('feastSky'), 0.75);
    addPlanet(set, scene, deepPlanet, 0.01 * time, 'redPlanet');

    // The flagship - broadcasting through the message, and at warp for the fanfare
    const {flagship} = frame.actors;
    const fanfare = rhythmSection(set.rhythm, time).name === 'fanfare';
    const warp = fanfare ? smoothstep(0, 2, time - rhythmSection(set.rhythm, time).start) : 0;
    const broadcast = smoothstep(10.5, 12, time) * (1 - smoothstep(29, 31, time));
    addFlagship(set, scene, flagship, 0.3 + 2 * warp, broadcast);
    addMotes(set, scene, 80, 0.12, cornbreadGradients.mote, [0, 0, 0]);
    addShootingStars(set, scene, 5, [220, 235, 255]);
    if (warp > 0) {
        addStreaks(scene, flagship.position, flagship.facing, warp, [200, 240, 255]);
    }

    // The cadets' answers - their lights come on, one after another, all across the sky
    const random = randomNew(7);
    for (let ixLight = 0; ixLight < 24; ixLight++) {
        const direction = [random() - 0.5, 0.5 * random() - 0.15, random() - 0.5];
        const answer = 24.5 + 6 * ixLight / 24;
        if (time >= answer) {
            const blink = 0.6 + 0.4 * Math.cos(4 * (time - answer) + ixLight);
            sceneAddPoint(scene, direction, 2.5 + 1.5 * blink, [...saucerColors[ixLight % saucerColors.length], blink]);
        }
    }
    return scene;
}


//
// Transmission from Space Patrol - the neon grid
//


// The neon grid's speed - cruising, and at warp in the solo - and the distance it has scrolled
const gridSpeed = 40;
const gridWarpSpeed = 140;


// The integral of a linear ramp from 0 (at its start) to 1 (its length later)
function rampIntegral(time, start, length) {
    if (time <= start) {
        return 0;
    }
    if (time < start + length) {
        return (time - start) ** 2 / (2 * length);
    }
    return length / 2 + (time - start - length);
}


/**
 * The neon grid's warp at a scene time, 0 to 1, and the distance it has scrolled - it goes to warp for the solo
 *
 * @param {module:lib/rhythm~Rhythm} rhythm - The rhythm of "Transmission from Space Patrol"
 * @param {number} time - The scene time, in seconds
 * @returns {Object} The "warp" and the "distance"
 */
export function gridTravel(rhythm, time) {
    const solo = rhythm.sections.find((section) => section.name === 'solo');
    const soloEnd = solo.start + solo.duration;
    const warp = Math.max(0, Math.min(1, (time - solo.start) / 2)) - Math.max(0, Math.min(1, (time - soloEnd) / 4));
    const distance = gridSpeed * time + gridWarpSpeed * (rampIntegral(time, solo.start, 2) - rampIntegral(time, soloEnd, 4));
    return {warp, distance};
}


// The striped sun's place
const sunCenter = [7000, 900, 0];
const sunRadius = 1500;


// The mountains' place
const mountainsX = 5200;


// The mountains' neon ridge, in world points
const ridgePoints = mountains.ridge.map((point) => vecAdd(point, [mountainsX, 0, 0]));


// The pyramids along the way - each its place along their loop, its side's distance, and its size - they rise from the
// grid ahead, pass by, and sink behind
const pyramidLoop = 2800;
const pyramids = pyramidsNew();


// Make the pyramids along the way
function pyramidsNew() {
    const random = randomNew(1984);
    return Array.from({'length': 14}, (unused, ixPyramid) => ({
        'x': ixPyramid * pyramidLoop / 14 + 60 * random(),
        'z': (ixPyramid % 2 ? -1 : 1) * (80 + 160 * random()),
        'size': 16 + 30 * random()
    }));
}


// Add the pyramids, passing by as the grid scrolls - each dark, edged in neon, pulsing with the kick
function addPyramids(set, scene, distance, kick) {
    const style = {'color': [90, 240, 255, 0.5 + 0.5 * kick], 'width': 2, 'open': true};
    for (const pyramid of pyramids) {
        const pyramidX = ((pyramid.x - distance) % pyramidLoop + pyramidLoop) % pyramidLoop - 600;
        const rise = 0.02 + 0.98 * smoothstep(-600, -450, pyramidX) * (1 - smoothstep(1900, 2200, pyramidX));
        const base = [pyramidX, 0, pyramid.z];
        const {size} = pyramid;
        sceneAddMesh(scene, set.meshes.pyramid, [size, 0, 0, 0, size * rise, 0, 0, 0, size], base);
        const corner = (cornerX, cornerZ) => vecAdd(base, [cornerX * size, 0, cornerZ * size]);
        const apex = vecAdd(base, [0, pyramidApex[1] * size * rise, 0]);
        sceneAddPath(scene, [corner(-1, -1), apex, corner(1, 1)], style);
        sceneAddPath(scene, [corner(1, -1), apex, corner(-1, 1)], style);
    }
}


// The synthwave set - the flagship and its cadets cruise over the neon grid, toward the striped sun setting behind the
// mountains, under a magenta sky. The grid scrolls beneath them (it's they who stand still), and goes to warp in the
// solo. In the breakdown, the crimson nebula glows on the horizon ahead.
function synthwaveSet(set) {
    const {frame, time, rhythm} = set;
    const scene = sceneNew(frame.camera, [1, 0.35, 0.25]);
    sceneSetSky(scene, cornbreadSurface('neonSky'), 1);
    const {warp, distance} = gridTravel(rhythm, time);
    const level = rhythmLevel(rhythm, time);
    const kick = rhythmPulse(rhythm, 'kick', time, 0.25);

    // The grid, scrolling - the floor moves back, a cell at a time
    sceneAddMesh(scene, set.meshes.floor, matScale(identity, 1), [-(distance % gridCell), 0, 0], cornbreadSurface('grid'));

    // The sun, its glow swelling with the music, and the mountains, their ridges in neon
    sceneAddGlow(scene, sunCenter, sunRadius * (2.2 + 0.25 * level), cornbreadGradients.sunset, -400, 0.8 + 0.2 * kick);
    const sunPhase = Math.floor((time / rhythm.barSeconds) % 1 * sunPhases);
    sceneAddMesh(scene, set.meshes.suns[sunPhase], matScale(identity, sunRadius), sunCenter);
    sceneAddMesh(scene, set.meshes.mountains, matScale(identity, 1), [mountainsX, 0, 0]);
    sceneAddPath(scene, ridgePoints, {'color': [255, 70, 200, 0.6 + 0.4 * kick], 'width': 2, 'soft': true, 'open': true});

    // The nebula, on the horizon in the breakdown
    const breakdown = rhythm.sections.find((section) => section.name === 'breakdown');
    const nebula = smoothstep(breakdown.start, breakdown.start + 6, time) * (1 - smoothstep(breakdown.start + breakdown.duration - 2,
        breakdown.start + breakdown.duration + 4, time));
    if (nebula > 0) {
        sceneAddGlow(scene, [6000, 2600, -1800], 2400, cornbreadGradients.crimson, 0, nebula);
        sceneAddGlow(scene, [6400, 2000, 1500], 1800, cornbreadGradients.violet, 0, nebula);
        sceneAddGlow(scene, [5800, 3200, 300], 1500, cornbreadGradients.berryGlow, 0, 0.6 * nebula);
    }

    // The pyramids passing by, and the shooting stars
    addPyramids(set, scene, distance, kick);
    addShootingStars(set, scene, 7, [255, 220, 250]);

    // The cast
    const {flagship, cadets} = frame.actors;
    addFlagship(set, scene, flagship, 0.5 + 0.5 * level + warp, rhythmSection(rhythm, time).name === 'intro' ? 0.8 : 0);
    addSaucers(set, scene, cadetsPlaces(set), cadets.scale);
    return scene;
}


//
// Cranberry Jam Nebula
//


/**
 * The nebula's cranberries - each its "position", "radius", and bobbing "phase"
 *
 * @type {Object[]}
 */
export const nebulaBerries = berriesNew();


// Make the nebula's cranberries - scattered along the ships' way through the nebula, clear of it
function berriesNew() {
    const random = randomNew(1121);
    const berries = [];
    while (berries.length < 90) {
        const position = [-120 + 900 * random(), 140 * random() - 70, 200 * random() - 100];
        const clearance = vecLength([0, position[1], position[2]]);
        if (clearance > 14) {
            berries.push({position, 'radius': 1 + 4 * random() ** 2 + (clearance > 60 ? 8 * random() : 0), 'phase': 6.28 * random()});
        }
    }
    return berries;
}


/**
 * The nebula's jam's strands - pairs of the cranberries near each other, by their indexes
 *
 * @type {number[][]}
 */
export const nebulaStrands = strandsNew();


// Make the jam's strands - between each cranberry and its nearest neighbor
function strandsNew() {
    const strands = [];
    nebulaBerries.forEach((berry, ixBerry) => {
        let nearest = null;
        let nearestDistance = 45;
        nebulaBerries.forEach((other, ixOther) => {
            const distance = vecLength(vecSub(other.position, berry.position));
            if (ixOther !== ixBerry && distance < nearestDistance) {
                nearest = ixOther;
                nearestDistance = distance;
            }
        });
        if (nearest !== null && !strands.some(([ixA, ixB]) => ixA === nearest && ixB === ixBerry)) {
            strands.push([ixBerry, nearest]);
        }
    });
    return strands;
}


/**
 * The nebula's clouds - each a glow's "center", "radius", and "gradient"
 *
 * @type {Object[]}
 */
export const nebulaClouds = cloudsNew();


// Make the nebula's clouds - crimson and violet, along the way
function cloudsNew() {
    const random = randomNew(325);
    const clouds = [];
    for (let ixCloud = 0; ixCloud < 26; ixCloud++) {
        const center = [-200 + 1100 * random(), 240 * random() - 120, (random() < 0.5 ? -1 : 1) * (160 + 240 * random())];
        const gradient = [cornbreadGradients.crimson, cornbreadGradients.violet, cornbreadGradients.berryGlow][ixCloud % 3];
        clouds.push({center, 'radius': 50 + 100 * random(), gradient});
    }
    return clouds;
}


// A cranberry's position at a time - bobbing in place
function berryPosition(berry, time) {
    return vecAdd(berry.position, [0, 1.5 * Math.sin(0.35 * time + berry.phase), 0]);
}


// The nebula set - the flagship and the cadets drift through crimson clouds among glossy cranberries strung with jam.
// The clouds swell with the music; in the jam, rings of cranberries gather and wheel around the flagship.
function nebulaSet(set) {
    const {frame, time, rhythm, meshes} = set;
    const scene = sceneNew(frame.camera, [0.3, 0.8, 0.5]);
    sceneAddStarfield(scene, set.quality, 0);
    sceneSetSky(scene, cornbreadSurface('nebulaSky'), 1);
    const level = rhythmLevel(rhythm, time);
    const snare = rhythmPulse(rhythm, 'snare', time, 0.4);

    // The clouds, swelling with the music - those the camera is in aren't seen
    const {eye} = frame.camera;
    for (const cloud of nebulaClouds) {
        if (vecLength(vecSub(cloud.center, eye)) > 1.3 * cloud.radius) {
            sceneAddGlow(scene, cloud.center, cloud.radius * (1 + 0.1 * level), cloud.gradient, -cloud.radius, 0.3 + 0.3 * level);
        }
    }

    // The cranberries, near the camera, and their jam's strands - sagging, and swaying with the beat
    const near = (point) => vecLength(vecSub(point, eye)) < 400;
    for (const berry of nebulaBerries) {
        const position = berryPosition(berry, time);
        if (near(position)) {
            sceneAddMesh(scene, meshes.berry, matScale(matRotY(berry.phase), berry.radius), position);
        }
    }
    for (const [ixA, ixB] of nebulaStrands) {
        const [berryA, berryB] = [nebulaBerries[ixA], nebulaBerries[ixB]];
        const [pointA, pointB] = [berryPosition(berryA, time), berryPosition(berryB, time)];
        if (near(pointA)) {
            const sag = 0.25 * vecLength(vecSub(pointA, pointB)) * (1 + 0.15 * Math.sin(2 * Math.PI * time / rhythm.barSeconds + ixA));
            const points = [];
            for (let ixPoint = 0; ixPoint <= 12; ixPoint++) {
                const along = ixPoint / 12;
                points.push(vecAdd(vecAdd(pointA, vecScale(vecSub(pointB, pointA), along)), [0, -sag * 4 * along * (1 - along), 0]));
            }
            sceneAddPath(scene, points, {'color': [170, 16, 48, 1], 'width': 3, 'open': true});
        }
    }

    // The cast
    const {flagship, cadets} = frame.actors;
    addFlagship(set, scene, flagship, 0.35 + 0.3 * level, 0);
    addSaucers(set, scene, cadetsPlaces(set), cadets.scale);
    addMotes(set, scene, 70, 0.15, cornbreadGradients.sugar, [-0.5, 0.2, 0]);

    // The jam's rings of cranberries, wheeling around the flagship
    const jam = rhythm.sections.find((section) => section.name === 'jam');
    const jamEnd = jam.start + jam.duration;
    const gather = smoothstep(jam.start, jam.start + 6, time) * (1 - smoothstep(jamEnd - 3, jamEnd + 5, time));
    if (gather > 0) {
        for (let ixRing = 0; ixRing < 3; ixRing++) {
            const tilt = matMul(matRotY(1.1 * ixRing), matRotX((ixRing - 1) * 0.6));
            const radius = 16 + 6 * ixRing + 80 * (1 - gather);
            for (let ixBerry = 0; ixBerry < 14; ixBerry++) {
                const angle = 2 * Math.PI * ixBerry / 14 + (ixRing % 2 ? -1 : 1) * 0.25 * time;
                const point = matApply(tilt, [radius * Math.cos(angle), 0, radius * Math.sin(angle)]);
                sceneAddMesh(scene, meshes.berry, matScale(identity, 1.1 + 0.4 * snare), vecAdd(flagship.position, point));
            }
        }
        const radius = 40 * gather * (1 + 0.3 * snare);
        sceneAddGlow(scene, flagship.position, radius, cornbreadGradients.berryGlow, -20, gather * (0.4 + 0.3 * level));
    }
    return scene;
}


//
// Gravy Guzzler Overdrive
//


/**
 * The gravy planet - its center and its radius (its rings are in its equator's plane, y = 0, from 1.3 to 2.2 times its
 * radius)
 *
 * @type {Object}
 */
export const gravyPlanet = {'center': [0, 0, 0], 'radius': 200};


/**
 * The gravy boat's place in the gravy set - above the rings, its spout tipped to pour onto them
 *
 * @type {Object}
 */
export const gravyBoatPlace = {'position': [0, 110, -390], 'facing': vecNormalize([0, -0.75, 1]), 'scale': 25};


// The gravy's stream - from the boat's spout down to the rings, in world points
const gravyStream = streamNew();


// Make the gravy's stream - a curve from the boat's spout, falling to the race's track on the rings
function streamNew() {
    const boatMatrix = matScale(facingMatrix(gravyBoatPlace.facing), gravyBoatPlace.scale);
    const spout = vecAdd(gravyBoatPlace.position, matApply(boatMatrix, [1.55, 1, 0]));
    const control = vecAdd(spout, vecScale(gravyBoatPlace.facing, 25));
    const end = [0, -4, -312];
    const points = [];
    for (let ixPoint = 0; ixPoint <= 20; ixPoint++) {
        const along = ixPoint / 20;
        const rest = 1 - along;
        points.push(vecAdd(vecAdd(vecScale(spout, rest * rest), vecScale(control, 2 * rest * along)), vecScale(end, along * along)));
    }
    return points;
}


// The drops of gravy along the race's track - each its position and its size
const trackDrops = dropsNew();


// Make the drops of gravy along the race's track, on the rings
function dropsNew() {
    const random = randomNew(904);
    const drops = [];
    for (let ixDrop = 0; ixDrop < 160; ixDrop++) {
        const angle = 2 * Math.PI * random();
        const radius = 285 + 60 * random();
        const position = [radius * Math.cos(angle), 8 * random() - 2, -radius * Math.sin(angle)];
        drops.push({position, 'size': 0.4 + 1.4 * random() ** 2});
    }
    return drops;
}


// The gravy set - the racers fly laps over the gravy planet's rings, under the gravy boat that pours onto the track.
// The haze swells with the music, and the stream's drops fall in time.
function gravySet(set) {
    const {frame, time, rhythm, meshes} = set;
    const scene = sceneNew(frame.camera, [-0.5, 0.55, 0.65]);
    sceneAddStarfield(scene, set.quality, 0);
    sceneSetSky(scene, cornbreadSurface('gravySky'), 1);
    const level = rhythmLevel(rhythm, time);
    const kick = rhythmPulse(rhythm, 'kick', time, 0.2);

    // The planet, turning, and its rings, and its haze
    addPlanet(set, scene, gravyPlanet, 0.02 * time, 'gravyPlanet');
    sceneAddGlow(scene, gravyPlanet.center, gravyPlanet.radius * 1.25, cornbreadGradients.amber, -gravyPlanet.radius, 0.6 + 0.4 * level);
    sceneAddMesh(scene, meshes.rings, matScale(identity, gravyPlanet.radius), gravyPlanet.center, cornbreadSurface('gravyRings'));

    // The drops along the track, near the camera
    const {eye} = frame.camera;
    for (const drop of trackDrops) {
        if (vecLength(vecSub(drop.position, eye)) < 160) {
            sceneAddMesh(scene, meshes.drop, matScale(identity, drop.size), drop.position);
        }
    }

    // The gravy boat, pouring - its stream, and the drops falling along it
    const {gravyBoat} = frame.actors;
    sceneAddMesh(scene, meshes.gravyBoat, actorMatrix(gravyBoat), gravyBoat.position);
    sceneAddPath(scene, gravyStream, {'color': [150, 84, 32, 0.95], 'width': 9, 'soft': true, 'open': true});
    for (let ixDrop = 0; ixDrop < 10; ixDrop++) {
        const along = (time / rhythm.beatSeconds / 4 + ixDrop / 10) % 1;
        const ixPoint = Math.min(19, Math.floor(along * 20));
        const point = vecAdd(gravyStream[ixPoint], vecScale(vecSub(gravyStream[ixPoint + 1], gravyStream[ixPoint]), along * 20 - ixPoint));
        const size = 1.2 + 0.75 * ((ixDrop * 7) % 3);
        sceneAddMesh(scene, meshes.drop, matScale(identity, size), vecAdd(point, [(ixDrop % 3 - 1) * 2, 0, 0]));
    }
    sceneAddGlow(scene, gravyStream[20], 18 * (1 + 0.4 * kick), cornbreadGradients.amber, 2, 0.8);

    // The biscuits, tumbling
    gravyBiscuits.forEach((biscuit, ixBiscuit) => {
        const tumble = matMul(matRotY(biscuit.spin * time + ixBiscuit), matRotX(0.5 + 0.2 * Math.sin(0.3 * time + ixBiscuit)));
        sceneAddMesh(scene, meshes.biscuit, matScale(tumble, biscuit.radius), biscuit.center);
    });

    // The racers - leaning into their laps
    const {flagship, cadets} = frame.actors;
    addFlagship(set, scene, flagship, 0.6 + 0.4 * level + 0.3 * kick, 0);
    addSaucers(set, scene, cadetsPlaces(set), cadets.scale);
    addMotes(set, scene, 120, 0.25, cornbreadGradients.spray, [0, -1, 0]);
    addShootingStars(set, scene, 6, [255, 230, 190]);
    return scene;
}


//
// Cornbread at the Dinner Table
//


/**
 * The feast's red planet - its center and its radius
 *
 * @type {Object}
 */
export const feastPlanet = {'center': [360, 120, -760], 'radius': 210};


// The comet's streak - its head, and its tail's direction
const cometHead = [-420, 360, -1500];
const cometTail = vecNormalize([-1, 0.3, 0.1]);



// The table's dressing - the cornucopia's and the gravy boat's places (the table's coordinates)
const cornucopiaPlace = {'position': [7.6, 0.02, -2.2], 'facing': vecNormalize([-1, 0, 0.3])};
const tableBoatPlace = {'position': [3.8, 0.02, -0.9], 'facing': vecNormalize([-1, 0, 0.5])};


// The fireworks' bursts' colors' gradients
const burstGradients = [cornbreadGradients.golden, cornbreadGradients.neonPink, cornbreadGradients.neonCyan];


// The feast set - the album's cover: the dinner table, floating before the red planet, under the comet's streak. The
// flagship lowers the cornbread onto the table on its tractor beam, and the cadets park at their places; the candles
// flicker, the loaf steams, and the fireworks burst on the cymbals for the last choruses.
function feastSet(set) {
    const {frame, time, rhythm, meshes} = set;
    const scene = sceneNew(frame.camera, [0.45, 0.75, 0.5]);
    sceneAddStarfield(scene, set.quality, 0);
    sceneSetSky(scene, cornbreadSurface('feastSky'), 1);
    const level = rhythmLevel(rhythm, time);

    // The red planet, and the comet's streak
    addPlanet(set, scene, feastPlanet, 0.01 * time, 'redPlanet');
    sceneAddGlow(scene, feastPlanet.center, feastPlanet.radius * 1.2, cornbreadGradients.berryGlow, -feastPlanet.radius, 0.5);
    const head = vecAdd(cometHead, vecScale(cometTail, -2 * time));
    for (let ixTail = 30; ixTail > 0; ixTail--) {
        const rest = 1 - ixTail / 30;
        const center = vecAdd(head, vecScale(cometTail, 36 * ixTail));
        sceneAddGlow(scene, center, 14 + 34 * rest, cornbreadGradients.comet, 0, 0.55 * rest * rest);
    }
    const coreStyle = {'color': [255, 220, 160, 0.7], 'width': 2.5, 'soft': true, 'open': true};
    sceneAddPath(scene, [head, vecAdd(head, vecScale(cometTail, 380))], coreStyle);
    sceneAddGlow(scene, head, 55, cornbreadGradients.comet, 0, 1);

    // The cranberry moon, orbiting the red planet, and the shooting stars
    const moonAngle = 2 * Math.PI * time / 60 + 1;
    const moon = vecAdd(feastPlanet.center, [330 * Math.cos(moonAngle), 60 * Math.sin(moonAngle), -330 * Math.sin(moonAngle)]);
    sceneAddMesh(scene, meshes.berry, matScale(identity, 26), moon);
    addShootingStars(set, scene, 6, [255, 235, 200]);

    // The table, and its dressing - the cornucopia, the gravy boat, and the candles' flames
    const {table, flagship, cadets, loaf} = frame.actors;
    sceneAddMesh(scene, meshes.table, actorMatrix(table), table.position);
    for (const [place, mesh] of [[cornucopiaPlace, meshes.cornucopia], [tableBoatPlace, meshes.gravyBoat]]) {
        sceneAddMesh(scene, mesh, facingMatrix(place.facing), vecAdd(table.position, place.position));
    }
    tableSettings.flames.forEach((flame, ixFlame) => {
        const flicker = 0.85 + 0.1 * Math.sin(13 * time + 2 * ixFlame) + 0.05 * Math.sin(29 * time + ixFlame);
        sceneAddGlow(scene, vecAdd(table.position, flame), 0.22 * flicker, cornbreadGradients.flame, 0.05, 1);
        sceneAddGlow(scene, vecAdd(table.position, flame), 1.6 * flicker, cornbreadGradients.amber, 0, 0.5);
    });

    // The cornbread, steaming
    sceneAddMesh(scene, meshes.loaf, actorMatrix(loaf), loaf.position);
    for (let ixPuff = 0; ixPuff < 6; ixPuff++) {
        const age = (time / 4 + ixPuff / 6) % 1;
        const drift = [0.4 * Math.sin(time + 2 * ixPuff), 1.5 + 3.5 * age, 0.3 * Math.cos(1.3 * time + ixPuff)];
        sceneAddGlow(scene, vecAdd(loaf.position, drift), 0.5 + 1.2 * age, cornbreadGradients.steam, 0, 0.6 * Math.sin(Math.PI * age));
    }

    // The flagship, and its tractor beam, lowering the cornbread
    const top = addFlagship(set, scene, flagship, 0.4 + 0.4 * level, 0);
    const beam = 'beam' in flagship.beats ? 1 - smoothstep(0, 1.5, flagship.beats.beam) : 1;
    if (beam > 0) {
        const hum = 0.85 + 0.15 * Math.sin(9 * time);
        for (let ixGlow = 0; ixGlow <= 10; ixGlow++) {
            const along = ixGlow / 10;
            const center = vecAdd(top, vecScale(vecSub(loaf.position, top), along));
            sceneAddGlow(scene, center, 2.2 + 1.2 * along, cornbreadGradients.beam, 0, beam * hum * 0.6);
        }
        for (let ixSpark = 0; ixSpark < 8; ixSpark++) {
            const along = (time / 3 + ixSpark / 8) % 1;
            const angle = 3 * time + ixSpark;
            const center = circlePoint(vecAdd(top, vecScale(vecSub(loaf.position, top), along)), [1, 0, 0], [0, 0, 1], 1.6, angle);
            sceneAddGlow(scene, center, 0.35, 'particle', 0, beam);
        }
    }

    // The cadets, and the motes
    addSaucers(set, scene, cadetsPlaces(set), cadets.scale);
    addMotes(set, scene, 40, 0.06, cornbreadGradients.golden, [0, 0.3, 0]);

    // The fireworks - a burst on each crash of the cymbals, when the cadets cheer
    if ('cheer' in cadets.beats) {
        const crashes = rhythm.hits.crash.filter((hit) => hit <= time && time - hit < 2.5);
        for (const hit of crashes) {
            const random = randomNew(1 + Math.round(hit * 100));
            const center = [80 * random() - 40, 25 + 25 * random(), -40 - 50 * random()];
            const age = time - hit;
            const gradient = burstGradients[Math.floor(3 * random())];
            for (let ixSpark = 0; ixSpark < 14; ixSpark++) {
                const direction = vecNormalize([random() - 0.5, random() - 0.4, random() - 0.5]);
                const spark = vecAdd(vecAdd(center, vecScale(direction, 14 * Math.sqrt(age))), [0, -1.5 * age * age, 0]);
                sceneAddGlow(scene, spark, 1.2, gradient, 0, 1 - age / 2.5);
            }
        }
    }
    return scene;
}
