// Licensed under the MIT License
// https://github.com/craigahobbs/craigahobbs.github.io/blob/main/LICENSE

/**
 * The detail levels, and the meshes of the ship, the Earth, the gas giant Alpha Centauri Ab, and the starfield, and
 * the scene objects built from them
 *
 * @module lib/models
 */

import {
    cameraOrbit, meshAnnulus, meshBox, meshDisk, meshFrustum, meshPlace, meshProps, meshSphere, meshSphereBand, meshStrut,
    meshTorus, sceneAddGlow, sceneAddLabel, sceneAddMesh, sceneAddPath, sceneAddStars, sceneNew, sceneSetSky
} from './scene.js';
import {
    deg, facingMatrix, matApply, matRotX, matRotY, matRotZ, matScale, vecAdd, vecCross, vecLength, vecNormalize, vecScale,
    vecSub
} from './math3d.js';
import {smoothstep, surface} from './surfaces.js';


/**
 * The rendering detail levels
 *
 * @type {Object[]}
 */
export const qualityLevels = [
    {
        'name': 'Low', 'bandStep': 4, 'stars': 300, 'earthBands': 20, 'earthSegments': 40, 'clouds': false,
        'specular': false, 'segments': 10, 'ringMajor': 18, 'ringMinor': 4, 'sphereBands': 5,
        'sphereSegments': 8, 'shipFine': false, 'particles': 0, 'glow': false
    },
    {
        'name': 'Medium', 'bandStep': 3, 'stars': 600, 'earthBands': 28, 'earthSegments': 56, 'clouds': false,
        'specular': true, 'segments': 14, 'ringMajor': 24, 'ringMinor': 6, 'sphereBands': 6,
        'sphereSegments': 12, 'shipFine': false, 'particles': 12, 'glow': false
    },
    {
        'name': 'High', 'bandStep': 2.5, 'stars': 1000, 'earthBands': 36, 'earthSegments': 72, 'clouds': true,
        'specular': true, 'segments': 18, 'ringMajor': 32, 'ringMinor': 8, 'sphereBands': 8,
        'sphereSegments': 16, 'shipFine': true, 'particles': 24, 'glow': true
    },
    {
        'name': 'Ultra', 'bandStep': 2, 'stars': 1600, 'earthBands': 44, 'earthSegments': 88, 'clouds': true,
        'specular': true, 'segments': 24, 'ringMajor': 48, 'ringMinor': 10, 'sphereBands': 10,
        'sphereSegments': 20, 'shipFine': true, 'particles': 40, 'glow': true
    }
];


/** The Earth's display radius */
export const earthDisplayRadius = 6;

/** The Earth's turning rate, in radians per second */
export const earthSpin = 2 * Math.PI / 90;

/** The viewer's default yaw, in degrees */
export const viewerYaw = 30;

/** The viewer's default pitch, in degrees */
export const viewerPitch = 22;

/** The viewer camera's distance from the ship */
export const viewerDistance = 24;


/**
 * The ship component labels and their anchor points (ship coordinates)
 *
 * @type {Object[]}
 */
export const shipLabels = [
    {'text': 'Command module', 'point': [4.6, 0.8, 0]},
    {'text': 'Higgs factory ring', 'point': [1.4, 3, 0]},
    {'text': 'Radiators', 'point': [-0.8, 0, 3.3]},
    {'text': 'Higgs decay chamber', 'point': [-3.4, -1.1, 0]},
    {'text': 'Magnetic nozzle', 'point': [-6.6, 1.7, 0]},
    {'text': 'Mass-suppression bubble', 'point': [0, -3.8, 0]}
];


/**
 * The ship viewer's scene
 *
 * @param {Object} view - The viewer's "yaw", "pitch", "zoom", "spin", "time", "drive", and "labels"
 * @param {number} level - The detail level
 * @returns {module:lib/scene~Scene}
 */
export function viewerScene(view, level) {
    const quality = qualityLevels[level];
    const scene = sceneNew(cameraOrbit(view, [0, 0, 0], viewerDistance), [-0.45, 0.6, -0.65]);
    sceneAddStarfield(scene, quality, 0);
    const shipMatrix = matRotY(view.spin * deg);
    const drive = {'power': 1, 'bubble': view.drive ? 1 : 0, 'plume': view.drive};
    sceneAddShip(scene, meshes(level), quality, shipMatrix, [0, 0, 0], view.time, drive);
    if (view.labels) {
        for (const label of shipLabels) {
            sceneAddLabel(scene, matApply(shipMatrix, label.point), label.text);
        }
    }
    return scene;
}


/**
 * Add the Earth, its clouds, and its atmosphere to a scene
 *
 * @param {module:lib/scene~Scene} scene - The scene
 * @param {Object} levelMeshes - The detail level's meshes
 * @param {number[]} position - The Earth's position
 * @param {number} time - The time, in seconds
 * @param {number} [radius] - The Earth's radius (the default is its display radius)
 */
export function sceneAddEarth(scene, levelMeshes, position, time, radius = earthDisplayRadius) {
    const scale = radius / earthDisplayRadius;
    sceneAddGlow(scene, position, radius * 1.13, 'atmosphere', -radius);
    sceneAddMesh(scene, levelMeshes.earth, matScale(matRotY(time * earthSpin), scale), position, surface('earth'));
    if (levelMeshes.clouds !== null) {
        sceneAddMesh(scene, levelMeshes.clouds, matScale(matRotY(time * earthSpin * 1.3), scale), position, surface('clouds'));
    }
    sceneAddGlow(scene, position, radius * 1.02, 'haze', radius * 0.98);
}


/**
 * Add the atmosphere's glow along a planet's horizon, as seen from an eye point, to a scene
 *
 * @param {module:lib/scene~Scene} scene - The scene
 * @param {number[]} center - The planet's center
 * @param {number} radius - The atmosphere's radius
 * @param {number[]} eye - The eye
 * @param {boolean} soft - If true, the glow's edge is soft
 */
export function sceneAddHorizon(scene, center, radius, eye, soft) {
    const toEye = vecSub(eye, center);
    const distance = vecLength(toEye);
    const ratio = radius / distance;
    const circleCenter = vecAdd(center, vecScale(toEye, ratio * ratio));
    const circleRadius = radius * Math.sqrt(1 - ratio * ratio);
    const axisA = vecNormalize(vecCross(toEye, [0, 0, 1]));
    const axisB = vecNormalize(vecCross(toEye, axisA));
    const points = [];
    for (let segment = 0; segment < 120; segment++) {
        const angle = segment * 3 * deg;
        const offset = vecAdd(vecScale(axisA, circleRadius * Math.cos(angle)), vecScale(axisB, circleRadius * Math.sin(angle)));
        points.push(vecAdd(circleCenter, offset));
    }
    const offset = 0.15 * radius;
    sceneAddPath(scene, points, {'color': [90, 150, 255, 0.35], 'width': 16, soft, offset});
    sceneAddPath(scene, points, {'color': [150, 205, 255, 0.9], 'width': 3, offset});
}


// The ship's strobes' period and flash, in seconds
const strobePeriod = 1.6;
const strobeFlash = 0.1;


/**
 * Add the ship to a scene - its navigation lights, strobes, and marker lights, with its mass-suppression bubble and
 * particles, and its exhaust plume
 *
 * @param {module:lib/scene~Scene} scene - The scene
 * @param {Object} levelMeshes - The detail level's meshes
 * @param {Object} quality - The detail level
 * @param {number[]} matrix - The ship's model matrix
 * @param {number[]} position - The ship's position
 * @param {number} time - The time, in seconds
 * @param {Object} drive - The ship's state - its "power" (its lights and its ring's glow, 0 to 1), its "bubble" (the
 *     mass-suppression bubble's strength, 0 to 1), and its "plume" (true if the drive is firing)
 */
export function sceneAddShip(scene, levelMeshes, quality, matrix, position, time, drive) {
    sceneAddMesh(scene, levelMeshes.ship, matrix, position);
    const shipPoint = (point) => vecAdd(matApply(matrix, point), position);
    const glow = (point, radius, gradient, offset) => {
        sceneAddGlow(scene, shipPoint(point), radius * shipScale, gradient, offset * shipScale);
    };
    const shipScale = vecLength(matApply(matrix, [1, 0, 0]));
    const {power, bubble} = drive;

    // The Higgs factory ring's glow
    const ringPoints = [];
    for (let segment = 0; segment < 24; segment++) {
        const angle = segment * 15 * deg;
        ringPoints.push(shipPoint([1.4, 2.7 * Math.cos(angle), 2.7 * Math.sin(angle)]));
    }
    const pulse = 0.5 + 0.5 * Math.sin(time * 4);
    sceneAddPath(
        scene, ringPoints, {'color': [120, 230, 255, (0.15 + 0.2 * pulse) * power], 'width': 3 + 2 * pulse, 'soft': quality.glow}
    );

    // The navigation lights - red to port, green to starboard - and the strobes, at the bow and the stern, flashing
    if (power > 0) {
        glow([-0.7, 0, 3.5], 0.4, 'navRed', 0);
        glow([-0.7, 0, -3.5], 0.4, 'navGreen', 0);
        if (time % strobePeriod < strobeFlash) {
            glow([6.9, 0, 0], 0.7, 'strobe', 0);
            glow([-3.4, 1.15, 0], 0.7, 'strobe', 0);
        }

        // With fine detail, the amber marker lights on the ring's detectors
        if (quality.shipFine) {
            for (const [markerY, markerZ] of [[3.15, 0], [0, 3.15], [-3.15, 0], [0, -3.15]]) {
                glow([1.4, markerY, markerZ], 0.25, 'spark', 0);
            }
        }
    }

    // The exhaust plume and the engine's glow
    if (drive.plume) {
        sceneAddMesh(scene, levelMeshes.plume, matrix, position);
        glow([-6.9, 0, 0], 2.6, 'engine', 0.5);
    }
    if (bubble === 0) {
        return;
    }

    // The mass-suppression bubble's field lines - three meridians and the waist
    const bubblePulse = 1 + 0.03 * Math.sin(time * 3);
    const radiusX = 8.4 * bubblePulse;
    const radius = 3.8 * bubblePulse;
    const rings = [[], [], [], []];
    for (let segment = 0; segment < 32; segment++) {
        const angle = segment * 11.25 * deg;
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        for (let ixRing = 0; ixRing < 3; ixRing++) {
            const meridian = ixRing * 60 * deg;
            rings[ixRing].push(shipPoint([radiusX * cos, radius * sin * Math.cos(meridian), radius * sin * Math.sin(meridian)]));
        }
        rings[3].push(shipPoint([0, radius * cos, radius * sin]));
    }
    const dashOffset = (time * 24) % 14;
    for (const ring of rings) {
        sceneAddPath(scene, ring, {'color': [120, 220, 255, 0.4 * bubble], 'width': 1, 'dash': [4, 3], dashOffset});
    }

    // The Higgs bosons streaming along the bubble's meridians
    const particleCount = quality.particles;
    for (let particle = 0; particle < particleCount; particle++) {
        const meridian = (particle % 3) * 60 * deg;
        const angle = 2 * Math.PI * ((time * 0.15 + particle / particleCount) % 1);
        const ring = radius * Math.sin(angle);
        const point = [radiusX * Math.cos(angle), ring * Math.cos(meridian), ring * Math.sin(meridian)];
        glow(point, 0.22 * bubble, 'particle', 0);
    }
}


/**
 * Create the ship's module meshes for a detail level, in assembly order - the spine, the command module, the field
 * modulator spokes, the Higgs factory ring, the radiators, the Higgs decay chamber, and the magnetic nozzle (ship
 * coordinates - the ship points along +x). The spine is a truss, with its tanks; the command module has its windows,
 * its bridge, its thrusters, and its antennas; the spokes are braced; the ring has its magnets and its detectors; the
 * radiators are panels on booms; the chamber is strapped and fed by its beam pipes; and the nozzle has its coils, its
 * ribs, and its thrusters. With the detail level's fine ship detail, the hull is plated in panels, the spine carries
 * its equipment and its cable trays, the command module has its handrails and its hatch, the ring's magnets are
 * flanged, the radiators are framed, and the nozzle is ribbed more closely.
 *
 * @param {Object} quality - The detail level
 * @returns {Object[][]}
 */
export function shipPartsNew(quality) {
    const {segments, shipFine} = quality;
    const specular = quality.specular ? 0.45 : 0;
    const props = (color, ambient = 0.2, doubleSided = false) => meshProps(color, ambient, 1, doubleSided, specular);
    const hullProps = props([196, 202, 214]);
    const panelProps = props([186, 192, 206]);
    const trussProps = props([140, 144, 156]);
    const darkProps = props([74, 80, 96]);
    const goldProps = props([210, 170, 90], 0.3);
    const tankProps = props([226, 220, 204]);
    const radiatorProps = props([205, 96, 52], 0.25);
    const ringProps = meshProps([80, 200, 255], 0.55, 1, false, specular);
    const windowProps = meshProps([255, 214, 140], 1, 1, false, 0);
    const strutSides = segments > 14 ? 6 : 4;
    const spine = [];
    const command = [];
    const spokes = [];
    const ring = [];
    const radiators = [];
    const chamber = [];
    const nozzle = [];

    // Faces that alternate between two face properties - lit panes between dark mullions, or the hull's panels
    const alternate = (faces, propsOdd, isOdd) => faces.map((face, ixFace) => (isOdd(ixFace) ? {...face, ...propsOdd} : face));

    // A band of the hull about the x-axis - with fine detail, it's plated in panels of alternating shades
    const hullBand = (x0, x1, radius0, radius1) => {
        const rows = shipFine ? Math.ceil(Math.abs(x1 - x0) / 0.3) : 1;
        for (let row = 0; row < rows; row++) {
            const band = [];
            const [fraction0, fraction1] = [row / rows, (row + 1) / rows];
            meshFrustum(
                band, x0 + (x1 - x0) * fraction0, x0 + (x1 - x0) * fraction1,
                radius0 + (radius1 - radius0) * fraction0, radius0 + (radius1 - radius0) * fraction1, segments, hullProps
            );
            command.push(...alternate(band, panelProps, (ixFace) => shipFine && (row + ixFace) % 2 === 1));
        }
    };

    // The spine - its core, and the truss around it - four longerons, and square frames and diagonal braces in each bay
    meshBox(spine, [-3.4, -0.13, -0.13], [3, 0.13, 0.13], darkProps);
    const bays = Math.round(segments / 3);
    const corners = [[0.3, 0.3], [0.3, -0.3], [-0.3, -0.3], [-0.3, 0.3]];
    const bayX = (bay) => -3 + 5.9 * bay / bays;
    corners.forEach(([cornerY, cornerZ], ixCorner) => {
        const [nextY, nextZ] = corners[(ixCorner + 1) % 4];
        meshStrut(spine, [-3, cornerY, cornerZ], [2.9, cornerY, cornerZ], 0.035, 4, trussProps);
        for (let bay = 0; bay <= bays; bay++) {
            meshStrut(spine, [bayX(bay), cornerY, cornerZ], [bayX(bay), nextY, nextZ], 0.025, 4, trussProps);
            if (bay < bays) {
                const [fromY, fromZ, toY, toZ] = bay % 2 ? [cornerY, cornerZ, nextY, nextZ] : [nextY, nextZ, cornerY, cornerZ];
                meshStrut(spine, [bayX(bay), fromY, fromZ], [bayX(bay + 1), toY, toZ], 0.02, 4, trussProps);
            }
        }
    });

    // The spine's tanks - the long tanks above and below it, strapped, and the spherical tanks behind the command module
    const tank = [];
    meshFrustum(tank, -1.85, -1.7, 0.1, 0.2, segments, tankProps);
    meshFrustum(tank, -1.7, 0.1, 0.2, 0.2, segments, tankProps);
    meshFrustum(tank, 0.1, 0.25, 0.2, 0.1, segments, tankProps);
    meshDisk(tank, -1.85, 0.1, segments, [0, 0, 0], tankProps);
    meshDisk(tank, 0.25, 0.1, segments, [-1, 0, 0], tankProps);
    for (const strapX of [-1.2, -0.4]) {
        meshFrustum(tank, strapX, strapX + 0.06, 0.21, 0.21, segments, goldProps);
    }
    for (const side of [1, -1]) {
        meshPlace(spine, tank, matRotX(0), [0, 0.56 * side, 0]);
    }
    for (let sphere = 0; sphere < 4; sphere++) {
        const angle = sphere * 90 * deg;
        meshSphere(
            spine, [2.4, 0.66 * Math.cos(angle), 0.66 * Math.sin(angle)], 0.28, quality.sphereBands, quality.sphereSegments,
            tankProps
        );
    }

    // The spine's equipment boxes, in its bays, and its cable trays
    if (shipFine) {
        for (let bay = 0; bay < bays; bay++) {
            const side = bay % 2 ? 1 : -1;
            const boxX = bayX(bay) + 0.15;
            const [zNear, zFar] = side > 0 ? [0.13, 0.24] : [-0.24, -0.13];
            meshBox(spine, [boxX, -0.09, zNear], [boxX + 0.3, 0.09, zFar], bay % 3 ? darkProps : goldProps);
        }
        for (const side of [1, -1]) {
            const [yNear, yFar] = side > 0 ? [0.13, 0.17] : [-0.17, -0.13];
            meshBox(spine, [-3, yNear, -0.05], [2.9, yFar, 0.05], trussProps);
        }
    }

    // The command module - its hull's bands and collars, its windows (lit panes between dark mullions), its ogive nose
    // and docking port, its bridge's windows, its four thruster quads, and its antennas - a dish on a mast, and a whip
    meshDisk(command, 3, 0.8, segments, [4, 0, 0], darkProps);
    meshFrustum(command, 3, 3.12, 0.8, 0.8, segments, darkProps);
    hullBand(3.12, 4.25, 0.75, 0.75);
    const windows = [];
    meshFrustum(windows, 4.25, 4.6, 0.76, 0.76, segments, windowProps);
    command.push(...alternate(windows, darkProps, (ixFace) => ixFace % 2 === 1));
    hullBand(4.6, 5.2, 0.75, 0.75);
    meshFrustum(command, 5.2, 5.28, 0.79, 0.79, segments, darkProps);
    hullBand(5.28, 5.8, 0.75, 0.68);
    hullBand(5.8, 6.3, 0.68, 0.47);
    hullBand(6.3, 6.62, 0.47, 0.24);
    meshStrut(command, [6.6, 0, 0], [6.82, 0, 0], 0.22, segments, darkProps, true);
    const bridge = [];
    meshStrut(bridge, [5.45, 0.6, 0], [5.45, 0.84, 0], 0.2, segments, windowProps);
    command.push(...alternate(bridge, darkProps, (ixFace) => ixFace % 2 === 1));
    meshStrut(command, [5.45, 0.84, 0], [5.45, 0.9, 0], 0.23, segments, hullProps, true);
    for (let quad = 0; quad < 4; quad++) {
        const pod = [];
        meshBox(pod, [-0.1, 0.72, -0.09], [0.1, 0.88, 0.09], darkProps);
        meshStrut(pod, [0, 0.8, 0.09], [0, 0.8, 0.17], 0.035, 4, trussProps);
        meshStrut(pod, [0, 0.8, -0.09], [0, 0.8, -0.17], 0.035, 4, trussProps);
        meshStrut(pod, [0, 0.88, 0], [0, 0.96, 0], 0.035, 4, trussProps);
        meshPlace(command, pod, matRotX((45 + 90 * quad) * deg), [5, 0, 0]);
    }
    meshStrut(command, [3.8, 0.7, 0], [3.8, 1.45, 0], 0.04, 4, trussProps);
    const dish = [];
    meshFrustum(dish, 0, 0.14, 0.04, 0.42, segments, props([220, 224, 232], 0.3, true));
    meshStrut(dish, [0, 0, 0], [0.32, 0, 0], 0.015, 3, trussProps);
    meshPlace(command, dish, facingMatrix([-0.5, 1, 0.6]), [3.8, 1.45, 0]);
    meshStrut(command, [4, -0.72, 0], [4, -1.55, 0], 0.015, 3, trussProps);

    // The command module's handrails and its hatch
    if (shipFine) {
        for (const angle of [30, 150, 210, 330]) {
            const railPoint = (railX) => [railX, 0.8 * Math.cos(angle * deg), 0.8 * Math.sin(angle * deg)];
            meshStrut(command, railPoint(3.2), railPoint(4.15), 0.012, 3, goldProps);
            meshStrut(command, railPoint(4.7), railPoint(5.12), 0.012, 3, goldProps);
        }
        meshBox(command, [3.4, -0.25, -0.79], [3.9, 0.25, -0.7], darkProps);
    }

    // The field modulator spokes - the hub's collar, and four braced spokes, each with a field modulator mid-span (the
    // braces meet the ring's detector apart, so that their sides don't share a plane)
    meshStrut(spokes, [1, 0, 0], [1.8, 0, 0], 0.42, segments, darkProps, true);
    for (let spoke = 0; spoke < 4; spoke++) {
        const part = [];
        meshStrut(part, [1.05, 0.4, 0], [1.24, 2.36, 0], 0.06, strutSides, trussProps);
        meshStrut(part, [1.75, 0.4, 0], [1.56, 2.36, 0], 0.06, strutSides, trussProps);
        meshStrut(part, [1.4, 0.4, 0], [1.4, 2.42, 0], 0.045, strutSides, trussProps);
        meshStrut(part, [1.4, 1.15, 0], [1.4, 1.75, 0], 0.15, strutSides, goldProps, true);
        meshStrut(part, [1.4, 1.38, 0], [1.4, 1.52, 0], 0.16, strutSides, meshProps([120, 230, 255], 1, 1, false, 0));
        meshPlace(spokes, part, matRotX(spoke * 90 * deg), [0, 0, 0]);
    }

    // The Higgs factory ring, its magnets between the spokes (flanged, with fine detail - the flanges close the magnets'
    // ends, so that no two faces share a plane), and its detectors, where the spokes meet it
    meshTorus(ring, 1.4, 2.7, 0.3, quality.ringMajor, quality.ringMinor, ringProps);
    for (let magnet = 0; magnet < 12; magnet++) {
        const angle = (15 + 30 * magnet) * deg;
        const center = [1.4, 2.7 * Math.cos(angle), 2.7 * Math.sin(angle)];
        const tangent = [0, -0.26 * Math.sin(angle), 0.26 * Math.cos(angle)];
        meshStrut(ring, vecSub(center, tangent), vecAdd(center, tangent), 0.36, quality.ringMinor + 2, darkProps, !shipFine);
        if (shipFine) {
            for (const end of [1, -1]) {
                const flange = vecAdd(center, vecScale(tangent, end));
                meshStrut(ring, flange, vecAdd(center, vecScale(tangent, 0.82 * end)), 0.42, quality.ringMinor + 2, goldProps, true);
            }
        }
    }
    for (let detector = 0; detector < 4; detector++) {
        const box = [];
        meshBox(box, [1, 2.3, -0.3], [1.8, 3.1, 0.3], goldProps);
        meshPlace(ring, box, matRotX(detector * 90 * deg), [0, 0, 0]);
    }

    // The radiators - a boom each side, and three panels on each, with their heat pipes - framed, with fine detail
    const pipeProps = props([232, 150, 96], 0.3);
    const pipes = shipFine ? [1 / 6, 2 / 6, 3 / 6, 4 / 6, 5 / 6] : [0.25, 0.5, 0.75];
    for (const side of [1, -1]) {
        meshStrut(radiators, [-0.7, 0, 0.3 * side], [-0.7, 0, 3.45 * side], 0.06, strutSides, trussProps);
        for (let panel = 0; panel < 3; panel++) {
            const near = 0.42 + panel;
            const [zMin, zMax] = side > 0 ? [near, near + 0.92] : [-near - 0.92, -near];
            meshBox(radiators, [-2, -0.03, zMin], [0.6, 0.03, zMax], radiatorProps);
            for (const pipe of pipes) {
                const pipeZ = zMin + 0.92 * pipe;
                meshBox(radiators, [-2.02, -0.045, pipeZ - 0.025], [0.62, 0.045, pipeZ + 0.025], pipeProps);
            }
            if (shipFine) {
                for (const frameX of [-2.04, 0.6]) {
                    meshBox(radiators, [frameX, -0.05, zMin], [frameX + 0.06, 0.05, zMax], darkProps);
                }
            }
        }
    }

    // The Higgs decay chamber - plated in panels, with fine detail - its band and its straps, and the beam pipes from
    // the ring
    const sphere = [];
    meshSphere(sphere, [-3.4, 0, 0], 1.05, quality.sphereBands, quality.sphereSegments, props([176, 160, 226], 0.35));
    const {sphereSegments} = quality;
    chamber.push(...alternate(
        sphere, props([166, 150, 218], 0.35), (ixFace) => shipFine && (Math.floor(ixFace / sphereSegments) + ixFace) % 2 === 1
    ));
    meshFrustum(chamber, -3.52, -3.28, 1.07, 1.07, segments, goldProps);
    for (const strapMatrix of [matRotY(90 * deg), matRotZ(90 * deg)]) {
        const strap = [];
        meshTorus(strap, 0, 1.06, 0.035, segments, 4, goldProps);
        meshPlace(chamber, strap, strapMatrix, [-3.4, 0, 0]);
    }
    const beamProps = meshProps([90, 210, 255], 0.7, 1, false, specular);
    for (const [signY, signZ] of corners) {
        const ringPoint = [1.4, 2.7 * Math.SQRT1_2 * Math.sign(signY), 2.7 * Math.SQRT1_2 * Math.sign(signZ)];
        meshStrut(chamber, ringPoint, [-2.75, 0.55 * Math.sign(signY), 0.55 * Math.sign(signZ)], 0.07, strutSides, beamProps);
    }

    // The magnetic nozzle - its bell, its throat's collar, the decay products' glow deep in its throat, its
    // superconducting coils, its ribs, and its four thruster pods
    meshFrustum(nozzle, -4.4, -6.6, 0.45, 1.7, segments, props([120, 120, 140], 0.2, true));
    meshFrustum(nozzle, -4.32, -4.62, 0.56, 0.6, segments, darkProps);
    meshDisk(nozzle, -4.5, 0.47, segments, [-4, 0, 0], meshProps([200, 150, 255], 1, 1, false, 0));
    for (const coilX of [-4.85, -5.3, -5.75, -6.2]) {
        meshTorus(nozzle, coilX, 0.51 + 1.25 * (-4.4 - coilX) / 2.2, 0.07, segments, 4, goldProps);
    }
    const ribs = shipFine ? 8 : 4;
    for (let rib = 0; rib < ribs; rib++) {
        const angle = (45 + 360 * rib / ribs) * deg;
        const direction = [0, Math.cos(angle), Math.sin(angle)];
        const ribStart = vecAdd([-4.6, 0, 0], vecScale(direction, 0.62));
        meshStrut(nozzle, ribStart, vecAdd([-6.55, 0, 0], vecScale(direction, 1.73)), 0.04, 4, trussProps);
    }
    for (let quad = 0; quad < 4; quad++) {
        const pod = [];
        meshStrut(pod, [-4.45, 0.56, 0], [-4.45, 0.95, 0], 0.04, 4, trussProps);
        meshBox(pod, [-4.55, 0.95, -0.09], [-4.35, 1.11, 0.09], darkProps);
        meshStrut(pod, [-4.45, 1.03, 0.09], [-4.45, 1.03, 0.17], 0.035, 4, trussProps);
        meshStrut(pod, [-4.45, 1.03, -0.09], [-4.45, 1.03, -0.17], 0.035, 4, trussProps);
        meshPlace(nozzle, pod, matRotX(quad * 90 * deg), [0, 0, 0]);
    }
    return [spine, command, spokes, ring, radiators, chamber, nozzle];
}


/**
 * Create the construction tug's mesh for a detail level - it points along +x, its grapple ahead and its engine behind
 *
 * @param {Object} quality - The detail level
 * @returns {Object[]}
 */
export function tugMeshNew(quality) {
    const specular = quality.specular ? 0.45 : 0;
    const darkProps = meshProps([74, 80, 96], 0.2, 1, false, specular);
    const mesh = [];
    meshBox(mesh, [-0.5, -0.28, -0.28], [0.4, 0.28, 0.28], meshProps([226, 184, 64], 0.25, 1, false, specular));
    meshBox(mesh, [0.1, 0.28, -0.17], [0.34, 0.31, 0.17], meshProps([255, 214, 140], 1, 1, false, 0));
    meshBox(mesh, [0.4, -0.2, -0.2], [0.52, 0.2, 0.2], darkProps);
    for (const [armY, armZ] of [[0.14, 0.14], [0.14, -0.14], [-0.14, -0.14], [-0.14, 0.14]]) {
        meshStrut(mesh, [0.52, armY, armZ], [0.9, armY * 1.3, armZ * 1.3], 0.025, 4, darkProps);
    }
    meshStrut(mesh, [-0.5, 0, 0], [-0.78, 0, 0], 0.15, 8, meshProps([120, 120, 140], 0.2, 1, true, specular));
    for (const side of [1, -1]) {
        meshBox(mesh, [-0.3, -0.08, 0.28 * side], [0.2, 0.08, 0.38 * side], darkProps);
    }
    return mesh;
}


/**
 * Create the drive's exhaust plume mesh for a detail level - its core, then its sheath (they're drawn in order)
 *
 * @param {Object} quality - The detail level
 * @returns {Object[]}
 */
export function plumeMeshNew(quality) {
    const mesh = [];
    meshFrustum(mesh, -6.0, -9.0, 0.6, 0, quality.segments, meshProps([245, 230, 255], 1, 0.5, false, 0));
    meshFrustum(mesh, -6.6, -11.6, 1.55, 0.15, quality.segments, meshProps([190, 140, 255], 1, 0.28, false, 0));
    return mesh;
}


// The color of a planet's faces - its surface's texture is its color
const white = [255, 255, 255];


/**
 * Create the meshes for a detail level - the planets' meshes are covered by their
 * [surfaces]{@link module:lib/surfaces~Surface}
 *
 * @param {Object} quality - The detail level
 * @returns {Object} The "shipParts", the whole "ship", the "plume", the construction "tug", the "earth" and its
 *     "clouds" (null for none), the Earth close-up set's surface band ("earthBand") and its clouds ("cloudBand" - null
 *     for none), a unit-radius "globe" (the gas giant's and the Moon's), and the gas giant's rings ("giantRings")
 */
export function meshesNew(quality) {
    const earthProps = {...meshProps(white, 0.06, 1, false, quality.specular ? 0.55 : 0), 'shininess': 28};
    const cloudProps = {...meshProps(white, 0.05, 1, false, 0), 'alphaLit': true};
    const earth = [];
    meshSphere(earth, [0, 0, 0], earthDisplayRadius, quality.earthBands, quality.earthSegments, earthProps);
    let clouds = null;
    if (quality.clouds) {
        clouds = [];
        meshSphere(clouds, [0, 0, 0], earthDisplayRadius * 1.012, quality.earthBands, quality.earthSegments, cloudProps);
    }

    // A globe (unit radius) - the gas giant Alpha Centauri Ab and the Moon - and the gas giant's rings
    const globe = [];
    meshSphere(globe, [0, 0, 0], 1, quality.earthBands, quality.earthSegments, meshProps(white, 0.05, 1, false, 0));
    const giantRings = [];
    meshAnnulus(giantRings, 1.35, 2.1, quality.earthSegments, meshProps(white, 0.15, 0.95, true, 0));

    const shipParts = shipPartsNew(quality);
    return {
        shipParts,
        'ship': shipParts.flat(),
        'plume': plumeMeshNew(quality),
        'tug': tugMeshNew(quality),
        earth,
        clouds,
        'earthBand': meshSphereBand(quality.bandStep, earthProps),
        'cloudBand': quality.clouds ? meshSphereBand(quality.bandStep, cloudProps) : null,
        globe,
        giantRings
    };
}


// The meshes of each detail level, built on first use
const meshCache = new Map();


/**
 * Get the meshes for a detail level, building them on first use
 *
 * @param {number} level - The detail level
 * @returns {Object} The meshes - see [meshesNew]{@link module:lib/models.meshesNew}
 */
export function meshes(level) {
    if (!meshCache.has(level)) {
        meshCache.set(level, meshesNew(qualityLevels[level]));
    }
    return meshCache.get(level);
}


/**
 * Create a starfield - a third of the stars concentrate in a Milky Way band (a Park-Miller generator makes a
 * repeatable sky)
 *
 * @param {number} count - The number of stars
 * @param {number} seed - The generator's seed
 * @returns {Object[]} The stars - each its "direction" and "brightness"
 */
export function starField(count, seed) {
    const stars = [];
    let state = seed;
    const next = () => {
        state = (state * 16807) % 2147483647;
        return state / 2147483647;
    };
    while (stars.length < count) {
        const height = 2 * next() - 1;
        const angle = 2 * Math.PI * next();
        const level = next();
        const radius = Math.sqrt(1 - height * height);
        let direction = [radius * Math.cos(angle), height, radius * Math.sin(angle)];
        let brightness = 0.25 + 0.75 * level * level * level;
        if (stars.length % 3 === 0) {
            // Flatten toward the galactic plane (tilted 60 degrees about the x-axis) and dim
            const galactic = matApply(matRotX(-60 * deg), direction);
            galactic[1] *= 0.12;
            direction = vecNormalize(matApply(matRotX(60 * deg), galactic));
            brightness *= 0.7;
        }
        stars.push({direction, brightness});
    }
    return stars;
}


/**
 * The sky's stars
 *
 * @type {Object[]}
 */
export const stars = starField(1600, 20251014);


/**
 * Add the starfield, at a detail level's star count, to a scene - aberrated and Doppler-shifted for a ship velocity
 * (+x) - and the Milky Way, which fades as the ship's speed aberrates the stars
 *
 * @param {module:lib/scene~Scene} scene - The scene
 * @param {Object} quality - The detail level
 * @param {number} beta - The ship's velocity, as a fraction of c
 */
export function sceneAddStarfield(scene, quality, beta) {
    sceneSetSky(scene, surface('sky'), 1 - smoothstep(0.05, 0.4, beta));
    if (beta > 0) {
        sceneAddStars(scene, stars.slice(0, quality.stars), beta);
        return;
    }

    // The starfield at rest is the same in every scene - it's made once for each star count
    let restStars = restStarfields.get(quality.stars);
    if (restStars === undefined) {
        const restScene = {'stars': []};
        sceneAddStars(restScene, stars.slice(0, quality.stars), 0);
        restStars = restScene.stars;
        restStarfields.set(quality.stars, restStars);
    }
    scene.stars.push(...restStars);
}


// The starfields at rest, by star count
const restStarfields = new Map();

