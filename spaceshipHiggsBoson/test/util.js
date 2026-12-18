// Licensed under the MIT License
// https://github.com/craigahobbs/craigahobbs.github.io/blob/main/LICENSE


/**
 * Apply a 4x4 matrix (column-major) to a point
 *
 * @param {Float32Array|number[]} matrix - The matrix
 * @param {number[]} point - The point - [x, y, z, w]
 * @returns {number[]} The [x, y, z, w] result
 */
export function mat4Apply(matrix, point) {
    const [pointX, pointY, pointZ, pointW] = point;
    return [0, 1, 2, 3].map((row) => (
        matrix[row] * pointX + matrix[4 + row] * pointY + matrix[8 + row] * pointZ + matrix[12 + row] * pointW
    ));
}
