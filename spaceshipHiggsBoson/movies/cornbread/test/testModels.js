// Licensed under the MIT License
// https://github.com/craigahobbs/craigahobbs.github.io/blob/main/LICENSE

import {
    cornbreadGradients, cornbreadMeshes, cornbreadSurface, flagshipPoints, flagshipRadius, gravyBiscuits, gridCell, gridImage, meshEmblem,
    meshSlab, meshesNew, mountains, pyramidApex, randomNew, ringsImage, saucerColors, sphereImage, sunMesh, sunPhases, surfaceColorFns,
    tableSettings
} from '../models.js';
import {strict as assert} from 'node:assert';
import {qualityLevels} from '../../../lib/models.js';
import test from 'node:test';


// The faces' points of a mesh, flattened
function meshPoints(mesh) {
    return mesh.flatMap((face) => face.pts);
}


test('cornbreadGradients', () => {
    // Each gradient's stops are in order, from 0 to 1, with opacities from 0 to 1
    for (const stops of Object.values(cornbreadGradients)) {
        const offsets = stops.map(([offset]) => offset);
        assert.deepEqual(offsets, [...offsets].sort((offsetA, offsetB) => offsetA - offsetB));
        assert.equal(offsets[0], 0);
        assert.equal(offsets.at(-1), 1);
        for (const [, color, opacity] of stops) {
            assert.equal(color.length, 3);
            assert.equal(opacity >= 0 && opacity <= 1, true);
        }
    }
});


test('meshesNew', () => {
    for (const quality of qualityLevels) {
        const meshes = meshesNew(quality);
        assert.deepEqual(Object.keys(meshes), [
            'flagship', 'exhaust', 'saucers', 'rimLights', 'biscuit', 'pyramid', 'loaf', 'table', 'gravyBoat', 'cornucopia', 'berry',
            'drop', 'globe', 'rings', 'suns', 'mountains', 'floor'
        ]);
        assert.equal(meshes.saucers.length, saucerColors.length);
        assert.equal(meshes.suns.length, sunPhases);
        const {flagship, saucers, biscuit, loaf, table, gravyBoat, cornucopia} = meshes;
        for (const mesh of [flagship, ...saucers, biscuit, loaf, table, gravyBoat, cornucopia]) {
            assert.equal(mesh.length > 50, true);
        }
        const single = Object.values(meshes).filter((value) => !Array.isArray(value[0]));
        for (const mesh of [...single, ...meshes.saucers, ...meshes.suns]) {
            for (const point of meshPoints(mesh)) {
                assert.equal(point.every(Number.isFinite), true);
            }
        }

        // The flagship is 11 units long, its nose's probe at +x
        const flagshipX = meshPoints(meshes.flagship).map(([pointX]) => pointX);
        assert.equal(Math.max(...flagshipX) > 6 && Math.max(...flagshipX) < 6.1, true);
        assert.equal(Math.min(...flagshipX) < -5.5, true);

        // The exhaust is back from its nozzle, and the rim's lights are around the saucer's rim
        const exhaustX = meshPoints(meshes.exhaust).map(([pointX]) => pointX);
        assert.deepEqual([Math.min(...exhaustX), Math.max(...exhaustX)], [-1, 0]);
        for (const [pointX, , pointZ] of meshPoints(meshes.rimLights)) {
            assert.equal(Math.abs(Math.hypot(pointX, pointZ) - 1.36) < 0.1, true);
        }

        // The biscuit is a unit across, and the pyramid rises to its apex
        assert.equal(Math.max(...meshPoints(meshes.biscuit).map(([pointX]) => Math.abs(pointX))) <= 1.03, true);
        assert.deepEqual(Math.max(...meshPoints(meshes.pyramid).map(([, pointY]) => pointY)), pyramidApex[1]);

        // The loaf sits on the table - its bottom at y = 0
        assert.equal(Math.min(...meshPoints(meshes.loaf).map(([, pointY]) => pointY)), 0);

        // The table's top is at y = 0, from x -12 to 12
        const tableX = meshPoints(meshes.table).map(([pointX]) => pointX);
        assert.deepEqual([Math.min(...tableX), Math.max(...tableX)], [-12.1, 12.1]);

        // The specular highlights are the detail level's
        assert.equal(meshes.berry[0].specular, quality.specular ? 0.9 : 0);
        assert.equal(meshes.flagship[0].specular, quality.specular ? 0.5 : 0);

        // The floor is covered by the grid, a cell every 30 units
        const [floor] = meshes.floor;
        assert.deepEqual(floor.uvs, floor.pts.map(([pointX, , pointZ]) => [pointX / gridCell, pointZ / gridCell]));
    }
});


test('cornbreadMeshes', () => {
    // Made on first use, for each detail level
    const meshes = cornbreadMeshes(0);
    assert.equal(cornbreadMeshes(0), meshes);
    assert.notEqual(cornbreadMeshes(1), meshes);
    assert.equal(meshes.flagship.length < cornbreadMeshes(3).flagship.length, true);
});


test('flagshipPoints', () => {
    // The beacon is atop the tail fin, and the emitter beneath the belly
    assert.equal(flagshipPoints.beacon[1] > 3, true);
    assert.equal(flagshipPoints.emitter[1] < -flagshipRadius(0), true);
});


test('gravyBiscuits', () => {
    // Along the race's track, at 300 units from the planet's center
    for (const biscuit of gravyBiscuits) {
        const distance = Math.hypot(biscuit.center[0], biscuit.center[2]);
        assert.equal(Math.abs(distance - 300) > 40 && Math.abs(distance - 300) < 80, true);
        assert.equal(biscuit.radius > 0, true);
    }
});


test('sunMesh', () => {
    // Its bands scroll down with the phase - a gap opens where a band was - and it stays on its disc
    const [, quality] = qualityLevels;
    const covered = (phase, height) => sunMesh(quality, phase).some((face) => {
        const heights = face.pts.map(([, pointY]) => pointY);
        return Math.min(...heights) <= height && height <= Math.max(...heights);
    });
    assert.equal(covered(0, 0.09), true);
    assert.equal(covered(0.5, 0.09), false);
    for (const phase of [0, 0.25, 0.5, 0.75, 0.999]) {
        for (const [pointX, pointY, pointZ] of meshPoints(sunMesh(quality, phase))) {
            assert.equal(pointX, 0);
            assert.equal(Math.hypot(pointY, pointZ) <= 1 + 1e-9, true);
        }
    }
});


test('meshSlab', () => {
    // A box with its top inset - five faces
    const mesh = [];
    meshSlab(mesh, [0, 0, 0], [2, 1, 2], 0.5, {'color': [1, 2, 3]});
    assert.equal(mesh.length, 5);
    const tops = meshPoints(mesh).filter(([, pointY]) => pointY === 1);
    assert.equal(tops.every(([pointX, , pointZ]) => pointX >= 0.5 && pointX <= 1.5 && pointZ >= 0.5 && pointZ <= 1.5), true);
});


test('meshEmblem', () => {
    // The loaf's emblem - on its surface, lifted a little out from it, within its radius
    const mesh = [];
    meshEmblem(mesh, qualityLevels[2], [1, 2, 0], [0, 1, 0], [0, 0, 1], 0.5);
    assert.equal(mesh.length > 25, true);
    for (const [pointX, pointY, pointZ] of meshPoints(mesh)) {
        assert.equal(pointZ > 0 && pointZ < 0.03, true);
        assert.equal(Math.hypot(pointX - 1, pointY - 2) <= 0.5 + 1e-9, true);
    }

    // On the flagship's tail fin and its wings, above and below
    const {flagship} = cornbreadMeshes(2);
    const cream = flagship.filter((face) => face.color.join() === '255,244,214');
    assert.equal(cream.length, 6);
});


test('flagshipRadius', () => {
    assert.equal(flagshipRadius(-5), 0.55);
    assert.equal(flagshipRadius(-1), 0.95);
    assert.equal(flagshipRadius(5.2), 0);
    assert.equal(flagshipRadius(0.5), 0.925);
});


test('tableSettings', () => {
    // A seat for each saucer, beside the table
    assert.equal(tableSettings.seats.length, saucerColors.length);
    for (const [, , seatZ] of tableSettings.seats) {
        assert.equal(Math.abs(seatZ) > 4, true);
    }
});


test('mountains', () => {
    // The ridge's peaks, from z -6000 to 6000, lower near the middle
    assert.equal(mountains.ridge.length, 49);
    assert.deepEqual(mountains.ridge[0].slice(0, 1), [0]);
    assert.equal(mountains.ridge[0][2], -6000);
    assert.equal(mountains.ridge.at(-1)[2], 6000);
    assert.equal(mountains.mesh.length, 48);
});


test('randomNew', () => {
    // The same numbers for the same seed, from 0 to 1
    const numbers = Array.from({'length': 100}, randomNew(5));
    assert.deepEqual(Array.from({'length': 100}, randomNew(5)), numbers);
    assert.notDeepEqual(Array.from({'length': 100}, randomNew(6)), numbers);
    assert.equal(numbers.every((number) => number > 0 && number < 1), true);
});


test('sphereImage', () => {
    // Each texel's color is the color function's, at its point on the unit sphere
    const points = [];
    const image = sphereImage(4, 2, (pointX, pointY, pointZ, color) => {
        points.push([pointX, pointY, pointZ]);
        color[0] = pointY > 0 ? 255 : 0;
        color[1] = 10;
        color[2] = 20;
    });
    assert.equal(image.width, 4);
    assert.equal(image.height, 2);
    assert.deepEqual([...image.pixels.slice(0, 4)], [0, 10, 20, 255]);
    assert.deepEqual([...image.pixels.slice(16, 20)], [255, 10, 20, 255]);
    for (const point of points) {
        assert.equal(Math.abs(Math.hypot(...point) - 1) < 1e-12, true);
    }
});


test('surfaceColorFns', () => {
    // Each surface's colors are in range, everywhere
    for (const colorFn of Object.values(surfaceColorFns)) {
        const {pixels} = sphereImage(32, 16, colorFn);
        assert.equal(pixels.every((value) => value >= 0 && value <= 255), true);
    }
});


test('gridImage', () => {
    // A bright line along the cell's edges, dark in its middle
    const size = 64;
    const image = gridImage(size);
    const texel = (row, column) => [...image.pixels.slice(4 * (row * size + column), 4 * (row * size + column) + 4)];
    assert.equal(texel(0, 32)[0] > 240, true);
    assert.equal(texel(32, 0)[0] > 240, true);
    assert.equal(texel(32, 32)[0] < 40, true);
    assert.equal(texel(32, 32)[3], 255);
});


test('ringsImage', () => {
    // Clear at the rings' inside and outside edges
    const image = ringsImage(64);
    assert.equal(image.width, 64);
    assert.equal(image.height, 2);
    assert.equal(image.pixels[3], 0);
    assert.equal(image.pixels[4 * 63 + 3], 0);
    assert.equal(image.pixels[4 * 32 + 3] > 0, true);
});


test('cornbreadSurface', () => {
    // Each surface, made on first use
    for (const name of ['neonSky', 'nebulaSky', 'gravySky', 'feastSky', 'redPlanet', 'gravyPlanet']) {
        const surface = cornbreadSurface(name);
        assert.equal(cornbreadSurface(name), surface);
        assert.deepEqual([surface.color.width, surface.color.height, surface.lights, surface.detail], [512, 256, null, null]);
    }
    assert.deepEqual([cornbreadSurface('grid').color.width, cornbreadSurface('grid').color.height], [128, 128]);
    assert.deepEqual([cornbreadSurface('gravyRings').color.width, cornbreadSurface('gravyRings').color.height], [256, 2]);
});
