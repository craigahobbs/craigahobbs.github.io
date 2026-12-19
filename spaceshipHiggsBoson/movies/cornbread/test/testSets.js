// Licensed under the MIT License
// https://github.com/craigahobbs/craigahobbs.github.io/blob/main/LICENSE

import {
    addFlagship, addMotes, addSaucers, addShootingStars, cadetsPlaces, cornbreadScene, cornbreadSetNames, gravyBoatPlace, gridTravel,
    nebulaBerries, nebulaClouds, nebulaStrands, rhythms
} from '../sets.js';
import {cornbreadGradients, cornbreadMeshes, gravyBiscuits, saucerColors} from '../models.js';
import {film, movie, reel, ringOutSeconds} from '../movie.js';
import {formationPlaces, formationTimelines} from '../formations.js';
import {sceneNew, sceneSetSky} from '../../../lib/scene.js';
import {strict as assert} from 'node:assert';
import {cinemaFrame} from '../../../lib/cinema.js';
import {qualityLevels} from '../../../lib/models.js';
import {score} from '../score.js';
import test from 'node:test';


// The frame at a time in a scene
function frameAt(sceneName, sceneTime) {
    const {start} = reel.scenes[film.scenes.findIndex((scene) => scene.name === sceneName)];
    return cinemaFrame(reel, start + sceneTime, movie.variablesFn);
}


// Is each number of a value finite?
function allFinite(value) {
    return JSON.stringify(value).includes('null') === false;
}


// The glows of a scene of a gradient
function glowsOf(scene, gradient) {
    return scene.glows.filter((glow) => glow.gradient === gradient);
}


// A scene to add to
function sceneEmpty() {
    const scene = sceneNew({'eye': [0, 0, 10], 'target': [0, 0, 0], 'lens': 1}, [0, 1, 0]);
    sceneSetSky(scene, null, 1);
    return scene;
}


// The broadcast's rings of a scene, and the warp's streaks
const ringsOf = (scene) => scene.paths.filter((path) => path.points.length === 48);
const streaksOf = (scene) => scene.paths.filter((path) => path.width === 1.5);


// Close, within a tolerance
function assertClose(actual, expected, tolerance = 1e-9) {
    assert.equal(Math.abs(actual - expected) <= tolerance, true, `${actual} is not ${expected}`);
}


test('rhythms', () => {
    // A rhythm for each music cue - each scene's is its music's, and each scene is as long as its music, and, but for the
    // last, its last chord's ring
    assert.deepEqual(Object.keys(rhythms), Object.keys(score));
    film.scenes.forEach((scene, ixScene) => {
        assert.deepEqual(scene.music, [{'at': 0, 'cue': scene.name}]);
        const ringOut = ixScene < film.scenes.length - 1 ? ringOutSeconds : 0;
        assertClose(reel.scenes[ixScene].duration, rhythms[scene.name].duration + ringOut);
    });
});


test('cornbreadSetNames', () => {
    // Each shot's set is named
    const sets = new Set(film.scenes.flatMap((scene) => scene.shots.map((shot) => shot.set)));
    assert.deepEqual([...sets].sort(), Object.keys(cornbreadSetNames).sort());
});


test('cornbreadScene', () => {
    // Every set, at every detail level - the frame's camera, and every point finite
    for (let time = 0; time <= reel.duration; time += 3) {
        const frame = cinemaFrame(reel, time, movie.variablesFn);
        for (let level = 0; level < 4; level++) {
            const scene = cornbreadScene(frame, level);
            assert.equal(scene.camera, frame.camera);
            assert.equal(scene.sky !== null, true);
            assert.equal(scene.meshes.length > 0, true);
            const glows = scene.glows.map((glow) => [glow.center, glow.radius, glow.opacity]);
            const meshes = scene.meshes.map((mesh) => [mesh.matrix, mesh.position]);
            assert.equal(allFinite([meshes, glows, scene.paths.map((path) => path.points)]), true);
        }
    }
});


test('cornbreadScene, deep space', () => {
    // The flagship comes out of the stars, toward the red planet - the planet, the flagship, and its engines' exhaust
    const arriving = cornbreadScene(frameAt('incoming', 5), 3);
    assert.equal(arriving.meshes.length, 4);
    assert.equal(ringsOf(arriving).length, 0);

    // Broadcasting - the broadcast's rings
    const broadcasting = cornbreadScene(frameAt('incoming', 20), 3);
    assert.equal(ringsOf(broadcasting).length, 2);

    // The cadets' lights answer
    const answering = cornbreadScene(frameAt('incoming', 28), 3);
    assert.equal(answering.stars.length - broadcasting.stars.length, 15);

    // At warp, the stars streak past
    const warp = cornbreadScene(frameAt('incoming', 34), 3);
    assert.equal(streaksOf(warp).length, 60);
});


test('gridTravel', () => {
    const rhythm = rhythms.transmission;
    const solo = rhythm.sections.find((section) => section.name === 'solo');
    const soloEnd = solo.start + solo.duration;

    // Cruising, and at warp for the solo - the grid's speed ramps up, and then down
    assert.deepEqual(gridTravel(rhythm, 10), {'warp': 0, 'distance': 400});
    assert.deepEqual(gridTravel(rhythm, solo.start + 1), {'warp': 0.5, 'distance': 40 * (solo.start + 1) + 140 * 0.25});
    assert.equal(gridTravel(rhythm, solo.start + 10).warp, 1);
    assertClose(gridTravel(rhythm, solo.start + 10).distance, 40 * (solo.start + 10) + 140 * 9);
    assert.equal(gridTravel(rhythm, soloEnd + 2).warp, 0.5);
    assert.equal(gridTravel(rhythm, soloEnd + 5).warp, 0);
    assertClose(gridTravel(rhythm, soloEnd + 5).distance, 40 * (soloEnd + 5) + 140 * (1 + solo.duration - 2 + 2));
});


test('cornbreadScene, synthwave', () => {
    // The intro - the grid scrolls beneath the flagship, which broadcasts its message
    const intro = cornbreadScene(frameAt('transmission', 10), 3);
    const [floor] = intro.meshes;
    assert.equal(floor.position[0] <= 0 && floor.position[0] > -30, true);
    assert.equal(ringsOf(intro).length, 2);

    // The pyramids pass by, edged in neon - rising from the grid ahead, and sinking behind
    const meshes = cornbreadMeshes(3);
    const pyramids = intro.meshes.filter((mesh) => mesh.mesh === meshes.pyramid);
    assert.equal(pyramids.length, 14);
    assert.equal(intro.paths.filter((path) => path.points.length === 3).length, 28);
    assert.equal(pyramids.some((pyramid) => pyramid.matrix[4] < 0.5 * pyramid.matrix[0]), true);
    assert.equal(pyramids.some((pyramid) => pyramid.matrix[4] === pyramid.matrix[0]), true);
    const later = cornbreadScene(frameAt('transmission', 12), 3).meshes.filter((mesh) => mesh.mesh === meshes.pyramid);
    assert.notDeepEqual(later.map((pyramid) => pyramid.position), pyramids.map((pyramid) => pyramid.position));

    // The sun's bands scroll down, a band each bar
    const rhythm = rhythms.transmission;
    const sunOf = (scene) => scene.meshes.find((mesh) => meshes.suns.includes(mesh.mesh)).mesh;
    assert.equal(sunOf(cornbreadScene(frameAt('transmission', 0), 3)), meshes.suns[0]);
    assert.equal(sunOf(cornbreadScene(frameAt('transmission', rhythm.barSeconds / 2), 3)), meshes.suns[12]);

    // The breakdown - the nebula glows on the horizon
    const breakdown = rhythm.sections.find((section) => section.name === 'breakdown');
    const nebula = cornbreadScene(frameAt('transmission', breakdown.start + breakdown.duration / 2), 3);
    assert.equal(ringsOf(nebula).length, 0);
    assert.equal(glowsOf(nebula, cornbreadGradients.crimson).length, 1);
    assert.equal(glowsOf(intro, cornbreadGradients.crimson).length, 0);
});


test('cornbreadScene, nebula', () => {
    // The cranberries near the camera, and their jam's strands
    const frame = frameAt('cranberry', 30);
    const scene = cornbreadScene(frame, 3);
    assert.equal(nebulaBerries.length, 90);
    assert.equal(nebulaStrands.length > 30, true);
    assert.equal(scene.paths.length > 0, true);

    // A cloud the camera is in isn't seen
    const [cloud] = nebulaClouds;
    const inside = cornbreadScene({...frame, 'camera': {...frame.camera, 'eye': cloud.center}}, 3);
    assert.equal(inside.glows.some((glow) => glow.center === cloud.center), false);
    assert.equal(scene.glows.some((glow) => glow.center === cloud.center), true);

    // The jam - the rings of cranberries wheel around the flagship
    const jam = rhythms.cranberry.sections.find((section) => section.name === 'jam');
    const wheeling = cornbreadScene(frameAt('cranberry', jam.start + 20), 3);
    const {flagship} = frameAt('cranberry', jam.start + 20).actors;
    const near = wheeling.meshes.filter((mesh) => Math.hypot(...mesh.position.map((value, ix) => value - flagship.position[ix])) < 30);
    assert.equal(near.length >= 42, true);
});


test('cornbreadScene, gravy', () => {
    // The gravy boat, pouring - and its stream's drops
    const frame = frameAt('gravy', 26);
    const scene = cornbreadScene(frame, 3);
    assert.deepEqual(frame.actors.gravyBoat.position, gravyBoatPlace.position);
    assert.equal(scene.paths.filter((path) => path.points.length === 21).length, 1);

    // The racers fly through the gravy's stream
    const {flagship} = frame.actors;
    assert.equal(Math.abs(flagship.position[0]) < 1e-9, true);
    assertClose(flagship.position[2], -300);

    // The biscuits tumble
    const meshes = cornbreadMeshes(3);
    const biscuits = scene.meshes.filter((mesh) => mesh.mesh === meshes.biscuit);
    assert.deepEqual(biscuits.map((biscuit) => biscuit.position), gravyBiscuits.map((biscuit) => biscuit.center));
    const tumbled = cornbreadScene(frameAt('gravy', 27), 3).meshes.filter((mesh) => mesh.mesh === meshes.biscuit);
    assert.notDeepEqual(tumbled[0].matrix, biscuits[0].matrix);

    // The racers bank into their laps - the flagship's top tips toward the inside of its turn (+z, here)
    const flagshipMesh = scene.meshes.find((mesh) => mesh.mesh === meshes.flagship);
    assert.equal(flagship.acceleration[2] > 1, true);
    assert.equal(flagshipMesh.matrix[7] > 0.15, true);
});


test('cadetsPlaces', () => {
    // The scene's formations
    for (const [sceneName, sceneTime] of [['transmission', 50], ['gravy', 100], ['fanfare', 20]]) {
        const frame = frameAt(sceneName, sceneTime);
        const set = {frame, 'rhythm': rhythms[sceneName], 'time': sceneTime};
        assert.deepEqual(cadetsPlaces(set), formationPlaces(formationTimelines[sceneName], frame.actors, rhythms[sceneName], sceneTime));
    }
});


test('addSaucers', () => {
    // Each saucer, its rim's lights, spinning, and its glow beneath, pulsing with the hi-hat
    const meshes = cornbreadMeshes(1);
    const places = saucerColors.map((color, ixSaucer) => ({'position': [3 * ixSaucer, 0, 0], 'facing': [1, 0, 0], 'lean': [0, 0, 0.2]}));
    const scene = sceneEmpty();
    addSaucers({meshes, 'rhythm': rhythms.gravy, 'time': 1}, scene, places, 2);
    assert.deepEqual(scene.meshes.map((mesh) => mesh.mesh), meshes.saucers.flatMap((saucer) => [saucer, meshes.rimLights]));
    const saucers = scene.meshes.filter((mesh, ixMesh) => ixMesh % 2 === 0);
    assert.deepEqual(saucers.map((mesh) => mesh.position), places.map((place) => place.position));
    assert.equal(scene.glows.length, saucerColors.length);
    assert.equal(scene.glows[0].center[2] < 0, true);
    const spun = sceneEmpty();
    addSaucers({meshes, 'rhythm': rhythms.gravy, 'time': 2}, spun, places, 2);
    assert.notDeepEqual(spun.meshes[1].matrix, scene.meshes[1].matrix);
    assert.deepEqual(spun.meshes[0].matrix, scene.meshes[0].matrix);
});


test('addMotes', () => {
    const frame = {'camera': {'eye': [100, 50, -20], 'target': [0, 0, 0], 'lens': 1}};

    // None at the low detail level
    const low = sceneEmpty();
    addMotes({frame, 'quality': qualityLevels[0], 'time': 0}, low, 40, 0.1, cornbreadGradients.mote, [0, 1, 0]);
    assert.equal(low.glows.length, 0);

    // Near the eye, but not too near, fading toward the cube's edges
    const scene = sceneEmpty();
    addMotes({frame, 'quality': qualityLevels[3], 'time': 5}, scene, 40, 0.1, cornbreadGradients.mote, [0, 1, 0]);
    assert.equal(scene.glows.length > 10 && scene.glows.length <= 80, true);
    for (const glow of scene.glows) {
        const distance = Math.hypot(...glow.center.map((value, axis) => value - frame.camera.eye[axis]));
        assert.equal(distance > 1.6 && distance < 20, true);
        assert.equal(glow.opacity > 0 && glow.opacity <= 1, true);
    }

    // They drift
    const drifted = sceneEmpty();
    addMotes({frame, 'quality': qualityLevels[3], 'time': 6}, drifted, 40, 0.1, cornbreadGradients.mote, [0, 1, 0]);
    assert.notDeepEqual(drifted.glows.map((glow) => glow.center), scene.glows.map((glow) => glow.center));
});


test('addShootingStars', () => {
    const frame = {'camera': {'eye': [0, 0, 0], 'target': [-10, 0, 0], 'lens': 1}};
    const starAt = (time) => {
        const scene = sceneEmpty();
        addShootingStars({frame, time}, scene, 5, [255, 255, 255]);
        return scene;
    };

    // One streaks across the sky, ahead of the camera, early in each period - and then none
    const streaking = starAt(10.8);
    assert.equal(streaking.paths.length, 1);
    assert.equal(streaking.glows.length, 1);
    assert.equal(streaking.paths[0].points.every(([pointX, pointY]) => pointX < -1500 && pointY > 0), true);
    assert.equal(starAt(13).paths.length, 0);
    assert.notDeepEqual(starAt(5.8).paths[0].points, streaking.paths[0].points);
});


test('cornbreadScene, feast', () => {
    // The tractor beam lowers the cornbread - its glows, from the flagship's emitter down to the loaf
    const sparksOf = (scene) => glowsOf(scene, 'particle').filter((glow) => glow.radius === 0.35);
    const lowering = cornbreadScene(frameAt('cornbread', 20), 3);
    const beamOff = cornbreadScene(frameAt('cornbread', 60), 3);
    assert.equal(sparksOf(lowering).length, 8);
    assert.equal(sparksOf(beamOff).length, 0);

    // The cranberry moon orbits the red planet
    const meshes = cornbreadMeshes(3);
    const moonOf = (scene) => scene.meshes.find((mesh) => mesh.mesh === meshes.berry && mesh.matrix[0] === 26).position;
    assert.notDeepEqual(moonOf(lowering), moonOf(beamOff));

    // The fireworks burst on the cymbals' crashes, once the cadets cheer
    const fireworksOf = (scene) => scene.glows.filter((glow) => glow.radius === 1.2);
    const crash = rhythms.cornbread.hits.crash.find((hit) => hit > 170);
    assert.equal(fireworksOf(cornbreadScene(frameAt('cornbread', crash + 0.5), 3)).length >= 14, true);
    assert.equal(fireworksOf(cornbreadScene(frameAt('cornbread', 100), 3)).length, 0);
});


test('addFlagship', () => {
    const meshes = cornbreadMeshes(0);
    const set = {meshes, 'rhythm': rhythms.incoming, 'time': 0.2};
    const actor = {'position': [0, 0, 0], 'facing': [1, 0, 0], 'acceleration': [0, 0, 0], 'scale': 2, 'beats': {}};

    // The flagship - its mesh, swaying near its place, its engines' exhaust and glows, its navigation lights, and its
    // beacon - and its tractor beam's emitter, beneath it
    const scene = sceneEmpty();
    const emitter = addFlagship(set, scene, actor, 0.5, 0);
    assert.deepEqual(scene.meshes.map((mesh) => mesh.mesh), [meshes.flagship, meshes.exhaust, meshes.exhaust]);
    assert.equal(Math.hypot(...scene.meshes[0].position) < 2, true);
    assert.deepEqual(scene.glows.map((glow) => glow.gradient).slice(2), ['navRed', 'navGreen', 'navRed']);
    assert.equal(scene.paths.length, 0);
    assert.equal(emitter[1] < -1.5, true);

    // More thrust, a longer exhaust
    const thrusting = sceneEmpty();
    addFlagship(set, thrusting, actor, 1.5, 0);
    assert.equal(thrusting.meshes[1].matrix[0] > scene.meshes[1].matrix[0], true);

    // The sway - waltzing, side to side over two bars
    const swayed = sceneEmpty();
    addFlagship({...set, 'time': 0.2 + rhythms.incoming.barSeconds}, swayed, actor, 0.5, 0);
    assert.equal(Math.sign(swayed.meshes[0].position[2]), -Math.sign(scene.meshes[0].position[2]));

    // Banking into a turn - its top tips toward the turn's inside
    const leaning = sceneEmpty();
    addFlagship(set, leaning, {...actor, 'acceleration': [0, 0, 6]}, 0.5, 0);
    assert.equal(leaning.meshes[0].matrix[7] > 0.8, true);

    // Broadcasting - its rings, from its dish
    addFlagship(set, scene, actor, 0.5, 1);
    assert.equal(ringsOf(scene).length, 2);
    assert.equal(scene.paths[0].closed, true);
});
