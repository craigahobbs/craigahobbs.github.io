// Licensed under the MIT License
// https://github.com/craigahobbs/craigahobbs.github.io/blob/main/LICENSE

/**
 * Vectors (3-element arrays), 3x3 matrices (9-element row-major arrays), and the 4x4 matrices of the WebGL renderer
 * (16-element column-major arrays, as WebGL and WebXR have them)
 *
 * @module lib/math3d
 */


/**
 * Degrees to radians
 *
 * @type {number}
 */
export const deg = Math.PI / 180;


/**
 * Add two vectors
 *
 * @param {number[]} vecA - The first vector
 * @param {number[]} vecB - The second vector
 * @returns {number[]}
 */
export function vecAdd(vecA, vecB) {
    return [vecA[0] + vecB[0], vecA[1] + vecB[1], vecA[2] + vecB[2]];
}


/**
 * Subtract a vector from another
 *
 * @param {number[]} vecA - The vector
 * @param {number[]} vecB - The vector to subtract
 * @returns {number[]}
 */
export function vecSub(vecA, vecB) {
    return [vecA[0] - vecB[0], vecA[1] - vecB[1], vecA[2] - vecB[2]];
}


/**
 * Scale a vector
 *
 * @param {number[]} vec - The vector
 * @param {number} scale - The scale
 * @returns {number[]}
 */
export function vecScale(vec, scale) {
    return [vec[0] * scale, vec[1] * scale, vec[2] * scale];
}


/**
 * The dot product of two vectors
 *
 * @param {number[]} vecA - The first vector
 * @param {number[]} vecB - The second vector
 * @returns {number}
 */
export function vecDot(vecA, vecB) {
    return vecA[0] * vecB[0] + vecA[1] * vecB[1] + vecA[2] * vecB[2];
}


/**
 * The cross product of two vectors
 *
 * @param {number[]} vecA - The first vector
 * @param {number[]} vecB - The second vector
 * @returns {number[]}
 */
export function vecCross(vecA, vecB) {
    return [
        vecA[1] * vecB[2] - vecA[2] * vecB[1],
        vecA[2] * vecB[0] - vecA[0] * vecB[2],
        vecA[0] * vecB[1] - vecA[1] * vecB[0]
    ];
}


/**
 * The length of a vector
 *
 * @param {number[]} vec - The vector
 * @returns {number}
 */
export function vecLength(vec) {
    return Math.sqrt(vecDot(vec, vec));
}


/**
 * A vector scaled to unit length
 *
 * @param {number[]} vec - The vector
 * @returns {number[]}
 */
export function vecNormalize(vec) {
    return vecScale(vec, 1 / vecLength(vec));
}


/**
 * Interpolate between two vectors
 *
 * @param {number[]} vecA - The vector at fraction 0
 * @param {number[]} vecB - The vector at fraction 1
 * @param {number} fraction - The fraction
 * @returns {number[]}
 */
export function vecLerp(vecA, vecB, fraction) {
    return [
        vecA[0] + (vecB[0] - vecA[0]) * fraction,
        vecA[1] + (vecB[1] - vecA[1]) * fraction,
        vecA[2] + (vecB[2] - vecA[2]) * fraction
    ];
}


/**
 * The unit direction from one point to another - +x if they're the same, or so near (within rounding error) that the
 * way from one to the other is only noise
 *
 * @param {number[]} vecFrom - The point from
 * @param {number[]} vecTo - The point to
 * @returns {number[]}
 */
export function vecDirection(vecFrom, vecTo) {
    const offset = vecSub(vecTo, vecFrom);
    const length = vecLength(offset);
    return length > 1e-9 ? vecScale(offset, 1 / length) : [1, 0, 0];
}


/**
 * A rotation about the x-axis
 *
 * @param {number} angle - The angle, in radians
 * @returns {number[]}
 */
export function matRotX(angle) {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    return [1, 0, 0, 0, cos, -sin, 0, sin, cos];
}


/**
 * A rotation about the y-axis
 *
 * @param {number} angle - The angle, in radians
 * @returns {number[]}
 */
export function matRotY(angle) {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    return [cos, 0, sin, 0, 1, 0, -sin, 0, cos];
}


/**
 * A rotation about the z-axis
 *
 * @param {number} angle - The angle, in radians
 * @returns {number[]}
 */
export function matRotZ(angle) {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    return [cos, -sin, 0, sin, cos, 0, 0, 0, 1];
}


/**
 * Scale a matrix
 *
 * @param {number[]} matrix - The matrix
 * @param {number} scale - The scale
 * @returns {number[]}
 */
export function matScale(matrix, scale) {
    return matrix.map((value) => value * scale);
}


/**
 * Multiply two matrices
 *
 * @param {number[]} matA - The left matrix
 * @param {number[]} matB - The right matrix
 * @returns {number[]}
 */
export function matMul(matA, matB) {
    const product = [];
    for (let row = 0; row < 3; row++) {
        for (let column = 0; column < 3; column++) {
            product.push(matA[row * 3] * matB[column] + matA[row * 3 + 1] * matB[3 + column] + matA[row * 3 + 2] * matB[6 + column]);
        }
    }
    return product;
}


/**
 * Apply a matrix to a vector
 *
 * @param {number[]} matrix - The matrix
 * @param {number[]} vec - The vector
 * @returns {number[]}
 */
export function matApply(matrix, vec) {
    const [vecX, vecY, vecZ] = vec;
    return [
        matrix[0] * vecX + matrix[1] * vecY + matrix[2] * vecZ,
        matrix[3] * vecX + matrix[4] * vecY + matrix[5] * vecZ,
        matrix[6] * vecX + matrix[7] * vecY + matrix[8] * vecZ
    ];
}


/**
 * The rotation matrix that turns +x to a facing direction, keeping +y up (as near as it can)
 *
 * @param {number[]} facing - The facing direction
 * @returns {number[]}
 */
export function facingMatrix(facing) {
    const forward = vecNormalize(facing);
    const sideCross = vecCross(forward, [0, 1, 0]);
    const side = vecLength(sideCross) > 0 ? vecNormalize(sideCross) : [0, 0, 1];
    const up = vecCross(side, forward);
    return [forward[0], up[0], side[0], forward[1], up[1], side[1], forward[2], up[2], side[2]];
}


//
// 4x4 matrices
//


/**
 * A 4x4 model matrix from a 3x3 matrix and a translation
 *
 * @param {number[]} matrix - The 3x3 matrix
 * @param {number[]} position - The translation
 * @returns {Float32Array}
 */
export function mat4Model(matrix, position) {
    return new Float32Array([
        matrix[0], matrix[3], matrix[6], 0,
        matrix[1], matrix[4], matrix[7], 0,
        matrix[2], matrix[5], matrix[8], 0,
        position[0], position[1], position[2], 1
    ]);
}


/**
 * Multiply two 4x4 matrices
 *
 * @param {Float32Array|number[]} matA - The left matrix
 * @param {Float32Array|number[]} matB - The right matrix
 * @returns {Float32Array}
 */
export function mat4Mul(matA, matB) {
    const product = new Float32Array(16);
    for (let column = 0; column < 4; column++) {
        for (let row = 0; row < 4; row++) {
            product[column * 4 + row] = matA[row] * matB[column * 4] + matA[4 + row] * matB[column * 4 + 1] +
                matA[8 + row] * matB[column * 4 + 2] + matA[12 + row] * matB[column * 4 + 3];
        }
    }
    return product;
}


/**
 * A perspective projection matrix
 *
 * @param {number} focal - The focal length, in pixels
 * @param {number} width - The viewport's width, in pixels
 * @param {number} height - The viewport's height, in pixels
 * @param {number} near - The near plane's distance
 * @param {number} far - The far plane's distance
 * @returns {Float32Array}
 */
export function mat4Perspective(focal, width, height, near, far) {
    const depth = 1 / (near - far);
    return new Float32Array([
        2 * focal / width, 0, 0, 0,
        0, 2 * focal / height, 0, 0,
        0, 0, (far + near) * depth, -1,
        0, 0, 2 * far * near * depth, 0
    ]);
}


/**
 * A view matrix - an eye looking along a camera's axes. The app's world has the frame's right as +y cross forward,
 * which mirrors WebGL's right-handed convention, so the view matrix is a reflection (its determinant is -1) and
 * front faces wind clockwise on the screen.
 *
 * @param {number[]} eye - The eye
 * @param {Object} axes - The camera's "right", "up", and "forward" unit vectors
 * @returns {Float32Array}
 */
export function mat4View(eye, axes) {
    const {right, up, forward} = axes;
    return new Float32Array([
        right[0], up[0], -forward[0], 0,
        right[1], up[1], -forward[1], 0,
        right[2], up[2], -forward[2], 0,
        -vecDot(right, eye), -vecDot(up, eye), vecDot(forward, eye), 1
    ]);
}

