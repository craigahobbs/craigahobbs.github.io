// Licensed under the MIT License
// https://github.com/craigahobbs/craigahobbs.github.io/blob/main/LICENSE

import {accelG, alphaCentauriLy, earthRadiusKm, mission, orbitAltitudeKm, shipName} from '../lib/physics.js';
import {accentColor, fontFamily, textColor, textDim} from '../lib/style.js';
import {cameraToWorld, projectPoint, spherePoint} from '../lib/scene.js';
import {
    deg, facingMatrix, matApply, matMul, matRotX, matRotY, matRotZ, matScale, vecAdd, vecDot, vecLength, vecNormalize, vecScale,
    vecSub
} from '../lib/math3d.js';
import {
    filmBilling, filmChapterTime, filmCredits, filmHud, filmLetterboxTop, filmModel, filmScene, filmSetNames, filmShipDrive,
    filmTelemetry, filmTime, filmVariables, filmVoices, filmVoyageState, reel, shipPortraitScene, voiceActorName
} from '../lib/film.js';
import {giantStorm, landField, smoothstep, surface} from '../lib/surfaces.js';
import {meshes, stars} from '../lib/models.js';
import {strict as assert} from 'node:assert';
import {cinemaFrame} from '../lib/cinema.js';
import {mockContext2D} from './mocks.js';
import {soundEffects} from '../lib/audio.js';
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


// The film's frame at a time
function frameAt(time) {
    return cinemaFrame(reel, time, filmVariables);
}


// The scene's meshes' names in a detail level's meshes - the ship's parts are "part<n>"
function meshNames(scene, level) {
    const levelMeshes = meshes(level);
    return scene.meshes.map(({mesh}) => {
        const ixPart = levelMeshes.shipParts.indexOf(mesh);
        return ixPart !== -1 ? `part${ixPart}` : Object.keys(levelMeshes).find((name) => levelMeshes[name] === mesh);
    });
}


// The latitude and longitude of the Earth close-up set's surface below the ship
function groundTrack(scene) {
    const matrix = scene.meshes[0].matrix.map((value) => value / 600);
    return [Math.asin(matrix[4]) / deg, Math.atan2(-matrix[5], matrix[3]) / deg];
}


// The Earth close-up set's Earth center
const closeEarthCenter = [0, -600 * (1 + orbitAltitudeKm / earthRadiusKm), 0];


test('filmModel', () => {
    assert.equal(filmModel.title, 'Spaceship Higgs-Boson');
    assert.deepEqual(
        filmModel.scenes.map((scene) => scene.name),
        ['title', 'construction', 'countdown', 'outbound', 'arrival', 'alpha', 'survey', 'homeward', 'earthrise', 'home', 'end']
    );

    // Every speaker has a voice actor and a role
    const speakers = new Set(filmModel.scenes.flatMap((scene) => (scene.dialogue ?? []).map((line) => line.speaker)));
    assert.deepEqual([...speakers].sort(), Object.keys(filmModel.voices).sort());

    // Every set has a name
    const sets = new Set(filmModel.scenes.flatMap((scene) => scene.shots.map((shot) => shot.set)));
    assert.deepEqual([...sets].sort(), Object.keys(filmSetNames).sort());

    // Every sound cue's sound effect is the film's own or a stock one - and the film's own are all heard
    const effects = {...soundEffects, ...filmModel.effects};
    const sounds = new Set(filmModel.scenes.flatMap((scene) => (scene.sounds ?? []).map((cue) => cue.sound)));
    assert.deepEqual([...sounds].filter((sound) => !(sound in effects)), []);
    assert.deepEqual(Object.keys(filmModel.effects).filter((name) => !sounds.has(name)), []);
});


test('reel', () => {
    assert.equal(reel.film.title, filmModel.title);
    assert.equal(reel.duration, 380);
    assert.deepEqual(reel.scenes.map((scene) => scene.start), [0, 16, 54, 76, 120, 160, 176, 216, 268, 324, 348]);
    assert.deepEqual(reel.scenes[1].shotStarts, [16, 24, 33, 39, 47]);
});


test('filmSetNames', () => {
    assert.equal(filmSetNames.earthClose, 'Earth orbit, close');
    assert.equal(filmSetNames.alphaWide, 'α Centauri Ab, wide');
    assert.equal(filmSetNames.alphaApproach, 'Approaching α Centauri Ab');
    assert.equal(filmSetNames.earthApproach, 'Approaching Earth');
    assert.equal(filmSetNames.end, 'The stars');
});


test('filmVoices', () => {
    assert.deepEqual(Object.keys(filmVoices).sort(), Object.keys(filmModel.voices).sort());
    assert.equal(filmVoices.Narrator, 'The narrator');
    assert.equal(filmVoices.Commander, 'Mission commander, ISV Scalar Dawn');
    assert.equal(filmVoices.Science, 'Science officer, ISV Scalar Dawn');
    assert.equal(filmVoices.Pilot, 'Pilot, ISV Scalar Dawn');
    assert.equal(filmVoices.Tug, 'Tug pilot, Earth orbit');
});


test('shipPortraitScene', () => {
    const scene = shipPortraitScene();

    // A three-quarter view of the ship at the Medium level, zoomed in
    assert.equal(scene.camera.lens, 1.2);
    assert.ok(scene.camera.eye[0] > 0 && scene.camera.eye[1] > 0 && scene.camera.eye[2] < 0);
    assert.equal(scene.stars.length, 600);

    // The drive is running - the navigation lights, the plume, the engine's glow, and the bubble's particles - without
    // labels
    assert.deepEqual(meshNames(scene, 1), ['ship', 'plume']);
    assert.deepEqual(scene.glows.slice(0, 3).map((glow) => glow.gradient), ['navRed', 'navGreen', 'engine']);
    assert.equal(scene.glows.length, 3 + 12);
    assert.deepEqual(scene.labels, []);
});


test('filmBilling', () => {
    assert.deepEqual(Object.keys(filmBilling), ['ship']);
    assert.equal(filmBilling.ship.name, shipName);
    assert.equal(filmBilling.ship.role, "As herself - humanity's first starship");
    assert.equal(filmBilling.ship.portraitFn, shipPortraitScene);
});


test('voiceActorName', () => {
    assert.equal(voiceActorName('male'), 'John');
    assert.equal(voiceActorName('female'), 'Mary');
    assert.equal(voiceActorName('robert'), 'Robert');
});


test('voiceActorName, default voice', () => {
    assert.equal(voiceActorName(null), 'John');
});


test('filmCredits', () => {
    assert.deepEqual(filmCredits().split('\n'), [
        'Starring',
        "As herself - humanity's first starship | ISV Scalar Dawn",
        '',
        'Voices',
        'Narrator | John',
        'Tug | Michael',
        'Engineer | Robert',
        'Commander | Helen',
        'Flight | James',
        'Collider | Kate',
        'FIDO | David',
        'Field | Thomas',
        'Surgeon | Grace',
        'Launch | Michael',
        'CAPCOM | Sarah',
        'Pilot | Mary',
        'Science | Amy',
        '',
        'Music',
        'Title | Scalar Dawn',
        'Construction | Assembly in Orbit',
        'Countdown | Final Poll',
        'Outbound | Ignition',
        'Arrival | Another Sky',
        'α Centauri | Two Suns',
        'The Survey | Two Shadows',
        'Homeward | The Long Way Home',
        'Earthrise | Light of Home',
        'Home | Welcome Home',
        'The End | Another Star',
        '',
        'Made with',
        'Voices | PicoVox',
        'Score | picosong',
        'Pictures | WebGL',
        '',
        '',
        'Spaceship Higgs-Boson'
    ]);
});


test('filmTime', () => {
    assert.equal(filmTime(0), '0:00');
    assert.equal(filmTime(9.99), '0:09');
    assert.equal(filmTime(59.5), '0:59');
    assert.equal(filmTime(60), '1:00');
    assert.equal(filmTime(125), '2:05');
    assert.equal(filmTime(reel.duration), '6:20');
});


test('filmVariables', () => {
    // The end credits, and the mission's legs and round trip, in years
    const credits = filmCredits();
    assert.deepEqual(filmVariables(frameAt(0)), {
        credits, 'earthLeg': '6.0', 'shipLeg': '3.6', 'roundEarth': '12.5', 'roundCrew': '7.7'
    });

    // The voyages' velocity, time dilation, signal delay, and crew time - as the outbound voyage coasts at its midpoint
    assert.deepEqual(filmVariables(frameAt(100)), {
        credits, 'earthLeg': '6.0', 'shipLeg': '3.6', 'roundEarth': '12.5', 'roundCrew': '7.7',
        'velocity': '0.95', 'gamma': '3.26', 'delay': '2.2', 'crewYears': '5.9'
    });

    // The dialogue's placeholders are filled
    assert.equal(frameAt(160).dialogue.text, 'Arrived at Alpha Centauri - 6.0 years for us, 3.6 for them.');
    assert.equal(frameAt(224.5).dialogue.text, 'Crew healthy after 4.9 years.');
    assert.equal(frameAt(324).dialogue.text, 'Welcome home - 12.5 years for us, 7.7 for you.');
});


test('filmVoyageState', () => {
    const profile = mission(accelG);

    // The voyage begins at rest
    const start = filmVoyageState(frameAt(76));
    assert.equal(start.phase, 'accelerate');
    assert.equal(start.tau, 0);
    assert.equal(start.x, 0);
    assert.equal(start.beta, 0);

    // The drive cuts off at the voyage's midpoint, at its peak velocity - and the ship coasts until its drive relights
    for (const time of [94, 100, 104.2]) {
        const midpoint = filmVoyageState(frameAt(time));
        assertNear(midpoint.tau, profile.tauHalf);
        assertNear(midpoint.x, alphaCentauriLy / 2);
        assertNear(midpoint.beta, profile.betaMax);
    }
    assert.ok(filmVoyageState(frameAt(93.9)).tau < profile.tauHalf);
    assert.ok(filmVoyageState(frameAt(104.3)).tau > profile.tauHalf);

    // The voyage home relights later, after its misfires - and the scene's end is its end
    assertNear(filmVoyageState(frameAt(256.2)).tau, profile.tauHalf);
    assert.ok(filmVoyageState(frameAt(256.3)).tau > profile.tauHalf);
    assert.equal(filmVoyageState({...frameAt(260), 'sceneTime': 52}).tau, profile.tauTotal);

    // The scene's end is the voyage's end
    const end = filmVoyageState({...frameAt(110), 'sceneTime': 44});
    assert.equal(end.phase, 'arrived');
    assert.equal(end.tau, profile.tauTotal);
    assert.equal(end.x, alphaCentauriLy);
});


test('filmScene, Earth close-up at sunrise', () => {
    const frame = frameAt(0);
    const scene = filmScene(frame, 0);
    assert.equal(scene.camera, frame.camera);
    assert.equal(scene.stars.length, 300);

    // The sun is half a radian below the horizon ahead, lighting the scene
    assert.equal(scene.suns.length, 1);
    const [sun] = scene.suns;
    assert.deepEqual({...sun, 'direction': null}, {
        'direction': null, 'glow': 'sunGlow', 'radius': 0.16 * 0.9, 'coreRadius': 0.0045 + 0.0115 * 0.9, 'core': [255, 253, 244]
    });
    assertNear(sun.direction[1], Math.sin(-0.5));
    assertNear(scene.light, sun.direction);

    // The Earth's surface band below - at Low, without clouds
    assert.deepEqual(meshNames(scene, 0), ['earthBand']);
    assert.equal(scene.meshes[0].surface, surface('earth'));
    assertNear(scene.meshes[0].position, closeEarthCenter);
    assertNear(vecLength(matApply(scene.meshes[0].matrix, [1, 0, 0])), 600);

    // The ship's equatorial ground track starts at 0 degrees latitude and longitude - the Earth's polar axis is along z
    assertNear(groundTrack(scene), [0, 0]);
    assertNear(matApply(scene.meshes[0].matrix, [0, 1, 0]), [0, 0, -600]);

    // The atmosphere along the horizon - not soft at Low
    assert.equal(scene.paths.length, 2);
    assert.equal(scene.paths[0].soft, false);
    for (const point of scene.paths[0].points) {
        assertNear(vecLength(vecSub(point, closeEarthCenter)), 600 * 1.002);
    }

    // No cast
    assert.deepEqual(scene.labels, []);
    assert.deepEqual(scene.glows, []);

    // The sun rises through the shot
    assertNear(filmScene(frameAt(10), 0).suns[0].direction[1], Math.sin(-0.5 + 0.035 * 10));
});


test('filmScene, Earth close-up clouds', () => {
    const scene = filmScene(frameAt(0), 2);

    // The clouds above the Earth, a soft horizon, and the High level's stars
    assert.deepEqual(meshNames(scene, 2), ['earthBand', 'cloudBand']);
    assert.equal(scene.meshes[1].surface, surface('clouds'));
    assertNear(scene.meshes[1].position, closeEarthCenter);
    assertNear(vecLength(matApply(scene.meshes[1].matrix, [1, 0, 0])), 600 * 1.0015);
    assert.equal(scene.paths[0].soft, true);
    assert.equal(scene.stars.length, 1000);
});


test('filmScene, Earth close-up by day', () => {
    const frame = frameAt(17);
    const scene = filmScene(frame, 0);

    // The high sun
    assertNear(scene.light, vecNormalize([0.35, 0.85, 0.4]));
    assert.equal(scene.suns.length, 1);
    assertNear(scene.suns[0].direction, scene.light);
    assertNear(scene.suns[0].radius, 0.16 * 0.5);

    // The Earth turns eastward beneath the ship - its ground track is over Africa after 30 seconds
    const [lat, lon] = groundTrack(filmScene(frameAt(30), 0));
    assertNear([lat, lon], [0, 0.6 / deg]);
    assert.ok(landField(lat, lon) > 0.5);

    // The ship is assembling
    assert.deepEqual(frame.actors.ship.beats, {'assemble': 1});
    assert.deepEqual(scene.labels, []);
});


test('filmScene, ship assembly', () => {
    // The spine flies in, pushed by its tug, on a curve from its start through its approach point - the tug's engine
    // fires
    const levelMeshes = meshes(0);
    const spineScene = filmScene(frameAt(17.4), 0);
    assert.deepEqual(meshNames(spineScene, 0), ['earthBand', 'part0', 'tug']);
    const [, spine, tug] = spineScene.meshes;
    const remain = (2 / 3) ** 3;
    const offset = vecAdd(vecScale([-16, -7, 6], remain * remain), vecScale([-6, 0, 0], 2 * remain * (1 - remain)));
    assertNear(spine.matrix, facingMatrix([1, 0, 0]));
    assertNear(spine.position, offset);
    const heading = vecNormalize(vecSub(vecScale([10, 7, -6], remain), vecScale([-6, 0, 0], 1 - remain)));
    assertNear(tug.matrix, facingMatrix(heading));
    assertNear(tug.position, vecAdd(offset, vecSub([-3.4, 0, 0], vecScale(heading, 0.9))));
    assert.equal(tug.mesh, levelMeshes.tug);
    assert.deepEqual(spineScene.glows.map((glow) => glow.gradient), ['thruster']);
    assertNear(spineScene.glows[0].center, vecAdd(tug.position, matApply(facingMatrix(heading), [-0.95, 0, 0])));
    assertNear(spineScene.glows[0].radius, 0.5);

    // The tug's retros brake the spine as it nears its place
    assert.deepEqual(filmScene(frameAt(19.5), 0).glows.map((glow) => glow.gradient), ['thruster', 'thruster']);

    // The command module docks with a flash at its joints, while its tug backs away
    const dockScene = filmScene(frameAt(24.3), 0);
    assert.deepEqual(meshNames(dockScene, 0), ['earthBand', 'part0', 'tug', 'part1', 'tug', 'part2', 'tug']);
    assertNear(dockScene.meshes[1].position, [0, 0, 0]);
    assertNear(dockScene.meshes[3].position, [0, 0, 0]);
    const flashes = dockScene.glows.filter((glow) => glow.gradient === 'strobe');
    assert.deepEqual(flashes.map((glow) => glow.center), [[3, 0.3, 0.3], [3, -0.3, -0.3]]);
    assertNear(flashes[0].radius, 1.2 * 0.75);

    // Then the welders' sparks flicker at its joints, and its tug lets go and backs away - the spine's tug has gone
    const weldScene = filmScene(frameAt(25), 0);
    assert.deepEqual(meshNames(weldScene, 0), ['earthBand', 'part0', 'part1', 'tug', 'part2', 'tug']);
    assert.deepEqual(weldScene.glows.map((glow) => glow.gradient), ['thruster', 'thruster', 'spark', 'thruster']);
    assertNear(weldScene.meshes[3].position, vecAdd([6.82, 0, 0], vecScale([-1, 0, 0], -(0.9 + 0.3 * 0.3))));

    // The ship powers up once it's complete - its lights come on, and its ring's glow brightens
    const powerScene = filmScene(frameAt(49.75), 0);
    assert.deepEqual(meshNames(powerScene, 0), ['earthBand', 'ship']);
    assert.deepEqual(powerScene.glows.map((glow) => glow.gradient), ['navRed', 'navGreen']);
    const [, , ringGlow] = powerScene.paths;
    assertNear(ringGlow.color[3], (0.15 + 0.2 * (0.5 + 0.5 * Math.sin(49.75 * 4))) * 0.5);
});


test('filmScene, Earth wide', () => {
    const frame = frameAt(36);
    const scene = filmScene(frame, 0);

    // Lit over the camera's left shoulder
    assertNear(scene.light, vecNormalize(cameraToWorld(frame.camera, [-0.55, 0.5, -0.65])));
    assert.deepEqual(scene.suns, []);
    assert.equal(scene.stars.length, 300);

    // The Earth, its atmosphere, and the ship's orbit (400 km above it)
    assert.deepEqual(scene.meshes[0].position, [0, 0, 0]);
    const orbitRadius = 6 * (earthRadiusKm + orbitAltitudeKm) / earthRadiusKm;
    assert.equal(scene.paths.length, 1);
    const [orbit] = scene.paths;
    assert.equal(orbit.points.length, 90);
    assert.deepEqual(orbit.color, [255, 210, 120, 0.5]);
    assert.deepEqual(orbit.dash, [5, 4]);
    for (const point of orbit.points) {
        assert.equal(point[1], 0);
        assertNear(vecLength(point), orbitRadius);
    }

    // The ship, enlarged and assembling in orbit - the ring's tug backs away, and the radiators' tug brakes, their
    // retros' glows enlarged with them
    const {ship} = frame.actors;
    assertNear(vecLength(ship.position), orbitRadius);
    assert.deepEqual(meshNames(scene, 0), ['earth', 'part0', 'part1', 'part2', 'part3', 'tug', 'part4', 'tug']);
    assertNear(scene.meshes[1].matrix, matScale(facingMatrix(ship.facing), 0.1));
    assertNear(scene.meshes[1].position, ship.position);
    assert.deepEqual(scene.glows.map((glow) => glow.gradient), ['atmosphere', 'haze', 'thruster', 'thruster', 'thruster', 'thruster']);
    assertNear(scene.glows[2].radius, 0.035);
    assert.deepEqual(scene.labels, [
        {'point': vecAdd(ship.position, [0, 7 * 0.1, 0]), 'direction': null, 'text': `${shipName} (enlarged)`}
    ]);
});


test('filmScene, Earth wide homecoming', () => {
    const frame = frameAt(326);
    const scene = filmScene(frame, 0);

    // The whole ship in orbit, its drive off - its navigation lights enlarged with it
    assert.deepEqual(meshNames(scene, 0), ['earth', 'ship']);
    assertNear(scene.meshes[1].matrix, matScale(facingMatrix(frame.actors.ship.facing), 0.1));
    assert.equal(scene.paths.length, 2);
    assert.deepEqual(scene.glows.map((glow) => glow.gradient), ['atmosphere', 'haze', 'navRed', 'navGreen']);
    assertNear(scene.glows[2].radius, 0.04);
    assert.equal(scene.labels[0].text, `${shipName} (enlarged)`);
});


test('filmScene, countdown', () => {
    // Before the bubble forms - the ship, its ring's glow, its navigation lights, and the horizon
    const scene = filmScene(frameAt(56.5), 0);
    assert.deepEqual(meshNames(scene, 0), ['earthBand', 'ship']);
    assertNear(scene.meshes[1].matrix, facingMatrix([1, 0, 0]));
    assert.equal(scene.paths.length, 3);
    assert.deepEqual(scene.glows.map((glow) => glow.gradient), ['navRed', 'navGreen']);

    // The bubble forms - its field lines and particles strengthen, without the drive's plume
    const bubbleScene = filmScene(frameAt(62.6), 1);
    assert.deepEqual(meshNames(bubbleScene, 1), ['earthBand', 'ship']);
    assert.equal(bubbleScene.paths.length, 3 + 4);
    assertNear(bubbleScene.paths[3].color[3], 0.4 * 0.55);
    assert.equal(bubbleScene.glows.length, 2 + 12);
    assertNear(bubbleScene.glows[2].radius, 0.22 * 0.55);
    assertNear(filmScene(frameAt(64), 1).paths[3].color[3], 0.4);
});


test('filmScene, outbound', () => {
    const frame = frameAt(76);
    const scene = filmScene(frame, 0);
    assertNear(scene.light, vecNormalize([0.7, 0.35, 0.6]));

    // The stars at rest
    assert.deepEqual(scene.stars.map((star) => star.direction), stars.slice(0, 300).map((star) => star.direction));

    // The Sun beside the Earth, close behind, and Alpha Centauri A and B dim points ahead
    assert.equal(scene.suns.length, 3);
    assertNear(scene.suns[0].direction, vecNormalize([-1, 0.06, 0.1]));
    assertNear(scene.suns[0].radius, 0.16);
    assert.deepEqual(scene.suns.map((sun) => sun.glow), ['sunGlow', 'sunGlow', 'starB']);
    assertNear(scene.suns[1].direction, vecNormalize([1, 0.01, 0]));
    assertNear(scene.suns[1].radius, 0.16 * 0.08);
    assertNear(scene.suns[2].radius, 0.16 * 0.08 * 0.7);
    assert.deepEqual(scene.labels.map((label) => label.text), ['Earth', 'α Centauri A & B']);
    assert.deepEqual(scene.labels[0].point, [-30, 7.5, 0]);

    // The Earth, the ship firing its drive, and its course
    assert.deepEqual(meshNames(scene, 0), ['earth', 'ship', 'plume']);
    assert.deepEqual(scene.meshes[0].position, [-30, 0, 0]);
    assertNear(scene.meshes[1].matrix, facingMatrix([1, 0, 0]));
    assert.deepEqual(scene.glows.map((glow) => glow.gradient), ['atmosphere', 'haze', 'navRed', 'navGreen', 'engine']);
    assertNear(scene.glows[4].center, [-6.9, 0, 0]);
    assert.equal(scene.paths.length, 1 + 1 + 4);
    const [course] = scene.paths;
    assert.equal(course.closed, false);
    assert.deepEqual(course.points, [[-400, 0, 0], [-60, 0, 0], [-15, 0, 0], [15, 0, 0], [60, 0, 0], [400, 0, 0]]);
});


test('filmScene, outbound turnover', () => {
    // At the midpoint, the drive cuts off - the bubble holds
    const cutoffScene = filmScene(frameAt(95), 0);
    assert.deepEqual(frameAt(95).actors.ship.beats, {'ignite': 19, 'cutoff': 1});
    assert.deepEqual(meshNames(cutoffScene, 0), ['earth', 'ship']);
    assert.equal(cutoffScene.paths.length, 1 + 1 + 4);

    // The thrusters' puffs, at the bow and the stern, start the flip
    const startScene = filmScene(frameAt(98.4), 0);
    const startMatrix = matRotY(Math.PI * smoothstep(0, 5, 0.4));
    assert.deepEqual(startScene.glows.slice(4).map((glow) => glow.gradient), ['thruster', 'thruster']);
    assertNear(startScene.glows[4].center, matApply(startMatrix, [5, 0, 0.95]));
    assertNear(startScene.glows[5].center, matApply(startMatrix, [-4.45, 0, -1.15]));

    // Mid-flip, the ship is turned a quarter turn, and its bubble's field fluctuates
    const flipScene = filmScene(frameAt(100.5), 0);
    assertNear(flipScene.meshes[1].matrix, matRotY(Math.PI / 2));
    assertNear(matApply(flipScene.meshes[1].matrix, [1, 0, 0]), [0, 0, -1]);
    assertNear(flipScene.paths[2].color[3], 0.4 * (0.3 + 0.7 * Math.abs(Math.sin(100.5 * 17) * Math.sin(100.5 * 5.3))));
    assert.equal(flipScene.glows.length, 4);

    // The puffs on the other side stop it
    const stopScene = filmScene(frameAt(102.5), 0);
    assert.deepEqual(stopScene.glows.slice(-2).map((glow) => glow.gradient), ['thruster', 'thruster']);
    assertNear(stopScene.glows.at(-2).center, matApply(matRotY(Math.PI * smoothstep(0, 5, 4.5)), [5, 0, -0.95]));

    // The drive relights - the ship has flipped to decelerate, and its drive fires ahead
    const relitScene = filmScene(frameAt(105), 0);
    assert.deepEqual(meshNames(relitScene, 0), ['earth', 'ship', 'plume']);
    assertNear(relitScene.meshes[1].matrix, facingMatrix([-1, 0, 0]));
    assertNear(relitScene.glows[4].center, [6.9, 0, 0]);

    // The Earth has receded, and the stars crowd ahead
    assertNear(flipScene.meshes[0].position, [-(30 + 4000 * Math.sqrt(0.5)), 0, 0]);
    const meanX = flipScene.stars.reduce((sum, star) => sum + star.direction[0], 0) / flipScene.stars.length;
    assert.ok(meanX > 0.5);
});


test('filmScene, homeward', () => {
    const scene = filmScene(frameAt(216), 0);
    assertNear(scene.light, vecNormalize([-0.7, 0.35, 0.6]));

    // The Earth and the Sun far ahead - the Earth a point of light until the Earthrise - and Alpha Centauri A and B
    // bright behind
    assert.deepEqual(scene.meshes[0].position, [7000, 0, 0]);
    assert.deepEqual(scene.labels[0].point, [7000, 7.5, 0]);
    assertNear(scene.suns[0].direction, vecNormalize([1, 0.06, 0.1]));
    assertNear(scene.suns[0].radius, 0.16 * 0.15);
    assertNear(scene.suns[1].direction, vecNormalize([-1, 0.01, 0]));
    assertNear(scene.suns[1].radius, 0.16 * 0.58);
    assert.deepEqual(meshNames(scene, 0), ['earth', 'ship', 'plume']);

    // The drive's relights misfire - it sputters, twice
    assert.deepEqual(meshNames(filmScene(frameAt(244.2), 0), 0), ['earth', 'ship']);
    assert.deepEqual(meshNames(filmScene(frameAt(244.3), 0), 0), ['earth', 'ship', 'plume']);
    assert.deepEqual(meshNames(filmScene(frameAt(253.2), 0), 0), ['earth', 'ship', 'plume']);
    assert.deepEqual(meshNames(filmScene(frameAt(253.3), 0), 0), ['earth', 'ship']);
});


test('filmShipDrive', () => {
    // Powered, without its bubble or its drive
    assert.deepEqual(filmShipDrive({}, 1), {'power': 1, 'bubble': 0, 'plume': false});

    // Powering up
    assert.deepEqual(filmShipDrive({'assemble': 40, 'power': 0.75}, 1), {'power': 0.5, 'bubble': 0, 'plume': false});
    assert.deepEqual(filmShipDrive({'assemble': 40, 'power': 3}, 1), {'power': 1, 'bubble': 0, 'plume': false});

    // The bubble forms
    assert.deepEqual(filmShipDrive({'bubble': 1}, 1), {'power': 1, 'bubble': 0.5, 'plume': false});
    assert.deepEqual(filmShipDrive({'bubble': 5}, 1), {'power': 1, 'bubble': 1, 'plume': false});

    // The drive fires, cuts off, and relights - its bubble holds
    assert.deepEqual(filmShipDrive({'ignite': 5}, 1), {'power': 1, 'bubble': 1, 'plume': true});
    assert.deepEqual(filmShipDrive({'ignite': 20, 'cutoff': 2}, 1), {'power': 1, 'bubble': 1, 'plume': false});
    assert.deepEqual(filmShipDrive({'ignite': 30, 'cutoff': 12, 'reignite': 2}, 1), {'power': 1, 'bubble': 1, 'plume': true});

    // The bubble's field fluctuates, then holds
    const fluctuating = {'ignite': 25, 'cutoff': 7, 'turnover': 3, 'fluctuate': 1};
    assertNear(filmShipDrive(fluctuating, 2).bubble, 0.3 + 0.7 * Math.abs(Math.sin(2 * 17) * Math.sin(2 * 5.3)));
    assert.equal(filmShipDrive({...fluctuating, 'fluctuate': 3.5}, 2).bubble, 1);

    // The drive shuts down - its bubble collapses
    assert.deepEqual(filmShipDrive({'ignite': 5, 'shutdown': 1}, 1), {'power': 1, 'bubble': 0.5, 'plume': false});
    assert.deepEqual(filmShipDrive({'ignite': 9, 'shutdown': 5}, 1), {'power': 1, 'bubble': 0, 'plume': false});

    // The drive misfires - it sputters, then dies
    const misfiring = {'ignite': 30, 'cutoff': 12, 'turnover': 8, 'misfire': 0.5};
    assert.equal(filmShipDrive(misfiring, 180.1).plume, true);
    assert.equal(filmShipDrive(misfiring, 180.2).plume, false);
    assert.equal(filmShipDrive({...misfiring, 'misfire': 1.5}, 180.1).plume, false);

    // Until the drive relights, its power falters - its lights and its ring's luminosity drop
    assertNear(filmShipDrive({...misfiring, 'misfire': 1.25}, 1).power, 1 - 0.75 * 0.5);
    assertNear(filmShipDrive({...misfiring, 'misfire': 9}, 1).power, 0.25);
    assert.equal(filmShipDrive({...misfiring, 'misfire': 9, 'reignite': 1}, 1).power, 1);
});


test('filmScene, α Centauri close-up', () => {
    const frame = frameAt(171);
    const scene = filmScene(frame, 0);

    // Under two suns
    assertNear(scene.light, vecNormalize([0.8, 0.3, 0.3]));
    assert.deepEqual(scene.suns.map((sun) => [sun.glow, sun.radius]), [['sunGlow', 0.16 * 0.8], ['starB', 0.16 * 0.4]]);
    assert.deepEqual(scene.labels.map((label) => label.text), ['α Centauri A', 'α Centauri B']);

    // The gas giant fills the sky below - tilted toward the camera, turning, with its tilted rings
    assert.deepEqual(meshNames(scene, 0), ['globe', 'giantRings', 'ship']);
    assert.deepEqual(scene.meshes[0].position, [-500, -1500, -1900]);
    const planetRotation = matMul(matRotX(-1.1), matRotY(11 * 0.02 - 2.28));
    assertNear(scene.meshes[0].matrix, matScale(planetRotation, 2000));
    assertNear(scene.meshes[1].matrix, matScale(matMul(matRotX(0.35), planetRotation), 2000));
    assert.equal(scene.meshes[0].surface, surface('giant'));
    assert.equal(scene.meshes[1].surface, surface('rings'));

    // The ship on its mark, its drive and bubble off
    assertNear(scene.meshes[2].matrix, facingMatrix([Math.cos(0.4), 0, -Math.sin(0.4)]));
    assert.equal(scene.paths.length, 1);
    assert.deepEqual(scene.glows.map((glow) => glow.gradient), ['navRed', 'navGreen']);
});


test('filmScene, α Centauri storm', () => {
    // The gas giant's great storm is in view - facing the camera, and in the frame - while the Pilot remarks on it
    const ixScene = filmModel.scenes.findIndex((scene) => scene.name === 'alpha');
    const line = filmModel.scenes[ixScene].dialogue.find((dialogue) => dialogue.text.includes('storm'));
    const [stormLat, stormLon] = giantStorm;
    for (let lineTime = 0; lineTime <= line.duration; lineTime += 0.5) {
        const frame = frameAt(reel.scenes[ixScene].start + line.at + lineTime);
        assert.equal(frame.set, 'alphaClose');
        const globe = filmScene(frame, 0).meshes.find((mesh) => mesh.surface === surface('giant'));
        const storm = vecAdd(matApply(globe.matrix, spherePoint([0, 0, 0], 1, stormLat, stormLon)), globe.position);
        assert.ok(vecDot(vecSub(storm, globe.position), vecSub(frame.camera.eye, storm)) > 0);
        const [stormX, stormY] = projectPoint(frame.camera, 960, 540, storm);
        assert.ok(stormX > 0 && stormX < 960 && stormY > filmLetterboxTop && stormY < 540 - filmLetterboxTop, `${stormX}, ${stormY}`);
    }
});


test('filmScene, α Centauri wide', () => {
    const frame = frameAt(164);
    const scene = filmScene(frame, 0);

    // The gas giant, its moons in the plane of its rings, and the enlarged ship in orbit
    assert.deepEqual(meshNames(scene, 0), ['globe', 'giantRings', 'globe', 'globe', 'globe', 'ship']);
    assert.deepEqual(scene.meshes[0].position, [0, 0, 0]);
    assertNear(scene.meshes[0].matrix, matScale(matRotY(4 * 0.02), 30));
    assert.deepEqual(scene.meshes.slice(2, 5).map((mesh) => [mesh.surface, mesh.matrix[0]]), [
        [surface('moon'), 1.4], [surface('moon'), 2.2], [surface('moon'), 1.1]
    ]);
    assertNear(scene.meshes[2].position, matApply(matRotX(0.35), [50 * Math.cos(0.4), 0, -50 * Math.sin(0.4)]));
    const {ship} = frame.actors;
    assertNear(scene.meshes[5].matrix, matScale(facingMatrix(ship.facing), 0.15));
    assert.deepEqual(scene.labels.map((label) => label.text), [
        'α Centauri A', 'α Centauri B', 'α Centauri Ab', `${shipName} (enlarged)`
    ]);
    assert.deepEqual(scene.labels[2].point, [0, 31, 0]);
    assertNear(scene.labels[3].point, vecAdd(ship.position, [0, 7 * 0.15, 0]));
});


test('filmScene, the survey', () => {
    // Month 2 - the suns have moved through the sky, and the moons along their orbits
    const scene = filmScene(frameAt(178), 0);
    const sunTurn = matRotY(60 * deg);
    assertNear(scene.light, vecNormalize(matApply(sunTurn, [0.8, 0.3, 0.3])));
    assertNear(scene.suns[1].direction, vecNormalize(matApply(sunTurn, [0.25, 0.3, 0.92])));
    const angle = 2 + 2 * Math.PI * 2 / 2.2;
    assertNear(scene.meshes[3].position, matApply(matRotX(0.35), [68 * Math.cos(angle), 0, -68 * Math.sin(angle)]));
    assertNear(scene.meshes[3].matrix, matScale(matRotY(2), 2.2));

    // The camera passes the moon the probes are down on, with the gas giant beyond
    const moonFrame = frameAt(178);
    const [moonX, moonY] = projectPoint(moonFrame.camera, 960, 540, scene.meshes[3].position);
    assert.ok(moonX > 0 && moonX < 960 && moonY > 0 && moonY < 540, `${moonX}, ${moonY}`);
    assert.ok(vecLength(vecSub(moonFrame.camera.eye, scene.meshes[3].position)) < vecLength(moonFrame.camera.eye));

    // Month 5 - the close set, under the turned suns
    const closeScene = filmScene(frameAt(200), 0);
    assertNear(closeScene.light, vecNormalize(matApply(matRotY(150 * deg), [0.8, 0.3, 0.3])));
    assert.deepEqual(meshNames(closeScene, 0), ['globe', 'giantRings', 'ship']);
});


test('filmScene, end', () => {
    const frame = frameAt(351);
    const scene = filmScene(frame, 0);

    // The stars and the Milky Way, and nothing else
    assert.equal(scene.camera, frame.camera);
    assert.deepEqual(scene.light, [0, 0, -1]);
    assert.equal(scene.stars.length, 300);
    assert.deepEqual(scene.sky, {'surface': surface('sky'), 'opacity': 1});
    assert.deepEqual(scene.meshes, []);
    assert.deepEqual(scene.paths, []);
    assert.deepEqual(scene.glows, []);
    assert.deepEqual(scene.suns, []);
    assert.deepEqual(scene.labels, []);
});


test('filmScene, approaching α Centauri', () => {
    // Under two suns, the gas giant far ahead - a point of light, labeled - and turning, with its tilted rings
    const scene = filmScene(frameAt(121), 0);
    assert.deepEqual(meshNames(scene, 0), ['globe', 'giantRings', 'ship', 'plume']);
    assert.deepEqual(scene.meshes.slice(0, 2).map((mesh) => mesh.surface), [surface('giant'), surface('rings')]);
    const radius = vecLength(matApply(scene.meshes[0].matrix, [1, 0, 0]));
    const planetRotation = matMul(matRotZ(-0.45), matRotY(0.02));
    assertNear(scene.meshes[0].matrix, matScale(planetRotation, radius));
    assertNear(scene.meshes[1].matrix, matScale(matMul(matRotX(0.35), planetRotation), radius));
    assert.deepEqual(scene.suns.map((sun) => sun.glow), ['sunGlow', 'starB']);
    assert.deepEqual(scene.stars.slice(300).map((star) => [star.radius, star.color]), [[2.2, [255, 234, 200, 1]]]);
    assert.deepEqual(scene.labels.map((label) => label.text), ['α Centauri A', 'α Centauri B', 'α Centauri Ab']);

    // The drive shuts down, and the ship turns about to face the gas giant - the thrusters' puffs start the turn, and
    // stop it
    assert.deepEqual(frameAt(136.5).actors.ship.beats, {'ignite': 16.5, 'shutdown': 12.5, 'about': 0.5});
    const startScene = filmScene(frameAt(136.5), 0);
    assert.deepEqual(meshNames(startScene, 0), ['globe', 'giantRings', 'ship']);
    assertNear(startScene.meshes[2].matrix, matMul(facingMatrix([-1, 0, 0]), matRotY(Math.PI * smoothstep(0, 10, 0.5))));
    assert.deepEqual(startScene.glows.map((glow) => glow.gradient), ['navRed', 'navGreen', 'thruster', 'thruster']);
    assert.deepEqual(filmScene(frameAt(141), 0).glows.map((glow) => glow.gradient), ['navRed', 'navGreen']);
    assert.equal(filmScene(frameAt(145.5), 0).glows.length, 4);
    const turnedScene = filmScene(frameAt(147), 0);
    assertNear(matApply(turnedScene.meshes[2].matrix, [1, 0, 0]), [1, 0, 0]);
    assert.equal(turnedScene.glows.length, 2);

    // Nearing the gas giant - it's no longer a point of light
    const nearScene = filmScene(frameAt(159), 0);
    assert.equal(nearScene.stars.length, 300);
    assert.deepEqual(nearScene.labels.map((label) => label.text), ['α Centauri A', 'α Centauri B']);
});


test('filmScene, approaching Earth', () => {
    // The Earth and the Moon far ahead - points of light, the Earth's labeled - with the Sun behind the ship
    const frame = frameAt(269);
    const scene = filmScene(frame, 0);
    assert.deepEqual(meshNames(scene, 0), ['earth', 'globe', 'ship', 'plume']);
    assert.equal(scene.meshes[1].surface, surface('moon'));
    assert.deepEqual(scene.suns.map((sun) => sun.glow), ['sunGlow']);
    assert.deepEqual(
        scene.stars.slice(300).map((star) => [star.radius, star.color]), [[2.2, [176, 210, 255, 1]], [2.2, [224, 220, 212, 0.75]]]
    );
    assert.deepEqual(scene.labels.map((label) => [label.text, label.point]), [['Earth', scene.meshes[0].position]]);

    // The bodies are to scale, drawn nearer and smaller - within the far plane, in depth order, and their size as seen
    // from the eye - and their points of light are where they are
    const earthRadius = earthRadiusKm * 100;
    const distance = 12000 * earthRadius * (600 / 12000) ** (1 / 16);
    const {eye} = frame.camera;
    const toEarth = vecSub([distance, -2.5 * earthRadius, 0], eye);
    const toMoon = vecSub([distance - 33 * earthRadius, -1.25 * 1737 * 100, 0], eye);
    const earthDrawn = vecLength(vecSub(scene.meshes[0].position, eye));
    const moonDrawn = vecLength(vecSub(scene.meshes[1].position, eye));
    assert.ok(moonDrawn < earthDrawn && earthDrawn < 20000);
    assertNear(vecNormalize(vecSub(scene.meshes[1].position, eye)), vecNormalize(toMoon));
    assertNear(scene.meshes[1].matrix[0] / moonDrawn, 1737 * 100 / vecLength(toMoon));
    assertNear(scene.stars[300].direction, vecNormalize(toEarth));
    assertNear(scene.stars[301].direction, vecNormalize(toMoon));

    // Nearing the Earth - it's no longer a point of light
    const nearScene = filmScene(frameAt(323), 0);
    assert.deepEqual(meshNames(nearScene, 0), ['earth', 'globe', 'ship']);
    assert.equal(nearScene.stars.length, 300);
    assert.deepEqual(nearScene.labels, []);
});


test('filmScene, over the Moon', () => {
    // The Moon below, and the Earth rising over its limb - neither a point of light
    const frame = frameAt(304);
    const scene = filmScene(frame, 0);
    assert.equal(frame.set, 'earthApproach');
    assert.deepEqual(meshNames(scene, 0), ['earth', 'globe', 'ship']);
    assert.equal(scene.meshes[1].surface, surface('moon'));
    assert.equal(scene.stars.length, 300);
    assert.deepEqual(scene.labels, []);

    // The Earth rises - it's beyond the Moon, and above its limb as the camera sees it
    const {eye} = frame.camera;
    const [earth, moon] = scene.meshes;
    const toEarth = vecNormalize(vecSub(earth.position, eye));
    const toMoon = vecNormalize(vecSub(moon.position, eye));
    assert.ok(vecLength(vecSub(moon.position, eye)) < vecLength(vecSub(earth.position, eye)));
    assert.ok(toEarth[1] > toMoon[1]);
});


test('filmScene, over the Moon, continuous', () => {
    // The Moon grows steadily through the cut to the flyby - its apparent size is nearly the same on both sides
    const apparent = (time) => {
        const frame = frameAt(time);
        const [, moon] = filmScene(frame, 0).meshes;
        return vecLength(matApply(moon.matrix, [1, 0, 0])) / vecLength(vecSub(moon.position, frame.camera.eye));
    };
    const [, , cut] = reel.scenes[8].shotStarts;
    const ratio = apparent(cut) / apparent(cut - 0.01);
    assert.ok(ratio > 0.9 && ratio < 1.1, `${ratio}`);
});


test('filmTelemetry', () => {
    // The countdown clock
    assert.equal(filmTelemetry(frameAt(54)), 'T-00:00:22');
    assert.equal(filmTelemetry(frameAt(74)), 'T-00:00:02');
    assert.equal(filmTelemetry(frameAt(75.5)), 'T-00:00:01');

    // The voyages' relativity - the ship coasts at the midpoint
    assert.equal(filmTelemetry(frameAt(76)), 'v 0.000 c · γ 1.00 · ship 0.00 yr · Earth 0.00 yr');
    assert.equal(filmTelemetry(frameAt(94)), 'v 0.952 c · γ 3.26 · ship 1.79 yr · Earth 3.00 yr');
    assert.equal(filmTelemetry(frameAt(100)), 'v 0.952 c · γ 3.26 · ship 1.79 yr · Earth 3.00 yr');
    assert.equal(filmTelemetry(frameAt(110)), 'v 0.824 c · γ 1.77 · ship 2.45 yr · Earth 4.59 yr');

    // The months in orbit - each of the survey's shots is a month
    assert.equal(filmTelemetry(frameAt(160)), 'Month 1 of 6 in orbit');
    assert.equal(filmTelemetry(frameAt(176)), 'Month 2 of 6 in orbit');
    assert.equal(filmTelemetry(frameAt(190)), 'Month 4 of 6 in orbit');
    assert.equal(filmTelemetry(frameAt(200)), 'Month 5 of 6 in orbit');
    assert.equal(filmTelemetry(frameAt(215)), 'Month 6 of 6 in orbit');

    // The approaches' range to their destination - from the orbit of Mars to the Earth's doorstep
    assert.equal(filmTelemetry(frameAt(120)), 'Range to α Centauri Ab 174,000,007 km');
    assert.equal(filmTelemetry(frameAt(159.9)), 'Range to α Centauri Ab 182,864 km');
    assert.equal(filmTelemetry(frameAt(268)), 'Range to Earth 76,452,002 km');
    assert.equal(filmTelemetry(frameAt(323.9)), 'Range to Earth 22,662 km');

    // No telemetry
    assert.equal(filmTelemetry(frameAt(0)), '');
    assert.equal(filmTelemetry(frameAt(20)), '');
    assert.equal(filmTelemetry(frameAt(328)), '');
    assert.equal(filmTelemetry(frameAt(351)), '');
});


test('filmLetterboxTop', () => {
    assert.equal(filmLetterboxTop, 44);
});


// Draw the film's heads-up display - the text it draws
function drawHud(time, width, status) {
    const ctx = mockContext2D();
    filmHud(ctx, frameAt(time), width, status);
    return ctx;
}


test('filmHud', () => {
    const ctx = drawHud(100, 1000, 'Playing');

    // The scene and status in the top bar, and the telemetry between them
    assert.deepEqual(ctx.fills, [
        ['4 / 11 · Outbound', accentColor, `bold 13px ${fontFamily}`, 'start'],
        ['Playing', textDim, `12px ${fontFamily}`, 'end'],
        [filmTelemetry(frameAt(100)), textColor, `bold 13px ${fontFamily}`, 'center']
    ]);
    assert.deepEqual(ctx.calls.filter((call) => call[0] === 'fillText').map((call) => call.slice(2)), [[18, 28], [982, 28], [500, 28]]);
});


test('filmHud, narrow', () => {
    // There's no room for the telemetry
    const ctx = drawHud(100, 700, 'Paused');
    assert.deepEqual(ctx.fills.map((fill) => fill[0]), ['4 / 11 · Outbound', 'Paused']);
});


test('filmHud, no telemetry', () => {
    // The title has no telemetry
    const ctx = drawHud(0, 1000, 'Playing');
    assert.deepEqual(ctx.fills.map((fill) => fill[0]), ['1 / 11 · Title', 'Playing']);
});


test('filmChapterTime', () => {
    // Previous goes to the start of the scene
    assert.equal(filmChapterTime(100, -1), 76);
    assert.equal(filmChapterTime(78, -1), 76);

    // Near the start of a scene, previous goes to the previous scene - but not before the first
    assert.equal(filmChapterTime(77, -1), 54);
    assert.equal(filmChapterTime(76, -1), 54);
    assert.equal(filmChapterTime(1, -1), 0);

    // Next goes to the next scene, or to the end
    assert.equal(filmChapterTime(0, 1), 16);
    assert.equal(filmChapterTime(100, 1), 120);
    assert.equal(filmChapterTime(230, 1), 268);
    assert.equal(filmChapterTime(360, 1), 380);
});
