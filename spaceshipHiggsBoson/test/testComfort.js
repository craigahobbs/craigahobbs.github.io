// Licensed under the MIT License
// https://github.com/craigahobbs/craigahobbs.github.io/blob/main/LICENSE

import {ComfortRig, LookAround, blinkAlpha, levelAxes, vignetteAt, vrScale} from '../lib/comfort.js';
import {vecAdd, vecCross, vecLength, vecScale} from '../lib/math3d.js';
import {strict as assert} from 'node:assert';
import {mat4Apply} from './util.js';
import test from 'node:test';


// Assert that two arrays of numbers are equal, within a tolerance
function assertClose(actual, expected, tolerance) {
    assert.equal(actual.length, expected.length);
    for (let ixValue = 0; ixValue < expected.length; ixValue++) {
        assert.ok(Math.abs(actual[ixValue] - expected[ixValue]) < tolerance, `${actual[ixValue]} != ${expected[ixValue]} at ${ixValue}`);
    }
}


// Create a film frame - its camera, shot, and time
function frameNew(sceneIndex, shotIndex, time, eye, target) {
    return {'camera': {eye, target, 'lens': 1}, sceneIndex, shotIndex, time};
}


test('vrScale', () => {
    // The ship is 134 meters long - 13.4 scene units
    assert.equal(13.4 * vrScale, 134);
});


test('blinkAlpha', () => {
    const cuts = [10, 20];

    // Between cuts, there's no blink
    assert.equal(blinkAlpha(cuts, 5), 0);
    assert.equal(blinkAlpha(cuts, 15), 0);
    assert.equal(blinkAlpha([], 10), 0);

    // It fades out over the 0.12 seconds before a cut
    assert.equal(blinkAlpha(cuts, 9.85), 0);
    assert.ok(Math.abs(blinkAlpha(cuts, 9.94) - 0.5) < 1e-9);
    assert.ok(Math.abs(blinkAlpha(cuts, 19.97) - 0.75) < 1e-9);

    // It's black at the cut, and fades in over the 0.22 seconds after it
    assert.equal(blinkAlpha(cuts, 10), 1);
    assert.ok(Math.abs(blinkAlpha(cuts, 10.11) - 0.5) < 1e-9);
    assert.ok(Math.abs(blinkAlpha(cuts, 20.165) - 0.25) < 1e-9);
    assert.equal(blinkAlpha(cuts, 10.22), 0);
    assert.equal(blinkAlpha(cuts, 10.3), 0);

    // Close cuts' blinks overlap - the blackest wins
    assert.ok(Math.abs(blinkAlpha([10, 10.1], 10.05) - (1 - 0.05 / 0.22)) < 1e-9);
    assert.ok(Math.abs(blinkAlpha([10, 10.1], 10.09) - (1 - 0.01 / 0.12)) < 1e-9);
});


test('vignetteAt', () => {
    // No vignette at slow speeds (4 m/s and less)
    assert.equal(vignetteAt(0), 0);
    assert.equal(vignetteAt(4), 0);

    // A smooth step to its strength (0.85) at 40 m/s
    assert.equal(vignetteAt(22), 0.85 * 0.5);
    assert.ok(Math.abs(vignetteAt(13) - 0.85 * 0.25 * 0.25 * 2.5) < 1e-12);
    assert.equal(vignetteAt(40), 0.85);
    assert.equal(vignetteAt(400), 0.85);
});


test('levelAxes', () => {
    // The heading's level - the target's height doesn't tilt the axes
    const axes = levelAxes([1, 1, 1], [4, 6, 5]);
    assertClose(axes.forward, [0.6, 0, 0.8], 1e-12);
    assertClose(axes.right, [0.8, 0, -0.6], 1e-12);
    assert.deepEqual(axes.up, [0, 1, 0]);

    // The right is +y cross forward, as the scene's cameras have it
    assertClose(axes.right, vecCross([0, 1, 0], axes.forward), 1e-12);

    // Looking straight up or down, the heading is +z
    for (const target of [[1, 5, 1], [1, -5, 1], [1 + 1e-10, 5, 1]]) {
        const axesVertical = levelAxes([1, 1, 1], target);
        assertClose(axesVertical.forward, [0, 0, 1], 1e-12);
        assertClose(axesVertical.right, [1, 0, 0], 1e-12);
    }
});


test('ComfortRig', () => {
    const rig = new ComfortRig();
    assert.equal(rig.position, null);
    assert.deepEqual(rig.velocity, [0, 0, 0]);
    assertClose(rig.axes.forward, [0, 0, 1], 1e-12);
    assertClose(rig.axes.right, [1, 0, 0], 1e-12);
    assert.deepEqual(rig.axes.up, [0, 1, 0]);
    assert.deepEqual(rig.offset, [0, 0, 0]);
    assert.equal(rig.vignette, 0);
});


test('ComfortRig.update', () => {
    const rig = new ComfortRig();

    // The first update places the viewer at the director's camera, facing its framing (level)
    rig.update(frameNew(0, 0, 1, [1, 2, 3], [4, 6, 7]), 0.02);
    assert.deepEqual(rig.position, [1, 2, 3]);
    assert.deepEqual(rig.velocity, [0, 0, 0]);
    assertClose(rig.axes.forward, [0.6, 0, 0.8], 1e-12);
    assert.equal(rig.vignette, 0);

    // In the shot, the viewer follows the camera with a critically damped spring (w = 3) - a semi-implicit Euler step
    // of 0.02 seconds is a = 9 * 1 = 9, v = 9 * 0.02 = 0.18, and x = 0.18 * 0.02 = 0.0036
    rig.update(frameNew(0, 0, 1.02, [2, 2, 3], [5, 2, 7]), 0.02);
    assertClose(rig.velocity, [0.18, 0, 0], 1e-12);
    assertClose(rig.position, [1.0036, 2, 3], 1e-12);
    assert.equal(rig.vignette, 0);

    // The viewer is never turned between cuts
    assertClose(rig.axes.forward, [0.6, 0, 0.8], 1e-12);
});


test('ComfortRig.update, spring', () => {
    // A critically damped spring from rest, a distance d away - x(t) = d * (1 - (1 + w * t) * exp(-w * t))
    const rig = new ComfortRig();
    rig.update(frameNew(0, 0, 0, [0, 0, 0], [0, 0, 1]), 1 / 60);
    let positionPrevious = 0;
    for (let frame = 1; frame <= 120; frame++) {
        const time = frame / 60;
        rig.update(frameNew(0, 0, time, [1, 0, 0], [1, 0, 1]), 1 / 60);

        // It never overshoots
        const [position] = rig.position;
        const [velocity] = rig.velocity;
        assert.ok(position > positionPrevious);
        assert.ok(position < 1);
        positionPrevious = position;
        if (frame % 30 === 0) {
            assert.ok(Math.abs(position - (1 - (1 + 3 * time) * Math.exp(-3 * time))) < 0.02);
            assert.ok(Math.abs(velocity - 9 * time * Math.exp(-3 * time)) < 0.03);
        }
    }

    // A long update is taken in steps of 0.02 seconds or less
    const rigLong = new ComfortRig();
    const rigShort = new ComfortRig();
    rigLong.update(frameNew(0, 0, 0, [0, 0, 0], [0, 0, 1]), 0);
    rigShort.update(frameNew(0, 0, 0, [0, 0, 0], [0, 0, 1]), 0);
    rigLong.update(frameNew(0, 0, 0.04, [1, 2, 3], [1, 2, 4]), 0.04);
    rigShort.update(frameNew(0, 0, 0.02, [1, 2, 3], [1, 2, 4]), 0.02);
    rigShort.update(frameNew(0, 0, 0.04, [1, 2, 3], [1, 2, 4]), 0.02);
    assert.deepEqual(rigLong.position, rigShort.position);
    assert.deepEqual(rigLong.velocity, rigShort.velocity);
});


test('ComfortRig.update, vignette', () => {
    const rig = new ComfortRig();
    rig.update(frameNew(0, 0, 0, [0, 0, 0], [0, 0, 1]), 0);

    // A step of 0.02 seconds toward a camera 10 units away is 9 * 10 * 0.02 = 1.8 units (18 meters) per second
    rig.update(frameNew(0, 0, 0.02, [10, 0, 0], [10, 0, 1]), 0.02);
    assert.ok(Math.abs(vecLength(rig.velocity) - 1.8) < 1e-12);
    const fraction = (18 - 4) / 36;
    assert.ok(Math.abs(rig.vignette - 0.85 * fraction * fraction * (3 - 2 * fraction)) < 1e-12);

    // Fast is the full vignette
    rig.update(frameNew(0, 0, 0.04, [1000, 0, 0], [1000, 0, 1]), 0.02);
    assert.equal(rig.vignette, 0.85);

    // A teleport has no vignette
    rig.update(frameNew(0, 1, 0.06, [1000, 0, 0], [1000, 0, 1]), 0.02);
    assert.equal(rig.vignette, 0);
});


test('ComfortRig.update, jumps', () => {
    const rig = new ComfortRig();
    rig.update(frameNew(0, 0, 10, [0, 0, 0], [0, 0, 1]), 0.02);

    // A new shot is a teleport, facing its framing
    rig.update(frameNew(0, 1, 10.02, [5, 0, 0], [5, 0, -1]), 0.02);
    assert.deepEqual(rig.position, [5, 0, 0]);
    assert.deepEqual(rig.velocity, [0, 0, 0]);
    assertClose(rig.axes.forward, [0, 0, -1], 1e-12);

    // So is a new scene, with the same shot index
    rig.update(frameNew(1, 1, 10.04, [6, 0, 0], [7, 0, 0]), 0.02);
    assert.deepEqual(rig.position, [6, 0, 0]);
    assertClose(rig.axes.forward, [1, 0, 0], 1e-12);

    // A time gap within the update's time plus a half second follows
    rig.update(frameNew(1, 1, 10.5, [7, 0, 0], [7, 0, 1]), 0.02);
    assert.ok(rig.position[0] > 6);
    assert.ok(rig.position[0] < 7);
    assertClose(rig.axes.forward, [1, 0, 0], 1e-12);

    // A seek forward is a teleport
    rig.update(frameNew(1, 1, 11.1, [8, 0, 0], [8, 0, 1]), 0.02);
    assert.deepEqual(rig.position, [8, 0, 0]);
    assertClose(rig.axes.forward, [0, 0, 1], 1e-12);

    // So is a seek back
    rig.update(frameNew(1, 1, 10, [9, 0, 0], [9, 0, -1]), 0.02);
    assert.deepEqual(rig.position, [9, 0, 0]);
    assertClose(rig.axes.forward, [0, 0, -1], 1e-12);

    // A teleport puts back a viewer who pulled themselves
    rig.pull([10, 0, 0]);
    assert.notDeepEqual(rig.offset, [0, 0, 0]);
    rig.update(frameNew(1, 2, 10.02, [9, 0, 0], [9, 0, 1]), 0.02);
    assert.deepEqual(rig.offset, [0, 0, 0]);
});


test('ComfortRig.pull', () => {
    const rig = new ComfortRig();
    rig.update(frameNew(0, 0, 0, [1, 2, 3], [4, 2, 7]), 0);

    // Pulling the hand right (+x, 10 meters) moves the viewer left by a scene unit
    rig.pull([10, 0, 0]);
    assertClose(rig.offset, [-0.8, 0, 0.6], 1e-12);

    // Pulling the hand back (+z) moves the viewer ahead
    rig.pull([0, 0, 10]);
    assertClose(rig.offset, [-0.2, 0, 1.4], 1e-12);

    // Pulling the hand down moves the viewer up
    rig.pull([0, -5, 0]);
    assertClose(rig.offset, [-0.2, 0.5, 1.4], 1e-12);

    // Following the camera doesn't put the viewer back
    rig.update(frameNew(0, 0, 0.02, [1, 2, 3], [4, 2, 7]), 0.02);
    assertClose(rig.offset, [-0.2, 0.5, 1.4], 1e-12);
});


test('ComfortRig.recenter', () => {
    const rig = new ComfortRig();
    rig.update(frameNew(0, 0, 0, [1, 2, 3], [4, 2, 7]), 0);
    rig.pull([10, 5, -20]);
    rig.recenter();
    assert.deepEqual(rig.offset, [0, 0, 0]);
    assert.deepEqual(rig.scenePoint([0, 0, 0]), [1, 2, 3]);
});


test('ComfortRig.matrix', () => {
    const rig = new ComfortRig();
    rig.update(frameNew(0, 0, 0, [1, 2, 3], [4, 2, 7]), 0);
    rig.pull([10, 0, 0]);
    const seat = [0.2, 2, 3.6];
    const matrix = rig.matrix();
    assert.ok(matrix instanceof Float32Array);

    // The viewer's seat is the origin, the framing is ahead (-z), and a scene unit is 10 meters
    assertClose(mat4Apply(matrix, [...seat, 1]), [0, 0, 0, 1], 1e-5);
    assertClose(mat4Apply(matrix, [...vecAdd(seat, [0.6, 0, 0.8]), 1]), [0, 0, -10, 1], 1e-5);
    assertClose(mat4Apply(matrix, [...vecAdd(seat, [0.8, 0, -0.6]), 1]), [10, 0, 0, 1], 1e-5);
    assertClose(mat4Apply(matrix, [...vecAdd(seat, [0, 0.5, 0]), 1]), [0, 5, 0, 1], 1e-5);

    // A scene direction (w = 0) is scaled and turned, but not moved
    assertClose(mat4Apply(matrix, [0.6, 0, 0.8, 0]), [0, 0, -10, 0], 1e-5);
});


test('ComfortRig.scenePoint', () => {
    const rig = new ComfortRig();
    rig.update(frameNew(0, 0, 0, [1, 2, 3], [4, 2, 7]), 0);
    rig.pull([10, 0, 0]);

    // The VR origin is the viewer's seat, and 10 meters ahead (-z) is a scene unit along the framing
    assertClose(rig.scenePoint([0, 0, 0]), [0.2, 2, 3.6], 1e-12);
    assertClose(rig.scenePoint([0, 0, -10]), [0.8, 2, 4.4], 1e-12);
    assertClose(rig.scenePoint([0, 10, 0]), [0.2, 3, 3.6], 1e-12);

    // The scene point is the inverse of the rig's matrix
    const point = [1.5, -0.5, 2];
    assertClose(mat4Apply(rig.matrix(), [...rig.scenePoint(point), 1]), [...point, 1], 1e-5);
});


test('ComfortRig.toScene', () => {
    const rig = new ComfortRig();
    rig.update(frameNew(0, 0, 0, [1, 2, 3], [4, 2, 7]), 0);

    // A VR direction (meters) - right, up, and back (+z) - in scene units
    const {right, up, forward} = rig.axes;
    const expected = vecAdd(vecAdd(right, vecScale(up, 2)), vecScale(forward, 3));
    assertClose(rig.toScene([10, 20, -30]), expected, 1e-12);
    assertClose(expected, [2.6, 2, 1.8], 1e-12);

    // A direction doesn't depend on the viewer's position
    rig.pull([10, 0, 0]);
    assertClose(rig.toScene([10, 20, -30]), expected, 1e-12);
});


test('LookAround', () => {
    const look = new LookAround();
    assert.equal(look.yaw, 0);
    assert.equal(look.pitch, 0);
    assert.equal(look.dragging, false);

    // Not looking away, the update does nothing
    assert.equal(look.update(1), false);
    assert.equal(look.yaw, 0);
    assert.equal(look.pitch, 0);
});


test('LookAround.drag', () => {
    const look = new LookAround();

    // Dragging right turns the view left, and dragging down turns it up - 0.005 radians per pixel
    look.drag(100, 50);
    assert.equal(look.dragging, true);
    assert.equal(look.yaw, -0.5);
    assert.equal(look.pitch, 0.25);
    look.drag(-40, -10);
    assert.ok(Math.abs(look.yaw + 0.3) < 1e-12);
    assert.ok(Math.abs(look.pitch - 0.2) < 1e-12);

    // The look is limited - half a turn either way, and about 80 degrees up or down
    look.drag(-10000, 10000);
    assert.equal(look.yaw, Math.PI);
    assert.equal(look.pitch, 1.4);
    look.drag(20000, -20000);
    assert.equal(look.yaw, -Math.PI);
    assert.equal(look.pitch, -1.4);
});


test('LookAround.release', () => {
    const look = new LookAround();
    look.drag(100, 0);
    look.release();
    assert.equal(look.dragging, false);
    assert.equal(look.yaw, -0.5);
});


test('LookAround.update', () => {
    const look = new LookAround();
    look.drag(-200, 200);
    assert.equal(look.yaw, 1);
    assert.equal(look.pitch, 1);

    // While dragging, the look holds
    assert.equal(look.update(1), true);
    assert.equal(look.yaw, 1);
    assert.equal(look.pitch, 1);

    // Let go, it eases back with a time constant of 0.35 seconds
    look.release();
    assert.equal(look.update(0.35), true);
    assert.ok(Math.abs(look.yaw - Math.exp(-1)) < 1e-12);
    assert.ok(Math.abs(look.pitch - Math.exp(-1)) < 1e-12);

    // Near the framing, it snaps to it - here, the yaw first
    const lookYaw = new LookAround();
    lookYaw.drag(-0.02, -20);
    lookYaw.release();
    assert.equal(lookYaw.update(0.35 * Math.log(10)), true);
    assert.equal(lookYaw.yaw, 0);
    assert.ok(Math.abs(lookYaw.pitch + 0.01) < 1e-12);
    assert.equal(lookYaw.update(0.35 * Math.log(1000)), false);
    assert.equal(lookYaw.pitch, 0);

    // Here, the pitch first
    const lookPitch = new LookAround();
    lookPitch.drag(20, 0.02);
    lookPitch.release();
    assert.equal(lookPitch.update(0.35 * Math.log(10)), true);
    assert.ok(Math.abs(lookPitch.yaw + 0.01) < 1e-12);
    assert.equal(lookPitch.pitch, 0);
    assert.equal(lookPitch.update(0.35 * Math.log(1000)), false);
    assert.equal(lookPitch.yaw, 0);
});
