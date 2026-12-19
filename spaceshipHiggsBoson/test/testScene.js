// Licensed under the MIT License
// https://github.com/craigahobbs/craigahobbs.github.io/blob/main/LICENSE

import {
    aberrate, cameraAxes, cameraOrbit, cameraToWorld, cameraTurn, meshAnnulus, meshBox, meshDisk, meshFace, meshFrustum,
    meshPlace, meshProps, meshSphere, meshSphereBand, meshStrut, meshTorus, nearPlane, projectDirection, projectPoint, rotateX,
    sceneAddGlow, sceneAddLabel, sceneAddMesh, sceneAddPath, sceneAddPoint, sceneAddStars, sceneAddSun, sceneNew, sceneSetSky,
    spherePoint, starColor
} from '../lib/scene.js';
import {matRotZ, vecCross, vecDot, vecLength, vecNormalize, vecScale, vecSub} from '../lib/math3d.js';
import {strict as assert} from 'node:assert';
import test from 'node:test';


// Assert that two arrays of numbers are equal, within a tolerance
function assertClose(actual, expected, tolerance) {
    assert.equal(actual.length, expected.length);
    for (let ixValue = 0; ixValue < expected.length; ixValue++) {
        assert.ok(Math.abs(actual[ixValue] - expected[ixValue]) < tolerance, `${actual[ixValue]} != ${expected[ixValue]} at ${ixValue}`);
    }
}


// The face properties of the mesh tests
const props = meshProps([200, 100, 50], 0.2, 1, false, 0.5);


test('meshProps', () => {
    assert.deepEqual(meshProps([200, 100, 50], 0.2, 0.5, true, 0.75), {
        'color': [200, 100, 50],
        'ambient': 0.2,
        'alpha': 0.5,
        'double': true,
        'specular': 0.75,
        'shininess': 24,
        'alphaLit': false
    });
    assert.equal(meshProps(null, 0, 1, false, 0).color, null);
});


test('cameraOrbit', () => {
    // No yaw or pitch is behind the target (-z)
    assert.deepEqual(cameraOrbit({'yaw': 0, 'pitch': 0, 'zoom': 2}, [1, 2, 3], 10), {'eye': [1, 2, -7], 'target': [1, 2, 3], 'lens': 2});

    // A yaw of 90 degrees is to the right (+x)
    const cameraYaw = cameraOrbit({'yaw': 90, 'pitch': 0, 'zoom': 1}, [1, 2, 3], 10);
    assertClose(cameraYaw.eye, [11, 2, 3], 1e-12);

    // A positive pitch is above
    const cameraPitch = cameraOrbit({'yaw': 0, 'pitch': 30, 'zoom': 1}, [1, 2, 3], 10);
    assertClose(cameraPitch.eye, [1, 7, 3 - 10 * Math.cos(Math.PI / 6)], 1e-12);

    // The eye is the distance from the target
    const camera = cameraOrbit({'yaw': 125, 'pitch': -40, 'zoom': 1}, [1, 2, 3], 10);
    assert.ok(Math.abs(vecLength(vecSub(camera.eye, camera.target)) - 10) < 1e-12);
});


test('cameraAxes', () => {
    // Looking along +z - +x is right
    assert.deepEqual(cameraAxes({'eye': [0, 0, 0], 'target': [0, 0, 5], 'lens': 1}), {
        'right': [1, 0, 0], 'up': [0, 1, 0], 'forward': [0, 0, 1]
    });

    // Looking along +x - the right is +y cross forward
    const axes = cameraAxes({'eye': [1, 1, 1], 'target': [4, 1, 1], 'lens': 1});
    assertClose(axes.forward, [1, 0, 0], 1e-12);
    assertClose(axes.right, [0, 0, -1], 1e-12);
    assertClose(axes.up, [0, 1, 0], 1e-12);

    // An oblique view - the axes are orthonormal, the right is level, and the up is up
    const oblique = cameraAxes({'eye': [1, 2, 3], 'target': [-2, -4, 5], 'lens': 1});
    assertClose(oblique.forward, vecNormalize([-3, -6, 2]), 1e-12);
    assert.ok(Math.abs(oblique.right[1]) < 1e-12);
    assert.ok(oblique.up[1] > 0);
    assert.ok(Math.abs(vecLength(oblique.right) - 1) < 1e-12);
    assert.ok(Math.abs(vecLength(oblique.up) - 1) < 1e-12);
    assert.ok(Math.abs(vecDot(oblique.right, oblique.forward)) < 1e-12);
    assert.ok(Math.abs(vecDot(oblique.up, oblique.forward)) < 1e-12);
    assertClose(vecCross([0, 1, 0], oblique.forward), vecScale(oblique.right, vecLength(vecCross([0, 1, 0], oblique.forward))), 1e-12);

    // Looking straight up - the right is +x
    assertClose(cameraAxes({'eye': [0, 0, 0], 'target': [0, 2, 0], 'lens': 1}).right, [1, 0, 0], 1e-12);
    assertClose(cameraAxes({'eye': [0, 0, 0], 'target': [0, 2, 0], 'lens': 1}).up, [0, 0, -1], 1e-12);
});


test('cameraToWorld', () => {
    const camera = {'eye': [1, 1, 1], 'target': [4, 1, 1], 'lens': 1};
    assertClose(cameraToWorld(camera, [1, 2, 3]), [3, 2, -1], 1e-12);
    assertClose(cameraToWorld(camera, [0, 0, 1]), [1, 0, 0], 1e-12);
});


test('cameraTurn', () => {
    const camera = {'eye': [0, 0, 0], 'target': [0, 0, 5], 'lens': 3};

    // No turn
    assertClose(cameraTurn(camera, 0, 0).target, [0, 0, 5], 1e-12);

    // A yaw to the right
    const turned = cameraTurn(camera, Math.PI / 2, 0);
    assert.deepEqual(turned.eye, [0, 0, 0]);
    assert.equal(turned.lens, 3);
    assertClose(turned.target, [5, 0, 0], 1e-12);

    // A pitch up
    assertClose(cameraTurn(camera, 0, Math.PI / 2).target, [0, 5, 0], 1e-12);

    // The camera is unchanged
    assert.deepEqual(camera, {'eye': [0, 0, 0], 'target': [0, 0, 5], 'lens': 3});
});


test('projectPoint', () => {
    const camera = {'eye': [0, 0, 0], 'target': [0, 0, 10], 'lens': 1};

    // The focal length is the smaller side (100) times the lens - 100 + 10 * 100 / 20 = 150
    assert.deepEqual(projectPoint(camera, 200, 100, [10, 5, 20]), [150, 25]);
    assert.deepEqual(projectPoint(camera, 200, 100, [0, 0, 7]), [100, 50]);
    assert.deepEqual(projectPoint({...camera, 'lens': 2}, 200, 100, [10, 5, 20]), [200, 0]);

    // Points nearer than the near plane, or behind the eye, aren't projected
    assert.deepEqual(projectPoint(camera, 200, 100, [0, 0, nearPlane]), [100, 50]);
    assert.equal(projectPoint(camera, 200, 100, [0, 0, nearPlane - 0.01]), null);
    assert.equal(projectPoint(camera, 200, 100, [0, 0, -5]), null);
});


test('projectDirection', () => {
    const camera = {'eye': [0, 0, 0], 'target': [0, 0, 10], 'lens': 1};
    assert.deepEqual(projectDirection(camera, 200, 100, [0, 0, 1]), [100, 50]);
    assert.deepEqual(projectDirection(camera, 200, 100, [1, -1, 1]), [200, 150]);

    // Directions behind the camera aren't projected
    assert.deepEqual(projectDirection(camera, 200, 100, [0, 0, 0.05]), [100, 50]);
    assert.equal(projectDirection(camera, 200, 100, [0, 0, 0.04]), null);
    assert.equal(projectDirection(camera, 200, 100, [1, 0, 0]), null);
});


test('sceneNew', () => {
    const camera = {'eye': [0, 0, 0], 'target': [0, 0, 10], 'lens': 1};
    const scene = sceneNew(camera, [0, 3, 4]);
    assert.equal(scene.camera, camera);
    assertClose(scene.light, [0, 0.6, 0.8], 1e-12);
    assert.deepEqual({...scene, 'camera': null, 'light': null}, {
        'camera': null, 'light': null, 'meshes': [], 'paths': [], 'glows': [], 'suns': [], 'stars': [], 'labels': [],
        'sky': null
    });
});


test('sceneAddMesh', () => {
    const scene = sceneNew({'eye': [0, 0, 0], 'target': [0, 0, 10], 'lens': 1}, [0, 1, 0]);
    const mesh = [];
    const matrix = [1, 0, 0, 0, 1, 0, 0, 0, 1];
    sceneAddMesh(scene, mesh, matrix, [1, 2, 3]);
    assert.equal(scene.meshes.length, 1);
    assert.equal(scene.meshes[0].mesh, mesh);
    assert.deepEqual(scene.meshes[0], {mesh, matrix, 'position': [1, 2, 3], 'surface': null});

    // A mesh covered by a surface
    const surface = {'color': null, 'lights': null, 'detail': null};
    sceneAddMesh(scene, mesh, matrix, [0, 0, 0], surface);
    assert.equal(scene.meshes[1].surface, surface);
});


test('sceneSetSky', () => {
    const scene = sceneNew({'eye': [0, 0, 0], 'target': [0, 0, 10], 'lens': 1}, [0, 1, 0]);
    const surface = {'color': null, 'lights': null, 'detail': null};
    sceneSetSky(scene, surface, 0.5);
    assert.deepEqual(scene.sky, {surface, 'opacity': 0.5});
});


test('sceneAddPath', () => {
    const scene = sceneNew({'eye': [0, 0, 0], 'target': [0, 0, 10], 'lens': 1}, [0, 1, 0]);
    const points = [[0, 0, 0], [1, 0, 0], [1, 1, 0]];

    // The defaults - a closed, solid path
    sceneAddPath(scene, points, {'color': [255, 0, 0, 1], 'width': 2});

    // Every option
    sceneAddPath(scene, points, {
        'color': [0, 255, 0, 0.5], 'width': 1, 'dash': [4, 2], 'dashOffset': 3, 'open': true, 'soft': true, 'offset': 0.25
    });

    // Not open
    sceneAddPath(scene, points, {'color': [0, 0, 255, 1], 'width': 3, 'open': false});

    assert.deepEqual(scene.paths, [
        {points, 'color': [255, 0, 0, 1], 'width': 2, 'dash': null, 'dashOffset': 0, 'closed': true, 'soft': false, 'offset': 0},
        {points, 'color': [0, 255, 0, 0.5], 'width': 1, 'dash': [4, 2], 'dashOffset': 3, 'closed': false, 'soft': true, 'offset': 0.25},
        {points, 'color': [0, 0, 255, 1], 'width': 3, 'dash': null, 'dashOffset': 0, 'closed': true, 'soft': false, 'offset': 0}
    ]);
});


test('sceneAddGlow', () => {
    const scene = sceneNew({'eye': [0, 0, 0], 'target': [0, 0, 10], 'lens': 1}, [0, 1, 0]);
    sceneAddGlow(scene, [1, 2, 3], 5, 'engine', -0.5);
    sceneAddGlow(scene, [3, 2, 1], 2, 'haze', 0, 0.25);
    assert.deepEqual(scene.glows, [
        {'center': [1, 2, 3], 'radius': 5, 'gradient': 'engine', 'offset': -0.5, 'opacity': 1},
        {'center': [3, 2, 1], 'radius': 2, 'gradient': 'haze', 'offset': 0, 'opacity': 0.25}
    ]);
});


test('sceneAddLabel', () => {
    const scene = sceneNew({'eye': [0, 0, 0], 'target': [0, 0, 10], 'lens': 1}, [0, 1, 0]);
    sceneAddLabel(scene, [1, 2, 3], 'Earth');
    assert.deepEqual(scene.labels, [{'point': [1, 2, 3], 'direction': null, 'text': 'Earth'}]);
});


test('sceneAddSun', () => {
    const scene = sceneNew({'eye': [0, 0, 0], 'target': [0, 0, 10], 'lens': 1}, [0, 1, 0]);

    // A labeled sun
    sceneAddSun(scene, [0, 0, 2], 2, 'sunGlow', [255, 250, 230], 'Sun');
    assert.equal(scene.suns.length, 1);
    const [sun] = scene.suns;
    assert.deepEqual(sun.direction, [0, 0, 1]);
    assert.equal(sun.glow, 'sunGlow');
    assert.ok(Math.abs(sun.radius - 0.32) < 1e-12);
    assert.ok(Math.abs(sun.coreRadius - (0.0045 + 0.023)) < 1e-12);
    assert.deepEqual(sun.core, [255, 250, 230]);
    assert.deepEqual(scene.labels, [{'point': null, 'direction': [0, 0, 1], 'text': 'Sun'}]);

    // An unlabeled sun - its core is its smallest at no scale
    sceneAddSun(scene, [3, 0, 4], 0, 'starGlow', [255, 200, 150], null);
    assert.equal(scene.suns.length, 2);
    assertClose(scene.suns[1].direction, [0.6, 0, 0.8], 1e-12);
    assert.equal(scene.suns[1].radius, 0);
    assert.equal(scene.suns[1].coreRadius, 0.0045);
    assert.equal(scene.labels.length, 1);
});


test('sceneAddPoint', () => {
    // A point of light at infinity, in its direction
    const scene = sceneNew({'eye': [0, 0, 0], 'target': [0, 0, 10], 'lens': 1}, [0, 1, 0]);
    sceneAddPoint(scene, [0, 3, 4], 2, [176, 210, 255, 1]);
    assert.equal(scene.stars.length, 1);
    assertClose(scene.stars[0].direction, [0, 0.6, 0.8], 1e-12);
    assert.deepEqual({...scene.stars[0], 'direction': null}, {'direction': null, 'radius': 2, 'color': [176, 210, 255, 1]});
});


test('sceneAddStars', () => {
    const scene = sceneNew({'eye': [0, 0, 0], 'target': [0, 0, 10], 'lens': 1}, [0, 1, 0]);

    // At rest - the stars are white and unmoved, the dimmest are omitted, and the brightest are limited
    sceneAddStars(scene, [
        {'direction': [0, 1, 0], 'brightness': 0.5},
        {'direction': [1, 0, 0], 'brightness': 0.04},
        {'direction': [0, 0, -1], 'brightness': 2}
    ], 0);
    assert.deepEqual(scene.stars, [
        {'direction': [0, 1, 0], 'radius': 0.4 + 1.3 * 0.5, 'color': [255, 255, 255, 0.5]},
        {'direction': [0, 0, -1], 'radius': 0.4 + 1.3, 'color': [255, 255, 255, 1]}
    ]);

    // Moving at 0.6 c - the stars ahead brighten and blue-shift, and those behind dim and red-shift (out of view)
    const sceneMoving = sceneNew({'eye': [0, 0, 0], 'target': [0, 0, 10], 'lens': 1}, [0, 1, 0]);
    sceneAddStars(sceneMoving, [
        {'direction': [1, 0, 0], 'brightness': 0.25},
        {'direction': [0, 1, 0], 'brightness': 0.25},
        {'direction': [-1, 0, 0], 'brightness': 0.06}
    ], 0.6);
    assert.equal(sceneMoving.stars.length, 2);

    // Dead ahead, the Doppler factor is sqrt((1 + beta) / (1 - beta)) = 2
    const [starAhead, starSide] = sceneMoving.stars;
    assertClose(starAhead.direction, [1, 0, 0], 1e-12);
    assertClose([starAhead.radius], [0.4 + 1.3 * 0.25 * Math.SQRT2], 1e-12);
    assert.deepEqual(starAhead.color, starColor(0.25 * Math.SQRT2, 2));

    // Abeam, the star appears ahead - cos(theta') = beta - with a Doppler factor of gamma (1.25)
    assertClose(starSide.direction, [0.6, 0.8, 0], 1e-12);
    assert.deepEqual(starSide.color, starColor(0.25 * Math.sqrt(1.25), 1.25));
});


test('aberrate', () => {
    // Dead ahead and dead behind - the direction is unchanged and the Doppler factor is sqrt((1 +/- beta) / (1 -/+ beta))
    const ahead = aberrate([1, 0, 0], 0.6);
    assertClose(ahead.direction, [1, 0, 0], 1e-12);
    assert.ok(Math.abs(ahead.doppler - 2) < 1e-12);
    const behind = aberrate([-1, 0, 0], 0.6);
    assertClose(behind.direction, [-1, 0, 0], 1e-12);
    assert.ok(Math.abs(behind.doppler - 0.5) < 1e-12);

    // Abeam - the star appears forward at cos(theta') = beta, with a Doppler factor of gamma
    const abeam = aberrate([0, 0, -1], 0.6);
    assertClose(abeam.direction, [0.6, 0, -0.8], 1e-12);
    assert.ok(Math.abs(abeam.doppler - 1.25) < 1e-12);

    // An oblique star - the rest-frame Doppler formula is gamma * (1 + beta * cos(theta)), and the direction is a unit
    // vector in the star's plane with the aberration formula's angle
    const beta = 0.8;
    const gamma = 1 / Math.sqrt(1 - beta * beta);
    const direction = vecNormalize([-1, 2, 2]);
    const oblique = aberrate(direction, beta);
    assert.ok(Math.abs(oblique.doppler - gamma * (1 + beta * direction[0])) < 1e-12);
    assert.ok(Math.abs(oblique.direction[0] - (direction[0] + beta) / (1 + beta * direction[0])) < 1e-12);
    assert.ok(Math.abs(vecLength(oblique.direction) - 1) < 1e-12);
    assert.ok(Math.abs(oblique.direction[1] - oblique.direction[2]) < 1e-12);
    assert.ok(oblique.direction[1] > 0);

    // At rest, nothing changes
    const rest = aberrate(direction, 0);
    assertClose(rest.direction, direction, 1e-12);
    assert.equal(rest.doppler, 1);
});


test('starColor', () => {
    // No shift is white
    assert.deepEqual(starColor(0.5, 1), [255, 255, 255, 0.5]);

    // Blue-shifted, fully at a Doppler factor of 3 and more
    assert.deepEqual(starColor(1, 2), [203, 218, 255, 1]);
    assert.deepEqual(starColor(1, 3), [150, 180, 255, 1]);
    assert.deepEqual(starColor(0.25, 10), [150, 180, 255, 0.25]);

    // Red-shifted, fully at a Doppler factor of 1/3 and less
    assert.deepEqual(starColor(1, 0.5), [255, 161, 131, 1]);
    assert.deepEqual(starColor(0.75, 0.2), [255, 130, 90, 0.75]);
});


test('meshFace', () => {
    // A face already wound away from the x-axis (the default inner point)
    const mesh = [];
    const points = [[0, 1, 0], [0, 1, 1], [1, 1, 0]];
    meshFace(mesh, points, null, props);
    assert.equal(mesh.length, 1);
    assert.deepEqual(mesh[0], {
        ...props, 'pts': points, 'normals': null, 'uvs': null, 'normal': [0, 1, 0], 'center': [1 / 3, 1, 1 / 3]
    });

    // A face wound toward the x-axis is reversed
    const pointsReversed = [[0, 1, 0], [1, 1, 0], [0, 1, 1]];
    meshFace(mesh, pointsReversed, null, props);
    assert.deepEqual(mesh[1].pts, [[0, 1, 1], [1, 1, 0], [0, 1, 0]]);
    assert.equal(mesh[1].normals, null);
    assertClose(mesh[1].normal, [0, 1, 0], 1e-12);
    assert.deepEqual(pointsReversed, [[0, 1, 0], [1, 1, 0], [0, 1, 1]]);

    // A reversed face's point normals are reversed with it
    const normals = [[0, 1, 0], [0.1, 1, 0], [0, 1, 0.1]];
    meshFace(mesh, pointsReversed, null, props, normals);
    assert.deepEqual(mesh[2].normals, [[0, 1, 0.1], [0.1, 1, 0], [0, 1, 0]]);
    assert.deepEqual(normals, [[0, 1, 0], [0.1, 1, 0], [0, 1, 0.1]]);

    // An unreversed face's point normals are unchanged
    meshFace(mesh, points, null, props, normals);
    assert.equal(mesh[3].normals, normals);

    // An inner point above the face reverses it
    meshFace(mesh, points, [0, 5, 0], props);
    assert.deepEqual(mesh[4].pts, [[1, 1, 0], [0, 1, 1], [0, 1, 0]]);
    assertClose(mesh[4].normal, [0, -1, 0], 1e-12);

    // A face's texture coordinates are reversed with it, or unchanged
    const uvs = [[0, 0], [1, 0], [0, 1]];
    meshFace(mesh, pointsReversed, null, props, null, uvs);
    assert.deepEqual(mesh[5].uvs, [[0, 1], [1, 0], [0, 0]]);
    assert.deepEqual(uvs, [[0, 0], [1, 0], [0, 1]]);
    meshFace(mesh, points, null, props, null, uvs);
    assert.equal(mesh[6].uvs, uvs);
});


test('meshFrustum', () => {
    // A frustum from radius 1 at x = 0 to radius 0.5 at x = 2
    const mesh = [];
    meshFrustum(mesh, 0, 2, 1, 0.5, 4, props);
    assert.equal(mesh.length, 4);
    for (const face of mesh) {
        assert.equal(face.pts.length, 4);
        assert.equal(face.normals.length, 4);
        assert.equal(face.color, props.color);

        // The face faces away from the axis
        const radial = [0, face.center[1], face.center[2]];
        assert.ok(vecDot(face.normal, radial) > 0);
        for (let ixPoint = 0; ixPoint < 4; ixPoint++) {
            const point = face.pts[ixPoint];
            const normal = face.normals[ixPoint];

            // Each point is on the frustum's surface
            const radius = Math.hypot(point[1], point[2]);
            assert.ok(Math.abs(radius - (1 - 0.25 * point[0])) < 1e-12);

            // Each point normal is a unit vector, perpendicular to the frustum's slope, pointing out from its point
            const slope = vecScale(vecNormalize([0, point[1], point[2]]), -0.5);
            slope[0] = 2;
            assert.ok(Math.abs(vecLength(normal) - 1) < 1e-12);
            assert.ok(Math.abs(vecDot(normal, slope)) < 1e-12);
            assert.ok(vecDot(normal, [0, point[1], point[2]]) > 0);
            assert.ok(vecDot(normal, face.normal) > 0);
        }
    }

    // The first face
    assertClose(mesh[0].pts.flat(), [0, 1, 0, 0, 0, 1, 2, 0, 0.5, 2, 0.5, 0], 1e-12);
    const slope = vecNormalize([0.5, 2, 0]);
    assertClose(mesh[0].normals.flat(), [...slope, slope[0], 0, slope[1], slope[0], 0, slope[1], ...slope], 1e-12);

    // A reversed frustum (x1 < x0) widening along +x - its normals tilt toward -x
    const meshReversed = [];
    meshFrustum(meshReversed, 2, 0, 1, 0.5, 4, props);
    assert.equal(meshReversed.length, 4);
    for (const face of meshReversed) {
        assert.ok(vecDot(face.normal, [0, face.center[1], face.center[2]]) > 0);
        for (const normal of face.normals) {
            assert.ok(normal[0] < 0);
            assert.ok(Math.abs(normal[0] - vecNormalize([-0.5, 2, 0])[0]) < 1e-12);
        }
    }

    // A cone - triangles, with the tip's normal between the base's
    const meshCone = [];
    meshFrustum(meshCone, 0, 3, 1, 0, 4, props);
    assert.equal(meshCone.length, 4);
    const coneSlope = vecNormalize([1, 3, 0]);
    for (const face of meshCone) {
        assert.equal(face.pts.length, 3);
        assert.equal(face.normals.length, 3);
        assert.ok(vecDot(face.normal, [0, face.center[1], face.center[2]]) > 0);
        const tipIndex = face.pts.findIndex((point) => point[0] === 3);
        assertClose(face.pts[tipIndex], [3, 0, 0], 1e-12);
        const tipNormal = face.normals[tipIndex];
        const baseNormals = face.normals.filter((normal, ixNormal) => ixNormal !== tipIndex);
        assert.ok(Math.abs(tipNormal[0] - coneSlope[0]) < 1e-12);
        assert.ok(Math.abs(vecLength(tipNormal) - 1) < 1e-12);
        assert.ok(Math.abs(vecDot(tipNormal, baseNormals[0]) - vecDot(tipNormal, baseNormals[1])) < 1e-12);
    }
});


test('meshDisk', () => {
    // A hexagonal disk at x = 1, facing away from the origin
    const mesh = [];
    meshDisk(mesh, 1, 2, 6, [0, 0, 0], props);
    assert.equal(mesh.length, 1);
    const [face] = mesh;
    assert.equal(face.pts.length, 6);
    assert.equal(face.normals, null);
    for (const point of face.pts) {
        assert.equal(point[0], 1);
        assert.ok(Math.abs(Math.hypot(point[1], point[2]) - 2) < 1e-12);
    }
    assertClose(vecNormalize(face.normal), [1, 0, 0], 1e-12);
    assertClose(face.center, [1, 0, 0], 1e-12);

    // Facing away from an inner point beyond it
    meshDisk(mesh, 1, 2, 6, [5, 0, 0], props);
    assertClose(vecNormalize(mesh[1].normal), [-1, 0, 0], 1e-12);
});


test('meshAnnulus', () => {
    const mesh = [];
    meshAnnulus(mesh, 1, 2, 8, props);
    assert.equal(mesh.length, 8);
    for (const face of mesh) {
        // Each face is a quad in the x-z plane, facing +y
        assert.equal(face.pts.length, 4);
        assertClose(vecNormalize(face.normal), [0, 1, 0], 1e-12);
        const radii = face.pts.map((point) => Math.hypot(point[0], point[2])).sort((radiusA, radiusB) => radiusA - radiusB);
        assertClose(radii, [1, 1, 2, 2], 1e-12);
        for (const point of face.pts) {
            assert.equal(point[1], 0);
        }
    }

    // The first face, from 0 to 45 degrees, is wound to face +y - its texture coordinates are across the ring (0 inner, 1
    // outer) and around it
    const half = Math.SQRT1_2;
    assertClose(mesh[0].pts.flat(), [half, 0, half, 2 * half, 0, 2 * half, 2, 0, 0, 1, 0, 0], 1e-12);
    assertClose(mesh[0].normal, [0, Math.SQRT2, 0], 1e-12);
    assert.deepEqual(mesh[0].uvs, [[0, 0.125], [1, 0.125], [1, 0], [0, 0]]);
});


test('meshBox', () => {
    const mesh = [];
    meshBox(mesh, [0, 0, 0], [1, 2, 3], props);
    assert.equal(mesh.length, 6);

    // The faces - -x, +x, -y, +y, -z, and +z - each facing out, its normal its area
    const expected = [[-6, 0, 0], [6, 0, 0], [0, -3, 0], [0, 3, 0], [0, 0, -2], [0, 0, 2]];
    const centers = [[0, 1, 1.5], [1, 1, 1.5], [0.5, 0, 1.5], [0.5, 2, 1.5], [0.5, 1, 0], [0.5, 1, 3]];
    for (let ixFace = 0; ixFace < 6; ixFace++) {
        assert.equal(mesh[ixFace].pts.length, 4);
        assertClose(mesh[ixFace].normal, expected[ixFace], 1e-12);
        assertClose(mesh[ixFace].center, centers[ixFace], 1e-12);
    }
});


test('meshPlace', () => {
    // A flat face and a smooth face, turned a quarter turn about z and moved
    const part = [];
    meshBox(part, [0, 0, 0], [1, 1, 1], props);
    meshTorus(part, 0, 2, 0.5, 4, 4, props);
    const mesh = [];
    meshPlace(mesh, part, matRotZ(Math.PI / 2), [10, 0, 0]);
    assert.equal(mesh.length, part.length);

    // The +x face's points, normal, and center - its properties are kept
    const [, plusX] = mesh;
    assert.equal(plusX.normals, null);
    assert.deepEqual(plusX.color, [200, 100, 50]);
    for (const point of plusX.pts) {
        assertClose([point[1]], [1], 1e-12);
        assert.ok(point[0] >= 9 - 1e-12 && point[0] <= 10 + 1e-12);
    }
    assertClose(vecNormalize(plusX.normal), [0, 1, 0], 1e-12);
    assertClose(plusX.center, [9.5, 1, 0.5], 1e-12);

    // The smooth faces' point normals are turned too
    mesh.slice(6).forEach((face, ixFace) => {
        face.normals.forEach((normal, ixPoint) => {
            const [normalX, normalY, normalZ] = part[6 + ixFace].normals[ixPoint];
            assertClose(normal, [-normalY, normalX, normalZ], 1e-12);
        });
    });
});


test('meshStrut', () => {
    // An open strut from one point to another - its sides are on a cylinder about the axis between them
    const mesh = [];
    meshStrut(mesh, [1, 1, 1], [1, 4, 5], 0.5, 6, props);
    assert.equal(mesh.length, 6);
    const axis = [0, 0.6, 0.8];
    for (const face of mesh) {
        for (const point of face.pts) {
            const along = vecDot(vecSub(point, [1, 1, 1]), axis);
            assert.ok(along > -1e-12 && along < 5 + 1e-12);
            const radial = vecSub(vecSub(point, [1, 1, 1]), vecScale(axis, along));
            assert.ok(Math.abs(vecLength(radial) - 0.5) < 1e-12);
        }
        assert.ok(Math.abs(vecDot(vecNormalize(face.normal), axis)) < 1e-12);
    }

    // A capped strut - its caps face away from it
    const capped = [];
    meshStrut(capped, [0, 0, 0], [0, 2, 0], 0.25, 4, props, true);
    assert.equal(capped.length, 4 + 2);
    assertClose(vecNormalize(capped[4].normal), [0, -1, 0], 1e-12);
    assertClose(capped[4].center, [0, 0, 0], 1e-12);
    assertClose(vecNormalize(capped[5].normal), [0, 1, 0], 1e-12);
    assertClose(capped[5].center, [0, 2, 0], 1e-12);
});


test('meshTorus', () => {
    const mesh = [];
    meshTorus(mesh, 1, 3, 0.5, 8, 6, props);
    assert.equal(mesh.length, 48);
    for (const face of mesh) {
        assert.equal(face.pts.length, 4);
        assert.equal(face.normals.length, 4);
        for (let ixPoint = 0; ixPoint < 4; ixPoint++) {
            const point = face.pts[ixPoint];
            const normal = face.normals[ixPoint];

            // Each point normal is a unit vector, and the point less the tube radius along it is on the torus's center circle
            assert.ok(Math.abs(vecLength(normal) - 1) < 1e-12);
            const circle = vecSub(point, vecScale(normal, 0.5));
            assert.ok(Math.abs(circle[0] - 1) < 1e-12);
            assert.ok(Math.abs(Math.hypot(circle[1], circle[2]) - 3) < 1e-12);
            assert.ok(vecDot(normal, face.normal) > 0);
        }

        // The face faces out of the tube
        const angle = Math.atan2(face.center[2], face.center[1]);
        const tubeCenter = [1, 3 * Math.cos(angle), 3 * Math.sin(angle)];
        assert.ok(vecDot(face.normal, vecSub(face.center, tubeCenter)) > 0);
    }
});


test('spherePoint', () => {
    assertClose(spherePoint([1, 2, 3], 2, 0, 0), [3, 2, 3], 1e-12);
    assertClose(spherePoint([1, 2, 3], 2, 90, 0), [1, 4, 3], 1e-12);
    assertClose(spherePoint([1, 2, 3], 2, -90, 0), [1, 0, 3], 1e-12);

    // Longitude 90 is -z
    assertClose(spherePoint([1, 2, 3], 2, 0, 90), [1, 2, 1], 1e-12);

    // Latitude 30 is half the radius up
    const point = spherePoint([1, 2, 3], 2, 30, 135);
    assert.ok(Math.abs(vecLength(vecSub(point, [1, 2, 3])) - 2) < 1e-12);
    assert.ok(Math.abs(point[1] - 3) < 1e-12);
});


test('meshSphere', () => {
    // 4 bands of 6 segments - the polar bands are triangles
    const center = [1, 2, 3];
    const mesh = [];
    meshSphere(mesh, center, 2, 4, 6, props);
    assert.equal(mesh.length, 24);
    for (const [ixFace, face] of mesh.entries()) {
        const isPolar = ixFace < 6 || ixFace >= 18;
        assert.equal(face.pts.length, isPolar ? 3 : 4);
        assert.equal(face.color, props.color);

        // The face faces out
        assert.ok(vecDot(face.normal, vecSub(face.center, center)) > 0);

        // Each point is on the sphere, its normal is the unit sphere's point, and its texture coordinates are its longitude
        // and latitude
        for (let ixPoint = 0; ixPoint < face.pts.length; ixPoint++) {
            const offset = vecSub(face.pts[ixPoint], center);
            assert.ok(Math.abs(vecLength(offset) - 2) < 1e-12);
            assertClose(face.normals[ixPoint], vecScale(offset, 0.5), 1e-12);
            const [texU, texV] = face.uvs[ixPoint];
            const lat = 180 * texV - 90;
            const lon = 360 * texU;
            assertClose(offset, vecScale(spherePoint([0, 0, 0], 1, lat, lon), 2), 1e-12);
        }
    }

    // The south polar band's first face, and the first middle band's first face
    assert.deepEqual(mesh[0].uvs, [[0, 0], [1 / 6, 0.25], [0, 0.25]]);
    assert.deepEqual(mesh[6].uvs, [[0, 0.25], [1 / 6, 0.25], [1 / 6, 0.5], [0, 0.5]]);
});


test('meshSphereBand', () => {
    // A 10-degree band - 36 longitudes of 9 latitudes (-44 to 46 degrees)
    const mesh = meshSphereBand(10, props);
    assert.equal(mesh.length, 324);
    for (const face of mesh) {
        assert.equal(face.pts.length, 4);
        assert.equal(face.ambient, props.ambient);

        // The face faces out, and its points are on the unit sphere and are their own normals
        assert.ok(vecDot(face.normal, face.center) > 0);
        assert.deepEqual(face.normals, face.pts);
        for (const point of face.pts) {
            assert.ok(Math.abs(vecLength(point) - 1) < 1e-12);
        }
    }

    // The first face's texture coordinates - its longitude and latitude
    assertClose(mesh[0].uvs.flat(), [0, 46 / 180, 10 / 360, 46 / 180, 10 / 360, 56 / 180, 0, 56 / 180], 1e-12);
    assertClose(mesh[323].uvs.flat(), [350 / 360, 126 / 180, 1, 126 / 180, 1, 136 / 180, 350 / 360, 136 / 180], 1e-12);
});


test('rotateX', () => {
    assertClose(rotateX([0, 1, 0], Math.PI / 2), [0, 0, 1], 1e-12);
    assertClose(rotateX([1, 2, 3], Math.PI), [1, -2, -3], 1e-12);
});
