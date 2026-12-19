// Licensed under the MIT License
// https://github.com/craigahobbs/craigahobbs.github.io/blob/main/LICENSE

import {
    deg, facingMatrix, mat4Model, mat4Mul, mat4Perspective, mat4View, matApply, matMul, matRotX, matRotY, matRotZ,
    matScale, vecAdd, vecCross, vecDirection, vecDot, vecLength, vecLerp, vecNormalize, vecScale, vecSub
} from '../lib/math3d.js';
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


test('deg', () => {
    assert.equal(deg * 180, Math.PI);
    assert.ok(Math.abs(Math.sin(30 * deg) - 0.5) < 1e-12);
});


test('vecAdd', () => {
    assert.deepEqual(vecAdd([1, 2, 3], [4, 5, -6]), [5, 7, -3]);
});


test('vecSub', () => {
    assert.deepEqual(vecSub([5, 7, 9], [4, 5, 10]), [1, 2, -1]);
});


test('vecScale', () => {
    assert.deepEqual(vecScale([1, -2, 3], 2), [2, -4, 6]);
});


test('vecDot', () => {
    assert.equal(vecDot([1, 2, 3], [4, -5, 6]), 12);
    assert.equal(vecDot([1, 0, 0], [0, 1, 0]), 0);
});


test('vecCross', () => {
    assert.deepEqual(vecCross([1, 0, 0], [0, 1, 0]), [0, 0, 1]);
    assert.deepEqual(vecCross([0, 1, 0], [0, 0, 1]), [1, 0, 0]);
    assert.deepEqual(vecCross([1, 2, 3], [4, 5, 6]), [-3, 6, -3]);

    // The cross product is perpendicular to both vectors
    const cross = vecCross([1, 2, 3], [-2, 0.5, 4]);
    assert.equal(vecDot(cross, [1, 2, 3]), 0);
    assert.equal(vecDot(cross, [-2, 0.5, 4]), 0);
});


test('vecLength', () => {
    assert.equal(vecLength([3, 4, 12]), 13);
    assert.equal(vecLength([0, 0, 0]), 0);
});


test('vecNormalize', () => {
    assertClose(vecNormalize([0, 3, -4]), [0, 0.6, -0.8], 1e-12);
    assert.ok(Math.abs(vecLength(vecNormalize([1, 2, 3])) - 1) < 1e-12);
});


test('vecLerp', () => {
    assert.deepEqual(vecLerp([0, 10, -4], [10, 20, 4], 0), [0, 10, -4]);
    assert.deepEqual(vecLerp([0, 10, -4], [10, 20, 4], 0.25), [2.5, 12.5, -2]);
    assert.deepEqual(vecLerp([0, 10, -4], [10, 20, 4], 1), [10, 20, 4]);
});


test('vecDirection', () => {
    assert.deepEqual(vecDirection([1, 1, 1], [1, 1, 3]), [0, 0, 1]);
    assertClose(vecDirection([1, 1, 1], [4, 5, 1]), [0.6, 0.8, 0], 1e-12);

    // The same points are +x
    assert.deepEqual(vecDirection([2, 3, 4], [2, 3, 4]), [1, 0, 0]);

    // So near that the way from one to the other is rounding error - none
    assert.deepEqual(vecDirection([0, 30, 0], [0, 30 + 2 ** -47, 0]), [1, 0, 0]);
    assert.deepEqual(vecDirection([0, 30, 0], [0, 30.000001, 0]), [0, 1, 0]);
});


test('matRotX', () => {
    assertClose(matRotX(0), [1, 0, 0, 0, 1, 0, 0, 0, 1], 1e-12);

    // A right-handed rotation - +y turns to +z
    assertClose(matApply(matRotX(90 * deg), [0, 1, 0]), [0, 0, 1], 1e-12);
    assertClose(matApply(matRotX(90 * deg), [0, 0, 1]), [0, -1, 0], 1e-12);
    assertClose(matApply(matRotX(90 * deg), [1, 0, 0]), [1, 0, 0], 1e-12);
});


test('matRotY', () => {
    assertClose(matRotY(0), [1, 0, 0, 0, 1, 0, 0, 0, 1], 1e-12);

    // A right-handed rotation - +z turns to +x
    assertClose(matApply(matRotY(90 * deg), [0, 0, 1]), [1, 0, 0], 1e-12);
    assertClose(matApply(matRotY(90 * deg), [1, 0, 0]), [0, 0, -1], 1e-12);
    assertClose(matApply(matRotY(90 * deg), [0, 1, 0]), [0, 1, 0], 1e-12);
});


test('matRotZ', () => {
    assertClose(matRotZ(0), [1, 0, 0, 0, 1, 0, 0, 0, 1], 1e-12);

    // A right-handed rotation - +x turns to +y
    assertClose(matApply(matRotZ(90 * deg), [1, 0, 0]), [0, 1, 0], 1e-12);
    assertClose(matApply(matRotZ(90 * deg), [0, 1, 0]), [-1, 0, 0], 1e-12);
    assertClose(matApply(matRotZ(90 * deg), [0, 0, 1]), [0, 0, 1], 1e-12);
});


test('matScale', () => {
    assert.deepEqual(matScale([1, 2, 3, 4, 5, 6, 7, 8, 9], 2), [2, 4, 6, 8, 10, 12, 14, 16, 18]);
});


test('matMul', () => {
    assert.deepEqual(matMul([1, 2, 3, 4, 5, 6, 7, 8, 9], [9, 8, 7, 6, 5, 4, 3, 2, 1]), [30, 24, 18, 84, 69, 54, 138, 114, 90]);

    // The product applies the right matrix first
    const product = matMul(matRotZ(90 * deg), matRotX(90 * deg));
    assertClose(matApply(product, [0, 1, 0]), [0, 0, 1], 1e-12);
    assertClose(matApply(product, [1, 0, 0]), [0, 1, 0], 1e-12);
});


test('matApply', () => {
    assert.deepEqual(matApply([1, 2, 3, 4, 5, 6, 7, 8, 9], [1, 2, 3]), [14, 32, 50]);
    assert.deepEqual(matApply([1, 2, 3, 4, 5, 6, 7, 8, 9], [1, 0, -1]), [-2, -2, -2]);
});


test('facingMatrix', () => {
    // Facing +x is the identity
    assertClose(facingMatrix([1, 0, 0]), [1, 0, 0, 0, 1, 0, 0, 0, 1], 1e-12);

    // Facing +z - +x turns to +z, and +y stays up
    const matrixZ = facingMatrix([0, 0, 2]);
    assertClose(matApply(matrixZ, [1, 0, 0]), [0, 0, 1], 1e-12);
    assertClose(matApply(matrixZ, [0, 1, 0]), [0, 1, 0], 1e-12);
    assertClose(matApply(matrixZ, [0, 0, 1]), [-1, 0, 0], 1e-12);

    // An oblique facing - +x turns to the facing, the up is in the vertical plane of the facing, and it's a rotation
    const facing = vecNormalize([1, 2, 2]);
    const matrix = facingMatrix([1, 2, 2]);
    const up = matApply(matrix, [0, 1, 0]);
    const side = matApply(matrix, [0, 0, 1]);
    assertClose(matApply(matrix, [1, 0, 0]), facing, 1e-12);
    assert.ok(Math.abs(vecDot(up, facing)) < 1e-12);
    assert.ok(up[1] > 0);
    assert.ok(Math.abs(side[1]) < 1e-12);
    assert.ok(Math.abs(vecLength(up) - 1) < 1e-12);
    assertClose(vecCross(facing, up), side, 1e-12);

    // Facing straight up - the side is +z
    assertClose(facingMatrix([0, 3, 0]), [0, -1, 0, 1, 0, 0, 0, 0, 1], 1e-12);
});


test('mat4Model', () => {
    const model = mat4Model([1, 2, 3, 4, 5, 6, 7, 8, 9], [10, 11, 12]);
    assert.ok(model instanceof Float32Array);
    assert.deepEqual(Array.from(model), [1, 4, 7, 0, 2, 5, 8, 0, 3, 6, 9, 0, 10, 11, 12, 1]);

    // The model matrix applies the 3x3 matrix, then translates
    const matrix = matRotZ(30 * deg);
    const position = [1, -2, 3];
    const point = [0.5, 2, -1];
    assertClose(mat4Apply(mat4Model(matrix, position), [...point, 1]), [...vecAdd(matApply(matrix, point), position), 1], 1e-6);

    // Directions (w = 0) aren't translated
    assertClose(mat4Apply(mat4Model(matrix, position), [...point, 0]), [...matApply(matrix, point), 0], 1e-6);
});


test('mat4Mul', () => {
    const matA = Array.from({'length': 16}, (unused, index) => index + 1);
    const matB = Array.from({'length': 16}, (unused, index) => 16 - index);
    const product = mat4Mul(matA, matB);
    assert.ok(product instanceof Float32Array);
    assert.deepEqual(Array.from(product), [
        386, 444, 502, 560, 274, 316, 358, 400, 162, 188, 214, 240, 50, 60, 70, 80
    ]);

    // The product applies the right matrix first
    const rotate = mat4Model(matRotZ(90 * deg), [0, 0, 0]);
    const translate = mat4Model([1, 0, 0, 0, 1, 0, 0, 0, 1], [1, 2, 3]);
    assertClose(mat4Apply(mat4Mul(rotate, translate), [0, 0, 0, 1]), [-2, 1, 3, 1], 1e-6);
    assertClose(mat4Apply(mat4Mul(translate, rotate), [1, 0, 0, 1]), [1, 3, 3, 1], 1e-6);
});


test('mat4Perspective', () => {
    const perspective = mat4Perspective(500, 1000, 500, 1, 101);
    assert.ok(perspective instanceof Float32Array);
    assert.deepEqual(
        Array.from(perspective),
        Array.from(new Float32Array([1, 0, 0, 0, 0, 2, 0, 0, 0, 0, -1.02, -1, 0, 0, -2.02, 0]))
    );

    // The near plane is at depth -1 and the far plane at depth +1
    const near = mat4Apply(perspective, [0, 0, -1, 1]);
    const far = mat4Apply(perspective, [0, 0, -101, 1]);
    assert.ok(Math.abs(near[2] / near[3] + 1) < 1e-6);
    assert.ok(Math.abs(far[2] / far[3] - 1) < 1e-6);

    // A view point projects as a pinhole camera of the focal length - 500 + 500 * 1 / 2 = 750 pixels across
    const clip = mat4Apply(perspective, [1, -0.5, -2, 1]);
    assertClose([500 + 500 * clip[0] / clip[3], 250 + 250 * clip[1] / clip[3]], [750, 125], 1e-4);
});


test('mat4View', () => {
    // A camera at [5, 0, 0] looking along +x (its right is +y cross forward)
    const axes = {'right': [0, 0, -1], 'up': [0, 1, 0], 'forward': [1, 0, 0]};
    const view = mat4View([5, 0, 0], axes);
    assert.ok(view instanceof Float32Array);
    assertClose(mat4Apply(view, [5, 0, 0, 1]), [0, 0, 0, 1], 1e-6);
    assertClose(mat4Apply(view, [7, 0, 0, 1]), [0, 0, -2, 1], 1e-6);
    assertClose(mat4Apply(view, [5, 0, -3, 1]), [3, 0, 0, 1], 1e-6);
    assertClose(mat4Apply(view, [5, 4, 0, 1]), [0, 4, 0, 1], 1e-6);

    // The view matrix is a reflection - its determinant is -1
    const columnX = [view[0], view[1], view[2]];
    const columnY = [view[4], view[5], view[6]];
    const columnZ = [view[8], view[9], view[10]];
    assert.equal(vecDot(vecCross(columnX, columnY), columnZ), -1);
});

