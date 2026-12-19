// Licensed under the MIT License
// https://github.com/craigahobbs/craigahobbs.github.io/blob/main/LICENSE

/**
 * The Cornbread movie's models - the meshes of its cast and its props (made for each detail level, on first use), the
 * surfaces of its skies and planets (made on first use), and the gradients of its glows. The palette is the album
 * cover's - a purple night, a red planet, an orange streak, a golden loaf, and a brown table - with neon for the Space
 * Patrol.
 *
 * Each mesh is in its own coordinates, its front +x: the flagship (10 units long), a saucer (a cadet's, its axis +y), the
 * loaf in its pan (its bottom at y = 0), the dinner table (its top at y = 0, from x -12 to 12 and z -4 to 4, set with
 * plates, candles, and a bowl of jam), the gravy boat (2 units long, on its saucer, its bottom at y = 0), the
 * cornucopia (its mouth at the origin, facing +x), a cranberry and a drop of gravy (unit spheres), a globe (a unit
 * sphere for a planet's surface), rings (from 1.3 to 2.2), the striped sun (a unit disc facing -x), the mountains (on
 * the horizon, facing -x), and the neon grid's floor (y = 0, covered by the grid's surface, a cell every
 * [gridCell]{@link module:movies/cornbread/models.gridCell} units).
 *
 * @module movies/cornbread/models
 */

import {
    deg, facingMatrix, matRotY, matRotZ, vecAdd, vecCross, vecNormalize, vecScale, vecSub
} from '../../lib/math3d.js';
import {fractalNoise, smoothstep} from '../../lib/surfaces.js';
import {
    meshAnnulus, meshBox, meshDisk, meshFace, meshFrustum, meshPlace, meshProps, meshSphere, meshStrut, meshTorus
} from '../../lib/scene.js';
import {qualityLevels} from '../../lib/models.js';


/**
 * The movie's glows' gradients, by name - each stop's offset, [r, g, b] color, and opacity
 *
 * @type {Object}
 */
export const cornbreadGradients = {
    'neonPink': [[0, [255, 255, 255], 1], [0.2, [255, 120, 225], 0.85], [1, [255, 40, 180], 0]],
    'neonCyan': [[0, [255, 255, 255], 1], [0.2, [130, 240, 255], 0.85], [1, [40, 200, 255], 0]],
    'sunset': [[0, [255, 190, 130], 0.6], [0.3, [255, 80, 150], 0.32], [1, [120, 30, 140], 0]],
    'crimson': [[0, [255, 90, 120], 0.34], [0.45, [190, 25, 60], 0.17], [1, [110, 10, 50], 0]],
    'violet': [[0, [215, 120, 255], 0.3], [0.5, [130, 50, 180], 0.13], [1, [70, 20, 110], 0]],
    'ember': [[0, [255, 170, 100], 0.34], [0.5, [220, 80, 50], 0.13], [1, [140, 30, 30], 0]],
    'amber': [[0, [255, 205, 130], 0.4], [0.5, [200, 120, 50], 0.15], [1, [110, 60, 20], 0]],
    'steam': [[0, [255, 250, 240], 0.55], [0.5, [255, 245, 230], 0.2], [1, [255, 240, 220], 0]],
    'flame': [[0, [255, 255, 230], 1], [0.25, [255, 210, 100], 0.75], [1, [255, 120, 30], 0]],
    'golden': [[0, [255, 235, 160], 0.75], [0.4, [255, 190, 80], 0.3], [1, [255, 150, 40], 0]],
    'beam': [[0, [170, 255, 255], 0.55], [0.6, [90, 220, 255], 0.2], [1, [60, 200, 255], 0]],
    'comet': [[0, [255, 255, 235], 1], [0.15, [255, 195, 120], 0.8], [1, [240, 110, 40], 0]],
    'berryGlow': [[0, [255, 120, 140], 0.6], [0.4, [220, 30, 70], 0.25], [1, [150, 10, 40], 0]],
    'mote': [[0, [255, 255, 255], 0.9], [0.35, [205, 225, 255], 0.4], [1, [180, 200, 255], 0]],
    'sugar': [[0, [255, 250, 252], 0.9], [0.35, [255, 170, 200], 0.4], [1, [255, 110, 160], 0]],
    'spray': [[0, [255, 225, 170], 0.85], [0.4, [210, 140, 70], 0.35], [1, [150, 90, 40], 0]]
};


// The palette
const white = [255, 255, 255];
const hullColor = [232, 236, 246];
const patrolRed = [210, 36, 64];
const gold = [235, 180, 60];
const crust = [180, 110, 30];
const crumb = [250, 215, 110];
const butter = [255, 238, 165];
const metal = [64, 66, 82];
const glassColor = [110, 225, 255];
const neonCyan = [90, 235, 255];
const neonPink = [255, 80, 200];
const windowColor = [255, 214, 140];
const tableColor = [110, 50, 30];
const tableEdge = [150, 75, 40];
const linen = [242, 230, 206];
const porcelain = [246, 242, 234];
const gravyColor = [118, 62, 22];
const berryColor = [168, 18, 42];
const wicker = [200, 140, 60];
const wickerDark = [150, 96, 38];
const cornColor = [245, 205, 60];
const huskColor = [130, 175, 75];
const cadetColor = [140, 225, 110];
const roastColor = [176, 98, 40];
const pumpkinColor = [214, 112, 30];
const pieCrust = [214, 160, 90];
const potatoColor = [244, 232, 196];
const chromeColor = [222, 228, 240];
const emblemCream = [255, 244, 214];
const biscuitColor = [236, 196, 120];
const flameColor = [120, 230, 255];


/**
 * The neon grid's cell's size
 *
 * @type {number}
 */
export const gridCell = 30;


/**
 * The cadets' saucers' colors
 *
 * @type {number[][]}
 */
export const saucerColors = [[255, 130, 60], [120, 225, 120], [250, 210, 80], [110, 160, 255], [235, 110, 225], [80, 230, 220]];


/**
 * The flagship's dish - its center and the direction it faces (the flagship's coordinates)
 *
 * @type {Object}
 */
export const flagshipDish = {'center': [-0.6, 2.1, 0], 'axis': vecNormalize([0.5, 1, 0])};


/**
 * The flagship's engines' nozzles, and its wingtips (the flagship's coordinates)
 *
 * @type {Object}
 */
export const flagshipPoints = {
    'nozzles': [[-5.65, -0.35, 1.5], [-5.65, -0.35, -1.5]],
    'wingtips': [[-3.2, -0.35, 4.5], [-3.2, -0.35, -4.5]],
    'beacon': [-4.85, 3.68, 0],
    'emitter': [0, -1.02, 0]
};


/**
 * The gravy planet's biscuits - moonlets along the race's track, tumbling: each its "center", "radius", and "spin" (radians
 * a second). The cadets circle the first in the solo.
 *
 * @type {Object[]}
 */
export const gravyBiscuits = [
    {'center': [327, 20, 125], 'radius': 9, 'spin': 0.3},
    {'center': [122, 30, -212], 'radius': 7, 'spin': -0.4},
    {'center': [-314, 14, -181], 'radius': 8, 'spin': 0.25},
    {'center': [-197, 24, 138], 'radius': 6, 'spin': -0.35},
    {'center': [32, 14, 365], 'radius': 7, 'spin': 0.45}
];


/**
 * The table's settings - its seats (where the cadets park, by their plates), its candles' flames, and the loaf's mark
 *
 * @type {Object}
 */
export const tableSettings = {
    'seats': [[-8, 0.9, 6.4], [0, 0.9, 6.4], [8, 0.9, 6.4], [-8, 0.9, -6.4], [0, 0.9, -6.4], [8, 0.9, -6.4]],
    'flames': [[-10.5, 2.05, 0], [10.5, 2.05, 0], [-5.2, 1.55, -1.6], [7.4, 1.55, 1.6]],
    'loaf': [0, 0.02, 0]
};


// A face properties function of a detail level - its specular highlights are its own
function propsFn(quality) {
    const specular = quality.specular ? 0.5 : 0;
    return (color, ambient = 0.25, doubleSided = false) => meshProps(color, ambient, 1, doubleSided, specular);
}


// Glowing face properties - lit by themselves
function glowProps(color) {
    return meshProps(color, 1, 1, false, 0);
}


// Glossy face properties - a cranberry's, or gravy's
function glossProps(quality, color) {
    return {...meshProps(color, 0.2, 1, false, quality.specular ? 0.9 : 0), 'shininess': 50};
}


// Add faces between rings of points to a mesh - each ring the same number of points, and each face wound away from its
// ring's center
function meshRings(mesh, rings, props, closed = true) {
    const centers = rings.map((ring) => vecScale(ring.reduce(vecAdd, [0, 0, 0]), 1 / ring.length));
    for (let ixRing = 0; ixRing < rings.length - 1; ixRing++) {
        const [ring0, ring1] = [rings[ixRing], rings[ixRing + 1]];
        const count = closed ? ring0.length : ring0.length - 1;
        for (let ixPoint = 0; ixPoint < count; ixPoint++) {
            const ixNext = (ixPoint + 1) % ring0.length;
            const inner = vecScale(vecAdd(centers[ixRing], centers[ixRing + 1]), 0.5);
            meshFace(mesh, [ring0[ixPoint], ring0[ixNext], ring1[ixNext], ring1[ixPoint]], inner, props);
        }
    }
}


/**
 * Add a slab to a mesh - a box whose top is inset on each side (a loaf's browned top, a pyramid's base)
 *
 * @param {Object[]} mesh - The mesh
 * @param {number[]} pointMin - The bottom's minimum corner
 * @param {number[]} pointMax - The top's maximum corner (before the inset)
 * @param {number} inset - The top's inset on each side
 * @param {Object} props - The face properties
 */
export function meshSlab(mesh, pointMin, pointMax, inset, props) {
    const [x0, y0, z0] = pointMin;
    const [x1, y1, z1] = pointMax;
    const inner = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2];
    const bottom = [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]];
    const top = [[x0 + inset, y1, z0 + inset], [x1 - inset, y1, z0 + inset], [x1 - inset, y1, z1 - inset], [x0 + inset, y1, z1 - inset]];
    meshFace(mesh, top, inner, props);
    for (let ixSide = 0; ixSide < 4; ixSide++) {
        const ixNext = (ixSide + 1) % 4;
        meshFace(mesh, [bottom[ixSide], bottom[ixNext], top[ixNext], top[ixSide]], inner, props);
    }
}


// Add an ellipsoid to a mesh - a sphere stretched along each axis
function meshEllipsoid(mesh, center, radii, quality, props) {
    const part = [];
    meshSphere(part, [0, 0, 0], 1, quality.sphereBands, quality.sphereSegments, props);
    meshPlace(mesh, part, [radii[0], 0, 0, 0, radii[1], 0, 0, 0, radii[2]], center);
}


// The identity matrix
const identity = [1, 0, 0, 0, 1, 0, 0, 0, 1];


// The flagship's fuselage's profile - its radius along its length, tail to nose
const flagshipProfile = [[-5, 0.55], [-4.6, 0.85], [-1, 0.95], [2, 0.9], [3.6, 0.6], [4.6, 0.25], [5.2, 0]];


/**
 * The flagship's fuselage's radius at an x
 *
 * @param {number} hullX - The x, from the tail (-5) to the nose (5.2)
 * @returns {number}
 */
export function flagshipRadius(hullX) {
    const ixPoint = flagshipProfile.findIndex(([profileX]) => profileX >= hullX);
    const [x1, radius1] = flagshipProfile[Math.max(1, ixPoint)];
    const [x0, radius0] = flagshipProfile[Math.max(1, ixPoint) - 1];
    return radius0 + (radius1 - radius0) * (hullX - x0) / (x1 - x0);
}


/**
 * Add the loaf's emblem to a mesh - the cornbread on a roundel: a cream disc ringed in red, and on it the golden loaf,
 * its browned top cut into squares, the crumb's lines, a pat of butter, and its steam (all hail the loaf!)
 *
 * @param {Object[]} mesh - The mesh
 * @param {Object} quality - The detail level
 * @param {number[]} center - The emblem's center, on the surface
 * @param {number[]} up - The loaf's up, along the surface
 * @param {number[]} normal - The surface's normal, out from the emblem's side
 * @param {number} radius - The emblem's radius
 */
export function meshEmblem(mesh, quality, center, up, normal, radius) {
    const props = propsFn(quality);
    const across = vecCross(up, normal);
    const inner = vecSub(center, normal);
    const at = (emblemU, emblemV, lift) => vecAdd(
        vecAdd(center, vecScale(normal, lift)), vecAdd(vecScale(across, radius * emblemU), vecScale(up, radius * emblemV))
    );
    const rectangle = (fromU, fromV, toU, toV, lift, faceProps) => {
        meshFace(mesh, [at(fromU, fromV, lift), at(toU, fromV, lift), at(toU, toV, lift), at(fromU, toV, lift)], inner, faceProps);
    };

    // The roundel - a cream disc, ringed in red
    const {segments} = quality;
    const around = (ixPoint, ringRadius, lift) => {
        const angle = 2 * Math.PI * ixPoint / segments;
        return at(ringRadius * Math.cos(angle), ringRadius * Math.sin(angle), lift);
    };
    const points = Array.from({'length': segments}, (unused, ixPoint) => ixPoint);
    meshFace(mesh, points.map((ixPoint) => around(ixPoint, 0.84, 0.01)), inner, props(emblemCream, 0.55));
    for (const ixPoint of points) {
        const [lower, upper] = [ixPoint, ixPoint + 1];
        const quad = [around(lower, 0.8, 0.012), around(upper, 0.8, 0.012), around(upper, 1, 0.012), around(lower, 1, 0.012)];
        meshFace(mesh, quad, inner, props(patrolRed, 0.5));
    }

    // The loaf - its golden body and its browned top, cut, with the crumb's lines, the butter, and the steam
    rectangle(-0.52, -0.44, 0.52, 0.12, 0.016, props(gold, 0.6));
    rectangle(-0.52, 0.12, 0.52, 0.32, 0.016, props(crust, 0.5));
    for (const cutU of [-0.18, 0.18]) {
        rectangle(cutU - 0.02, 0.12, cutU + 0.02, 0.32, 0.02, props(crumb, 0.6));
    }
    for (const lineV of [-0.3, -0.14]) {
        rectangle(-0.38, lineV, 0.38, lineV + 0.04, 0.02, props(crumb, 0.6));
    }
    rectangle(-0.13, 0.32, 0.13, 0.42, 0.02, props(butter, 0.6));
    for (const steamU of [-0.22, 0, 0.22]) {
        rectangle(steamU - 0.025, 0.5, steamU + 0.025, 0.7, 0.02, props(white, 0.7));
    }
}


/**
 * The flagship's mesh - its fuselage, striped and windowed, its canopy, its swept wings with neon edges, its tail fin,
 * its engines, and its broadcast dish
 *
 * @param {Object} quality - The detail level
 * @returns {Object[]}
 */
export function flagshipMesh(quality) {
    const {segments} = quality;
    const props = propsFn(quality);
    const hull = props(hullColor);
    const red = props(patrolRed);
    const dark = props(metal);
    const mesh = [];

    // The fuselage, tail to nose, and its red and gold bands
    const chrome = {...meshProps(chromeColor, 0.3, 1, false, quality.specular ? 0.9 : 0), 'shininess': 40};
    flagshipProfile.slice(1).forEach(([x1, radius1], ixPoint) => {
        const [x0, radius0] = flagshipProfile[ixPoint];
        meshFrustum(mesh, x0, x1, radius0, radius1, segments, x0 < 4.5 ? hull : chrome);
    });
    meshDisk(mesh, -5, 0.55, segments, [0, 0, 0], dark);
    meshFrustum(mesh, 0.2, 0.8, 0.95, 0.945, segments, red);
    meshFrustum(mesh, 1.0, 1.2, 0.945, 0.94, segments, props(gold, 0.35));
    meshFrustum(mesh, 3.9, 4.3, 0.52, 0.38, segments, red);

    // The canopy
    meshSphere(mesh, [2.3, 0.6, 0], 0.55, quality.sphereBands, quality.sphereSegments, {
        ...meshProps(glassColor, 0.6, 1, false, quality.specular ? 0.9 : 0), 'shininess': 60
    });

    // The windows and the neon trim along each side, on the hull
    const onHull = (hullX, hullY, side) => [hullX, hullY, side * (Math.sqrt(flagshipRadius(hullX) ** 2 - hullY * hullY) + 0.012)];
    for (const side of [1, -1]) {
        for (let windowX = -3.4; windowX < 1; windowX += 0.6) {
            const corners = [[windowX, 0.12], [windowX + 0.3, 0.12], [windowX + 0.3, 0.34], [windowX, 0.34]];
            meshFace(mesh, corners.map(([cornerX, cornerY]) => onHull(cornerX, cornerY, side)), [windowX, 0.2, 0], glowProps(windowColor));
        }
        for (let trimX = -4.4; trimX < 1.8; trimX += 0.4) {
            const corners = [[trimX, -0.3], [trimX + 0.4, -0.3], [trimX + 0.4, -0.22], [trimX, -0.22]];
            meshFace(mesh, corners.map(([cornerX, cornerY]) => onHull(cornerX, cornerY, side)), [trimX, -0.25, 0], glowProps(neonCyan));
        }
    }

    // The wings - swept, double-sided, with neon leading edges and wingtip fins
    for (const side of [1, -1]) {
        meshFace(
            mesh, [[1.2, -0.1, 0.8 * side], [-2.8, -0.35, 4.4 * side], [-3.6, -0.35, 4.4 * side], [-3.9, -0.1, 0.8 * side]],
            [-1, -5, 2 * side], props(patrolRed, 0.3, true)
        );
        meshStrut(mesh, [1.2, -0.1, 0.8 * side], [-2.8, -0.35, 4.4 * side], 0.06, 4, glowProps(neonPink));
        meshFace(mesh, [[-2.8, -0.35, 4.4 * side], [-3.7, 0.6, 4.45 * side], [-3.9, 0.6, 4.45 * side], [-3.6, -0.35, 4.4 * side]],
            [-3.3, 0, 0], props(hullColor, 0.3, true));
    }

    // The tail fin
    meshFace(mesh, [[-2.6, 0.8, 0], [-4.6, 2.9, 0], [-5.1, 2.9, 0], [-5, 0.5, 0]], [-4, 1.5, -1], props(patrolRed, 0.3, true));
    meshStrut(mesh, [-4.6, 2.9, 0], [-5.1, 2.9, 0], 0.07, 4, glowProps(neonCyan));

    // The engines - pods under the wings, their nozzles' rims glowing
    const pod = [];
    meshFrustum(pod, -1.8, -2.6, 0.38, 0.45, segments, hull);
    meshDisk(pod, -1.8, 0.38, segments, [-3, 0, 0], dark);
    meshTorus(pod, -1.8, 0.38, 0.05, segments, 4, glowProps(neonCyan));
    meshFrustum(pod, -2.6, -5.2, 0.45, 0.45, segments, hull);
    meshFrustum(pod, -5.2, -5.6, 0.45, 0.36, segments, dark);
    meshTorus(pod, -5.6, 0.36, 0.05, segments, 4, glowProps(neonCyan));
    for (const side of [1, -1]) {
        meshPlace(mesh, pod, matRotY(0), [0, -0.35, 1.5 * side]);
    }

    // The dish - on a mast, facing up and forward, its feed glowing
    meshStrut(mesh, [-0.6, 0.85, 0], flagshipDish.center, 0.07, 6, dark);
    const dish = [];
    meshFrustum(dish, 0, 0.35, 0.08, 1.25, segments, props([214, 218, 230], 0.3, true));
    meshStrut(dish, [0, 0, 0], [0.9, 0, 0], 0.03, 4, dark);
    meshSphere(dish, [0.95, 0, 0], 0.12, 4, 6, glowProps(neonPink));
    meshPlace(mesh, dish, facingMatrix(flagshipDish.axis), flagshipDish.center);

    // The canards, the pods' fins, and the ventral fin - each edged in neon
    for (const side of [1, -1]) {
        meshFace(mesh, [[3.4, 0, 0.55 * side], [2.6, 0, 2 * side], [2.25, 0, 2 * side], [2.4, 0, 0.75 * side]], [3, -1, 0],
            props(patrolRed, 0.3, true));
        meshStrut(mesh, [3.4, 0, 0.55 * side], [2.6, 0, 2 * side], 0.04, 4, glowProps(neonPink));
        meshFace(mesh, [[-3.4, 0.05, 1.5 * side], [-5, 1.35, 1.85 * side], [-5.45, 1.35, 1.85 * side], [-5.2, 0.05, 1.5 * side]],
            [-4.5, 0.5, 0], props(patrolRed, 0.3, true));
        meshStrut(mesh, [-3.4, 0.05, 1.5 * side], [-5, 1.35, 1.85 * side], 0.04, 4, glowProps(neonCyan));
    }
    meshFace(mesh, [[-3.2, -0.6, 0], [-4.6, -1.5, 0], [-5, -1.5, 0], [-4.9, -0.45, 0]], [-4, -1, 1], props(patrolRed, 0.3, true));
    meshStrut(mesh, [-3.2, -0.6, 0], [-4.6, -1.5, 0], 0.04, 4, glowProps(neonPink));

    // The loaf's emblem - upright on each side of the tail fin, and on each wing, above and below, outboard of the pods,
    // its top forward (all hail the loaf!)
    for (const side of [1, -1]) {
        meshEmblem(mesh, quality, [-4.45, 1.7, 0], [0, 1, 0], [0, 0, side], 0.46);
        const wingTop = vecNormalize([0, 3.6, 0.25 * side]);
        for (const face of [1, -1]) {
            meshEmblem(mesh, quality, [-2.56, -0.1 - 0.25 * 2.35 / 3.6, 3.15 * side], [1, 0, 0], vecScale(wingTop, face), 0.56);
        }
    }

    // The nose's probe, the canopy's frame, and the beacon's mast on the tail fin
    meshStrut(mesh, [5.1, 0, 0], [6, 0, 0], 0.035, 4, dark);
    meshSphere(mesh, [6.02, 0, 0], 0.07, 4, 6, glowProps(neonPink));
    const frame = [];
    meshTorus(frame, 0, 0.565, 0.035, segments, 4, props(gold, 0.35));
    meshPlace(mesh, frame, identity, [2.3, 0.6, 0]);
    meshStrut(mesh, [-4.85, 2.85, 0], [-4.85, 3.6, 0], 0.03, 4, dark);

    // The tractor beam's emitter, under the belly
    const emitter = [];
    meshDisk(emitter, 0, 0.42, segments, [1, 0, 0], glowProps([170, 250, 255]));
    meshTorus(emitter, 0, 0.47, 0.06, segments, 4, props(metal, 0.3));
    meshPlace(mesh, emitter, matRotZ(90 * deg), [0, -0.94, 0]);

    // The wings' gold chevrons, on both of their faces
    for (const side of [1, -1]) {
        const edge = (fraction, leading) => {
            const [root, tip] = leading
                ? [[1.2, -0.1, 0.8 * side], [-2.8, -0.35, 4.4 * side]] : [[-3.9, -0.1, 0.8 * side], [-3.6, -0.35, 4.4 * side]];
            return vecAdd(root, vecScale(vecSub(tip, root), fraction));
        };
        for (const [from, to] of [[0.84, 0.89], [0.93, 0.98]]) {
            const corners = [edge(from, true), edge(to, true), edge(to, false), edge(from, false)];
            for (const face of [1, -1]) {
                const lifted = corners.map((corner) => vecAdd(corner, [0, 0.012 * face, 0]));
                meshFace(mesh, lifted, vecAdd(lifted[0], [0, -face, 0]), props(gold, 0.4));
            }
        }
    }

    // The hull's panel lines
    if (quality.shipFine) {
        for (const lineX of [-3.8, -2.2, -0.4, 1.6, 3.1]) {
            meshFrustum(mesh, lineX, lineX + 0.035, flagshipRadius(lineX) + 0.006, flagshipRadius(lineX + 0.035) + 0.006, segments, dark);
        }
    }
    return mesh;
}


/**
 * A cadet's saucer's mesh - its body, its colored rim, its engine's ring beneath, its antenna, and its cadet - a little
 * green pilot, facing ahead (+x) - under its glass dome
 *
 * @param {Object} quality - The detail level
 * @param {number[]} color - The saucer's color
 * @returns {Object[]}
 */
export function saucerMesh(quality, color) {
    const {segments} = quality;
    const props = propsFn(quality);
    const tint = color.map((value) => Math.round(0.45 * value + 0.55 * 225));
    const mesh = [];

    // The body, in its own coordinates (its axis +x, its front -y), turned upright
    const part = [];
    meshFrustum(part, -0.35, 0, 0.5, 1.4, segments, props(tint));
    meshFrustum(part, 0, 0.12, 1.4, 1.3, segments, props(color, 0.35));
    meshFrustum(part, 0.12, 0.38, 1.3, 0.6, segments, props(tint));
    meshDisk(part, -0.35, 0.5, segments, [0, 0, 0], props(metal));
    meshTorus(part, -0.38, 0.42, 0.06, segments, 4, glowProps(color));
    meshStrut(part, [0.95, 0, 0], [1.35, 0, 0], 0.025, 4, props(metal));
    meshSphere(part, [1.38, 0, 0], 0.06, 4, 6, glowProps(color));

    // The cadet - a head with big eyes and antennae, in a suit of the saucer's color
    meshFrustum(part, 0.38, 0.55, 0.3, 0.2, segments, props(color, 0.35));
    meshSphere(part, [0.68, 0, 0], 0.22, quality.sphereBands, quality.sphereSegments, props(cadetColor, 0.4));
    for (const side of [1, -1]) {
        meshSphere(part, [0.72, -0.17, 0.09 * side], 0.07, 4, 6, props(white, 0.6));
        meshSphere(part, [0.72, -0.225, 0.09 * side], 0.035, 3, 6, props([20, 20, 30], 0.3));
        meshStrut(part, [0.85, 0, 0.08 * side], [0.98, 0.03, 0.2 * side], 0.015, 3, props(cadetColor, 0.4));
        meshSphere(part, [0.98, 0.03, 0.2 * side], 0.035, 3, 6, glowProps([255, 240, 120]));
    }

    // The glass dome
    meshSphere(part, [0.38, 0, 0], 0.62, quality.sphereBands, quality.sphereSegments, {
        ...meshProps(glassColor, 0.5, 0.35, false, quality.specular ? 0.9 : 0), 'shininess': 60
    });
    meshPlace(mesh, part, matRotZ(90 * deg), [0, 0, 0]);
    return mesh;
}


/**
 * The saucers' rim lights' mesh - eight lights around a saucer's rim (they spin)
 *
 * @returns {Object[]}
 */
export function rimLightsMesh() {
    const mesh = [];
    for (let ixLight = 0; ixLight < 8; ixLight++) {
        const angle = 2 * Math.PI * ixLight / 8;
        const [lightX, lightZ] = [1.36 * Math.cos(angle), 1.36 * Math.sin(angle)];
        meshBox(mesh, [lightX - 0.07, 0.02, lightZ - 0.07], [lightX + 0.07, 0.1, lightZ + 0.07], glowProps(white));
    }
    return mesh;
}


/**
 * The cornbread's mesh - the golden loaf, its browned top cut into squares, the crumb's lines on its front (as on the
 * album's cover), and a pat of butter, in its pan
 *
 * @param {Object} quality - The detail level
 * @returns {Object[]}
 */
export function loafMesh(quality) {
    const props = propsFn(quality);
    const pan = props(metal, 0.3);
    const crumbProps = props(crumb, 0.5);
    const mesh = [];

    // The pan
    meshBox(mesh, [-1.75, 0, -1.25], [1.75, 0.08, 1.25], pan);
    for (const side of [1, -1]) {
        meshBox(mesh, [-1.75, 0.08, 1.19 * side], [1.75, 0.55, 1.25 * side], pan);
        meshBox(mesh, [1.69 * side, 0.08, -1.25], [1.75 * side, 0.55, 1.25], pan);
    }

    // The squares - golden, with domed, browned tops - and the crumb's lines on the front squares
    for (const [squareX0, squareX1] of [[-1.6, -0.55], [-0.51, 0.51], [0.55, 1.6]]) {
        for (const [squareZ0, squareZ1] of [[-1.1, -0.02], [0.02, 1.1]]) {
            meshBox(mesh, [squareX0, 0.08, squareZ0], [squareX1, 1.0, squareZ1], props(gold, 0.35));
            meshSlab(mesh, [squareX0, 1.0, squareZ0], [squareX1, 1.24, squareZ1], 0.1, props(crust, 0.3));
            if (squareZ1 > 1) {
                for (const lineY of [0.32, 0.56, 0.8]) {
                    meshBox(mesh, [squareX0 + 0.12, lineY, 1.1], [squareX1 - 0.12, lineY + 0.045, 1.115], crumbProps);
                }
            }
        }
    }

    // The pat of butter, melting into a puddle
    meshBox(mesh, [-0.25, 1.24, -0.2], [0.25, 1.38, 0.2], props(butter, 0.5));
    meshSlab(mesh, [-0.5, 1.24, -0.42], [0.5, 1.26, 0.42], 0.08, props(butter, 0.45));
    return mesh;
}


/**
 * The dinner table's mesh - its top and legs, its linen runner, its places (a plate, a fork, and a knife each), its
 * candles in their candlesticks, and a bowl of cranberry jam
 *
 * @param {Object} quality - The detail level
 * @returns {Object[]}
 */
export function tableMesh(quality) {
    const {segments} = quality;
    const props = propsFn(quality);
    const silver = props([200, 204, 214], 0.3);
    const mesh = [];

    // The top, its edge, its legs, and the runner
    meshBox(mesh, [-12, -0.45, -4], [12, 0, 4], props(tableColor));
    meshBox(mesh, [-12.1, -0.55, -4.1], [12.1, -0.4, 4.1], props(tableEdge));
    for (const [legX, legZ] of [[-11, -3.2], [-11, 3.2], [11, -3.2], [11, 3.2], [0, -3.2], [0, 3.2]]) {
        meshBox(mesh, [legX - 0.3, -6, legZ - 0.3], [legX + 0.3, -0.55, legZ + 0.3], props(tableEdge));
    }
    meshBox(mesh, [-11.5, 0, -1.3], [11.5, 0.02, 1.3], props(linen, 0.35));

    // The places - each a plate, a fork, and a knife
    for (const [seatX, , seatZ] of tableSettings.seats) {
        const side = Math.sign(seatZ);
        const plate = [];
        meshFrustum(plate, 0, 0.06, 0.7, 0.7, segments, props(porcelain, 0.35));
        meshFrustum(plate, 0.06, 0.12, 0.7, 1.0, segments, props(porcelain, 0.35));
        meshDisk(plate, 0.06, 0.7, segments, [0, 0, 0], props(porcelain, 0.4));
        meshPlace(mesh, plate, matRotZ(90 * deg), [seatX, 0.02, 2.7 * side]);
        meshBox(mesh, [seatX - 1.35, 0.02, 2.7 * side - 0.6], [seatX - 1.25, 0.05, 2.7 * side + 0.6], silver);
        meshBox(mesh, [seatX + 1.25, 0.02, 2.7 * side - 0.65], [seatX + 1.36, 0.05, 2.7 * side + 0.65], silver);
    }

    // The candles in their candlesticks - each flame's glow is the set's
    for (const [flameX, flameY, flameZ] of tableSettings.flames) {
        const candle = [];
        meshFrustum(candle, 0, 0.1, 0.4, 0.4, segments, props([220, 190, 90], 0.3));
        meshFrustum(candle, 0.1, flameY - 1.3, 0.1, 0.1, segments, props([220, 190, 90], 0.3));
        meshFrustum(candle, flameY - 1.3, flameY - 0.2, 0.16, 0.16, segments, props(linen, 0.5));
        meshPlace(mesh, candle, matRotZ(90 * deg), [flameX, 0.02, flameZ]);
    }

    // The bowl of cranberry jam
    const bowl = [];
    meshFrustum(bowl, 0, 0.5, 0.6, 1.0, segments, props(porcelain, 0.35, true));
    meshDisk(bowl, 0.42, 0.93, segments, [0, 0, 0], glossProps(quality, [150, 15, 40]));
    meshPlace(mesh, bowl, matRotZ(90 * deg), [-3.2, 0.02, 0.6]);
    for (const [berryX, berryZ] of [[-3.4, 0.4], [-3, 0.85], [-2.9, 0.3], [-3.5, 0.9]]) {
        meshSphere(mesh, [berryX, 0.52, berryZ], 0.16, 4, 8, glossProps(quality, berryColor));
    }

    // The roast, on its platter - its body, its drumsticks, and their bones
    const platter = [];
    meshFrustum(platter, 0, 0.08, 1.3, 1.75, segments, props(porcelain, 0.35));
    meshDisk(platter, 0.08, 1.3, segments, [0, 0, 0], props(porcelain, 0.4));
    meshPlace(mesh, platter, matRotZ(90 * deg), [-7.6, 0.02, 0.1]);
    meshEllipsoid(mesh, [-7.6, 0.72, 0.1], [1.1, 0.62, 0.8], quality, props(roastColor, 0.3));
    for (const side of [1, -1]) {
        meshEllipsoid(mesh, [-6.75, 0.55, 0.1 + 0.62 * side], [0.5, 0.28, 0.26], quality, props(roastColor, 0.3));
        meshStrut(mesh, [-6.35, 0.55, 0.1 + 0.62 * side], [-5.95, 0.62, 0.1 + 0.7 * side], 0.06, 4, props(porcelain, 0.45));
    }

    // The pumpkin pie, and its dollop of cream
    const pie = [];
    meshFrustum(pie, 0, 0.3, 0.85, 1.05, segments, props(pieCrust, 0.35));
    meshDisk(pie, 0.26, 0.92, segments, [0, 0, 0], props(pumpkinColor, 0.35));
    meshTorus(pie, 0.3, 0.98, 0.07, segments, 4, props(pieCrust, 0.35));
    meshPlace(mesh, pie, matRotZ(90 * deg), [5.6, 0.02, 0.85]);
    meshSphere(mesh, [5.6, 0.38, 0.85], 0.2, 4, 8, props(white, 0.5));

    // The mashed potatoes, with a pat of butter
    const potatoBowl = [];
    meshFrustum(potatoBowl, 0, 0.45, 0.5, 0.85, segments, props(porcelain, 0.35, true));
    meshPlace(mesh, potatoBowl, matRotZ(90 * deg), [-5, 0.02, -0.5]);
    meshEllipsoid(mesh, [-5, 0.48, -0.5], [0.72, 0.32, 0.72], quality, props(potatoColor, 0.4));
    meshBox(mesh, [-5.12, 0.76, -0.6], [-4.88, 0.84, -0.4], props(butter, 0.5));

    // The corn on the cob, on a plate
    const cornPlate = [];
    meshFrustum(cornPlate, 0, 0.06, 0.8, 1.05, segments, props(porcelain, 0.35));
    meshPlace(mesh, cornPlate, matRotZ(90 * deg), [9.2, 0.02, 0.85]);
    const corn = cornMesh(quality);
    for (const angle of [-0.3, 0.1, 0.5]) {
        meshPlace(mesh, corn, matRotY(angle), [9.2, 0.27, 0.85 + angle]);
    }

    // A goblet of cranberry juice at each place
    for (const [seatX, , seatZ] of tableSettings.seats) {
        const goblet = [];
        meshFrustum(goblet, 0, 0.04, 0.28, 0.28, segments, props(porcelain, 0.4));
        meshFrustum(goblet, 0.04, 0.5, 0.05, 0.05, segments, props(porcelain, 0.4));
        meshFrustum(goblet, 0.5, 1.05, 0.12, 0.3, segments, {...meshProps(glassColor, 0.5, 0.4, true, quality.specular ? 0.9 : 0)});

        // The juice, filling the bowl to near its top - just inside the glass, and aglow with the light through it
        const juice = meshProps([175, 16, 48], 0.65, 1, false, 0);
        meshFrustum(goblet, 0.51, 0.85, 0.11, 0.222, segments, juice);
        meshDisk(goblet, 0.51, 0.11, segments, [1, 0, 0], juice);
        meshDisk(goblet, 0.85, 0.222, segments, [0, 0, 0], glossProps(quality, [140, 10, 40]));
        meshPlace(mesh, goblet, matRotZ(90 * deg), [seatX + 1.1, 0.02, 1.75 * Math.sign(seatZ)]);
    }
    return mesh;
}


/**
 * An ear of corn's mesh - its cob, along x, and its husk's leaves
 *
 * @param {Object} quality - The detail level
 * @returns {Object[]}
 */
export function cornMesh(quality) {
    const {segments} = quality;
    const props = propsFn(quality);
    const corn = [];
    meshFrustum(corn, -0.7, -0.5, 0.1, 0.2, segments, props(cornColor, 0.35));
    meshFrustum(corn, -0.5, 0.45, 0.2, 0.19, segments, props(cornColor, 0.35));
    meshFrustum(corn, 0.45, 0.7, 0.19, 0.06, segments, props(cornColor, 0.35));
    for (const side of [1, -1]) {
        meshFace(corn, [[-0.7, 0, 0], [-0.2, 0.26 * side, 0.14], [0.2, 0.3 * side, 0.02], [-0.3, 0.14 * side, -0.1]],
            [-0.3, 0, -1], props(huskColor, 0.3, true));
    }
    return corn;
}


/**
 * The gravy boat's mesh - its porcelain bowl, its spout, its handle, and the gravy in it, on its saucer
 *
 * @param {Object} quality - The detail level
 * @returns {Object[]}
 */
export function gravyBoatMesh(quality) {
    const {segments} = quality;
    const props = propsFn(quality);
    const china = props(porcelain, 0.35, true);
    const mesh = [];

    // The saucer
    const saucer = [];
    meshFrustum(saucer, 0, 0.08, 0.9, 1.45, segments, props(porcelain, 0.35));
    meshDisk(saucer, 0.08, 0.9, segments, [0, 0, 0], props(porcelain, 0.4));
    meshPlace(mesh, saucer, matRotZ(90 * deg), [0, 0, 0]);

    // The bowl - the bottom halves of ellipses, from its back to its spout, on a foot
    const rings = [];
    const steps = Math.max(6, Math.round(segments / 2));
    for (let step = 0; step <= steps; step++) {
        const boatX = -1 + 2 * step / steps;
        const halfWidth = 0.6 * Math.sqrt(Math.max(0.02, 1 - boatX * boatX));
        const depth = 0.55 * Math.sqrt(Math.max(0.02, 1 - boatX * boatX));
        const ring = [];
        for (let around = 0; around <= steps; around++) {
            const angle = Math.PI * around / steps;
            ring.push([boatX, 0.85 - depth * Math.sin(angle), halfWidth * Math.cos(angle)]);
        }
        rings.push(ring);
    }
    meshRings(mesh, rings, china, false);
    const foot = [];
    meshFrustum(foot, 0.08, 0.32, 0.3, 0.24, segments, props(porcelain, 0.35));
    meshPlace(mesh, foot, matRotZ(90 * deg), [0, 0, 0]);

    // The spout, the handle, and the gravy
    meshFace(mesh, [[0.9, 0.8, 0.22], [1.55, 1.0, 0.08], [1.55, 1.0, -0.08], [0.9, 0.8, -0.22]], [1.2, 0, 0], china);
    const handle = [];
    meshTorus(handle, 0, 0.32, 0.06, segments, 6, props(porcelain, 0.35));
    meshPlace(mesh, handle, matRotY(90 * deg), [-1.05, 0.8, 0]);
    const gravy = [];
    for (let around = 0; around < 2 * steps; around++) {
        const angle = 2 * Math.PI * around / (2 * steps);
        gravy.push([0.92 * Math.cos(angle), 0.68, 0.5 * Math.sin(angle)]);
    }
    meshFace(mesh, gravy, [0, 0, 0], glossProps(quality, gravyColor));
    return mesh;
}


/**
 * The cornucopia's mesh - a wicker horn that curls up behind its mouth, spilling corn and cranberries
 *
 * @param {Object} quality - The detail level
 * @returns {Object[]}
 */
export function cornucopiaMesh(quality) {
    const {segments} = quality;
    const props = propsFn(quality);
    const mesh = [];

    // The horn - rings along a curve from its mouth back and up to its tip, alternating light and dark wicker
    const steps = 3 * Math.round(segments / 2);
    const curve = (fraction) => {
        const [from, via, to] = [[0, 1.1, 0], [-4, 1.2, 0], [-4.3, 3.6, 0]];
        const rest = 1 - fraction;
        return vecAdd(vecAdd(vecScale(from, rest * rest), vecScale(via, 2 * rest * fraction)), vecScale(to, fraction * fraction));
    };
    const rings = [];
    for (let step = 0; step <= steps; step++) {
        const fraction = step / steps;
        const center = curve(fraction);
        const tangent = vecNormalize(vecSub(curve(Math.min(1, fraction + 0.01)), curve(Math.max(0, fraction - 0.01))));
        const across = [0, 0, 1];
        const up = vecNormalize(vecCross(across, tangent));
        const radius = 1.1 * (1 - fraction) ** 1.2 + 0.06;
        const ring = [];
        for (let around = 0; around < segments; around++) {
            const angle = 2 * Math.PI * around / segments;
            ring.push(vecAdd(center, vecAdd(vecScale(up, radius * Math.cos(angle)), vecScale(across, radius * Math.sin(angle)))));
        }
        rings.push(ring);
    }
    for (let step = 0; step < steps; step++) {
        meshRings(mesh, rings.slice(step, step + 2), props(step % 2 ? wickerDark : wicker, 0.3, true));
    }

    // The spill - corn and cranberries tumbling from its mouth
    const corn = cornMesh(quality);
    meshPlace(mesh, corn, facingMatrix([1, -0.2, 0.5]), [1.0, 0.35, 0.4]);
    meshPlace(mesh, corn, facingMatrix([0.8, -0.1, -0.6]), [0.6, 0.5, -0.5]);
    for (const [berryX, berryY, berryZ] of [[1.6, 0.2, -0.2], [1.9, 0.18, 0.5], [1.2, 0.22, 1.1], [2.3, 0.18, -0.7], [0.4, 0.3, 0.9]]) {
        meshSphere(mesh, [berryX, berryY, berryZ], 0.18, 4, 8, glossProps(quality, berryColor));
    }
    return mesh;
}


/**
 * The engines' exhaust's mesh - a glowing cone back along -x from its nozzle (x = 0), and its hot core
 *
 * @param {Object} quality - The detail level
 * @returns {Object[]}
 */
export function exhaustMesh(quality) {
    const {segments} = quality;
    const mesh = [];
    meshFrustum(mesh, 0, -1, 0.32, 0, segments, meshProps(flameColor, 1, 0.45, true, 0));
    meshFrustum(mesh, 0, -0.55, 0.17, 0, segments, meshProps(white, 1, 0.7, true, 0));
    return mesh;
}


/**
 * A biscuit's mesh - a floating moonlet of the gravy planet: golden, flaky, and browned on top (a unit radius, its
 * axis y)
 *
 * @param {Object} quality - The detail level
 * @returns {Object[]}
 */
export function biscuitMesh(quality) {
    const {segments} = quality;
    const props = propsFn(quality);
    const part = [];
    meshFrustum(part, -0.4, -0.3, 0.92, 1, segments, props(crust, 0.3));
    meshFrustum(part, -0.3, 0.05, 1, 1, segments, props(biscuitColor, 0.35));
    meshFrustum(part, 0.05, 0.1, 1, 1.03, segments, props(gold, 0.35));
    meshFrustum(part, 0.1, 0.32, 1.03, 0.96, segments, props(biscuitColor, 0.35));
    meshFrustum(part, 0.32, 0.45, 0.96, 0.7, segments, props(crust, 0.3));
    meshDisk(part, 0.45, 0.7, segments, [0, 0, 0], props(crust, 0.3));
    meshDisk(part, -0.4, 0.92, segments, [0, 0, 0], props(crust, 0.3));
    const mesh = [];
    meshPlace(mesh, part, matRotZ(90 * deg), [0, 0, 0]);
    return mesh;
}


/**
 * A neon grid's pyramid's mesh - dark, its edges drawn by the set (a unit half-base, and its apex at y 1.6)
 *
 * @returns {Object[]}
 */
export function pyramidMesh() {
    const mesh = [];
    const corners = [[-1, 0, -1], [1, 0, -1], [1, 0, 1], [-1, 0, 1]];
    corners.forEach((corner, ixCorner) => {
        meshFace(mesh, [corner, corners[(ixCorner + 1) % 4], pyramidApex], [0, 0.4, 0], glowProps([22, 8, 44]));
    });
    return mesh;
}


/**
 * A pyramid's apex
 *
 * @type {number[]}
 */
export const pyramidApex = [0, 1.6, 0];


/**
 * The striped sun's phases - its bands scroll down through them, one band's spacing over them all
 *
 * @type {number}
 */
export const sunPhases = 24;


/**
 * The striped sun's mesh - a disc facing -x, warm at its top and pink at its bottom, its lower half cut by bands that
 * widen toward its bottom, scrolling down
 *
 * @param {Object} quality - The detail level
 * @param {number} phase - The bands' scroll, 0 to 1 - one band's spacing
 * @returns {Object[]}
 */
export function sunMesh(quality, phase) {
    const mesh = [];
    const edges = [0.999];
    for (let ixGap = 0; ixGap < 6; ixGap++) {
        const center = 0.2 - 0.22 * (ixGap + phase);
        const width = 0.14 * (0.2 - center) / 1.2;
        edges.push(Math.max(-0.999, center + width / 2), Math.max(-0.999, center - width / 2));
    }
    edges.push(-0.999);
    const rows = Math.round(quality.segments / 2);
    for (let ixBand = 0; ixBand < edges.length - 1; ixBand += 2) {
        const [top, bottom] = [edges[ixBand], edges[ixBand + 1]];
        if (top <= bottom) {
            continue;
        }

        // Each band is rows of the disc's chords, colored from the top
        for (let row = 0; row < rows; row++) {
            const rowTop = top + (bottom - top) * row / rows;
            const rowBottom = top + (bottom - top) * (row + 1) / rows;
            const color = sunColor((rowTop + rowBottom) / 2);
            const halfTop = Math.sqrt(1 - rowTop * rowTop);
            const halfBottom = Math.sqrt(1 - rowBottom * rowBottom);
            meshFace(mesh, [[0, rowTop, -halfTop], [0, rowTop, halfTop], [0, rowBottom, halfBottom], [0, rowBottom, -halfBottom]],
                [1, 0, 0], glowProps(color));
        }
    }
    return mesh;
}


// The striped sun's color at a height on its disc, from its top (1) to its bottom (-1)
function sunColor(height) {
    const mix = (1 - height) / 2;
    return [255, Math.round(225 - 170 * mix), Math.round(90 + 80 * mix)];
}


/**
 * The mountains' mesh - a ridge of peaks on the horizon, dark against the sky, from z -6000 to 6000 (and the ridge's
 * points, for its neon outline)
 *
 * @returns {Object} The "mesh" and the "ridge" points
 */
export function mountainsNew() {
    const random = randomNew(1108);
    const ridge = [];
    for (let peak = 0; peak <= 48; peak++) {
        const peakZ = -6000 + 250 * peak;
        const height = (peak % 2 ? 140 : 380) + random() * (Math.abs(peakZ) < 1200 ? 220 : 620);
        ridge.push([0, height, peakZ]);
    }
    const mesh = [];
    const props = glowProps([16, 6, 34]);
    ridge.slice(1).forEach((point, ixPoint) => {
        const previous = ridge[ixPoint];
        meshFace(mesh, [[0, -10, previous[2]], [0, -10, point[2]], point, previous], [1, 0, 0], props);
    });
    return {mesh, ridge};
}


/**
 * The mountains on the horizon
 *
 * @type {Object}
 */
export const mountains = mountainsNew();


/**
 * Create a random number generator - a Park-Miller generator, so that a set is the same each time
 *
 * @param {number} seed - The generator's seed
 * @returns {function} The generator - it returns a number from 0 to 1
 */
export function randomNew(seed) {
    let state = seed;
    return () => {
        state = (state * 48271) % 2147483647;
        return state / 2147483647;
    };
}


/**
 * Create the meshes for a detail level
 *
 * @param {Object} quality - The detail level
 * @returns {Object} The "flagship" and its "exhaust", the "saucers" (each cadet's, in the saucers' colors' order) and
 *     their "rimLights", a "biscuit", a "pyramid", the "loaf", the "table", the "gravyBoat", the "cornucopia", a "berry"
 *     and a "drop" of gravy, a "globe", "rings", the "suns" (the striped sun's phases), the "mountains", and the "floor"
 */
export function meshesNew(quality) {
    const globe = [];
    meshSphere(globe, [0, 0, 0], 1, quality.earthBands, quality.earthSegments, meshProps(white, 0.08, 1, false, 0));
    const rings = [];
    meshAnnulus(rings, 1.3, 2.2, quality.earthSegments, meshProps(white, 0.3, 1, true, 0));
    const berry = [];
    meshSphere(berry, [0, 0, 0], 1, quality.sphereBands, quality.sphereSegments, glossProps(quality, berryColor));
    const drop = [];
    meshSphere(drop, [0, 0, 0], 1, quality.sphereBands, quality.sphereSegments, glossProps(quality, gravyColor));
    const floor = [];
    const floorPoints = [[-600, 0, -9000], [9000, 0, -9000], [9000, 0, 9000], [-600, 0, 9000]];
    const floorUVs = floorPoints.map(([pointX, , pointZ]) => [pointX / gridCell, pointZ / gridCell]);
    meshFace(floor, floorPoints, [0, -1, 0], glowProps(white), null, floorUVs);
    return {
        'flagship': flagshipMesh(quality),
        'exhaust': exhaustMesh(quality),
        'saucers': saucerColors.map((color) => saucerMesh(quality, color)),
        'rimLights': rimLightsMesh(),
        'biscuit': biscuitMesh(quality),
        'pyramid': pyramidMesh(),
        'loaf': loafMesh(quality),
        'table': tableMesh(quality),
        'gravyBoat': gravyBoatMesh(quality),
        'cornucopia': cornucopiaMesh(quality),
        berry,
        drop,
        globe,
        rings,
        'suns': Array.from({'length': sunPhases}, (unused, ixPhase) => sunMesh(quality, ixPhase / sunPhases)),
        'mountains': mountains.mesh,
        floor
    };
}


// The meshes of each detail level, made on first use
const meshCache = new Map();


/**
 * The meshes of a detail level, made on first use
 *
 * @param {number} level - The detail level
 * @returns {Object} The meshes - see [meshesNew]{@link module:movies/cornbread/models.meshesNew}
 */
export function cornbreadMeshes(level) {
    if (!meshCache.has(level)) {
        meshCache.set(level, meshesNew(qualityLevels[level]));
    }
    return meshCache.get(level);
}


//
// Surfaces
//


/**
 * A sphere's image (or the sky's) - each texel's color, from its point on the unit sphere. Its columns are eastward
 * from 0 longitude (+x), and its rows northward from the south pole.
 *
 * @param {number} width - The image's width, in texels
 * @param {number} height - The image's height, in texels
 * @param {function} colorFn - The color function, colorFn(pointX, pointY, pointZ, color), which sets the [r, g, b]
 *     color
 * @returns {module:lib/surfaces~TextureImage}
 */
export function sphereImage(width, height, colorFn) {
    const pixels = new Uint8ClampedArray(width * height * 4);
    const color = [0, 0, 0];
    for (let row = 0; row < height; row++) {
        const lat = (-90 + 180 * (row + 0.5) / height) * deg;
        for (let column = 0; column < width; column++) {
            const lon = 360 * (column + 0.5) / width * deg;
            colorFn(Math.cos(lat) * Math.cos(lon), Math.sin(lat), -Math.cos(lat) * Math.sin(lon), color);
            const offset = 4 * (row * width + column);
            pixels.set(color, offset);
            pixels[offset + 3] = 255;
        }
    }
    return {width, height, pixels};
}


// Mix two colors into a color
function colorMix(colorA, colorB, mix, color) {
    for (let channel = 0; channel < 3; channel++) {
        color[channel] = colorA[channel] + (colorB[channel] - colorA[channel]) * mix;
    }
}


/**
 * The skies' and planets' color functions, by surface name (see
 * [sphereImage]{@link module:movies/cornbread/models.sphereImage})
 *
 * @type {Object}
 */
export const surfaceColorFns = {
    // The neon sky - an indigo night over a magenta horizon that glows orange toward the sun (+x), with streaks of cloud
    'neonSky': (pointX, pointY, pointZ, color) => {
        const horizon = Math.exp(-Math.abs(pointY) * (pointY > 0 ? 5 : 30));
        const toSun = Math.max(0, pointX) ** 3;
        const streak = smoothstep(0.5, 0.8, fractalNoise(3 * pointX, 28 * pointY, 3 * pointZ, 3)) * Math.exp(-Math.abs(pointY - 0.08) * 12);
        colorMix([16, 6, 42], [150, 36, 140], horizon, color);
        colorMix(color, [255, 120, 90], horizon * toSun, color);
        colorMix(color, [255, 110, 200], 0.35 * streak, color);
    },

    // The nebula's sky - crimson and violet clouds
    'nebulaSky': (pointX, pointY, pointZ, color) => {
        const crimson = smoothstep(0.42, 0.8, fractalNoise(2.5 * pointX + 1, 2.5 * pointY, 2.5 * pointZ, 4));
        const violet = smoothstep(0.5, 0.85, fractalNoise(3 * pointX, 3 * pointY + 5, 3 * pointZ, 4));
        colorMix([24, 6, 26], [150, 22, 58], crimson, color);
        colorMix(color, [86, 34, 140], violet * 0.8, color);
    },

    // The gravy planet's sky - a deep purple, with an amber haze along the planet's plane
    'gravySky': (pointX, pointY, pointZ, color) => {
        const haze = Math.exp(-(((pointY + 0.15) / 0.3) ** 2)) * (0.5 + 0.5 * fractalNoise(2 * pointX, 6 * pointY, 2 * pointZ, 3));
        colorMix([22, 10, 38], [120, 66, 34], haze, color);
    },

    // The feast's sky - the album cover's purple night, lighter behind the red planet
    'feastSky': (pointX, pointY, pointZ, color) => {
        const toward = Math.max(0, -0.4 * pointX + 0.25 * pointY - 0.88 * pointZ);
        const glow = toward ** 6 * (0.7 + 0.3 * fractalNoise(3 * pointX, 3 * pointY, 3 * pointZ, 3));
        const clouds = smoothstep(0.55, 0.85, fractalNoise(2 * pointX + 3, 2 * pointY, 2 * pointZ, 4));
        colorMix([28, 14, 52], [74, 32, 116], glow, color);
        colorMix(color, [52, 22, 84], clouds * 0.6, color);
    },

    // The red planet - cranberry red, mottled, with frosted poles
    'redPlanet': (pointX, pointY, pointZ, color) => {
        const mottle = fractalNoise(3 * pointX, 3 * pointY, 3 * pointZ, 5);
        colorMix([120, 14, 40], [236, 86, 104], smoothstep(0.25, 0.8, mottle), color);
        colorMix(color, [255, 222, 230], smoothstep(0.82, 0.9, Math.abs(pointY) + 0.08 * mottle), color);
    },

    // The gravy planet - swirling bands of gravy
    'gravyPlanet': (pointX, pointY, pointZ, color) => {
        const swirl = 1.4 * fractalNoise(2 * pointX, 2 * pointY, 2 * pointZ, 4);
        const band = 0.5 + 0.5 * Math.sin((7 * pointY + swirl) * Math.PI);
        colorMix([78, 38, 16], [196, 136, 66], band, color);
        colorMix(color, [150, 88, 38], smoothstep(0.6, 0.8, fractalNoise(5 * pointX, 12 * pointY, 5 * pointZ, 3)), color);
    }
};


/**
 * The gravy planet's rings' image - bands of gravy droplets, from the rings' inside out
 *
 * @param {number} width - The image's width, in texels
 * @returns {module:lib/surfaces~TextureImage}
 */
export function ringsImage(width) {
    const pixels = new Uint8ClampedArray(width * 2 * 4);
    for (let column = 0; column < width; column++) {
        const radial = column / (width - 1);
        const density = smoothstep(0, 0.08, radial) * smoothstep(1, 0.9, radial) * (0.45 + 0.55 * fractalNoise(22 * radial, 0.5, 0.5, 3));
        for (const row of [0, 1]) {
            pixels.set([190, 128, 62, Math.round(230 * density)], 4 * (row * width + column));
        }
    }
    return {width, 'height': 2, pixels};
}


/**
 * The neon grid's cell's image - a neon line along two of its edges, glowing into the dark, so that the cells repeat
 * as a grid
 *
 * @param {number} size - The image's width and height, in texels
 * @returns {module:lib/surfaces~TextureImage}
 */
export function gridImage(size) {
    const pixels = new Uint8ClampedArray(size * size * 4);
    const color = [0, 0, 0];
    for (let row = 0; row < size; row++) {
        for (let column = 0; column < size; column++) {
            // The distance to the nearest line, in texels - the lines are on the cell's first row and column
            const distance = Math.min(Math.min(row, size - row), Math.min(column, size - column));
            const core = Math.exp(-((distance / 1.3) ** 2));
            const glow = Math.exp(-distance / 7);
            colorMix([14, 4, 30], [255, 50, 190], 0.55 * glow, color);
            colorMix(color, [255, 225, 250], core, color);
            pixels.set(color, 4 * (row * size + column));
            pixels[4 * (row * size + column) + 3] = 255;
        }
    }
    return {'width': size, 'height': size, pixels};
}


// The surfaces' images' functions, by surface name
const surfaceImageFns = {
    'grid': () => gridImage(128),
    'gravyRings': () => ringsImage(256)
};


// The surfaces, made on first use
const surfaces = new Map();


/**
 * A surface, made on first use - a sky's ("neonSky", "nebulaSky", "gravySky", or "feastSky"), a planet's ("redPlanet"
 * or "gravyPlanet"), the gravy planet's rings' ("gravyRings"), or the neon grid's ("grid")
 *
 * @param {string} name - The surface's name
 * @returns {module:lib/surfaces~Surface}
 */
export function cornbreadSurface(name) {
    let named = surfaces.get(name);
    if (named === undefined) {
        const color = name in surfaceImageFns ? surfaceImageFns[name]() : sphereImage(512, 256, surfaceColorFns[name]);
        named = {color, 'lights': null, 'detail': null};
        surfaces.set(name, named);
    }
    return named;
}
