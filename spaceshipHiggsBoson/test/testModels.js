// Licensed under the MIT License
// https://github.com/craigahobbs/craigahobbs.github.io/blob/main/LICENSE

import {deg, matApply, matRotX, matRotY, matScale, vecCross, vecDot, vecLength, vecNormalize, vecSub} from '../lib/math3d.js';
import {
    earthDisplayRadius, earthSpin, meshes, meshesNew, plumeMeshNew, qualityLevels, sceneAddEarth, sceneAddHorizon, sceneAddShip,
    sceneAddStarfield, shipLabels, shipPartsNew, starField, stars, tugMeshNew, viewerDistance, viewerPitch, viewerScene, viewerYaw
} from '../lib/models.js';
import {strict as assert} from 'node:assert';
import {sceneNew} from '../lib/scene.js';
import {surface} from '../lib/surfaces.js';
import test from 'node:test';


// Assert that a number, or an array of numbers, is equal to the expected, within rounding
function assertNear(actual, expected) {
    const actualValues = [actual].flat();
    const expectedValues = [expected].flat();
    assert.equal(actualValues.length, expectedValues.length);
    actualValues.forEach((value, ixValue) => {
        assert.ok(Math.abs(value - expectedValues[ixValue]) < 1e-9, `${actualValues} != ${expectedValues}`);
    });
}


// An empty scene
function emptyScene() {
    return sceneNew({'eye': [0, 0, -50], 'target': [0, 0, 0], 'lens': 1}, [0, 1, 0]);
}


// The pairs of a mesh's faces that face the same way in the same plane, and overlap - they'd z-fight, flickering. Two
// faces overlap if a point of one - its center, or a corner pulled a little toward it - is inside the other.
function coplanarFaces(mesh) {
    const inPlane = (normal) => {
        const axisU = vecNormalize(vecCross(normal, Math.abs(normal[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]));
        const axisV = vecCross(normal, axisU);
        return (point) => [vecDot(point, axisU), vecDot(point, axisV)];
    };
    const isInside = ([pointU, pointV], polygon) => polygon.reduce((isIn, [uA, vA], ixPoint) => {
        const [uB, vB] = polygon.at(ixPoint - 1);
        return (vA > pointV) !== (vB > pointV) && pointU < (uB - uA) * (pointV - vA) / (vB - vA) + uA ? !isIn : isIn;
    }, false);
    const facePoints = (face) => [
        face.center, ...face.pts.map((point) => point.map((value, axis) => 0.98 * value + 0.02 * face.center[axis]))
    ];
    const planes = new Map();
    const pairs = [];
    for (const face of mesh) {
        const normal = vecNormalize(face.normal);
        const key = [...normal, vecDot(normal, face.center)].map((value) => Math.round(value * 1000)).join();
        const project = inPlane(normal);
        const polygon = face.pts.map(project);
        for (const other of planes.get(key) ?? []) {
            const otherPolygon = other.pts.map(project);
            if (facePoints(face).some((point) => isInside(project(point), otherPolygon)) ||
                facePoints(other).some((point) => isInside(project(point), polygon))) {
                pairs.push([face, other]);
            }
        }
        planes.set(key, [...(planes.get(key) ?? []), face]);
    }
    return pairs;
}


test('coplanarFaces', () => {
    // Two squares in the same plane, facing the same way, that overlap - and ones that don't
    const square = (offsetX, offsetY, normalY) => ({
        'pts': [[offsetX, offsetY, 0], [offsetX + 1, offsetY, 0], [offsetX + 1, offsetY, 1], [offsetX, offsetY, 1]],
        'normal': [0, normalY, 0],
        'center': [offsetX + 0.5, offsetY, 0.5]
    });
    const [faceA, faceB] = [square(0, 0, 1), square(0.5, 0, 1)];
    assert.deepEqual(coplanarFaces([faceA, faceB]), [[faceB, faceA]]);
    assert.deepEqual(coplanarFaces([faceA, square(2, 0, 1)]), []);
    assert.deepEqual(coplanarFaces([faceA, square(0.5, 0.1, 1)]), []);
    assert.deepEqual(coplanarFaces([faceA, square(0.5, 0, -1)]), []);
});


test('qualityLevels', () => {
    assert.deepEqual(qualityLevels.map((quality) => quality.name), ['Low', 'Medium', 'High', 'Ultra']);

    // Each level draws more than the one before it
    for (let ixLevel = 1; ixLevel < qualityLevels.length; ixLevel++) {
        const quality = qualityLevels[ixLevel];
        const previous = qualityLevels[ixLevel - 1];
        assert.ok(shipPartsNew(quality).flat().length > shipPartsNew(previous).flat().length);
        assert.ok(quality.bandStep < previous.bandStep);
        assert.ok(quality.stars > previous.stars);
        assert.ok(quality.earthBands > previous.earthBands);
        assert.ok(quality.segments > previous.segments);
        assert.ok(quality.particles > previous.particles);
    }

    // The higher levels have the ship's fine detail
    assert.deepEqual(qualityLevels.map((quality) => quality.shipFine), [false, false, true, true]);

    // The sky has the stars of the highest level
    assert.equal(stars.length, qualityLevels[qualityLevels.length - 1].stars);
});


test('earthSpin', () => {
    // The Earth turns once every 90 seconds
    assertNear(earthSpin * 90, 2 * Math.PI);
});


test('viewerScene', () => {
    const view = {'yaw': viewerYaw, 'pitch': viewerPitch, 'zoom': 1.5, 'spin': 90, 'time': 0, 'drive': false, 'labels': true};
    const scene = viewerScene(view, 0);

    // The camera orbits the ship, at the viewer's distance, looking down at the viewer's pitch
    assert.deepEqual(scene.camera.target, [0, 0, 0]);
    assertNear(vecLength(scene.camera.eye), viewerDistance);
    assertNear(scene.camera.eye[1], viewerDistance * Math.sin(viewerPitch * deg));
    assert.equal(scene.camera.lens, 1.5);
    assertNear(scene.light, vecNormalize([-0.45, 0.6, -0.65]));

    // The Low level's stars
    assert.equal(scene.stars.length, qualityLevels[0].stars);

    // The ship, turned by its spin, its lights on, and its drive off - no plume or bubble - and its strobes flashing
    assert.equal(scene.meshes.length, 1);
    assert.equal(scene.meshes[0].mesh, meshes(0).ship);
    assertNear(scene.meshes[0].matrix, matRotY(90 * deg));
    assert.deepEqual(scene.meshes[0].position, [0, 0, 0]);
    assert.equal(scene.paths.length, 1);
    assert.deepEqual(scene.glows.map((glow) => glow.gradient), ['navRed', 'navGreen', 'strobe', 'strobe']);

    // The component labels, turned with the ship
    assert.deepEqual(scene.labels.map((label) => label.text), [
        'Command module', 'Higgs factory ring', 'Radiators', 'Higgs decay chamber', 'Magnetic nozzle', 'Mass-suppression bubble'
    ]);
    assert.equal(scene.labels.length, shipLabels.length);
    assertNear(scene.labels[0].point, [0, 0.8, -4.6]);
    assertNear(scene.labels[2].point, [3.3, 0, 0.8]);
});


test('viewerScene, drive', () => {
    const view = {'yaw': 0, 'pitch': 0, 'zoom': 1, 'spin': 0, 'time': 0, 'drive': true, 'labels': false};
    const scene = viewerScene(view, 0);

    // The camera looks along +z at the ship
    assertNear(scene.camera.eye, [0, 0, -viewerDistance]);

    // The ship and its plume, its lights and the engine's glow (the Low level has no particles), the ring and its
    // bubble's field lines, and no labels
    assert.equal(scene.meshes.length, 2);
    assert.equal(scene.meshes[0].mesh, meshes(0).ship);
    assert.equal(scene.meshes[1].mesh, meshes(0).plume);
    assert.deepEqual(scene.glows.map((glow) => glow.gradient), ['navRed', 'navGreen', 'strobe', 'strobe', 'engine']);
    assert.deepEqual(scene.glows[4], {'center': [-6.9, 0, 0], 'radius': 2.6, 'gradient': 'engine', 'offset': 0.5, 'opacity': 1});
    assert.equal(scene.paths.length, 5);
    assert.deepEqual(scene.labels, []);
});


test('sceneAddEarth', () => {
    const scene = emptyScene();
    sceneAddEarth(scene, meshes(0), [1, 2, 3], 45);

    // The atmosphere's glow behind the Earth, and its haze in front of it
    assert.deepEqual(scene.glows, [
        {'center': [1, 2, 3], 'radius': earthDisplayRadius * 1.13, 'gradient': 'atmosphere', 'offset': -6, 'opacity': 1},
        {'center': [1, 2, 3], 'radius': earthDisplayRadius * 1.02, 'gradient': 'haze', 'offset': earthDisplayRadius * 0.98, 'opacity': 1}
    ]);

    // The Earth, covered by its surface, a half turn after 45 seconds - the Low level has no clouds
    assert.equal(scene.meshes.length, 1);
    assert.equal(scene.meshes[0].mesh, meshes(0).earth);
    assertNear(scene.meshes[0].matrix, matRotY(Math.PI));
    assert.deepEqual(scene.meshes[0].position, [1, 2, 3]);
    assert.equal(scene.meshes[0].surface, surface('earth'));
});


test('sceneAddEarth, radius', () => {
    const scene = emptyScene();
    sceneAddEarth(scene, meshes(0), [1, 2, 3], 45, 3 * earthDisplayRadius);

    // The Earth, its atmosphere, and its haze, scaled
    assert.deepEqual(scene.glows.map((glow) => [glow.radius, glow.offset]), [
        [3 * earthDisplayRadius * 1.13, -3 * earthDisplayRadius],
        [3 * earthDisplayRadius * 1.02, 3 * earthDisplayRadius * 0.98]
    ]);
    assertNear(scene.meshes[0].matrix, matScale(matRotY(Math.PI), 3));
});


test('sceneAddEarth, clouds', () => {
    const scene = emptyScene();
    sceneAddEarth(scene, meshes(2), [0, 0, 0], 10);

    // The clouds turn with the Earth
    assert.equal(scene.meshes.length, 2);
    assert.equal(scene.meshes[0].mesh, meshes(2).earth);
    assertNear(scene.meshes[0].matrix, matRotY(10 * earthSpin));
    assert.equal(scene.meshes[1].mesh, meshes(2).clouds);
    assert.deepEqual(scene.meshes[1].matrix, scene.meshes[0].matrix);
    assert.deepEqual(scene.meshes[1].position, [0, 0, 0]);
    assert.equal(scene.meshes[1].surface, surface('clouds'));
    assert.equal(scene.glows.length, 2);
});


test('sceneAddHorizon', () => {
    const scene = emptyScene();
    const center = [0, -10, 0];
    const eye = [0, 2, 5];
    sceneAddHorizon(scene, center, 8, eye, true);

    // The horizon's soft glow and its line, along the same points
    assert.equal(scene.paths.length, 2);
    const [glow, line] = scene.paths;
    assert.equal(glow.points, line.points);
    assert.deepEqual({...glow, 'points': null}, {
        'points': null, 'color': [90, 150, 255, 0.35], 'width': 16, 'dash': null, 'dashOffset': 0, 'closed': true, 'soft': true,
        'offset': 0.15 * 8
    });
    assert.deepEqual({...line, 'points': null}, {
        'points': null, 'color': [150, 205, 255, 0.9], 'width': 3, 'dash': null, 'dashOffset': 0, 'closed': true, 'soft': false,
        'offset': 0.15 * 8
    });

    // The horizon is where the line of sight grazes the atmosphere - each point is on it, and the eye's line to it is
    // tangent
    assert.equal(glow.points.length, 120);
    for (const point of glow.points) {
        assertNear(vecLength(vecSub(point, center)), 8);
        assertNear(vecDot(vecSub(point, center), vecSub(eye, point)), 0);
    }
});


test('sceneAddShip', () => {
    const scene = emptyScene();
    const matrix = matRotY(90 * deg);
    sceneAddShip(scene, meshes(0), qualityLevels[0], matrix, [10, 0, 0], 0.5, {'power': 0, 'bubble': 0, 'plume': false});

    // The ship - it's unpowered, the drive is off, and there's no bubble
    assert.deepEqual(scene.meshes, [{'mesh': meshes(0).ship, matrix, 'position': [10, 0, 0], 'surface': null}]);
    assert.deepEqual(scene.glows, []);

    // The Higgs factory ring's glow - its points are around the ring, in ship coordinates - dark, without power
    assert.equal(scene.paths.length, 1);
    const [ring] = scene.paths;
    assert.equal(ring.points.length, 24);
    for (const point of ring.points) {
        const shipPoint = matApply(matRotY(-90 * deg), vecSub(point, [10, 0, 0]));
        assertNear(shipPoint[0], 1.4);
        assertNear(Math.hypot(shipPoint[1], shipPoint[2]), 2.7);
    }
    assert.equal(ring.color[3], 0);
    assert.equal(ring.soft, false);

    // Powered - the glow is mid-pulse, and the Low level's glow isn't soft
    const powered = emptyScene();
    sceneAddShip(powered, meshes(0), qualityLevels[0], matrix, [10, 0, 0], 0, {'power': 1, 'bubble': 0, 'plume': false});
    assertNear(powered.paths[0].color, [120, 230, 255, 0.25]);
    assert.equal(powered.paths[0].width, 4);
});


test('sceneAddShip, lights', () => {
    // The navigation lights - red to port (+z), green to starboard - and the strobes between their flashes
    const scene = emptyScene();
    sceneAddShip(scene, meshes(0), qualityLevels[0], matRotY(0), [0, 0, 0], 0.5, {'power': 0.5, 'bubble': 0, 'plume': false});
    assert.deepEqual(scene.glows, [
        {'center': [-0.7, 0, 3.5], 'radius': 0.4, 'gradient': 'navRed', 'offset': 0, 'opacity': 1},
        {'center': [-0.7, 0, -3.5], 'radius': 0.4, 'gradient': 'navGreen', 'offset': 0, 'opacity': 1}
    ]);
    assertNear(scene.paths[0].color[3], (0.15 + 0.2 * (0.5 + 0.5 * Math.sin(2))) * 0.5);

    // The strobes flash, at the bow and above the chamber - and the enlarged ship's lights are scaled with it
    const flashing = emptyScene();
    sceneAddShip(flashing, meshes(0), qualityLevels[0], matScale(matRotY(0), 0.1), [5, 0, 0], 1.65, {
        'power': 1, 'bubble': 0, 'plume': false
    });
    assert.deepEqual(flashing.glows.map((glow) => glow.gradient), ['navRed', 'navGreen', 'strobe', 'strobe']);
    assertNear(flashing.glows[2].center, [5.69, 0, 0]);
    assertNear(flashing.glows[2].radius, 0.07);
    assertNear(flashing.glows[3].center, [4.66, 0.115, 0]);
});


test('sceneAddShip, drive and bubble', () => {
    const scene = emptyScene();
    const levelMeshes = meshes(2);
    const [, , quality] = qualityLevels;
    sceneAddShip(scene, levelMeshes, quality, matRotY(0), [0, 0, 0], 0.5, {'power': 1, 'bubble': 1, 'plume': true});

    // The ship and its plume, and the engine's glow
    assert.equal(scene.meshes.length, 2);
    assert.equal(scene.meshes[0].mesh, levelMeshes.ship);
    assert.equal(scene.meshes[1].mesh, levelMeshes.plume);
    assert.deepEqual(scene.glows[6], {'center': [-6.9, 0, 0], 'radius': 2.6, 'gradient': 'engine', 'offset': 0.5, 'opacity': 1});

    // The fine detail's marker lights, on the ring's detectors
    assert.deepEqual(scene.glows.slice(2, 6).map((glow) => [glow.gradient, glow.center]), [
        ['spark', [1.4, 3.15, 0]], ['spark', [1.4, 0, 3.15]], ['spark', [1.4, -3.15, 0]], ['spark', [1.4, 0, -3.15]]
    ]);

    // The ring's soft glow, and the bubble's dashed field lines - three meridians and the waist - on its ellipsoid
    assert.equal(scene.paths.length, 5);
    assert.equal(scene.paths[0].soft, true);
    const pulse = 1 + 0.03 * Math.sin(1.5);
    const ellipsoid = (point) => (point[0] / (8.4 * pulse)) ** 2 + (Math.hypot(point[1], point[2]) / (3.8 * pulse)) ** 2;
    for (const fieldLine of scene.paths.slice(1)) {
        assert.equal(fieldLine.points.length, 32);
        assert.deepEqual(fieldLine.color, [120, 220, 255, 0.4]);
        assert.deepEqual(fieldLine.dash, [4, 3]);
        assert.equal(fieldLine.dashOffset, 12);
        for (const point of fieldLine.points) {
            assertNear(ellipsoid(point), 1);
        }
    }
    assert.ok(scene.paths[4].points.every((point) => point[0] === 0));

    // The Higgs bosons streaming along the bubble's meridians
    const particles = scene.glows.slice(7);
    assert.equal(particles.length, quality.particles);
    for (const particle of particles) {
        assert.equal(particle.gradient, 'particle');
        assert.equal(particle.radius, 0.22);
        assertNear(ellipsoid(particle.center), 1);
    }
});


test('sceneAddShip, bubble', () => {
    const scene = emptyScene();
    sceneAddShip(scene, meshes(1), qualityLevels[1], matRotY(0), [0, 0, 0], 1, {'power': 1, 'bubble': 0.5, 'plume': false});

    // The forming bubble without the drive - no plume or engine glow - its field lines faint, its particles small, and
    // its dashes marching
    assert.equal(scene.meshes.length, 1);
    assert.equal(scene.paths.length, 5);
    assert.equal(scene.paths[1].color[3], 0.2);
    assert.equal(scene.paths[1].dashOffset, 10);
    assert.deepEqual(scene.glows.slice(0, 2).map((glow) => glow.gradient), ['navRed', 'navGreen']);
    assert.ok(scene.glows.slice(2).every((glow) => glow.gradient === 'particle' && glow.radius === 0.11));
});


test('shipPartsNew', () => {
    // Every level's modules - spine, command module, spokes, ring, radiators, chamber, and nozzle - are detailed: the
    // spine's truss and its tanks, the command module's windows, bridge, thrusters, and antennas, the braced spokes and
    // their modulators, the ring's magnets and detectors, the radiators' panels and pipes, the chamber's straps and
    // beam pipes, and the nozzle's coils, ribs, and thrusters. The Low level has no specular highlights.
    const low = shipPartsNew(qualityLevels[0]);
    assert.deepEqual(low.map((part) => part.length), [398, 207, 100, 192, 152, 146, 269]);
    assert.ok(low.flat().every((face) => face.specular === 0));
    const medium = shipPartsNew(qualityLevels[1]);
    assert.deepEqual(medium.map((part) => part.length), [630, 255, 104, 288, 152, 214, 341]);
    assert.equal(medium[0][0].specular, 0.45);

    // The higher levels' fine detail - the hull's panels, the spine's equipment and cable trays, the command module's
    // handrails and hatch, the ring's flanged magnets, the radiators' frames and more pipes, and more nozzle ribs
    const high = shipPartsNew(qualityLevels[2]);
    assert.deepEqual(high.map((part) => part.length), [974, 477, 148, 688, 300, 314, 429]);
    assert.deepEqual(shipPartsNew(qualityLevels[3]).map((part) => part.length), [1398, 597, 154, 984, 300, 440, 537]);
    assert.equal(high[1].filter((face) => face.color.join() === '186,192,206').length, 117);
    assert.equal(high[5].filter((face) => face.color.join() === '166,150,218').length, 64);
    assert.deepEqual(medium[1].filter((face) => face.color.join() === '186,192,206'), []);

    // The command module's windows and its bridge's - lit panes between dark mullions
    const lit = medium[1].filter((face) => face.color.join() === '255,214,140');
    assert.equal(lit.length, 14);
    assert.ok(lit.every((face) => face.ambient === 1 && face.specular === 0));

    // The ship points along +x, from the nozzle's bell to the docking port - its radiators span it, and its ring's
    // detectors stand proud of the ring
    const extent = (axis) => {
        const values = medium.flat().flatMap((face) => face.pts.map((point) => point[axis]));
        return [Math.min(...values), Math.max(...values)];
    };
    assertNear(extent(0), [-6.6, 6.82]);
    assertNear(extent(1), [-3.1, 3.1]);
    assertNear(extent(2), [-3.45, 3.45]);
});


test('shipPartsNew, no z-fighting', () => {
    // At every level, no two of the ship's faces share a plane - e.g., a flange's face and its magnet's end - nor
    // two of the tug's, so none flicker in a close-up
    for (const quality of qualityLevels) {
        assert.deepEqual(coplanarFaces(shipPartsNew(quality).flat()), [], quality.name);
        assert.deepEqual(coplanarFaces(tugMeshNew(quality)), [], quality.name);
    }
});


test('tugMeshNew', () => {
    // The tug - its body, its window, its grapple and its arms, its engine, and its side pods - points along +x
    const tug = tugMeshNew(qualityLevels[0]);
    assert.equal(tug.length, 54);
    assert.equal(tug[0].color.join(), '226,184,64');
    assert.equal(tug[6].color.join(), '255,214,140');
    assert.ok(tug.every((face) => face.specular === 0));
    const tugX = tug.flatMap((face) => face.pts.map((point) => point[0]));
    assertNear(Math.min(...tugX), -0.78);
    assert.ok(Math.max(...tugX) > 0.9);

    // Specular highlights
    assert.equal(tugMeshNew(qualityLevels[2])[0].specular, 0.45);
});


test('plumeMeshNew', () => {
    const plume = plumeMeshNew(qualityLevels[0]);

    // The plume's core, then its sheath
    assert.equal(plume.length, 20);
    assert.ok(plume.slice(0, 10).every((face) => face.color.join() === '245,230,255' && face.alpha === 0.5));
    assert.ok(plume.slice(10).every((face) => face.color.join() === '190,140,255' && face.alpha === 0.28));

    // The plume streams aft of the nozzle
    const plumeX = plume.flatMap((face) => face.pts.map((point) => point[0]));
    assertNear([Math.min(...plumeX), Math.max(...plumeX)], [-11.6, -6]);
});


test('meshesNew', () => {
    const low = meshesNew(qualityLevels[0]);

    // The ship, its modules, its plume, and the construction tug
    assert.deepEqual(low.shipParts.map((part) => part.length), [398, 207, 100, 192, 152, 146, 269]);
    assert.equal(low.ship.length, 1464);
    assert.equal(low.ship[0], low.shipParts[0][0]);
    assert.equal(low.ship[1463], low.shipParts[6][268]);
    assert.equal(low.plume.length, 20);
    assert.equal(low.tug.length, 54);

    // The Earth - a white face, for its surface's colors, for every band and segment, at its display radius, with texture
    // coordinates, and without specular highlights or clouds
    assert.equal(low.earth.length, 20 * 40);
    assertNear(vecLength(low.earth[0].pts[0]), earthDisplayRadius);
    assert.ok(low.earth.every((face) => face.color.join() === '255,255,255' && face.uvs.length === face.pts.length && face.specular === 0));
    assert.equal(low.clouds, null);

    // The Earth close-up set's band - 4-degree faces within 44 degrees of the equator
    assert.equal(low.earthBand.length, 90 * 22);
    assertNear(vecLength(low.earthBand[0].pts[0]), 1);
    assert.ok(low.earthBand.every((face) => face.uvs.length === 4 && face.specular === 0));
    assert.equal(low.cloudBand, null);

    // The globe (unit radius) - the gas giant's and the Moon's - and the gas giant's rings, with texture coordinates
    assert.equal(low.globe.length, 20 * 40);
    assert.ok(low.globe.every((face) => face.pts.every((point) => Math.abs(vecLength(point) - 1) < 1e-9)));
    assert.ok(low.globe.every((face) => face.uvs.length === face.pts.length));
    assert.equal(low.giantRings.length, 40);
    assertNear(vecLength(low.giantRings[0].pts[1]), 2.1);
    assert.deepEqual(low.giantRings[0].uvs.map(([radial]) => radial), [0, 1, 1, 0]);
});


test('meshesNew, clouds and specular highlights', () => {
    const high = meshes(2);

    // The Earth's specular highlights (its surface's lights mask them to the seas)
    assert.equal(high.earth.length, 36 * 72);
    assert.ok(high.earth.every((face) => face.specular === 0.55 && face.shininess === 28));
    assert.ok(high.earthBand.every((face) => face.specular === 0.55));

    // The clouds - a sphere just above the Earth, which fades into the night side
    assert.equal(high.clouds.length, high.earth.length);
    assert.ok(high.clouds.every((face) => face.alphaLit && face.alpha === 1 && face.uvs.length === face.pts.length));
    assertNear(vecLength(high.clouds[0].pts[0]), earthDisplayRadius * 1.012);
    assert.equal(high.cloudBand.length, high.earthBand.length);
    assert.ok(high.cloudBand.every((face) => face.alphaLit));
});


test('meshes', () => {
    // Each level's meshes are built once
    const low = meshes(0);
    assert.equal(meshes(0), low);
    assert.equal(low.earth.length, qualityLevels[0].earthBands * qualityLevels[0].earthSegments);
    assert.notEqual(meshes(1), low);
    assert.equal(meshes(1).earth.length, qualityLevels[1].earthBands * qualityLevels[1].earthSegments);
});


test('starField', () => {
    const field = starField(30, 1);
    assert.equal(field.length, 30);

    // The sky is repeatable, by its seed
    assert.deepEqual(starField(30, 1), field);
    assert.notDeepEqual(starField(30, 2), field);
    assertNear(field[0].direction, [0.0043563302980542794, -0.8982168647657013, 0.4395309843876858]);
    assertNear(field[0].brightness, 0.40148754703978606);

    // Each star is a direction, and every third star is a dimmer Milky Way star
    for (const star of field) {
        assertNear(vecLength(star.direction), 1);
    }
    const milkyWay = field.filter((star, ixStar) => ixStar % 3 === 0);
    const others = field.filter((star, ixStar) => ixStar % 3 !== 0);
    assert.ok(milkyWay.every((star) => star.brightness >= 0.175 && star.brightness <= 0.7));
    assert.ok(others.every((star) => star.brightness >= 0.25 && star.brightness <= 1));
});


test('stars', () => {
    assert.deepEqual(stars, starField(1600, 20251014));

    // A third of the stars concentrate in the Milky Way's band - tilted 60 degrees about the x-axis
    const galacticHeight = (star) => Math.abs(matApply(matRotX(-60 * deg), star.direction)[1]);
    const meanHeight = (bandStars) => bandStars.reduce((sum, star) => sum + galacticHeight(star), 0) / bandStars.length;
    assert.ok(meanHeight(stars.filter((star, ixStar) => ixStar % 3 === 0)) < 0.15);
    assert.ok(meanHeight(stars.filter((star, ixStar) => ixStar % 3 !== 0)) > 0.4);
});


test('sceneAddStarfield', () => {
    // A detail level's stars, at rest, before the Milky Way
    const scene = emptyScene();
    sceneAddStarfield(scene, qualityLevels[0], 0);
    assert.equal(scene.stars.length, 300);
    assert.deepEqual(scene.stars.map((star) => star.direction), stars.slice(0, 300).map((star) => star.direction));
    assert.deepEqual(scene.sky, {'surface': surface('sky'), 'opacity': 1});

    // The starfield at rest is made once - each scene at rest has the same stars, and its own list of them
    const again = emptyScene();
    sceneAddStarfield(again, qualityLevels[0], 0);
    assert.notEqual(again.stars, scene.stars);
    assert.ok(again.stars.every((star, ixStar) => star === scene.stars[ixStar]));
    const more = emptyScene();
    sceneAddStarfield(more, qualityLevels[1], 0);
    assert.equal(more.stars.length, qualityLevels[1].stars);

    // At speed, the stars crowd toward the direction of travel (+x), and the Milky Way fades
    const moving = emptyScene();
    sceneAddStarfield(moving, qualityLevels[0], 0.9);
    const meanX = (sceneStars) => sceneStars.reduce((sum, star) => sum + star.direction[0], 0) / sceneStars.length;
    assert.ok(Math.abs(meanX(scene.stars)) < 0.1);
    assert.ok(meanX(moving.stars) > 0.5);
    assert.equal(moving.sky.opacity, 0);

    // The Milky Way fades between 5% and 40% of c
    const fading = emptyScene();
    sceneAddStarfield(fading, qualityLevels[0], 0.225);
    assertNear(fading.sky.opacity, 0.5);
});
