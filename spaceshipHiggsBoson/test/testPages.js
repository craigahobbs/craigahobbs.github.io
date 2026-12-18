// Licensed under the MIT License
// https://github.com/craigahobbs/craigahobbs.github.io/blob/main/LICENSE

import {Stills, aboutMarkdown, aboutPage, castPage, storyboardPage} from '../lib/pages.js';
import {sceneAddLabel, sceneNew} from '../lib/scene.js';
import {strict as assert} from 'node:assert';
import {reel} from '../lib/film.js';
import {renderElements} from '../lib/elements.js';
import {shipLabels} from '../lib/models.js';
import test from 'node:test';
import {windowNew} from './mocks.js';


// The camera of the scene stills - ten units behind the origin, looking at it
const camera = {'eye': [0, 0, -10], 'target': [0, 0, 0], 'lens': 1};


// Render a page's element model in a window's document
function pageRender(window, elements) {
    const page = window.document.createElement('div');
    renderElements(page, elements);
    return page;
}


// The texts of elements' child nodes, after the first (a panel's notes)
function panelNotes(panel) {
    return [...panel.childNodes].slice(1).map((node) => node.textContent);
}


// The calls of a mock WebGL context of a name
function callsNamed(gl, name) {
    return gl.calls.filter(([callName]) => callName === name);
}


test('Stills', () => {
    const window = windowNew();
    const contextArgs = [];
    const getContextMock = window.HTMLCanvasElement.prototype.getContext;
    window.HTMLCanvasElement.prototype.getContext = function getContext(...args) {
        contextArgs.push(args);
        return getContextMock.apply(this, args);
    };

    // The stills' renderer draws on its own canvas, whose drawing buffer is kept for copying
    const stills = new Stills(window);
    assert.equal(stills.window, window);
    assert.equal(stills.canvas.ownerDocument, window.document);
    assert.deepEqual(contextArgs, [['webgl', {'preserveDrawingBuffer': true}]]);
    assert.equal(stills.renderer.gl, stills.canvas.getContext('webgl'));
});


test('Stills.still', () => {
    const window = windowNew();
    window.devicePixelRatio = 2;
    const stills = new Stills(window);
    const {gl} = stills.renderer;
    gl.calls.length = 0;
    const scene = sceneNew(camera, [0, 0, -1]);
    sceneAddLabel(scene, [0, 0, 0], 'Ship');
    const canvas = stills.still(scene, 320, 180, (ctx) => ctx.fillRect(1, 2, 3, 4));

    // The scene is drawn at the device's pixel ratio, with the space background and without label sprites
    assert.equal(stills.canvas.width, 640);
    assert.equal(stills.canvas.height, 360);
    assert.deepEqual(callsNamed(gl, 'viewport'), [['viewport', 0, 0, 640, 360]]);
    assert.equal(callsNamed(gl, 'drawArrays').length, 2);
    assert.deepEqual(callsNamed(gl, 'uniform1f').filter(([, location]) => location.uniform === 'uPixelScale'), [
        ['uniform1f', {'uniform': 'uPixelScale'}, 2]
    ]);
    assert.equal(stills.renderer.imageTextures.size, 0);

    // The still is a copy of it, with its labels and the overlay drawn over it
    assert.equal(canvas.ownerDocument, window.document);
    assert.notEqual(canvas, stills.canvas);
    assert.equal(canvas.width, 640);
    assert.equal(canvas.height, 360);
    assert.equal(canvas.style.width, '320px');
    assert.equal(canvas.style.height, '180px');
    assert.equal(canvas.style.display, 'block');
    assert.deepEqual(canvas.getContext('2d').calls, [
        ['drawImage', stills.canvas, 0, 0],
        ['scale', 2, 2],
        ['beginPath'], ['moveTo', 160, 90], ['lineTo', 170, 80], ['stroke'], ['fillText', 'Ship', 173, 77],
        ['fillRect', 1, 2, 3, 4]
    ]);
});


test('Stills.still, no overlay', () => {
    const window = windowNew();
    window.devicePixelRatio = 1.5;
    const stills = new Stills(window);
    const canvas = stills.still(sceneNew(camera, [0, 0, -1]), 333, 187.5);

    // The pixel size is rounded
    assert.equal(canvas.width, 500);
    assert.equal(canvas.height, 281);
    assert.equal(canvas.style.width, '333px');
    assert.equal(canvas.style.height, '187.5px');
    assert.deepEqual(canvas.getContext('2d').calls, [['drawImage', stills.canvas, 0, 0], ['scale', 1.5, 1.5]]);
});


test('Stills.film', () => {
    const window = windowNew();
    const stills = new Stills(window);
    const {gl} = stills.renderer;

    // The film's title - its titles are drawn, but not its captions
    const canvas = stills.film(4, 640, 360);
    assert.equal(canvas.width, 640);
    assert.equal(canvas.height, 360);
    assert.deepEqual(callsNamed(gl, 'viewport'), [['viewport', 0, 0, 640, 360]]);
    assert.deepEqual(
        canvas.getContext('2d').fills.map(([text]) => text),
        ['SPACESHIP HIGGS-BOSON', 'THE VOYAGE OF THE ISV SCALAR DAWN', 'A theoretical mission to α Centauri']
    );

    // The film's fade in - the fade (and the caption) aren't drawn
    const canvasFade = stills.film(1, 640, 360);
    assert.deepEqual(canvasFade.getContext('2d').calls, [['drawImage', stills.canvas, 0, 0], ['scale', 1, 1]]);
});


test('storyboardPage', () => {
    const window = windowNew();
    const stills = new Stills(window);
    const plays = [];
    const page = pageRender(window, storyboardPage(stills, 1000, (time) => plays.push(time)));
    assert.equal(
        page.querySelector('p').textContent,
        'The film, shot by shot - 38 shots in 11 scenes, 6:20. Click a still to play the film from its shot.'
    );

    // Each scene's heading and its row of shots
    assert.deepEqual([...page.querySelectorAll('h2')].map((heading) => heading.textContent), [
        '1. Title (0:00)',
        '2. Construction (0:16)',
        '3. Countdown (0:54)',
        '4. Outbound (1:16)',
        '5. Arrival (2:00)',
        '6. α Centauri (2:40)',
        '7. The Survey (2:56)',
        '8. Homeward (3:36)',
        '9. Earthrise (4:28)',
        '10. Home (5:24)',
        '11. The End (5:48)'
    ]);
    assert.deepEqual([...page.querySelectorAll('.panels')].map((row) => row.children.length), [1, 5, 4, 5, 3, 2, 4, 6, 4, 3, 1]);

    // Each shot's still - at the middle of the shot
    const panels = [...page.querySelectorAll('.panel')];
    assert.equal(panels.length, 38);
    assert.equal(callsNamed(stills.renderer.gl, 'viewport').length, 38);
    for (const panel of panels) {
        assert.equal(panel.getAttribute('style'), 'width: 320px;');
        const still = panel.querySelector('.picture > .still');
        assert.equal(still.getAttribute('title'), 'Play the film from this shot');
        const canvas = still.querySelector('canvas');
        assert.equal(canvas.style.width, '320px');
        assert.equal(canvas.style.height, '180px');
    }

    // Each shot's production notes
    assert.deepEqual(panelNotes(panels[0]), [
        'Shot 1.1 · 0:00 · 16 s',
        'Establishing shot · Earth orbit, close, sunrise',
        'Dolly, ease in and out, fade in 2 s',
        'NARRATOR: Every human who has ever lived has lived under one sun.',
        'NARRATOR: This is the story of the ship that changed that.',
        'Music: title'
    ]);
    assert.deepEqual(panelNotes(panels[1]), [
        'Shot 2.1 · 0:16 · 8 s',
        'Medium shot · Earth orbit, close, day',
        'Dolly, ease in and out, fade in 0.5 s',
        'Action: assemble (ship)',
        "NARRATOR: Humanity's first starship takes shape in Earth orbit.",
        'TUG: Spine is in position.',
        'Sound: thruster, dock, thruster',
        'Music: construction'
    ]);
    assert.deepEqual(panelNotes(panels[10]), [
        'Shot 4.1 · 1:16 · 7 s',
        'Over-the-shoulder shot · Interstellar space',
        'Dolly, ease in and out',
        'Action: ignite (ship)',
        'LAUNCH (exclaim): Ignition! Scalar Dawn is underway.',
        'CAPCOM: Bubble stable. Mass at 0.1 percent.',
        'Sound: ignition, drive, field',
        'Music: outbound'
    ]);
    assert.deepEqual(panelNotes(panels[20]), [
        'Shot 7.1 · 2:56 · 10 s',
        'Wide shot · α Centauri Ab, wide, month2',
        'Dolly, ease in and out, fade in 1 s, fade out 0.8 s',
        'SCIENCE: Month two. Probes are down on three moons.',
        'Music: survey'
    ]);
    assert.deepEqual(panelNotes(panels[32]), [
        'Shot 9.3 · 4:56 · 14 s',
        'Wide shot · Approaching Earth',
        'Dolly, ease in and out, lens 2x, fade in 0.5 s',
        'PILOT (soft): Earthrise.',
        'CAPCOM (happy): Scalar Dawn, we have you again.',
        'Sound: static, static, quindar'
    ]);
    assert.deepEqual(panelNotes(panels[36]), [
        'Shot 10.3 · 5:40 · 8 s',
        'Wide shot · Earth orbit, close, sunrise',
        'Dolly, ease in and out, fade in 0.5 s, fade out 1.5 s',
        'NARRATOR: For all of human history, we lived under one sun.',
        'NARRATOR: Now, a few of us have seen two.'
    ]);
    assert.deepEqual(panelNotes(panels[37]), ['Shot 11.1 · 5:48 · 32 s', 'Wide shot · The stars', 'Orbit, linear', 'Music: end']);

    // A line of dialogue - its speaker (and emotion) in bold, and its text in italics
    assert.equal(
        panels[10].querySelector('i').parentElement.innerHTML,
        '<b>LAUNCH (exclaim): </b><i>Ignition! Scalar Dawn is underway.</i>'
    );

    // Click a still to play the film from its shot
    panels[1].querySelector('.still').click();
    panels[37].querySelector('.still').click();
    assert.deepEqual(plays, [16, 348]);
});


test('storyboardPage, narrow', () => {
    const window = windowNew();
    const page = pageRender(window, storyboardPage(new Stills(window), 200, () => null));
    const panel = page.querySelector('.panel');
    assert.equal(panel.getAttribute('style'), 'width: 200px;');
    assert.equal(panel.querySelector('canvas').style.width, '200px');
    assert.equal(panel.querySelector('canvas').style.height, '113px');
});


test('storyboardPage, lens', () => {
    // The film's shots are filmed at the normal lens - zoom the last shot's
    const shotCamera = reel.film.scenes[10].shots[0].camera;
    shotCamera.lens = 2;
    try {
        const window = windowNew();
        const page = pageRender(window, storyboardPage(new Stills(window), 1000, () => null));
        const panels = [...page.querySelectorAll('.panel')];
        assert.deepEqual(
            panelNotes(panels[37]), ['Shot 11.1 · 5:48 · 32 s', 'Wide shot · The stars', 'Orbit, linear, lens 2x', 'Music: end']
        );
        assert.equal(panelNotes(panels[36])[2], 'Dolly, ease in and out, fade in 0.5 s, fade out 1.5 s');
    } finally {
        delete shotCamera.lens;
    }
});


test('castPage', () => {
    const window = windowNew();
    const stills = new Stills(window);
    const page = pageRender(window, castPage(stills, 1000));
    assert.equal(page.querySelector('p').textContent, 'The cast of Spaceship Higgs-Boson, in order of appearance.');
    assert.deepEqual([...page.querySelectorAll('h2')].map((heading) => heading.textContent), ['Starring', 'Voices', 'Locations']);
    const [starring, locations] = page.querySelectorAll('.panels');

    // The starring actors - each with a portrait
    assert.equal(starring.children.length, 1);
    assert.deepEqual(panelNotes(starring.children[0]), [
        'ISV Scalar Dawn',
        "As herself - humanity's first starship",
        'Scenes: Construction, Countdown, Outbound, Arrival, α Centauri, The Survey, Homeward, Earthrise, Home',
        'Beats: assemble, power, bubble, ignite, cutoff, turnover, fluctuate, reignite, shutdown, about, misfire'
    ]);

    // The voices
    const rows = [...page.querySelectorAll('table tr')].map((row) => [...row.children].map((cell) => cell.textContent));
    assert.deepEqual(rows, [
        ['Voice', 'Role', 'Voice actor', 'Lines', 'Scenes'],
        ['Narrator', 'The narrator', 'John', '8', 'Title, Construction, Home'],
        ['Tug', 'Tug pilot, Earth orbit', 'Michael', '2', 'Construction'],
        ['Engineer', 'Construction engineer, Earth orbit', 'Robert', '3', 'Construction'],
        [
            'Commander', 'Mission commander, ISV Scalar Dawn', 'Helen', '16',
            'Construction, Countdown, Outbound, Arrival, α Centauri, The Survey, Homeward, Earthrise, Home'
        ],
        ['Flight', 'Flight director, Mission Control', 'James', '6', 'Countdown, Outbound, Homeward'],
        ['Collider', 'Higgs factory ring controller, Mission Control', 'Kate', '3', 'Countdown, Homeward'],
        ['FIDO', 'Flight dynamics officer, Mission Control', 'David', '8', 'Countdown, Outbound, Homeward, Earthrise'],
        ['Field', 'Field modulator officer, Mission Control', 'Thomas', '5', 'Countdown, Outbound, Earthrise'],
        ['Surgeon', 'Flight surgeon, Mission Control', 'Grace', '3', 'Countdown, Outbound, Homeward'],
        ['Launch', 'Launch control, Mission Control', 'Michael', '6', 'Countdown, Outbound'],
        ['CAPCOM', 'Capsule communicator, Mission Control', 'Sarah', '7', 'Outbound, α Centauri, Homeward, Earthrise, Home'],
        ['Pilot', 'Pilot, ISV Scalar Dawn', 'Mary', '15', 'Outbound, Arrival, α Centauri, The Survey, Homeward, Earthrise'],
        ['Science', 'Science officer, ISV Scalar Dawn', 'Amy', '5', 'Arrival, The Survey, Earthrise']
    ]);

    // The locations - each set, and the scenes filmed on it
    assert.deepEqual([...locations.children].map(panelNotes), [
        ['Earth orbit, close', 'Scenes: Title, Construction, Countdown, Home'],
        ['Earth orbit, wide', 'Scenes: Construction, Home'],
        ['Interstellar space', 'Scenes: Outbound, Homeward'],
        ['Approaching α Centauri Ab', 'Scenes: Arrival'],
        ['α Centauri Ab, wide', 'Scenes: α Centauri, The Survey'],
        ['α Centauri Ab, close', 'Scenes: α Centauri, The Survey'],
        ['Approaching Earth', 'Scenes: Earthrise'],
        ['The stars', 'Scenes: The End']
    ]);

    // The portrait and the location stills
    const canvases = [...page.querySelectorAll('.panel > .picture > canvas')];
    assert.equal(canvases.length, 9);
    for (const canvas of canvases) {
        assert.equal(canvas.style.width, '320px');
        assert.equal(canvas.style.height, '180px');
    }
    assert.equal(callsNamed(stills.renderer.gl, 'viewport').length, 9);
});


test('castPage, narrow', () => {
    const window = windowNew();
    const page = pageRender(window, castPage(new Stills(window), 200));
    for (const panel of page.querySelectorAll('.panel')) {
        assert.equal(panel.getAttribute('style'), 'width: 200px;');
        assert.equal(panel.querySelector('canvas').style.width, '200px');
        assert.equal(panel.querySelector('canvas').style.height, '113px');
    }
});


test('aboutPage', () => {
    const window = windowNew();
    const stills = new Stills(window);
    const page = pageRender(window, aboutPage(stills, 1200));

    // The ship's picture, with its components labeled
    const [canvas] = page.children;
    assert.equal(canvas.tagName, 'CANVAS');
    assert.equal(canvas.style.width, '960px');
    assert.equal(canvas.style.height, '400px');
    assert.deepEqual(callsNamed(stills.renderer.gl, 'viewport'), [['viewport', 0, 0, 960, 400]]);
    assert.deepEqual(canvas.getContext('2d').fills.map(([text]) => text), shipLabels.map(({text}) => text));

    // The ship's design, physics, and mission
    assert.deepEqual(
        [...page.querySelectorAll('h2')].map((heading) => heading.textContent),
        ['The ISV Scalar Dawn', 'The Drive', 'How the Drive Works', 'The Mission', 'Why It Matters']
    );
    assert.equal(page.querySelectorAll('h3').length, 4);
    assert.equal(page.querySelectorAll('table').length, 3);
});


test('aboutPage, narrow', () => {
    const window = windowNew();
    const page = pageRender(window, aboutPage(new Stills(window), 600));
    const [canvas] = page.children;
    assert.equal(canvas.style.width, '600px');
    assert.equal(canvas.style.height, '400px');
});


test('aboutMarkdown', () => {
    const lines = aboutMarkdown();
    assert.deepEqual(lines.filter((line) => line.startsWith('#')), [
        '## The ISV Scalar Dawn',
        '## The Drive',
        '## How the Drive Works',
        '### 1. Making Higgs bosons',
        '### 2. Shedding inertia',
        '### 3. Thrust from decay',
        '### 4. Relativistic flight',
        '## The Mission',
        '## Why It Matters'
    ]);

    // The drive's and the mission's parameters
    const tableRows = lines.filter((line) => line.startsWith('| ') && !line.startsWith('| ---'));
    assert.deepEqual(tableRows.slice(8), [
        '| Drive parameter | Value |',
        '| Rest mass | 2000 t |',
        '| Inertial mass inside the bubble | 2.0 t |',
        '| Acceleration | 1 g (Earth-normal gravity for the crew) |',
        '| Thrust | 19.6 kN |',
        '| Exhaust beam power | 5.88 TW |',
        '| Higgs bosons decayed per second | 2.93 × 10²⁰ |',
        '| Propellant mass-energy per leg, with the Higgs drive | 78.7 t |',
        '| Propellant mass-energy per leg, without it | 78740 t |',
        '| Mission parameter | Value |',
        '| Ship time, each way | 3.58 years |',
        '| Earth time, each way | 6.00 years |',
        '| Peak velocity | 0.9517 c |',
        '| Peak Lorentz factor | 3.256 |',
        '| Time in orbit at α Centauri | 6 months |',
        '| Round trip, Earth time | 12.5 years |',
        '| Round trip, crew time | 7.7 years |'
    ]);
    assert.equal(tableRows[0], '| Component | Function |');
    assert.equal(
        tableRows[4],
        "| Mass-suppression bubble | An ellipsoidal region of depressed Higgs vacuum that reduces the ship's inertial mass to 0.1% |"
    );

    // The text's computed values
    const text = lines.join('\n');
    assert.ok(text.includes('built in a 400 km Earth orbit (7.67 km/s, one orbit every 92.4 minutes)'));
    assert.ok(text.includes('by a factor of 1000 cuts the thrust'));
    assert.ok(text.includes('the output of about 2.93 × 10¹⁴ entire Higgs factory runs'));
    assert.ok(text.includes('F = (0.001 m₀)·a.'));
    assert.ok(text.includes('so 5.88 TW of beam power yields 19.6 kN of thrust.'));
    assert.ok(text.includes('each leg takes 3.58 years on the ship and 6.00 years on Earth'));
    assert.ok(text.includes('is 7.08 × 10²¹ joules, about 11 years of all the energy humanity uses today'));
    assert.ok(text.includes('the midpoint of the 4.37-light-year voyage'));
    assert.ok(text.includes('The crew returns 4.8 years younger'));
    assert.ok(text.includes('Messages from the crew take 4.37 years to arrive.'));
});
