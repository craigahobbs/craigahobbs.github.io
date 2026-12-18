// Licensed under the MIT License
// https://github.com/craigahobbs/craigahobbs.github.io/blob/main/LICENSE

/**
 * The surfaces' texture images - the Earth's land, seas, ice, city lights, and clouds, the Moon's maria and craters,
 * the gas giant Alpha Centauri Ab's bands and rings, and the sky's Milky Way - made procedurally, from the Earth's land
 * map and noise
 *
 * @module lib/surfaces
 */

import {deg, matApply, matRotX} from './math3d.js';


/**
 * A texture image - RGBA texels, by row from the bottom (the texture's t = 0) up. A sphere's image is a map of its
 * surface (or the sky's, of its directions): its columns are eastward from 0 longitude, and its rows northward from the
 * south pole.
 *
 * @typedef {Object} TextureImage
 * @property {number} width - The width, in texels
 * @property {number} height - The height, in texels
 * @property {Uint8Array} pixels - The texels' red, green, blue, and alpha (0-255)
 */


/**
 * A surface - the textures that cover a mesh (or the sky)
 *
 * @typedef {Object} Surface
 * @property {module:lib/surfaces~TextureImage} color - The color texture - its RGB multiplies the faces' colors, and its
 *     alpha their opacity
 * @property {?module:lib/surfaces~TextureImage} lights - The lights texture - its RGB glows on the night side (city
 *     lights), and its alpha scales the specular highlights (the seas' gloss) - null for none
 * @property {?module:lib/surfaces~SurfaceDetail} detail - The fine detail seen up close - null for none
 */


/**
 * A surface's fine detail - a tiling texture, repeated across the surface, that varies its color and opacity up close
 * (from afar, the texture's mipmaps average it away)
 *
 * @typedef {Object} SurfaceDetail
 * @property {module:lib/surfaces~TextureImage} image - The detail texture - its red is the detail, 0 to 1
 * @property {number} color - The color's variation, 0 to 1 (less over the glossy seas)
 * @property {number} alpha - The opacity's variation, 0 to 1
 * @property {number[]} repeat - The texture's repeats across the surface - [around, pole to pole]
 */


//
// Noise
//


// The noise lattice - a seeded shuffle of 0-255, doubled so that lookups need no wrapping, and each point's value
function noiseLattice(seed) {
    let state = seed;
    const next = () => {
        state = (state * 16807) % 2147483647;
        return state / 2147483647;
    };
    const perm = new Uint8Array(512);
    const values = new Float32Array(256);
    for (let ixValue = 0; ixValue < 256; ixValue++) {
        perm[ixValue] = ixValue;
        values[ixValue] = next();
    }
    for (let ixValue = 255; ixValue > 0; ixValue--) {
        const ixSwap = Math.floor(next() * (ixValue + 1));
        [perm[ixValue], perm[ixSwap]] = [perm[ixSwap], perm[ixValue]];
    }
    perm.copyWithin(256, 0, 256);
    return {perm, values};
}

const {'perm': noisePerm, 'values': noiseValues} = noiseLattice(20251014);


/**
 * Smooth 3D value noise, 0 to 1
 *
 * @param {number} coordX - The x coordinate
 * @param {number} coordY - The y coordinate
 * @param {number} coordZ - The z coordinate
 * @returns {number}
 */
export function noise(coordX, coordY, coordZ) {
    const floorX = Math.floor(coordX);
    const floorY = Math.floor(coordY);
    const floorZ = Math.floor(coordZ);
    const fracX = coordX - floorX;
    const fracY = coordY - floorY;
    const fracZ = coordZ - floorZ;
    const mixX = fracX * fracX * (3 - 2 * fracX);
    const mixY = fracY * fracY * (3 - 2 * fracY);
    const mixZ = fracZ * fracZ * (3 - 2 * fracZ);
    const cellZ = floorZ & 255;
    const rowA = noisePerm[floorX & 255] + (floorY & 255);
    const rowB = noisePerm[(floorX + 1) & 255] + (floorY & 255);
    const cornerAA = noisePerm[rowA] + cellZ;
    const cornerAB = noisePerm[rowA + 1] + cellZ;
    const cornerBA = noisePerm[rowB] + cellZ;
    const cornerBB = noisePerm[rowB + 1] + cellZ;
    const valueAA0 = noiseValues[noisePerm[cornerAA]];
    const valueBA0 = noiseValues[noisePerm[cornerBA]];
    const valueAB0 = noiseValues[noisePerm[cornerAB]];
    const valueBB0 = noiseValues[noisePerm[cornerBB]];
    const valueAA1 = noiseValues[noisePerm[cornerAA + 1]];
    const valueBA1 = noiseValues[noisePerm[cornerBA + 1]];
    const valueAB1 = noiseValues[noisePerm[cornerAB + 1]];
    const valueBB1 = noiseValues[noisePerm[cornerBB + 1]];
    const valueA0 = valueAA0 + (valueBA0 - valueAA0) * mixX;
    const valueB0 = valueAB0 + (valueBB0 - valueAB0) * mixX;
    const valueA1 = valueAA1 + (valueBA1 - valueAA1) * mixX;
    const valueB1 = valueAB1 + (valueBB1 - valueAB1) * mixX;
    const value0 = valueA0 + (valueB0 - valueA0) * mixY;
    const value1 = valueA1 + (valueB1 - valueA1) * mixY;
    return value0 + (value1 - value0) * mixZ;
}


/**
 * Smooth 2D gradient noise, about -0.7 to 0.7, that tiles - it repeats every "period" units
 *
 * @param {number} coordX - The x coordinate
 * @param {number} coordY - The y coordinate
 * @param {number} period - The period - an integer, 256 or less
 * @returns {number}
 */
export function tileNoise(coordX, coordY, period) {
    const floorX = Math.floor(coordX);
    const floorY = Math.floor(coordY);
    const fracX = coordX - floorX;
    const fracY = coordY - floorY;
    const mixX = fracX * fracX * fracX * (fracX * (fracX * 6 - 15) + 10);
    const mixY = fracY * fracY * fracY * (fracY * (fracY * 6 - 15) + 10);
    const cellX = floorX - period * Math.floor(floorX / period);
    const cellY = floorY - period * Math.floor(floorY / period);
    const cellXNext = (cellX + 1) % period;
    const cellYNext = (cellY + 1) % period;
    const value00 = tileGradient(cellX, cellY, fracX, fracY);
    const value10 = tileGradient(cellXNext, cellY, fracX - 1, fracY);
    const value01 = tileGradient(cellX, cellYNext, fracX, fracY - 1);
    const value11 = tileGradient(cellXNext, cellYNext, fracX - 1, fracY - 1);
    const value0 = value00 + (value10 - value00) * mixX;
    const value1 = value01 + (value11 - value01) * mixX;
    return value0 + (value1 - value0) * mixY;
}


// A lattice point's gradient dotted with the offset from it
function tileGradient(cellX, cellY, offsetX, offsetY) {
    const angle = 2 * Math.PI * noiseValues[noisePerm[noisePerm[cellX] + cellY]];
    return Math.cos(angle) * offsetX + Math.sin(angle) * offsetY;
}


/**
 * Fractal noise, 0 to 1 - octaves of noise, each at twice the frequency and half the amplitude of the last
 *
 * @param {number} coordX - The x coordinate
 * @param {number} coordY - The y coordinate
 * @param {number} coordZ - The z coordinate
 * @param {number} octaves - The number of octaves
 * @returns {number}
 */
export function fractalNoise(coordX, coordY, coordZ, octaves) {
    let sum = 0;
    let amplitude = 0.5;
    let total = 0;
    let frequency = 1;
    for (let octave = 0; octave < octaves; octave++) {
        sum += amplitude * noise(coordX * frequency, coordY * frequency, coordZ * frequency);
        total += amplitude;
        amplitude *= 0.5;
        frequency *= 2.03;
    }
    return sum / total;
}


/**
 * Hermite interpolation from 0 to 1 between two edges
 *
 * @param {number} edge0 - The lower edge
 * @param {number} edge1 - The upper edge
 * @param {number} value - The value
 * @returns {number}
 */
export function smoothstep(edge0, edge1, value) {
    const mix = Math.max(0, Math.min(1, (value - edge0) / (edge1 - edge0)));
    return mix * mix * (3 - 2 * mix);
}


/**
 * A color ramp - its stops' colors, interpolated to each degree (the stops are at whole degrees)
 *
 * @param {Array[]} stops - The stops - each [degrees, [r, g, b]], in increasing degrees
 * @returns {Object} The ramp - its "start" degrees and its "colors" (each degree's red, green, and blue)
 */
export function colorRamp(stops) {
    const [[start]] = stops;
    const [end] = stops[stops.length - 1];
    const colors = new Float32Array(3 * (end - start + 1));
    let ixStop = 0;
    for (let degrees = start; degrees <= end; degrees++) {
        if (degrees > stops[ixStop + 1][0]) {
            ixStop += 1;
        }
        const [degreesA, colorA] = stops[ixStop];
        const [degreesB, colorB] = stops[ixStop + 1];
        const mix = (degrees - degreesA) / (degreesB - degreesA);
        for (let channel = 0; channel < 3; channel++) {
            colors[3 * (degrees - start) + channel] = colorA[channel] + (colorB[channel] - colorA[channel]) * mix;
        }
    }
    return {start, colors};
}


/**
 * A color ramp's color at a value - beyond its ends, its end colors
 *
 * @param {Object} ramp - The color ramp
 * @param {number} value - The value, in degrees
 * @param {number[]} color - The [r, g, b] color to set
 * @returns {number[]} The color
 */
export function rampColor(ramp, value, color) {
    const {start, colors} = ramp;
    const position = Math.max(0, Math.min(colors.length / 3 - 1, value - start));
    const index = Math.min(colors.length / 3 - 2, Math.floor(position));
    const mix = position - index;
    for (let channel = 0; channel < 3; channel++) {
        color[channel] = colors[3 * index + channel] + (colors[3 * index + 3 + channel] - colors[3 * index + channel]) * mix;
    }
    return color;
}


/**
 * An angle wrapped to the range -180 to 180 degrees (the arithmetic, not the remainder operator, which is slow)
 *
 * @param {number} degrees - The angle, in degrees
 * @returns {number}
 */
export function wrapDegrees(degrees) {
    return degrees - 360 * Math.floor((degrees + 180) / 360);
}


// The largest of the regions' weights at a latitude and longitude - each 1 at its center, fading to 0 past the edge of
// its ellipse, which is offset by the noise (0 to 1). A region is [latitude, longitude, latitude radius, longitude
// radius], in degrees.
function regionsWeight(regions, lat, lon, edgeNoise) {
    let weight = 0;
    for (const region of regions) {
        const dLat = (lat - region[0]) / region[2];
        if (dLat < 1.5 && dLat > -1.5) {
            const dLon = wrapDegrees(lon - region[1]) / region[3];
            weight = Math.max(weight, 1 - smoothstep(0.1, 1.5, dLat * dLat + dLon * dLon + 1.2 * (edgeNoise - 0.5)));
        }
    }
    return weight;
}


//
// The Earth
//


// The Earth's land map - 2-degree cells, rows from 90N to 90S, columns eastward from 0 longitude, rasterized from the
// public domain Natural Earth 1:110m land polygons. Each row's 180 cells are 45 hexadecimal digits, four cells to a digit,
// most significant bit first (a set bit is land).
const landMap = [
    '000000000000000000000000000000000000000000000',
    '000000000000000000000000000000000000000000000',
    '000000000000000000000000000000000000000000000',
    '00000000000000000000000000000000001fe003ff000',
    '0000000000010000000000000000000005ffcffffff80',
    '03e000000000f0000000000000000001877c3fffffc00',
    '008000000000180000000000000000c009f0ffffffe00',
    '0000000c001fff00076000000000000e2bf001ffffc00',
    '0000003000fffffb00000000000003a22dec00ffff800',
    '000c001077ffffffbff200600600027f0cff003ffe800',
    '007fc003b7fffffffffff7c03ffeff9c9763c03ffe000',
    '01fffafff7fffffffffffff83fffffffffe1f07fe0000',
    '03e7afffffffffffffffffcc7fffffffff47e03f00780',
    '0f9fffffffffffffffffffc03ffffffffe00d01e00000',
    '1f9ffffffffffffffffcbc007f7ffffff807800e00000',
    '1f8ffffffffffffffe0880001e01fffff807900000000',
    '0b1ffffffffffffff803c00004007ffffe03f80000006',
    '083ffffffffffffff003800020001fffffe7fe000000e',
    '3fffffffffffffffff02000000001fffffe7ff000001b',
    '7ffffffffffffffffd00000000000fffffffff0000003',
    'fffffffffffffffffd000000000005ffffffd18000001',
    'fffffffffffffffff9000000000003fffffff04000001',
    'fdfe5f3ffffffffff0000000000003ffffffd80000001',
    'c67c0f3fffffffffe3000000000003ffffff80000001f',
    '09bdff9fffffffff82000000000003ffffff00000000f',
    '00b7ff9fffffffe102000000000003fffffc00000001f',
    '1d03ff9ffffffff98c000000000001fffffc000000006',
    'f808bffffffffff13c000000000000fffffc000000007',
    'fc003ffffffffff0600000000000007ffff000000000f',
    'ffbdfffffffffff8000000000000003fffe000000001f',
    'ffffff7ffffffff8000000000000000ff01000000001f',
    'ffffbf9ffffffff00000000000000017e01000000007f',
    'ffff9fd07ffffff0000000000000000be00000000007f',
    'ffffdffc1fffffc80000000000000001e0300000000ff',
    'ffffeff81ff3fc000000000000000001e1840000001ff',
    'ffffe7f80fc1fa000000000000000000f3008000000ff',
    'ffffe7e00781fc0800000000000000003f000000000ff',
    'fffff78007007c08000000000000000003c00000001ff',
    'fffffa0007007e08000000000000000000c00000000ff',
    'fffffcc003004c0200000000000000000043c000000ff',
    'ffffff80028048000000000000000000002bfc000007f',
    'ffffff800080000200000000000000000007fe000003f',
    '1fffff000000b06000000000000000000007ffc00001a',
    '07fffe00000050e000000000000000000007ffe000000',
    '07fffc00000061e80000000000000000000fffe000000',
    '0ffff800000031e06000000000000000000ffff800000',
    '07fff000000019d8ae00000000000000000fffff00000',
    '03fff000000008040780000000000000001fffffc0000',
    '03fff0000000070007c2000000000000000fffffe0000',
    '03fff0000000002203408000000000000007ffffc0000',
    '01fff0000000000000000000000000000007ffff80000',
    '03fff0800000000071000000000000000003ffff80000',
    '03fff08000000003f1801000000000000003ffff80000',
    '03ffe38000000007f9800000000000000000ffff00000',
    '03ffc38000000007ff8000000000000000007fff00000',
    '01ffc3000000003fffe020000000000000007fff00000',
    '01ffc3000000007fffe000000000000000007ffc00000',
    '01ff82000000007ffff000000000000000007ff000000',
    '00ff00000000007ffff800000000000000007ff000000',
    '00ff00000000007ffff80000000000000000ffe000000',
    '007e00000000003ffff80000000000000000ffe000000',
    '007c00000000003c1ff00000000000000000ffc000000',
    '000000000000002007e00200000000000000fe0000000',
    '000000000000000003e00100000000000001ff0000000',
    '000000000000000000000180000000000001f80000000',
    '000000000000000000c00300000000000001e80000000',
    '000000000000000000400600000000000000f00000000',
    '000000000000000000000c00000000000001e00000000',
    '000000000000000000000000000000000001e00000000',
    '000000002000000000000000000000000003c00000000',
    '000000000000000000000000000000000003800000000',
    '000000000000000000000000000000000001c00000000',
    '000000000000000000000000000000000000c00000000',
    '000000000000000000000000000000000000000000000',
    '000000000000000000000000000000000000000000000',
    '000000000000000000000000000000000000000000000',
    '000000000000000000000000000000000000000000000',
    '000000000000000000000000000000000000080000000',
    '0000007800083fe7ff800000000000000000300000000',
    '00004fffe1fffffffffc0000000000000000300000000',
    '7fffffffcffffffffffff000000000000000f80000000',
    'fffffffffffffffffffff80000000000e1003c000007f',
    'ffffffffffffffffffffe0000003fffd3ffff000001ff',
    'ffffffffffffffffffffc000007ffffffff8000007fff',
    'ffffffffffffffffffffc00013fffffffff8001c3ffff',
    'ffffffffffffffffffff0000003fffffffff80203ffff',
    'ffffffffffffffffffffe00001fffffffffffffffffff',
    'fffffffffffffffffffffffffffffffffffffffffffff',
    'fffffffffffffffffffffffffffffffffffffffffffff',
    'fffffffffffffffffffffffffffffffffffffffffffff'
];


// The land map's cells - 1 for land and 0 for sea - by row from 90N, then by column eastward from 0 longitude
const landCells = new Uint8Array(90 * 180);
landMap.forEach((row, ixRow) => {
    for (let column = 0; column < 180; column++) {
        landCells[ixRow * 180 + column] = (Number.parseInt(row[column >> 2], 16) >> (3 - (column & 3))) & 1;
    }
});


// The land fraction, smoothed - the land map's cells interpolated to 1-degree points (by row from 90N to 90S, then by
// column eastward from 0 longitude), then blurred, so that its coastlines are smooth curves
const landPoints = new Float32Array(181 * 360);
for (let row = 0; row <= 180; row++) {
    const cellRowPos = Math.max(0, Math.min(89, (row - 1) / 2));
    const cellRow = Math.min(88, Math.floor(cellRowPos));
    const rowMix = cellRowPos - cellRow;
    for (let column = 0; column < 360; column++) {
        const cellColumnPos = (column + 359) % 360 / 2;
        const cellColumn = Math.floor(cellColumnPos);
        const columnMix = cellColumnPos - cellColumn;
        const cellColumnNext = (cellColumn + 1) % 180;
        const north = cellRow * 180;
        const south = north + 180;
        const fieldNorth = landCells[north + cellColumn] + (landCells[north + cellColumnNext] - landCells[north + cellColumn]) * columnMix;
        const fieldSouth = landCells[south + cellColumn] + (landCells[south + cellColumnNext] - landCells[south + cellColumn]) * columnMix;
        landPoints[row * 360 + column] = fieldNorth + (fieldSouth - fieldNorth) * rowMix;
    }
}
const landBlur = new Float32Array(181 * 360);
for (let row = 0; row <= 180; row++) {
    for (let column = 0; column < 360; column++) {
        const point = row * 360;
        landBlur[point + column] = 0.25 * landPoints[point + (column + 359) % 360] + 0.5 * landPoints[point + column] +
            0.25 * landPoints[point + (column + 1) % 360];
    }
}
for (let row = 0; row <= 180; row++) {
    const north = Math.max(0, row - 1) * 360;
    const south = Math.min(180, row + 1) * 360;
    for (let column = 0; column < 360; column++) {
        landPoints[row * 360 + column] = 0.25 * landBlur[north + column] + 0.5 * landBlur[row * 360 + column] +
            0.25 * landBlur[south + column];
    }
}


/**
 * The land fraction at a latitude and longitude, 0 to 1 - the land map, smoothed
 *
 * @param {number} lat - The latitude, in degrees
 * @param {number} lon - The longitude, in degrees
 * @returns {number}
 */
export function landField(lat, lon) {
    const rowPos = Math.max(0, Math.min(180, 90 - lat));
    const row = Math.min(179, Math.floor(rowPos));
    const rowMix = rowPos - row;
    const columnPos = wrapDegrees(lon - 180) + 180;
    const column = Math.min(359, Math.floor(columnPos));
    const columnMix = columnPos - column;
    const columnNext = (column + 1) % 360;
    const north = row * 360;
    const south = north + 360;
    const fieldNorth = landPoints[north + column] + (landPoints[north + columnNext] - landPoints[north + column]) * columnMix;
    const fieldSouth = landPoints[south + column] + (landPoints[south + columnNext] - landPoints[south + column]) * columnMix;
    return fieldNorth + (fieldSouth - fieldNorth) * rowMix;
}


// The Earth's regions - each [latitude, longitude, latitude radius, longitude radius], in degrees: its deserts, its
// highlands (the Tibetan Plateau and the Andes), its ice sheet (Greenland), and its most populous regions (Europe,
// India, eastern China, Japan, the eastern United States, southeastern Brazil, and the Nile)
const deserts = [
    [22, -6, 8, 12], [23, 13, 9, 13], [24, 28, 8, 8], [22, 47, 8, 9], [31, 40, 4, 6], [32, 57, 4, 7], [27, 71, 3, 4],
    [8, 46, 4, 5], [41, 61, 4, 8], [39, 83, 3, 7], [43, 104, 4, 11], [-25, 128, 7, 12], [-24, 18, 6, 5],
    [32, -112, 6, 7], [39, -116, 4, 4], [-23, -70, 8, 2], [-45, -68, 6, 4]
];
const highlands = [[33, 86, 6, 15], [-18, -69, 26, 3.5]];
const iceSheets = [[73, -41, 12, 21]];
const populous = [
    [50, 10, 11, 20], [25, 80, 10, 11], [31, 114, 10, 11], [36, 137, 5, 6], [39, -82, 8, 14], [-23, -46, 6, 7], [28, 31, 5, 2]
];


// The land's colors - its vegetation by latitude, dry steppe, desert sand and rock, highland rock, and ice - and the
// seas' and the city lights' colors
const vegetation = colorRamp([
    [0, [26, 72, 32]], [11, [44, 88, 38]], [19, [98, 108, 56]], [28, [76, 102, 54]], [46, [54, 88, 48]], [57, [42, 68, 46]],
    [65, [112, 106, 86]], [72, [150, 148, 138]]
]);
const steppe = [140, 132, 90];
const sand = [206, 178, 130];
const rock = [158, 116, 82];
const highland = [124, 112, 98];
const ice = [238, 242, 248];
const deepSea = [8, 28, 78];
const shallowSea = [20, 70, 122];
const cityLight = [255, 198, 120];


// Mix two colors into a color
function colorMix(colorA, colorB, mix, color) {
    color[0] = colorA[0] + (colorB[0] - colorA[0]) * mix;
    color[1] = colorA[1] + (colorB[1] - colorA[1]) * mix;
    color[2] = colorA[2] + (colorB[2] - colorA[2]) * mix;
    return color;
}


// Scale a color into a color
function colorScale(colorA, scale, color) {
    color[0] = scale * colorA[0];
    color[1] = scale * colorA[1];
    color[2] = scale * colorA[2];
    return color;
}


// White
const white = [255, 255, 255];


// A new texture image
function imageNew(width, height) {
    return {width, height, 'pixels': new Uint8ClampedArray(width * height * 4)};
}


// Set a texel's color and alpha
function texelSet(pixels, offset, color, alpha) {
    for (let channel = 0; channel < 3; channel++) {
        pixels[offset + channel] = color[channel];
    }
    pixels[offset + 3] = alpha;
}


/**
 * Make a sphere's map. The smooth fields are computed on a coarse grid - every "stepX" columns and "stepY" rows - and
 * interpolated. The grid function gets a grid point's latitude and longitude, in degrees, its point on the unit sphere,
 * and the array to set its fields in. The texel function gets each texel's offset, latitude, longitude, point on the
 * unit sphere, and its fields.
 *
 * @ignore
 * @param {number} width - The map's width, in texels
 * @param {number} height - The map's height, in texels
 * @param {Object} grid - The coarse grid - its "stepX", "stepY", number of "fields", and "gridFn"
 * @param {function} texelFn - The texel function
 */
function mapTexels(width, height, grid, texelFn) {
    const {stepX, stepY, fields, gridFn} = grid;
    const gridColumns = width / stepX + 1;
    const gridRows = height / stepY + 1;
    const gridValues = new Float32Array(gridColumns * gridRows * fields);
    const pointFields = new Float64Array(fields);
    for (let gridRow = 0; gridRow < gridRows; gridRow++) {
        const lat = -90 + 180 * gridRow / (gridRows - 1);
        const cosLat = Math.cos(lat * deg);
        const sinLat = Math.sin(lat * deg);
        for (let gridColumn = 0; gridColumn < gridColumns; gridColumn++) {
            const lon = 360 * gridColumn / (gridColumns - 1);
            gridFn(lat, lon, cosLat * Math.cos(lon * deg), sinLat, -cosLat * Math.sin(lon * deg), pointFields);
            gridValues.set(pointFields, (gridRow * gridColumns + gridColumn) * fields);
        }
    }
    const cosLons = new Float64Array(width);
    const sinLons = new Float64Array(width);
    for (let column = 0; column < width; column++) {
        const lon = 360 * (column + 0.5) / width;
        cosLons[column] = Math.cos(lon * deg);
        sinLons[column] = Math.sin(lon * deg);
    }
    const rowFields = new Float64Array(gridColumns * fields);
    const texelFields = new Array(fields).fill(0.5);
    for (let row = 0; row < height; row++) {
        const lat = -90 + 180 * (row + 0.5) / height;
        const cosLat = Math.cos(lat * deg);
        const sinLat = Math.sin(lat * deg);

        // Interpolate the grid's fields to the row
        const gridRowPos = (row + 0.5) / stepY;
        const gridRow = Math.floor(gridRowPos);
        const rowMix = gridRowPos - gridRow;
        const south = gridRow * gridColumns * fields;
        const north = south + gridColumns * fields;
        for (let ixField = 0; ixField < rowFields.length; ixField++) {
            rowFields[ixField] = gridValues[south + ixField] + (gridValues[north + ixField] - gridValues[south + ixField]) * rowMix;
        }

        for (let column = 0; column < width; column++) {
            const gridColumnPos = (column + 0.5) / stepX;
            const gridColumn = Math.floor(gridColumnPos);
            const columnMix = gridColumnPos - gridColumn;
            const west = gridColumn * fields;
            for (let field = 0; field < fields; field++) {
                texelFields[field] = rowFields[west + field] + (rowFields[west + fields + field] - rowFields[west + field]) * columnMix;
            }
            const lon = 360 * (column + 0.5) / width;
            texelFn(4 * (row * width + column), lat, lon, cosLat * cosLons[column], sinLat, -cosLat * sinLons[column], texelFields);
        }
    }
}


/**
 * The Earth's surface - its color (the land by region and latitude, with coastlines warped and roughened by noise,
 * the seas, deep and shallow, and the ice caps) and its lights (city lights on the populated land, and the seas' gloss)
 *
 * @param {number} width - The images' width, in texels
 * @param {number} height - The images' height, in texels
 * @returns {module:lib/surfaces~Surface}
 */
export function earthSurface(width, height) {
    const color = imageNew(width, height);
    const lights = imageNew(width, height);
    const {'pixels': colorPixels} = color;
    const {'pixels': lightPixels} = lights;
    const texel = [0, 0, 0];
    const landColor = [0, 0, 0];
    const mixColor = [0, 0, 0];

    // The smooth fields - the coastlines' warp, the climate's noise, and the regions' weights
    const gridFn = (lat, lon, pointX, pointY, pointZ, fields) => {
        const climate = fractalNoise(5 * pointX + 41.7, 5 * pointY, 5 * pointZ, 2);
        fields[0] = 3 * (fractalNoise(7 * pointX + 17.3, 7 * pointY, 7 * pointZ, 2) - 0.5);
        fields[1] = 3 * (fractalNoise(7 * pointX, 7 * pointY + 29.1, 7 * pointZ, 2) - 0.5) / Math.max(0.25, Math.sqrt(1 - pointY * pointY));
        fields[2] = climate;
        fields[3] = regionsWeight(deserts, lat, lon, climate);
        fields[4] = regionsWeight(highlands, lat, lon, climate);
        fields[5] = Math.max(
            smoothstep(68, 76, lat + 8 * (climate - 0.5)), smoothstep(59, 64, -lat + 4 * (climate - 0.5)),
            regionsWeight(iceSheets, lat, lon, climate)
        );
        fields[6] = Math.max(
            smoothstep(76, 82, lat + 10 * (climate - 0.5)), smoothstep(63, 70, -lat + 10 * (climate - 0.5))
        );
        fields[7] = regionsWeight(populous, lat, lon, climate);
    };

    mapTexels(width, height, {'stepX': 4, 'stepY': 4, 'fields': 8, gridFn}, (offset, lat, lon, pointX, pointY, pointZ, fields) => {
        const [warpLat, warpLon, climate, desert, high, landIce, seaIce, populated] = fields;

        // The coastline, roughened near the coasts
        const field = landField(lat + warpLat, lon + warpLon);
        let detail = 0.5;
        if (field > 0.3) {
            detail = fractalNoise(20 * pointX, 20 * pointY, 20 * pointZ, 2);
        }
        const land = smoothstep(0.46, 0.54, field + 0.3 * (detail - 0.5));

        // The land
        texel[0] = 0;
        texel[1] = 0;
        texel[2] = 0;
        let dry = 0;
        let iceCover = 0;
        if (land > 0) {
            const absLat = Math.abs(lat);
            rampColor(vegetation, absLat + 14 * (climate - 0.5), landColor);
            dry = smoothstep(0.1, 0.8, desert + 0.6 * (detail - 0.5));
            if (dry < 0.5) {
                colorMix(landColor, steppe, 2 * dry, landColor);
            } else {
                colorMix(steppe, colorMix(sand, rock, smoothstep(0.3, 0.7, detail), mixColor), 2 * dry - 1, landColor);
            }
            colorMix(landColor, highland, 0.6 * smoothstep(0.3, 0.75, high + 0.6 * (detail - 0.5)), landColor);
            iceCover = smoothstep(0.3, 0.7, landIce + 0.6 * (detail - 0.5));
            colorMix(landColor, ice, iceCover, landColor);
            const brightness = (1 - iceCover) * (0.82 + 0.36 * detail) + iceCover * (0.94 + 0.06 * detail);
            texel[0] = land * brightness * landColor[0];
            texel[1] = land * brightness * landColor[1];
            texel[2] = land * brightness * landColor[2];
        }

        // The sea
        let seaCover = 0;
        if (land < 1) {
            const shelf = smoothstep(0.2, 0.5, field) * smoothstep(0.3, 0.7, climate);
            colorMix(deepSea, shallowSea, shelf, mixColor);
            seaCover = 0.95 * seaIce;
            colorMix(mixColor, ice, seaCover, mixColor);
            const sea = (1 - land) * (0.9 + 0.2 * climate);
            texel[0] += sea * mixColor[0];
            texel[1] += sea * mixColor[1];
            texel[2] += sea * mixColor[2];
        }
        texelSet(colorPixels, offset, texel, 255);

        // The city lights and the seas' gloss
        const people = land * (1 - dry) * (1 - iceCover) * (1 - smoothstep(56, 64, lat)) * (1 - smoothstep(44, 50, -lat));
        let glow = 0;
        if (people > 0) {
            const density = 0.15 + 0.85 * populated;
            glow = people * density * smoothstep(0.7 - 0.14 * density, 0.84, fractalNoise(60 * pointX, 60 * pointY, 60 * pointZ, 2));
        }
        texelSet(lightPixels, offset, colorScale(cityLight, glow, texel), 255 * (1 - land) * (1 - seaCover));
    });
    return {color, lights};
}


/**
 * The Earth's clouds - swirled by a domain warp, thickest along the tropical rain belt and the mid-latitude storm
 * tracks, and thinnest over the subtropics
 *
 * @param {number} width - The image's width, in texels
 * @param {number} height - The image's height, in texels
 * @returns {module:lib/surfaces~TextureImage}
 */
export function cloudImage(width, height) {
    const image = imageNew(width, height);
    const {pixels} = image;

    // The smooth fields - the warp, the cover's low octaves, and the climate
    const gridFn = (lat, lon, pointX, pointY, pointZ, fields) => {
        const warpX = 3.2 * pointX + 2.4 * (fractalNoise(1.6 * pointX + 5.2, 1.6 * pointY, 1.6 * pointZ, 2) - 0.5);
        const warpY = 3.2 * pointY + 2.4 * (fractalNoise(1.6 * pointX, 1.6 * pointY + 9.4, 1.6 * pointZ, 2) - 0.5);
        const warpZ = 3.2 * pointZ + 2.4 * (fractalNoise(1.6 * pointX, 1.6 * pointY, 1.6 * pointZ + 13.7, 2) - 0.5);
        const absLat = Math.abs(lat);
        fields[0] = warpX;
        fields[1] = warpY;
        fields[2] = warpZ;
        fields[3] = fractalNoise(warpX, warpY, warpZ, 3) + 0.1 * Math.exp(-(((lat - 5) / 8) ** 2)) -
            0.09 * Math.exp(-(((absLat - 24) / 9) ** 2)) + 0.08 * Math.exp(-(((absLat - 56) / 12) ** 2));
    };

    mapTexels(width, height, {'stepX': 4, 'stepY': 4, 'fields': 4, gridFn}, (offset, lat, lon, pointX, pointY, pointZ, fields) => {
        const [warpX, warpY, warpZ, cover] = fields;
        const fine = noise(8.4 * warpX, 8.4 * warpY, 8.4 * warpZ);
        texelSet(pixels, offset, white, 235 * smoothstep(0.5, 0.72, cover + 0.12 * (fine - 0.5)));
    });
    return image;
}


//
// The Moon
//


// The Moon's maria - the dark lava plains of its near side, which faces 0 longitude - each [latitude, longitude,
// latitude radius, longitude radius], in degrees - and the highlands' and the maria's colors
const moonMaria = [
    [20, -55, 26, 17], [5, -40, 14, 12], [35, -17, 14, 18], [28, 18, 10, 11], [8, 31, 11, 14], [17, 59, 7, 8], [-8, 51, 10, 8],
    [-21, -17, 10, 12], [-24, -39, 6, 6], [56, 1, 5, 35], [-15, 35, 5, 5], [-10, -23, 6, 7], [13, 4, 5, 5], [-19, -93, 4, 4],
    [27, 148, 4, 4], [-20, 129, 2, 2]
];
const moonHighland = [184, 180, 172];
const moonMare = [104, 102, 98];


// The Moon's craters - their number, and their smallest and largest radii, in degrees - and its youngest craters,
// with bright rays - each [latitude, longitude, radius]
const moonCraterCount = 3200;
const moonCraterMin = 0.3;
const moonCraterMax = 6;
const moonRayCraters = [[-43, -11, 1.3], [10, -20, 1.4], [8, -38, 0.6], [24, -47, 0.6]];


/**
 * The Moon's surface - its bright highlands, its dark maria, and its craters, each a bowl (its walls shaded as if lit
 * from the west), a bright rim, and a halo of ejecta, the youngest with bright rays
 *
 * @param {number} width - The image's width, in texels
 * @param {number} height - The image's height, in texels
 * @returns {module:lib/surfaces~TextureImage}
 */
export function moonImage(width, height) {
    const image = imageNew(width, height);
    const {pixels} = image;
    const texel = [0, 0, 0];

    // The craters' brightness - each crater is stamped on the texels around it - many small craters and few large (a
    // Park-Miller generator makes them repeatable)
    const craters = new Float32Array(width * height).fill(1);
    const stamp = (lat, lon, radius, rays) => {
        const reach = radius * (rays ? 9 : 1.8);
        const rowFirst = Math.max(0, Math.floor((lat - reach + 90) * height / 180));
        const rowLast = Math.min(height - 1, Math.floor((lat + reach + 90) * height / 180));
        const lonReach = Math.min(180, reach / Math.max(0.1, Math.cos(lat * deg)));
        const columnFirst = Math.floor((lon - lonReach) * width / 360);
        const columnLast = Math.floor((lon + lonReach) * width / 360);
        for (let row = rowFirst; row <= rowLast; row++) {
            const texelLat = -90 + 180 * (row + 0.5) / height;
            const cosLat = Math.cos(texelLat * deg);
            for (let column = columnFirst; column <= columnLast; column++) {
                const offsetX = (360 * (column + 0.5) / width - lon) * cosLat / radius;
                const offsetY = (texelLat - lat) / radius;
                const across = Math.sqrt(offsetX * offsetX + offsetY * offsetY);
                if (across < (rays ? 9 : 1.8)) {
                    const ixTexel = row * width + column - width * Math.floor(column / width);
                    let value = craters[ixTexel];
                    const wall = Math.max(0, 1 - Math.abs(across - 0.72) / 0.3);
                    if (wall > 0) {
                        value += 0.32 * wall * (0.8 * offsetX + 0.6 * offsetY) / across;
                    }
                    value += 0.08 * Math.max(0, 1 - Math.abs(across - 1.02) / 0.1);
                    value += across > 1 ? 0.04 * Math.max(0, 1.8 - across) : 0;
                    if (rays && across > 1) {
                        const angle = Math.atan2(offsetY, offsetX);
                        const ray = Math.max(0, Math.cos(11 * angle + 3 * Math.sin(5 * angle))) ** 4;
                        value += (0.5 * ray + 0.2) * (1 - across / 9) ** 2;
                    }
                    craters[ixTexel] = value;
                }
            }
        }
    };
    let state = 4242;
    const next = () => {
        state = (state * 16807) % 2147483647;
        return state / 2147483647;
    };
    for (let ixCrater = 0; ixCrater < moonCraterCount; ixCrater++) {
        const lat = Math.asin(2 * next() - 1) / deg;
        const lon = 360 * next();
        stamp(lat, lon, moonCraterMin * (moonCraterMax / moonCraterMin) ** (next() ** 4), false);
    }
    for (const [lat, lon, radius] of moonRayCraters) {
        stamp(lat, lon, radius, true);
    }

    // The smooth fields - the maria's weight, and the regolith's mottling
    const gridFn = (lat, lon, pointX, pointY, pointZ, fields) => {
        const edge = fractalNoise(8 * pointX + 7.7, 8 * pointY, 8 * pointZ, 3);
        fields[0] = regionsWeight(moonMaria, lat, lon, edge);
        fields[1] = fractalNoise(9 * pointX, 9 * pointY + 3.3, 9 * pointZ, 4);
    };

    // The maria are younger than most craters, so they have fewer
    mapTexels(width, height, {'stepX': 4, 'stepY': 4, 'fields': 2, gridFn}, (offset, lat, lon, pointX, pointY, pointZ, fields) => {
        const [mareWeight, mottle] = fields;
        const mare = smoothstep(0.05, 0.85, mareWeight);
        colorMix(moonHighland, moonMare, mare, texel);
        const crater = craters[offset / 4];
        const brightness = (0.78 + 0.44 * mottle) * (crater + (1 - crater) * 0.6 * mare);
        texel[0] *= brightness;
        texel[1] *= brightness;
        texel[2] *= brightness;
        texelSet(pixels, offset, texel, 255);
    });
    return image;
}


//
// The gas giant Alpha Centauri Ab
//


// The gas giant's bands by latitude, and its great storm's region ([latitude, longitude, latitude radius, longitude
// radius], in degrees) and colors
const giantBands = colorRamp([
    [-90, [118, 104, 94]], [-72, [146, 122, 100]], [-60, [194, 168, 134]], [-50, [162, 118, 86]], [-40, [222, 200, 160]],
    [-31, [174, 122, 84]], [-24, [214, 184, 140]], [-14, [148, 98, 70]], [-6, [232, 214, 178]], [4, [238, 222, 188]],
    [11, [158, 104, 72]], [19, [206, 160, 112]], [27, [226, 204, 162]], [36, [168, 126, 92]], [46, [214, 190, 150]],
    [58, [156, 124, 100]], [72, [140, 120, 104]], [90, [118, 104, 94]]
]);

/**
 * The gas giant's great storm's region - [latitude, longitude, latitude radius, longitude radius], in degrees
 *
 * @type {number[]}
 */
export const giantStorm = [-22, 40, 6, 13];

const stormDark = [176, 84, 58];
const stormLight = [214, 128, 90];
const stormCollar = [240, 226, 196];


/**
 * The gas giant's bands - its zones and belts, their edges turbulent and streaked along the winds, and its great storm
 *
 * @param {number} width - The image's width, in texels
 * @param {number} height - The image's height, in texels
 * @returns {module:lib/surfaces~TextureImage}
 */
export function giantImage(width, height) {
    const image = imageNew(width, height);
    const {pixels} = image;
    const [stormLat, stormLon, stormLatRadius, stormLonRadius] = giantStorm;
    const texel = [0, 0, 0];
    const stormColor = [0, 0, 0];

    // The smooth fields - the bands' turbulence and the streaks, smooth along the winds (the grid is fine in latitude)
    const gridFn = (lat, lon, pointX, pointY, pointZ, fields) => {
        fields[0] = fractalNoise(2.2 * pointX, 12 * pointY, 2.2 * pointZ, 3);
        fields[1] = fractalNoise(4 * pointX + 3.1, 48 * pointY, 4 * pointZ, 2);
    };

    mapTexels(width, height, {'stepX': 8, 'stepY': 1, 'fields': 2, gridFn}, (offset, lat, lon, pointX, pointY, pointZ, fields) => {
        const [turbulence, streaks] = fields;
        rampColor(giantBands, lat + 8 * (turbulence - 0.5), texel);
        const brightness = 0.86 + 0.28 * streaks;
        texel[0] *= brightness;
        texel[1] *= brightness;
        texel[2] *= brightness;

        // The great storm - spiral arms inside a pale collar
        const dLat = (lat - stormLat) / stormLatRadius;
        const dLon = wrapDegrees(lon - stormLon) / stormLonRadius;
        const radius = Math.sqrt(dLat * dLat + dLon * dLon) + 0.2 * (turbulence - 0.5);
        if (radius < 1.4) {
            const spiral = radius * 10 - 2 * Math.atan2(dLat, dLon) + 2 * streaks;
            colorMix(stormDark, stormLight, (0.5 + 0.5 * Math.cos(spiral)) * smoothstep(0, 0.5, radius), stormColor);
            colorMix(texel, stormCollar, 0.5 * (1 - smoothstep(0, 0.18, Math.abs(radius - 1.08))), texel);
            colorMix(texel, stormColor, 1 - smoothstep(0.82, 0.98, radius), texel);
        }
        texelSet(pixels, offset, texel, 255);
    });
    return image;
}


// The gas giant's rings, from the inside out - each [inner, outer, density], in fractions of the rings' width
const rings = [[0.02, 0.22, 0.22], [0.22, 0.56, 0.9], [0.56, 0.61, 0.06], [0.61, 0.835, 0.62], [0.848, 0.89, 0.55], [0.93, 0.945, 0.5]];


/**
 * The gas giant's rings - a faint inner ring, the dense main ring, a dark gap, the outer ring split by a narrow gap,
 * and a thin outermost ring, all of fine ringlets - by radius, from the inside out
 *
 * @param {number} width - The image's width, in texels
 * @returns {module:lib/surfaces~TextureImage}
 */
export function ringImage(width) {
    const image = imageNew(width, 1);
    const {pixels} = image;
    const texel = [0, 0, 0];
    for (let column = 0; column < width; column++) {
        const radius = (column + 0.5) / width;
        let density = 0;
        for (const [inner, outer, ringDensity] of rings) {
            const ring = smoothstep(inner - 0.006, inner + 0.006, radius) * (1 - smoothstep(outer - 0.006, outer + 0.006, radius));
            density = Math.max(density, ringDensity * ring);
        }
        const ringlets = fractalNoise(90 * radius, 0.5, 0.5, 3);
        colorMix([150, 136, 120], [232, 216, 190], smoothstep(0.1, 0.5, radius) * (0.6 + 0.4 * ringlets), texel);
        texelSet(pixels, 4 * column, texel, 255 * density * (0.6 + 0.8 * ringlets));
    }
    return image;
}


//
// The Milky Way
//


// The galaxy's frame - the starfield's galactic plane is its y = 0 plane - its galactic center's longitude (degrees),
// and the Milky Way's colors - the bluish white of its disc and the warm white of its central bulge
const galacticFrame = matRotX(-60 * deg);
const galacticCenter = 200;
const discColor = [196, 210, 255];
const bulgeColor = [255, 226, 186];


/**
 * The Milky Way, across the sky (a map of directions) - a band of star clouds along the galactic plane, split by a dark
 * dust lane, and brightest in the warm bulge toward the galactic center
 *
 * @param {number} width - The image's width, in texels
 * @param {number} height - The image's height, in texels
 * @returns {module:lib/surfaces~TextureImage}
 */
export function milkyWayImage(width, height) {
    const image = imageNew(width, height);
    const {pixels} = image;
    const texel = [0, 0, 0];

    // The Milky Way is smooth - it's computed on the coarse grid
    const gridFn = (lat, lon, pointX, pointY, pointZ, fields) => {
        const [galacticX, galacticY, galacticZ] = matApply(galacticFrame, [pointX, pointY, pointZ]);
        const galacticLat = Math.asin(Math.max(-1, Math.min(1, galacticY))) / deg;
        const galacticLon = Math.atan2(galacticZ, galacticX) / deg;
        const bulge = Math.exp(-((wrapDegrees(galacticLon - galacticCenter) / 35) ** 2));
        const clouds = fractalNoise(4 * pointX + 7.1, 4 * pointY, 4 * pointZ, 4);
        const laneLat = galacticLat - 3 * (fractalNoise(3 * pointX, 3 * pointY + 2.3, 3 * pointZ, 2) - 0.5);
        const laneNoise = fractalNoise(6 * pointX, 6 * pointY, 6 * pointZ + 4.7, 2);
        const lane = Math.exp(-((laneLat / (2 + 2 * bulge)) ** 2)) * smoothstep(0.35, 0.7, laneNoise);
        const band = Math.exp(-((galacticLat / (9 + 9 * bulge)) ** 2));
        fields[0] = band * (0.5 + 0.5 * bulge) * smoothstep(0.25, 0.75, clouds) * (1 - 1.2 * lane);
        fields[1] = bulge;
    };

    mapTexels(width, height, {'stepX': 4, 'stepY': 4, 'fields': 2, gridFn}, (offset, lat, lon, pointX, pointY, pointZ, fields) => {
        const [brightness, bulge] = fields;
        colorMix(discColor, bulgeColor, bulge, texel);
        texelSet(pixels, offset, texel, 120 * brightness);
    });
    return image;
}


/**
 * The surfaces' fine detail - fractal noise that tiles, stretched to fill 0 to 1
 *
 * @param {number} size - The image's width and height, in texels
 * @returns {module:lib/surfaces~TextureImage}
 */
export function detailImage(size) {
    const image = imageNew(size, size);
    const {pixels} = image;
    const values = new Float64Array(size * size);
    let low = 1;
    let high = 0;
    for (let row = 0; row < size; row++) {
        for (let column = 0; column < size; column++) {
            let value = 0;
            for (let octave = 0; octave < 4; octave++) {
                const period = 4 << octave;
                value += tileNoise(period * column / size, period * row / size, period) / (2 << octave);
            }
            values[row * size + column] = value;
            low = Math.min(low, value);
            high = Math.max(high, value);
        }
    }
    values.forEach((value, ixValue) => {
        pixels.fill(255 * (value - low) / (high - low), 4 * ixValue, 4 * ixValue + 4);
    });
    return image;
}


//
// Surfaces
//


// The surfaces, by name, made on first use
const surfaces = new Map();


// The surfaces' functions, by name
const surfaceFns = {
    'earth': () => ({...earthSurface(1024, 512), 'detail': {'image': surfaceDetail(), 'color': 0.5, 'alpha': 0, 'repeat': [128, 64]}}),
    'clouds': () => ({
        'color': cloudImage(1024, 512), 'lights': null,
        'detail': {'image': surfaceDetail(), 'color': 0.15, 'alpha': 0.8, 'repeat': [96, 48]}
    }),
    'giant': () => ({
        'color': giantImage(1024, 512), 'lights': null, 'detail': {'image': surfaceDetail(), 'color': 0.3, 'alpha': 0, 'repeat': [8, 96]}
    }),
    'rings': () => ({'color': ringImage(512), 'lights': null, 'detail': null}),
    'moon': () => ({
        'color': moonImage(1024, 512), 'lights': null, 'detail': {'image': surfaceDetail(), 'color': 0.4, 'alpha': 0, 'repeat': [96, 48]}
    }),
    'sky': () => ({'color': milkyWayImage(1024, 512), 'lights': null, 'detail': null})
};


// The surfaces' fine detail, made on first use
let detailCache = null;
function surfaceDetail() {
    detailCache ??= detailImage(256);
    return detailCache;
}


/**
 * A surface, made on first use - the Earth's ("earth"), its clouds' ("clouds"), the Moon's ("moon"), the gas giant's
 * ("giant"), its rings' ("rings"), or the sky's ("sky")
 *
 * @param {string} name - The surface's name
 * @returns {module:lib/surfaces~Surface}
 */
export function surface(name) {
    let named = surfaces.get(name);
    if (named === undefined) {
        named = surfaceFns[name]();
        surfaces.set(name, named);
    }
    return named;
}
