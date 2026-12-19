// Licensed under the MIT License
// https://github.com/craigahobbs/craigahobbs.github.io/blob/main/LICENSE

import {bankLean, formationPlaces, formationTimelines, orientationMatrix} from '../formations.js';
import {cornbreadMeshes, gravyBiscuits, saucerColors, tableSettings} from '../models.js';
import {facingMatrix, matApply, matScale, vecAdd, vecLength, vecScale, vecSub} from '../../../lib/math3d.js';
import {film, movie, reel} from '../movie.js';
import {flagshipPose, rhythms} from '../sets.js';
import {strict as assert} from 'node:assert';
import {cinemaFrame} from '../../../lib/cinema.js';
import test from 'node:test';


// Close, within a tolerance
function assertClose(actual, expected, tolerance = 1e-9) {
    assert.equal(Math.abs(actual - expected) <= tolerance, true, `${actual} is not ${expected}`);
}


// Points close, within a tolerance
function assertPointClose(actual, expected, tolerance = 1e-9) {
    actual.forEach((value, ix) => assertClose(value, expected[ix], tolerance));
}


// A rhythm with 2-second bars
const rhythm = {...rhythms.gravy, 'barSeconds': 2};


// The actors - the cadets' lead, the flagship ahead of it, and the table
const actors = {
    'cadets': {'position': [0, 0, 0], 'facing': [1, 0, 0], 'acceleration': [0, 0, 0], 'scale': 1, 'beats': {}},
    'flagship': {'position': [10, 2, 0], 'facing': [1, 0, 0], 'acceleration': [0, 0, 0], 'scale': 1, 'beats': {}},
    'table': {'position': [0, -5, 0], 'facing': [1, 0, 0], 'acceleration': [0, 0, 0], 'scale': 1, 'beats': {}}
};


// A place's offset from the flagship
function fromFlagship(place) {
    return vecSub(place.position, actors.flagship.position);
}


// The places on a pattern - a timeline of it alone
function patternPlaces(key, time, frameActors = actors) {
    return formationPlaces([{'bar': 0, ...key}], frameActors, rhythm, time);
}


test('orientationMatrix', () => {
    // Upright, it's the facing's matrix, scaled
    assert.deepEqual(orientationMatrix([1, 0, 0], [0, 0, 0], 2), matScale(facingMatrix([1, 0, 0]), 2));

    // Leaning - its top tips toward the lean, and it still faces its way
    const matrix = orientationMatrix([1, 0, 0], [0, 0, 0.5], 1);
    const [up, front] = [[matrix[1], matrix[4], matrix[7]], [matrix[0], matrix[3], matrix[6]]];
    assertClose(Math.atan2(up[2], up[1]), Math.atan(0.5));
    assertPointClose(front, [1, 0, 0]);
});


test('bankLean', () => {
    // Toward the turn's inside, level - by the sideways acceleration, a radian for each 12
    assertPointClose(bankLean([0, 0, 2.4], [1, 0, 0]), [0, 0, 0.2]);
    assertPointClose(bankLean([5, 3, -1.2], [1, 0, 0]), [0, 0, -0.1]);

    // Up to a limit
    assertPointClose(bankLean([0, 0, -24], [1, 0, 0]), [0, 0, -0.6]);
    assertPointClose(bankLean([0, 30, 40], [0, 0.6, 0.8]), [0, 0, 0]);

    // Going straight, upright
    assert.deepEqual(bankLean([0, 0, 0], [1, 0, 0]), [0, 0, 0]);
});


test('formationTimelines', () => {
    // A timeline for each scene with the cadets - its keys in order, from the scene's start, each a known pattern
    const scenes = film.scenes.filter((scene) => scene.cast?.some((actor) => actor.name === 'cadets'));
    assert.deepEqual(Object.keys(formationTimelines).sort(), scenes.map((scene) => scene.name).sort());
    for (const scene of scenes) {
        const timeline = formationTimelines[scene.name];
        const bars = timeline.map((key) => key.bar);
        assert.equal(bars[0], 0);
        assert.deepEqual(bars, [...bars].sort((barA, barB) => barA - barB));
        assert.equal(bars.at(-1) * rhythms[scene.name].barSeconds < rhythms[scene.name].duration, true);
        for (const key of timeline) {
            assert.equal(patternPlaces(key, 1).length, saucerColors.length);
        }
    }

    // The sortie orbits the first biscuit
    assert.equal(formationTimelines.gravy.find((key) => key.center === gravyBiscuits[0].center).pattern, 'orbit');
});


// The flagship's surface - its mesh's faces' corners, edges' midpoints, and centers, and the points between them
const flagshipSurface = cornbreadMeshes(0).flagship.flatMap(({pts}) => {
    const middle = (pointA, pointB) => vecScale(vecAdd(pointA, pointB), 0.5);
    const center = vecScale(pts.reduce((sum, point) => vecAdd(sum, point), [0, 0, 0]), 1 / pts.length);
    return [center, ...pts.flatMap((point, ixPoint) => {
        const edge = middle(point, pts[(ixPoint + 1) % pts.length]);
        return [point, edge, middle(center, point), middle(center, edge)];
    })];
});
const flagshipReach = Math.max(...flagshipSurface.map((point) => vecLength(point)));


// The table's box, about its position - the table, and its dressing (the cornucopia is the tallest)
const tableBox = [[-12.1, -6, -4.1], [12.1, 3.7, 4.1]];


// The saucers' collisions at a frame - with each other, the flagship (as it's posed), the table, and the camera. A
// saucer is a disc 2.8 across and 1.2 high (at the cadets' scale).
function collisions(sceneName, time, frame, positions) {
    const hits = [];
    const size = frame.actors.cadets.scale;
    const inside = (offset, across, high) => (Math.hypot(offset[0], offset[2]) / across) ** 2 + (offset[1] / high) ** 2 < 1;
    positions.forEach((position, ixSaucer) => {
        for (let ixOther = ixSaucer + 1; ixOther < positions.length; ixOther++) {
            if (inside(vecSub(positions[ixOther], position), 2.8 * size, 1.2 * size)) {
                hits.push(`saucers ${ixSaucer} and ${ixOther}`);
            }
        }
        if (vecLength(vecSub(position, frame.camera.eye)) < 2 * size) {
            hits.push(`saucer ${ixSaucer} and the camera`);
        }
        const {table, flagship} = frame.actors;
        if (table !== undefined) {
            const local = vecSub(position, table.position);
            const nearest = local.map((value, axis) => Math.max(tableBox[0][axis], Math.min(tableBox[1][axis], value)));
            if (inside(vecSub(local, nearest), 1.4 * size, 0.6 * size)) {
                hits.push(`saucer ${ixSaucer} and the table`);
            }
        }
        if (flagship !== undefined && vecLength(vecSub(position, flagship.position)) < flagshipReach * flagship.scale + 2 * size) {
            const pose = flagshipPose(rhythms[sceneName], time, flagship);
            const touches = (point) =>
                inside(vecSub(vecAdd(pose.position, matApply(pose.matrix, point)), position), 1.4 * size, 0.6 * size);
            if (flagshipSurface.some(touches)) {
                hits.push(`saucer ${ixSaucer} and the flagship`);
            }
        }
    });
    return hits;
}


test('formationTimelines, smooth and clear', () => {
    // Every saucer, through every scene - no jumps, nor jerks, and no collisions
    const step = 1 / 20;
    film.scenes.forEach((scene, ixScene) => {
        const timeline = formationTimelines[scene.name];
        if (timeline) {
            const {start, duration} = reel.scenes[ixScene];
            const samples = Array.from({'length': Math.floor(duration / step)}, (unused, ixStep) => {
                const time = ixStep * step;
                const frame = cinemaFrame(reel, start + time, movie.variablesFn);
                const positions = formationPlaces(timeline, frame.actors, rhythms[scene.name], time).map((place) => place.position);
                assert.deepEqual(collisions(scene.name, time, frame, positions), [], `${scene.name} ${time}`);
                return positions;
            });
            for (let ixStep = 2; ixStep < samples.length; ixStep++) {
                const [before, now, after] = samples.slice(ixStep - 2, ixStep + 1);
                for (let ixSaucer = 0; ixSaucer < after.length; ixSaucer++) {
                    const motion = vecSub(after[ixSaucer], now[ixSaucer]);
                    const speed = vecLength(motion) / step;
                    const change = vecLength(vecSub(motion, vecSub(now[ixSaucer], before[ixSaucer]))) / step ** 2;
                    assert.equal(speed < 250, true, `${scene.name} ${ixStep * step} saucer ${ixSaucer} speed ${speed}`);
                    assert.equal(change < 400, true, `${scene.name} ${ixStep * step} saucer ${ixSaucer} acceleration ${change}`);
                }
            }
        }
    });
});


test('formationTimelines, collisions', () => {
    // The collisions the timelines' test looks for - a saucer on another, in the flagship, in the table, or at the camera
    const frame = {
        'actors': {...actors, 'flagship': {...actors.flagship, 'position': [0, 30, 0]}},
        'camera': {'eye': [0, 0, 50], 'target': [0, 0, 0], 'lens': 1.6}
    };
    assert.deepEqual(collisions('cornbread', 0, frame, [[20, 0, 20], [-20, 0, -20], [40, 0, 0], [40, 1, 0]]), ['saucers 2 and 3']);
    assert.deepEqual(collisions('cornbread', 0, frame, [[0, 1, 49], [0, -2, 3], [0, 30.5, 0]]), [
        'saucer 0 and the camera',
        'saucer 1 and the table',
        'saucer 2 and the flagship'
    ]);
});


test('formationPlaces, blends', () => {
    const timeline = [
        {'bar': 0, 'pattern': 'vee'},
        {'bar': 2, 'pattern': 'abreast', 'blend': 2},
        {'bar': 6, 'pattern': 'vee', 'stagger': 1}
    ];
    const vee = patternPlaces({'pattern': 'vee'}, 3);
    const abreast = patternPlaces({'pattern': 'abreast'}, 3);

    // Before a key, its pattern before; while it blends, between, swooping up - each saucer to its own height; and after,
    // its own
    assert.deepEqual(formationPlaces(timeline, actors, rhythm, 3.99), patternPlaces({'pattern': 'vee'}, 3.99));
    const blending = formationPlaces(timeline, actors, rhythm, 6);
    blending.forEach((place, ixSaucer) => {
        const veeAt = patternPlaces({'pattern': 'vee'}, 6)[ixSaucer];
        const abreastAt = patternPlaces({'pattern': 'abreast'}, 6)[ixSaucer];
        const between = veeAt.position.map((value, axis) => (value + abreastAt.position[axis]) / 2);
        assertPointClose(place.position, vecAdd(between, [0, 7.5 + 2.2 * ixSaucer, 0]));
        assertPointClose(place.facing, [1, 0, 0]);
    });
    assert.deepEqual(formationPlaces(timeline, actors, rhythm, 9), patternPlaces({'pattern': 'abreast'}, 9));
    assert.notDeepEqual(vee, abreast);

    // Staggered - one after another
    const staggered = formationPlaces(timeline, actors, rhythm, 12.5);
    assert.notDeepEqual(staggered[0].position, patternPlaces({'pattern': 'abreast'}, 12.5)[0].position);
    assert.deepEqual(staggered[5], patternPlaces({'pattern': 'abreast'}, 12.5)[5]);
});


test('formationPlaces, patterns', () => {
    const {cadets, flagship, table} = actors;
    const distance = (place, point) => vecLength(vecSub(place.position, point));

    // The V behind the cadets' lead
    const vee = patternPlaces({'pattern': 'vee'}, 0);
    assertPointClose(vee[0].position, [-4.5, -0.6, 4]);
    assertPointClose(vee[5].position, [-13.5, 0.5 * Math.sin(5) - 1.8, -12]);
    assert.deepEqual(vee[0].facing, cadets.facing);

    // The echelon - to its side
    assert.equal(patternPlaces({'pattern': 'echelon', 'side': -1}, 0).every((place) => place.position[2] < 0), true);

    // The diamond - ahead, behind, and four around between
    const diamond = patternPlaces({'pattern': 'diamond'}, 3);
    assertPointClose(diamond[0].position, [-3, 0, 0]);
    assertPointClose(diamond[1].position, [-13, 0, 0]);
    for (const place of diamond.slice(2)) {
        assertClose(distance(place, [-8, 0, 0]), 4.5);
    }

    // The column - single file behind the flagship, or the cadets' lead
    const column = patternPlaces({'pattern': 'column', 'sway': 2}, 0);
    column.forEach((place, ixSaucer) => assertClose(place.position[0], flagship.position[0] - 9 - 4.5 * ixSaucer));
    assertClose(patternPlaces({'pattern': 'column', 'sway': 2, 'lead': 'cadets'}, 0)[0].position[0], -9);

    // The braid - two columns weaving around each other, behind the flagship
    const braid = patternPlaces({'pattern': 'braid'}, 1);
    assert.equal(braid.every((place) => place.position[0] < flagship.position[0] - 7), true);

    // Abreast of the flagship - three on each side
    const abreast = patternPlaces({'pattern': 'abreast'}, 0);
    assert.deepEqual(abreast.map((place) => Math.sign(place.position[2])), [1, -1, 1, -1, 1, -1]);

    // Leaning into its lead's turns
    const turning = {...actors, 'cadets': {...cadets, 'acceleration': [0, 0, 2.4]}};
    vee.forEach((place, ixSaucer) => {
        assertPointClose(patternPlaces({'pattern': 'vee'}, 0, turning)[ixSaucer].lean, vecAdd(place.lean, [0, 0, 0.2]));
    });

    // The corkscrew - about the flagship's wake
    const corkscrew = patternPlaces({'pattern': 'corkscrew'}, 5);
    for (const place of corkscrew) {
        assertClose(Math.hypot(place.position[1] - flagship.position[1], place.position[2] - flagship.position[2]), 6);
    }

    // The loops - over and under the flagship
    const loops = patternPlaces({'pattern': 'loops'}, 0.5);
    assert.equal(loops.some((place) => place.position[1] > flagship.position[1] + 5), true);
    assert.equal(loops.some((place) => place.position[1] < flagship.position[1] - 5), true);

    // A wider line abreast
    assertClose(patternPlaces({'pattern': 'abreast', 'spacing': 7}, 0)[5].position[2], -26);

    // The orbit - around the flagship, a sixth of a turn apart, rising and falling, facing its way, and leaning in
    const orbit = patternPlaces({'pattern': 'orbit', 'radius': 13, 'bars': 4}, 1);
    orbit.forEach((place, ixSaucer) => {
        const [offsetX, offsetY, offsetZ] = fromFlagship(place);
        const angle = 2 * Math.PI / 8 + ixSaucer * Math.PI / 3;
        assertPointClose([offsetX, offsetZ], [13 * Math.cos(angle), -13 * Math.sin(angle)]);
        assertClose(offsetY, 1.2 * Math.sin(2 * angle + ixSaucer));
        assert.deepEqual(place.facing, flagship.facing);
        assert.equal(place.lean[2] * offsetZ < 0, true);
    });

    // A long orbit, rising more, the other way round from half a turn
    const [longOrbit] = patternPlaces({'pattern': 'orbit', 'radius': 20, 'length': 40, 'bars': 4, 'turn': -1, 'phase': 0.5, 'rise': 3}, 0);
    assertPointClose(fromFlagship(longOrbit), [-40, 3 * Math.sin(2 * Math.PI), 0], 1e-6);

    // An orbit about a point in the world, facing the cadets' way, and leaning in, up to the limit
    const sortie = patternPlaces({'pattern': 'orbit', 'center': [50, 10, 0], 'radius': 20, 'bars': 2}, 1);
    for (const place of sortie) {
        assertClose(Math.hypot(place.position[0] - 50, place.position[2]), 20);
        assert.deepEqual(place.facing, cadets.facing);
        assert.equal(vecLength(place.lean) <= 0.6 + 1e-9 && place.lean[1] === 0, true);
        assert.equal(place.lean[2] * place.position[2] <= 0, true);
    }

    // Crossing rings - each saucer on a ring around the flagship, the two sides' rings tilted opposite ways
    const crossing = patternPlaces({'pattern': 'crossing', 'radius': 16, 'bars': 4}, 1.3);
    crossing.forEach((place, ixSaucer) => {
        const [, offsetY, offsetZ] = fromFlagship(place);
        assertClose(vecLength(fromFlagship(place)), 16);
        assertClose(offsetY, -(ixSaucer % 2 ? -1 : 1) * offsetZ * Math.tan(25 * Math.PI / 180));
    });
    const [tilted] = patternPlaces({'pattern': 'crossing', 'radius': 16, 'bars': 4, 'tilt': 40}, 1.3);
    assertClose(fromFlagship(tilted)[1], -fromFlagship(tilted)[2] * Math.tan(40 * Math.PI / 180));

    // The rose - petals through the flagship, each saucer higher than the one before
    const rose = patternPlaces({'pattern': 'rose', 'radius': 18, 'bars': 6, 'height': 4}, 0);
    assertPointClose(fromFlagship(rose[0]), [18, 4, 0]);
    rose.forEach((place, ixSaucer) => {
        assertClose(fromFlagship(place)[1], 4 + 1.6 * ixSaucer);
        assert.equal(Math.hypot(fromFlagship(place)[0], fromFlagship(place)[2]) <= 18, true);
    });
    assertClose(fromFlagship(patternPlaces({'pattern': 'rose', 'radius': 18, 'bars': 6}, 0)[0])[1], 0);

    // The figure eight - about a point behind and above the flagship, crossing at its middle
    const figureEight = patternPlaces({'pattern': 'figureEight', 'offset': [-12, 3, 0]}, 0);
    figureEight.forEach((place, ixSaucer) => {
        const angle = ixSaucer * Math.PI / 3;
        const offsetY = 3 + 3 * Math.cos(2 * angle) + 1.6 * (ixSaucer - 2.5);
        assertPointClose(fromFlagship(place), [-12 + 30 * Math.sin(angle), offsetY, 20 * Math.sin(2 * angle)]);
    });
    const [smallEight] = patternPlaces({'pattern': 'figureEight', 'length': 24, 'width': 14, 'bars': 2}, 1);
    assertPointClose(fromFlagship(smallEight), [24 * Math.sin(Math.PI / 2), 3 * Math.cos(Math.PI) - 4, 14 * Math.sin(Math.PI)]);

    // The scissors - crossing behind the flagship, one line over the other
    const scissors = patternPlaces({'pattern': 'scissors'}, 2);
    assert.equal(scissors.every((place) => Math.abs(place.position[2]) < 1e-9), true);
    assertClose(scissors[0].position[1] - scissors[1].position[1], 5);
    assert.equal(patternPlaces({'pattern': 'scissors'}, 0).every((place) => Math.abs(place.position[2]) === 26), true);

    // The ladder - a tower behind the flagship
    const ladder = patternPlaces({'pattern': 'ladder'}, 0);
    assert.deepEqual(ladder.map((place) => place.position[1] - flagship.position[1]), [-5, -1, 3, 7, 11, 15]);

    // The pack - jostling about the cadets' lead
    const pack = patternPlaces({'pattern': 'pack'}, 2);
    assert.equal(pack.every((place) => distance(place, cadets.position) < 19), true);

    // The burst - from abreast of the flagship, up and out
    assert.deepEqual(patternPlaces({'pattern': 'burst'}, 0).map((place) => place.position), abreast.map((place) => place.position));
    const burst = patternPlaces({'pattern': 'burst'}, 2);
    burst.forEach((place, ixSaucer) => {
        assert.equal(place.position[1] > abreast[ixSaucer].position[1] + 5, true);
        assert.equal(Math.abs(place.position[2]) > Math.abs(abreast[ixSaucer].position[2]), true);
    });

    // At the table - each at its seat, facing the table
    const seats = patternPlaces({'pattern': 'seats'}, 0);
    seats.forEach((place, ixSaucer) => {
        const [seatX, seatY, seatZ] = tableSettings.seats[ixSaucer];
        assertPointClose(place.position, [seatX, table.position[1] + seatY + 0.5 + 0.12 * Math.sin(ixSaucer), seatZ]);
        assert.deepEqual(place.facing, [0, 0, -Math.sign(seatZ)]);
    });

    // Cheering - hopping on the snare, from rest to rest, in any pattern - each other saucer higher
    const cheering = {...actors, 'cadets': {...cadets, 'beats': {'cheer': 0}}};
    const snare = rhythm.hits.snare.find((hit) => hit > 10);
    const hopAt = (pattern, since, ixSaucer = 1) => patternPlaces({pattern}, snare + since, cheering)[ixSaucer].position[1] -
        patternPlaces({pattern}, snare + since)[ixSaucer].position[1];
    assertClose(hopAt('seats', 0), 0);
    assertClose(hopAt('seats', 0.2), 0.9, 1e-6);
    assertClose(hopAt('seats', 0.4), 0, 1e-6);
    assertClose(hopAt('vee', 0.2), 0.9, 1e-6);
    assertClose(hopAt('vee', 0.2, 0), 0.54, 1e-6);
});
