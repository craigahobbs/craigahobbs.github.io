// Licensed under the MIT License
// https://github.com/craigahobbs/craigahobbs.github.io/blob/main/LICENSE

import {
    albumCues, barShots, billing, cornbreadAbout, cornbreadAboutMarkdown, cornbreadCredits, cornbreadTelemetry, cornbreadVariables, film,
    filmStill, movie, reel, roles
} from '../movie.js';
import {cinemaCast, cinemaFrame} from '../../../lib/cinema.js';
import {cornbreadScene, cornbreadSetNames, rhythms} from '../sets.js';
import {Stills} from '../../../lib/pages.js';
import {strict as assert} from 'node:assert';
import {movieErrors} from '../../../lib/movie.js';
import {renderElements} from '../../../lib/elements.js';
import {score} from '../score.js';
import test from 'node:test';
import {windowNew} from '../../../test/mocks.js';


test('movie', () => {
    assert.deepEqual(movie, {
        'name': 'cornbread',
        reel,
        score,
        'sceneFn': cornbreadScene,
        'setNames': cornbreadSetNames,
        billing,
        roles,
        'variablesFn': cornbreadVariables,
        'telemetryFn': cornbreadTelemetry,
        'aboutFn': cornbreadAbout,
        'viewer': null
    });
    assert.deepEqual(movieErrors(movie), []);
});


test('film', () => {
    // The lead-in, the album's songs, in order, and the lead-out
    assert.deepEqual(film.scenes.map((scene) => scene.name), ['incoming', ...albumCues, 'fanfare']);
    assert.equal(reel.film.title, 'Cornbread');

    // Each shot is cut on its music's bars
    film.scenes.forEach((scene) => {
        const {barSeconds} = rhythms[scene.name];
        let start = 0;
        for (const shot of scene.shots) {
            const bars = start / barSeconds;
            assert.equal(Math.abs(bars - Math.round(bars)) < 1e-9, true);
            start += shot.duration;
        }
    });

    // The songs' lower thirds
    assert.deepEqual(film.scenes.slice(1, 5).map((scene) => scene.titles[0].text.split('\n')), [
        ['Transmission from Space Patrol', 'Plunk Originals', 'Cornbread: An Outer Space Odyssey · Track 1'],
        ['Cranberry Jam Nebula', 'Plunk Originals', 'Cornbread: An Outer Space Odyssey · Track 2'],
        ['Gravy Guzzler Overdrive', 'Plunk Originals', 'Cornbread: An Outer Space Odyssey · Track 3'],
        ['Cornbread at the Dinner Table', 'Plunk Originals', 'Cornbread: An Outer Space Odyssey · Track 4']
    ]);
});


test('barShots', () => {
    // Each shot's length in bars, and a camera of its start and end times
    const plan = [
        {'bars': 2, 'framing': 'wide', 'set': 'feast', 'camera': {'move': 'static'}},
        {'bars': 1, 'framing': 'wide', 'set': 'feast', 'camera': (start, end) => ({'move': 'orbit', 'angle': start, 'angleEnd': end})}
    ];
    assert.deepEqual(barShots('fanfare', 0, plan), [
        {'duration': 6, 'framing': 'wide', 'set': 'feast', 'camera': {'move': 'static'}},
        {'duration': 3, 'framing': 'wide', 'set': 'feast', 'camera': {'move': 'orbit', 'angle': 6, 'angleEnd': 9}}
    ]);

    // The last shot holds on, while the cue's last chord rings out
    assert.deepEqual(barShots('fanfare', 2.5, plan), [
        {'duration': 6, 'framing': 'wide', 'set': 'feast', 'camera': {'move': 'static'}},
        {'duration': 5.5, 'framing': 'wide', 'set': 'feast', 'camera': {'move': 'orbit', 'angle': 6, 'angleEnd': 11.5}}
    ]);
});


test('billing', () => {
    // Each actor is billed, with a portrait - a still of the film
    const cast = cinemaCast(reel);
    assert.deepEqual(cast.actors.map((actor) => actor.name).sort(), Object.keys(billing).sort());
    for (const {portraitFn} of Object.values(billing)) {
        const scene = portraitFn();
        assert.equal(scene.meshes.length > 0, true);
    }
    assert.deepEqual(roles, {'Space Patrol': 'The Space Patrol, by radio'});
});


test('filmStill', () => {
    // The film's scene at a time, through another camera
    const scene = filmStill('cornbread', 60, {'move': 'static', 'eye': [1, 2, 3], 'target': [0, 0, 0]});
    assert.deepEqual(scene.camera, {'eye': [1, 2, 3], 'target': [0, 0, 0], 'lens': 1});
});


test('cornbreadCredits', () => {
    const lines = cornbreadCredits().split('\n');
    assert.deepEqual(lines.slice(0, 7), [
        'Starring',
        "The Space Patrol's flagship | Space Patrol One",
        'Six hungry crews | The Space Cadets',
        'As itself - bottomless | The Gravy Boat',
        'Set for six | The Dinner Table',
        'As itself - piping hot | The Cornbread',
        ''
    ]);
    assert.deepEqual(lines.slice(7, 16), [
        'Voice',
        'Space Patrol | James',
        '',
        'Music',
        'Cornbread: An Outer Space Odyssey | Plunk Originals',
        '1. Transmission from Space Patrol | Synthwave',
        '2. Cranberry Jam Nebula | Psychedelic Rock',
        '3. Gravy Guzzler Overdrive | Hard Rock',
        '4. Cornbread at the Dinner Table | Soft Rock'
    ]);
    assert.equal(lines.at(-1), 'Cornbread - Cornbread: An Outer Space Odyssey');
    assert.deepEqual(cornbreadVariables(), {'credits': cornbreadCredits()});
});


test('cornbreadTelemetry', () => {
    const telemetry = (time) => cornbreadTelemetry(cinemaFrame(reel, time, cornbreadVariables));
    assert.equal(telemetry(0), 'Synthwave · 108 bpm · Stars');
    assert.equal(telemetry(40), 'Synthwave · 108 bpm · Intro');
    assert.equal(telemetry(reel.scenes[2].start + 130), 'Psychedelic Rock · 76 bpm · Jam');
    assert.equal(telemetry(reel.duration), 'Soft Rock · 80 bpm · Home');
});


test('cornbreadAbout', () => {
    const window = windowNew();
    const stills = new Stills(window, movie);
    const page = window.document.createElement('div');
    renderElements(page, cornbreadAbout(stills, 1200));

    // A still of the feast, and the album's story
    const [canvas] = page.children;
    assert.equal(canvas.tagName, 'CANVAS');
    assert.equal(canvas.style.width, '960px');
    assert.equal(canvas.style.height, '400px');
    assert.deepEqual([...page.querySelectorAll('h2')].map((heading) => heading.textContent), ['Cornbread: An Outer Space Odyssey']);
    const rows = [...page.querySelectorAll('table tr')].map((row) => [...row.children].map((cell) => cell.textContent));
    assert.deepEqual(rows, [
        ['Track', 'Song', 'Genre', 'BPM', 'Length'],
        ['1', 'Transmission from Space Patrol', 'Synthwave', '108', '3:20'],
        ['2', 'Cranberry Jam Nebula', 'Psychedelic Rock', '76', '3:54'],
        ['3', 'Gravy Guzzler Overdrive', 'Hard Rock', '126', '3:07'],
        ['4', 'Cornbread at the Dinner Table', 'Soft Rock', '80', '3:42']
    ]);
});


test('cornbreadAboutMarkdown', () => {
    const markdown = cornbreadAboutMarkdown();
    assert.equal(markdown.startsWith('## Cornbread: An Outer Space Odyssey\n'), true);
    assert.equal(markdown.includes('| 2 | Cranberry Jam Nebula | Psychedelic Rock | 76 | 3:54 |'), true);
});
