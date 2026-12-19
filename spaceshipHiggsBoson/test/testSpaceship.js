// Licensed under the MIT License
// https://github.com/craigahobbs/craigahobbs.github.io/blob/main/LICENSE

import {aboutMarkdown, aboutPage, spaceshipMovie, viewerHud} from '../lib/spaceship.js';
import {filmBilling, filmScene, filmSetNames, filmTelemetry, filmVariables, filmVoices, reel} from '../lib/film.js';
import {mockContext2D, windowNew} from './mocks.js';
import {shipLabels, viewerScene} from '../lib/models.js';
import {Stills} from '../lib/pages.js';
import {strict as assert} from 'node:assert';
import {movieErrors} from '../lib/movie.js';
import {renderElements} from '../lib/elements.js';
import {score} from '../lib/score.js';
import {shipName} from '../lib/physics.js';
import test from 'node:test';


// Render a page's element model in a window's document
function pageRender(window, elements) {
    const page = window.document.createElement('div');
    renderElements(page, elements);
    return page;
}


// The calls of a mock WebGL context of a name
function callsNamed(gl, name) {
    return gl.calls.filter(([callName]) => callName === name);
}


// The viewer's specifications panel texts (with the drive running)
const viewerSpecs = [
    shipName,
    'Rest mass', '2000 t',
    'Inertial mass in bubble', '2.0 t',
    'Thrust at 1 g', '19.6 kN',
    'Exhaust beam power', '5.88 TW',
    'Higgs bosons per second', '2.93 × 10²⁰',
    'Drive', 'Running'
];


// The viewer's keyboard help
const viewerKeysHelp = 'Keys: arrows rotate · +/- zoom · space auto-rotate · D drive · L labels · R reset · Q detail';


test('spaceshipMovie', () => {
    assert.deepEqual(spaceshipMovie, {
        'name': 'spaceshipHiggsBoson',
        reel,
        score,
        'sceneFn': filmScene,
        'setNames': filmSetNames,
        'billing': filmBilling,
        'roles': filmVoices,
        'variablesFn': filmVariables,
        'telemetryFn': filmTelemetry,
        'aboutFn': aboutPage,
        'viewer': {'label': 'The ISV Scalar Dawn spacecraft', 'sceneFn': viewerScene, 'hudFn': viewerHud}
    });
    assert.deepEqual(movieErrors(spaceshipMovie), []);
});


test('viewerHud', () => {
    // Wide screens - the specifications panel is top-right, and the keyboard help shows
    const ctx = mockContext2D();
    viewerHud(ctx, true, 1000, 500, 'Detail: Low');
    assert.deepEqual(ctx.calls.filter(([name]) => name === 'roundRect'), [['roundRect', 682, 18, 300, 162, 8]]);
    assert.deepEqual(ctx.fills.map(([text]) => text), [...viewerSpecs, 'Detail: Low', viewerKeysHelp]);
    assert.deepEqual(ctx.calls.filter(([name]) => name === 'fillText').slice(-2), [
        ['fillText', 'Detail: Low', 982, 500],
        ['fillText', viewerKeysHelp, 18, 500]
    ]);
});


test('viewerHud, narrow', () => {
    // Narrow screens - the specifications panel is top-left, and there's no keyboard help
    const ctx = mockContext2D();
    viewerHud(ctx, false, 320, 400, 'Detail: Low');
    assert.deepEqual(ctx.calls.filter(([name]) => name === 'roundRect'), [['roundRect', 18, 18, 284, 162, 8]]);
    assert.deepEqual(ctx.fills.map(([text]) => text), [...viewerSpecs.slice(0, -1), 'Off', 'Detail: Low']);
});


test('aboutPage', () => {
    const window = windowNew();
    const stills = new Stills(window, spaceshipMovie);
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
    const page = pageRender(window, aboutPage(new Stills(window, spaceshipMovie), 600));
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
