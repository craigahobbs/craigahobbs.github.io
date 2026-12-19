// Licensed under the MIT License
// https://github.com/craigahobbs/craigahobbs.github.io/blob/main/LICENSE

import {
    App, appPages, drawPrompt, hashParams, headerElements, perfNew, playbackDefault, qualityAdapt, qualitySettings, qualityStart,
    settingsDefault, storageLoad, videoKeys, viewerKeys
} from '../lib/app.js';
import {accentColor, fontFamily, textColor} from '../lib/style.js';
import {filmCredits, filmScene, reel} from '../lib/film.js';
import {mockContext2D, windowNew} from './mocks.js';
import {strict as assert} from 'node:assert';
import {setImmediate} from 'node:timers';
import {shipName} from '../lib/physics.js';
import {spaceshipMovie} from '../lib/spaceship.js';
import test from 'node:test';


// The storage keys of the settings (local storage) and the video's and viewer's playback state (session storage)
const settingsKey = 'spaceshipHiggsBoson';
const videoKey = 'spaceshipHiggsBoson-video';
const viewerKey = 'spaceshipHiggsBoson-viewer';


// The video's control buttons
const videoLabels = ['Play', 'Previous chapter', 'Next chapter', 'Mute', 'Volume', 'Captions', 'Detail'];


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


// The ship's labels
const shipLabelTexts = [
    'Command module', 'Higgs factory ring', 'Radiators', 'Higgs decay chamber', 'Magnetic nozzle', 'Mass-suppression bubble'
];


// The film's titles at 5 seconds
const titleTexts = ['SPACESHIP HIGGS-BOSON', 'THE VOYAGE OF THE ISV SCALAR DAWN', 'A theoretical mission to α Centauri'];


// Start the application in a window
async function appMain(window) {
    const app = new App(window, spaceshipMovie);
    await app.main();
    return app;
}


// Let promises settle
function settled() {
    return new Promise((resolve) => {
        setImmediate(resolve);
    });
}


// A promise of the window's next hash change - it resolves after the application renders the page
function hashChange(window) {
    return new Promise((resolve) => {
        window.addEventListener('hashchange', resolve, {'once': true});
    });
}


// Set the window's URL hash, and wait for the application to render the page
async function navigate(window, hash) {
    const changed = hashChange(window);
    window.location.hash = hash;
    await changed;
}


// The texts drawn on the stage's overlay canvas since the last call
function overlayTexts(app) {
    return app.stage.overlay.getContext('2d').fills.splice(0).map(([text]) => text);
}


// The texts of the video's heads-up display - its chapter, telemetry, and status
function hudTexts(app) {
    const {chapter, telemetry, status} = app.stage.ui;
    return [chapter.textContent, telemetry.textContent, status.textContent];
}


// The texts of the page's control buttons
function buttonTexts(window) {
    return [...window.document.querySelectorAll('.controls button')].map((element) => element.textContent);
}


// The labels of the video's controls - its buttons, its volume, and its detail menu
function controlLabels(window) {
    return [...window.document.querySelectorAll('.controls button, .controls input, .controls select')]
        .map((element) => element.getAttribute('aria-label'));
}


// Let a window's document go full screen - the stage fills the screen until it exits, and the requests reject if
// "error" is true
function fullscreenMock(window, error = false) {
    const {document} = window;
    document.fullscreenEnabled = true;
    document.fullscreenElement = null;
    const change = (element) => {
        document.fullscreenElement = element;
        document.dispatchEvent(new window.Event('fullscreenchange'));
        return error ? Promise.reject(new Error('denied')) : Promise.resolve();
    };
    window.HTMLElement.prototype.requestFullscreen = () => change(document.querySelector('.stage'));
    document.exitFullscreen = () => change(null);
}


// Dispatch a pointer event to the video's timeline, which is 964 pixels wide from x 18
function timelineEvent(app, type, clientX) {
    const {timeline} = app.stage.ui;
    timeline.getBoundingClientRect = () => ({'left': 18, 'width': 964});
    timeline.dispatchEvent(new app.window.PointerEvent(type, {'pointerId': 9, clientX, 'clientY': 700}));
}


// The video's control bar's states - each button's icon, the time, and the other controls' values
function controlStates(app) {
    const {ui} = app.stage;
    return {
        'play': ui.play.getAttribute('data-icon'),
        'sound': ui.sound.getAttribute('data-icon'),
        'volume': ui.volume.value,
        'time': ui.time.textContent,
        'captions': ui.captions.getAttribute('aria-pressed'),
        'quality': ui.quality.value,
        'idle': app.stage.element.classList.contains('idle'),
        'replay': !app.stage.ui.replay.hidden
    };
}


// Dispatch a pointer event to the stage's overlay canvas
function pointerEvent(app, type, clientX, clientY) {
    app.stage.overlay.dispatchEvent(new app.window.PointerEvent(type, {'pointerId': 7, clientX, clientY}));
}


// Click the stage's overlay canvas - a pointer down and up without moving
function overlayClick(app, clientX, clientY) {
    pointerEvent(app, 'pointerdown', clientX, clientY);
    pointerEvent(app, 'pointerup', clientX, clientY);
}


// Dispatch a key-down event to the window - returns the event
function keyDown(window, key, modifiers) {
    const event = new window.KeyboardEvent('keydown', {key, 'cancelable': true, ...modifiers});
    window.dispatchEvent(event);
    return event;
}


// Replace the application's handlers with ones that record their calls - each [name, ...args]
function recordHandlers(app) {
    const calls = [];
    const handlerNames = [
        'onActivity', 'onChapter', 'onEnterVR', 'onEscape', 'onFullscreen', 'onPlay', 'onQuality', 'onReset', 'onRestart', 'onRotate',
        'onScrubEnd', 'onScrubLeave', 'onScrubMove', 'onScrubStart', 'onSeek', 'onToggle', 'onVolume', 'onZoom'
    ];
    for (const handlerName of handlerNames) {
        app[handlerName] = (...args) => {
            calls.push([handlerName, ...args.map((arg) => (arg instanceof app.window.Event ? arg.type : arg))]);
        };
    }
    return calls;
}


test('storageLoad', () => {
    const storage = windowNew().localStorage;
    const defaults = {'name': 'Ship', 'count': 1, 'isOn': true};

    // Missing values are the defaults - a copy
    const missing = storageLoad(storage, 'key', defaults);
    assert.deepEqual(missing, defaults);
    assert.notEqual(missing, defaults);

    // Saved values of the defaults' types are loaded - others are the defaults, and unknown values are ignored
    storage.setItem('key', JSON.stringify({'name': 'Dawn', 'count': 'two', 'isOn': false, 'other': 1}));
    assert.deepEqual(storageLoad(storage, 'key', defaults), {'name': 'Dawn', 'count': 1, 'isOn': false});
});


test('storageLoad, invalid', () => {
    const storage = windowNew().localStorage;
    const defaults = {'name': 'Ship', 'count': 1};
    for (const value of ['{', 'null', '3', '"text"', '["name"]']) {
        storage.setItem('key', value);
        assert.deepEqual(storageLoad(storage, 'key', defaults), defaults);
    }
});


test('hashParams', () => {
    assert.deepEqual(hashParams(''), {'page': 'video', 'quality': null});
    assert.deepEqual(hashParams('#page=viewer'), {'page': 'viewer', 'quality': null});
    assert.deepEqual(hashParams('#page=cast&quality=high'), {'page': 'cast', 'quality': 'high'});
    assert.deepEqual(hashParams('#quality=low'), {'page': 'video', 'quality': 'low'});
});


test('qualityStart', () => {
    assert.equal(qualityStart(320 * 640), 1);
    assert.equal(qualityStart(399999), 1);
    assert.equal(qualityStart(400000), 3);
    assert.equal(qualityStart(1920 * 1080), 3);
    assert.equal(qualityStart(4000000), 3);
    assert.equal(qualityStart(3840 * 2160), 2);
});


test('perfNew', () => {
    assert.deepEqual(perfNew(), {'average': null, 'slowFrames': 0, 'fastFrames': 0, 'raiseRun': 50});
    assert.deepEqual(perfNew(200), {'average': null, 'slowFrames': 0, 'fastFrames': 0, 'raiseRun': 200});
});


test('qualityAdapt', () => {
    // A run of thirty frames over the budget drops a level - and the next try of the level waits four times as long
    const state = {'quality': 'auto', 'level': 2, 'perf': perfNew()};
    for (let ixFrame = 0; ixFrame < 29; ixFrame++) {
        qualityAdapt(state, 50);
    }
    assert.deepEqual(state, {'quality': 'auto', 'level': 2, 'perf': {'average': 50, 'slowFrames': 29, 'fastFrames': 0, 'raiseRun': 50}});
    qualityAdapt(state, 50);
    assert.deepEqual(state, {'quality': 'auto', 'level': 1, 'perf': perfNew(200)});
});


test('qualityAdapt, hitch', () => {
    // A hitch - a frame that did one-time work - doesn't drop a level, even on a machine that's just making the budget
    const state = {'quality': 'auto', 'level': 2, 'perf': perfNew()};
    for (let ixFrame = 0; ixFrame < 20; ixFrame++) {
        qualityAdapt(state, 30);
    }
    qualityAdapt(state, 1000);
    assert.equal(state.perf.slowFrames, 1);
    for (let ixFrame = 0; ixFrame < 100; ixFrame++) {
        qualityAdapt(state, 30);
    }
    assert.equal(state.level, 2);
    assert.equal(state.perf.slowFrames, 0);
});


test('qualityAdapt, fast frames', () => {
    // A run of 50 frames well within the budget tries the next level
    const state = {'quality': 'auto', 'level': 0, 'perf': perfNew()};
    for (let ixFrame = 0; ixFrame < 49; ixFrame++) {
        qualityAdapt(state, 20);
    }
    assert.deepEqual(state, {'quality': 'auto', 'level': 0, 'perf': {'average': 20, 'slowFrames': 0, 'fastFrames': 49, 'raiseRun': 50}});
    qualityAdapt(state, 20);
    assert.deepEqual(state, {'quality': 'auto', 'level': 1, 'perf': perfNew()});
});


test('qualityAdapt, display refresh', () => {
    // A machine that draws every level at the display's refresh rate (60 fps) rises from the lowest level to the
    // highest
    const state = {'quality': 'auto', 'level': 0, 'perf': perfNew()};
    for (let ixFrame = 0; ixFrame < 150; ixFrame++) {
        qualityAdapt(state, 1000 / 60);
    }
    assert.equal(state.level, 3);

    // A machine that can't draw the higher levels in the budget tries them less and less often
    const slow = {'quality': 'auto', 'level': 1, 'perf': perfNew()};
    const levels = [];
    for (let ixFrame = 0; ixFrame < 600; ixFrame++) {
        qualityAdapt(slow, slow.level === 1 ? 20 : 45);
        levels.push(slow.level);
    }
    const tries = levels.filter((level, ixLevel) => level === 2 && levels[ixLevel - 1] === 1).length;
    assert.equal(tries, 2);
    assert.equal(slow.perf.raiseRun, 800);
});


test('qualityAdapt, average frames', () => {
    // A frame that isn't well within the budget ends the run of fast frames - the average is smoothed
    const state = {'quality': 'auto', 'level': 0, 'perf': {'average': 10, 'slowFrames': 0, 'fastFrames': 5, 'raiseRun': 50}};
    qualityAdapt(state, 150);
    assert.deepEqual(state, {'quality': 'auto', 'level': 0, 'perf': {'average': 31, 'slowFrames': 0, 'fastFrames': 0, 'raiseRun': 50}});

    // The lowest level doesn't drop
    for (let ixFrame = 0; ixFrame < 40; ixFrame++) {
        qualityAdapt(state, 100);
    }
    assert.equal(state.level, 0);
    assert.equal(state.perf.slowFrames, 0);
});


test('qualityAdapt, highest level', () => {
    // The highest level doesn't rise
    const state = {'quality': 'auto', 'level': 3, 'perf': {'average': 5, 'slowFrames': 0, 'fastFrames': 5, 'raiseRun': 50}};
    qualityAdapt(state, 5);
    assert.deepEqual(state, {'quality': 'auto', 'level': 3, 'perf': {'average': 5, 'slowFrames': 0, 'fastFrames': 0, 'raiseRun': 50}});
});


test('qualityAdapt, fixed', () => {
    // A fixed detail level measures the frame rate, but doesn't adapt
    const fixed = {'quality': 'low', 'level': 0, 'perf': perfNew()};
    for (let ixFrame = 0; ixFrame < 60; ixFrame++) {
        qualityAdapt(fixed, 10);
    }
    assert.deepEqual(fixed, {'quality': 'low', 'level': 0, 'perf': {'average': 10, 'slowFrames': 0, 'fastFrames': 0, 'raiseRun': 50}});

    // A frame interval of over a second (the page was hidden) is ignored
    const state = {'quality': 'auto', 'level': 1, 'perf': perfNew()};
    qualityAdapt(state, 1001);
    assert.deepEqual(state, {'quality': 'auto', 'level': 1, 'perf': perfNew()});
});


test('App', () => {
    const window = windowNew();
    window.localStorage.setItem(settingsKey, JSON.stringify({'sound': false, 'captions': true, 'quality': 7}));
    const app = new App(window, spaceshipMovie);
    assert.equal(app.page, null);
    assert.deepEqual(app.settings, {...settingsDefault, 'sound': false, 'captions': true});
    assert.equal(app.player.sound, false);
    assert.equal(app.player.playing, false);
    assert.deepEqual(app.viewer, playbackDefault.viewer);
    assert.notEqual(app.viewer, playbackDefault.viewer);
    assert.equal(app.voices.workerURL, new URL('../lib/voiceWorker.js', import.meta.url).href);
    assert.equal(app.voices.picovoxURL, import.meta.resolve('picovox/lib/index.js'));
    assert.equal(app.voices.output, app.output);
    assert.equal(app.player.output, app.output);
    assert.equal(app.output.volume, 1);
});


test('App, volume', () => {
    const window = windowNew();
    window.localStorage.setItem(settingsKey, JSON.stringify({'volume': 0.4}));
    const app = new App(window, spaceshipMovie);
    assert.equal(app.output.volume, 0.4);
});


test('App.main', async () => {
    const window = windowNew('#page=video&quality=low', true);
    const app = await appMain(window);
    assert.equal(window.document.title, 'Spaceship Higgs-Boson');
    assert.equal(app.isVRSupported, true);
    assert.equal(app.page, 'video');
    assert.deepEqual(controlLabels(window), [...videoLabels, 'Enter VR', 'Full screen']);
});


test('App.main, VR unsupported', async () => {
    const window = windowNew('#page=video&quality=low');
    const app = await appMain(window);
    assert.equal(app.isVRSupported, false);
    assert.deepEqual(controlLabels(window), [...videoLabels, 'Full screen']);
});


test('App.main, hashchange', async () => {
    const window = windowNew('#page=video&quality=low');
    const app = await appMain(window);
    app.player.seek(7);

    // The page changes - the video's playback state is saved, and the video stops
    await navigate(window, '#page=viewer&quality=low');
    assert.equal(app.page, 'viewer');
    assert.equal(window.document.querySelector('header .current').textContent, 'Viewer');
    assert.deepEqual(JSON.parse(window.sessionStorage.getItem(videoKey)), {'time': 7, 'playing': true});
    assert.equal(app.player.playing, false);
    assert.deepEqual(buttonTexts(window).slice(0, 2), ['Rotate left', 'Rotate right']);
});


test('App.render, video page', async () => {
    const window = windowNew('#page=video&quality=low', true);
    const app = await appMain(window);
    const {document} = window;
    assert.equal(
        document.querySelector('header').outerHTML,
        '<header><b>Spaceship Higgs-Boson</b><span class="current">Video</span><a href="#page=storyboard">Storyboard</a>' +
            '<a href="#page=cast">Cast</a><a href="#page=viewer">Viewer</a><a href="#page=about">About</a></header>'
    );

    // The page fills the window, which doesn't scroll
    assert.equal(document.documentElement.className, 'stage-page');

    // The stage - the WebGL canvas, the overlay canvas, the heads-up display, the end card's replay button, and the
    // controls - sized to the stage, and observed
    const [canvas, overlay, hud, replay, controls] = document.querySelector('#page > .stage').children;
    assert.equal(app.stage.canvas, canvas);
    assert.equal(app.stage.overlay, overlay);
    assert.equal(app.stage.controls, controls);
    assert.equal(app.renderer.gl, canvas.getContext('webgl'));
    assert.equal(overlay.className, 'overlay');
    assert.equal(overlay.getAttribute('aria-label'), `Film - ${reel.film.title}`);
    assert.equal(overlay.getAttribute('role'), 'img');
    for (const element of [canvas, overlay]) {
        assert.equal(element.width, 1024);
        assert.equal(element.height, 724);
    }
    assert.equal(controls.className, 'controls controls-video');
    assert.equal(app.stage.element, document.querySelector('#page > .stage'));
    assert.equal(app.stage.element.className, 'stage');
    assert.deepEqual(app.resizeObserver.elements, [app.stage.element]);
    assert.equal(hud.className, 'hud');
    assert.deepEqual([...hud.children].map((span) => span.className), ['chapter', 'telemetry', 'status']);
    assert.equal(replay.className, 'replay');
    assert.equal(replay.hidden, true);
    assert.equal(replay.textContent, 'Watch again');
    assert.equal(replay.querySelector('svg').getAttribute('viewBox'), '0 0 24 24');

    // The timeline, with a mark at each chapter, and the control bar - its buttons labeled, with their keys
    const {ui} = app.stage;
    assert.deepEqual(Object.keys(ui), [
        'timeline', 'played', 'thumb', 'tip', 'play', 'sound', 'volume', 'time', 'captions', 'quality', 'fullscreen', 'replay',
        'chapter', 'telemetry', 'status'
    ]);
    assert.equal(ui.replay, replay);
    assert.equal(ui.chapter, hud.children[0]);
    assert.deepEqual(
        ['role', 'tabindex', 'aria-label', 'aria-valuemin', 'aria-valuemax'].map((name) => ui.timeline.getAttribute(name)),
        ['slider', '0', 'Film position', '0', '380']
    );
    assert.deepEqual(
        [...controls.querySelectorAll('.mark')].map((mark) => mark.getAttribute('style')),
        reel.scenes.slice(1).map((scene) => `left: ${100 * scene.start / reel.duration}%;`)
    );
    assert.deepEqual(controlLabels(window), [...videoLabels, 'Enter VR', 'Full screen']);
    assert.deepEqual(
        [...controls.querySelectorAll('button')].map((button) => button.getAttribute('title')),
        ['Play (Space)', 'Previous chapter (P)', 'Next chapter (N)', 'Mute (M)', 'Captions (C)', 'Watch in VR', 'Full screen (F)']
    );
    assert.equal(ui.play.querySelector('svg').getAttribute('viewBox'), '0 0 24 24');
    assert.equal(ui.captions.textContent, 'CC');
    assert.deepEqual([...ui.quality.options].map((option) => [option.value, option.textContent, option.selected]), [
        ['auto', 'Detail: Auto', false], ['low', 'Detail: Low', true], ['medium', 'Detail: Medium', false],
        ['high', 'Detail: High', false], ['ultra', 'Detail: Ultra', false]
    ]);
    assert.equal(ui.volume.value, '100');

    // The video plays from the start, and its first frame is requested
    assert.equal(app.player.time, 0);
    assert.equal(app.player.playing, true);
    assert.equal(window.frameCallbacks.size, 1);
});


test('App.render, video page muted', async () => {
    const window = windowNew('#page=video&quality=low');
    window.localStorage.setItem(settingsKey, JSON.stringify({'sound': false, 'volume': 0.25}));
    fullscreenMock(window);
    const app = await appMain(window);
    const {ui} = app.stage;
    assert.deepEqual([ui.sound.getAttribute('aria-label'), ui.sound.getAttribute('title')], ['Unmute', 'Unmute (M)']);
    assert.equal(ui.volume.value, '25');
    assert.deepEqual(
        controlLabels(window), ['Play', 'Previous chapter', 'Next chapter', 'Unmute', 'Volume', 'Captions', 'Detail', 'Full screen']
    );
});


test('App.render, video page restored', async () => {
    const window = windowNew('#page=video&quality=low');
    window.sessionStorage.setItem(videoKey, JSON.stringify({'time': 50, 'playing': false}));
    const app = await appMain(window);
    assert.equal(app.player.time, 50);
    assert.equal(app.player.playing, false);
});


test('App.render, viewer page', async () => {
    const window = windowNew('#page=viewer&quality=low', true);
    const app = await appMain(window);
    const {document} = window;
    assert.equal(document.querySelector('header .current').textContent, 'Viewer');
    const [canvas, overlay, controls] = document.querySelector('#page > .stage').children;
    assert.equal(app.stage.canvas, canvas);
    assert.equal(overlay.getAttribute('aria-label'), `The ${shipName} spacecraft`);
    assert.equal(overlay.getAttribute('role'), 'img');
    assert.equal(controls.className, 'controls');
    assert.deepEqual(buttonTexts(window), [
        'Rotate left', 'Rotate right', 'Tilt up', 'Tilt down', 'Zoom in', 'Zoom out', 'Auto-rotate', 'Drive', 'Labels',
        'Reset view', 'Detail'
    ]);
    assert.deepEqual(app.viewer, playbackDefault.viewer);
    assert.equal(window.frameCallbacks.size, 1);
});


test('App.render, viewer page restored', async () => {
    const window = windowNew('#page=viewer&quality=low');
    const viewer = {'yaw': 10, 'pitch': -5, 'zoom': 2, 'spin': 90};
    window.sessionStorage.setItem(viewerKey, JSON.stringify(viewer));
    const app = await appMain(window);
    assert.deepEqual(app.viewer, viewer);
});


test('App.render, storyboard page', async () => {
    const window = windowNew('#page=storyboard');
    window.innerWidth = 330;
    const app = await appMain(window);
    const {document} = window;
    assert.equal(document.querySelector('header .current').textContent, 'Storyboard');
    assert.equal(document.documentElement.className, '');
    assert.match(document.querySelector('#page > .document > p').textContent, /^The film, shot by shot - /);

    // A still of each shot, the page's width
    const stills = document.querySelectorAll('.document .still canvas');
    assert.equal(stills.length, reel.scenes.reduce((total, {shotStarts}) => total + shotStarts.length, 0));
    assert.equal(stills[0].style.width, '294px');
    assert.equal(app.stage, null);
    assert.equal(window.frameCallbacks.size, 0);
});


test('App.render, cast page', async () => {
    const window = windowNew('#page=cast');
    const app = await appMain(window);
    const {document} = window;
    assert.equal(document.querySelector('header .current').textContent, 'Cast');
    assert.equal(document.querySelector('#page > .document > p').textContent, `The cast of ${reel.film.title}, in order of appearance.`);
    assert.equal(document.querySelector('.document .picture canvas').style.width, '320px');

    // The pages share the stills
    const {stills} = app;
    await navigate(window, '#page=about');
    assert.equal(app.stills, stills);
});


test('App.render, about page', async () => {
    const window = windowNew('#page=about');
    const app = await appMain(window);
    const {document} = window;
    assert.equal(document.querySelector('header .current').textContent, 'About');
    const [picture] = document.querySelector('#page > .document').children;
    assert.equal(picture.tagName, 'CANVAS');
    assert.equal(picture.style.width, '960px');
    assert.equal(app.stage, null);
    assert.equal(window.frameCallbacks.size, 0);
});


test('App.render, unknown page', async () => {
    const window = windowNew('#page=bogus');
    const app = await appMain(window);
    const {document} = window;
    assert.equal(
        document.querySelector('header').outerHTML,
        '<header><b>Spaceship Higgs-Boson</b><a href="#page=video">Video</a><a href="#page=storyboard">Storyboard</a>' +
            '<a href="#page=cast">Cast</a><a href="#page=viewer">Viewer</a><a href="#page=about">About</a></header>'
    );
    assert.equal(document.getElementById('page').innerHTML, '<div class="document"><p><b>Error:</b> Unknown page "bogus"</p></div>');
    assert.equal(app.stage, null);
    assert.equal(window.frameCallbacks.size, 0);
});


test('App.render, quality', async () => {
    const window = windowNew('#page=viewer&quality=HIGH');
    window.localStorage.setItem(settingsKey, JSON.stringify({'quality': 'medium'}));
    const app = await appMain(window);

    // The URL's detail level
    assert.equal(app.quality, 'high');
    assert.equal(app.level, 2);

    // The settings' detail level
    await navigate(window, '#page=viewer');
    assert.equal(app.quality, 'medium');
    assert.equal(app.level, 1);

    // Automatic detail (and unknown detail) starts at the level of the screen's pixels
    await navigate(window, '#page=viewer&quality=bogus');
    assert.equal(app.quality, 'auto');
    assert.equal(app.level, 3);
    window.innerWidth = 320;
    window.innerHeight = 364;
    await navigate(window, '#page=viewer&quality=auto');
    assert.equal(app.quality, 'auto');
    assert.equal(app.level, 1);
    window.innerWidth = 1024;
    window.innerHeight = 768;
    window.devicePixelRatio = 3;
    await navigate(window, '#page=viewer&quality=Auto');
    assert.equal(app.quality, 'auto');
    assert.equal(app.level, 2);
    assert.equal(app.window.localStorage.getItem(settingsKey), JSON.stringify({'quality': 'medium'}));
});


test('App.render, from VR', async () => {
    const window = windowNew('#page=video&quality=low', true);
    const app = await appMain(window);
    await app.onEnterVR();
    const [session] = window.navigator.xr.sessions;

    // Leaving the page ends the VR session - without drawing the page that's gone
    await navigate(window, '#page=about');
    assert.equal(session.ended, true);
    assert.equal(app.vr, null);
    assert.equal(app.stage, null);
    assert.equal(window.frameCallbacks.size, 0);
});


test('App.save', async () => {
    const window = windowNew('#page=video&quality=low');
    const app = await appMain(window);
    const {sessionStorage} = window;

    // The video's playback state is saved when the page is hidden
    app.player.seek(7);
    window.dispatchEvent(new window.Event('pagehide'));
    assert.deepEqual(JSON.parse(sessionStorage.getItem(videoKey)), {'time': 7, 'playing': true});

    // The viewer's
    await navigate(window, '#page=viewer&quality=low');
    app.viewer.zoom = 2;
    window.dispatchEvent(new window.Event('pagehide'));
    assert.deepEqual(JSON.parse(sessionStorage.getItem(viewerKey)), {...playbackDefault.viewer, 'zoom': 2});

    // Other pages have no playback state
    await navigate(window, '#page=bogus');
    sessionStorage.clear();
    window.dispatchEvent(new window.Event('pagehide'));
    assert.equal(sessionStorage.length, 0);
});


test('App.resize', async () => {
    const window = windowNew('#page=video&quality=low');
    window.sessionStorage.setItem(videoKey, JSON.stringify({'time': 0, 'playing': false}));
    const app = await appMain(window);
    window.flushFrames(1000);
    assert.equal(window.frameCallbacks.size, 0);

    // The stage's layout changes - its canvases are sized to it (the window, less the header), in the screen's pixels,
    // and the page is drawn
    window.innerWidth = 800;
    window.innerHeight = 644;
    window.devicePixelRatio = 2;
    window.flushResizes();
    for (const canvas of [app.stage.canvas, app.stage.overlay]) {
        assert.equal(canvas.width, 1600);
        assert.equal(canvas.height, 1200);
    }
    assert.deepEqual([app.stage.width, app.stage.height, app.stage.ratio, app.stage.compact], [800, 600, 2, false]);
    assert.equal(app.stage.element.className, 'stage');
    assert.equal(window.frameCallbacks.size, 1);

    // A phone's window in landscape - the stage is compact
    window.innerWidth = 844;
    window.innerHeight = 340;
    window.devicePixelRatio = 3;
    window.flushResizes();
    assert.deepEqual([app.stage.width, app.stage.height, app.stage.compact], [844, 296, true]);
    assert.deepEqual([app.stage.canvas.width, app.stage.canvas.height], [2532, 888]);
    assert.equal(app.stage.element.className, 'stage compact');

    // In full screen, the stage fills the screen
    window.document.fullscreenElement = app.stage.element;
    window.flushResizes();
    assert.deepEqual([app.stage.width, app.stage.height, app.stage.compact], [844, 340, true]);
    window.document.fullscreenElement = null;

    // A stage without a size is a pixel
    window.innerWidth = 0;
    window.innerHeight = 0;
    window.flushResizes();
    assert.deepEqual([app.stage.width, app.stage.height, app.stage.canvas.width, app.stage.canvas.height], [1, 1, 3, 3]);

    // Pages without a stage aren't observed
    await navigate(window, '#page=bogus');
    assert.deepEqual(app.resizeObserver.elements, []);
});


test('App.onFrame, video page', async () => {
    const window = windowNew('#page=video&quality=low');
    const app = await appMain(window);
    window.flushFrames(1000);
    assert.equal(app.lastFrame, 1000);
    assert.deepEqual(overlayTexts(app), []);
    assert.deepEqual(hudTexts(app), ['1 / 11 · Title', '', 'Detail: Low']);
    assert.equal(window.frameCallbacks.size, 1);

    // The playing film follows the audio clock, and is saved each second - the fixed detail level's frame rate is
    // measured
    app.output.context.currentTime = 5;
    window.flushFrames(1500);
    assert.equal(app.player.time, 5);
    assert.equal(app.lastFrame, 1500);
    assert.deepEqual(overlayTexts(app), titleTexts);
    assert.deepEqual(hudTexts(app), ['1 / 11 · Title', '', 'Detail: Low · 2 fps']);
    assert.deepEqual(JSON.parse(window.sessionStorage.getItem(videoKey)), {'time': 5, 'playing': true});
    assert.equal(window.frameCallbacks.size, 1);
    app.output.context.currentTime = 5.5;
    window.flushFrames(2000);
    assert.equal(app.player.time, 5.5);
    assert.deepEqual(JSON.parse(window.sessionStorage.getItem(videoKey)), {'time': 5, 'playing': true});
    app.output.context.currentTime = 6;
    window.flushFrames(2501);
    assert.equal(app.player.time, 6);
    assert.deepEqual(JSON.parse(window.sessionStorage.getItem(videoKey)), {'time': 6, 'playing': true});
});


test('App.onFrame, video muted', async () => {
    const window = windowNew('#page=video&quality=low');
    window.localStorage.setItem(settingsKey, JSON.stringify({'sound': false}));
    const app = await appMain(window);
    assert.equal(app.output.context, null);

    // The muted film follows the page's clock - it doesn't wait for the sound
    window.now = 1000;
    window.flushFrames(1000);
    assert.equal(app.player.time, 0);
    assert.deepEqual(hudTexts(app), ['1 / 11 · Title', '', 'Detail: Low · Muted']);
    window.now = 6000;
    window.flushFrames(6000);
    assert.equal(app.player.time, 5);
    assert.equal(app.output.context, null);
    assert.equal(window.frameCallbacks.size, 1);
});


test('App.onFrame, video paused', async () => {
    const window = windowNew('#page=video&quality=low');
    window.sessionStorage.setItem(videoKey, JSON.stringify({'time': 5, 'playing': false}));
    const app = await appMain(window);

    // A paused video is drawn once
    window.flushFrames(1000);
    assert.equal(app.lastFrame, null);
    assert.deepEqual(overlayTexts(app), titleTexts);
    assert.deepEqual(hudTexts(app), ['1 / 11 · Title', '', 'Detail: Low · Paused']);
    assert.equal(window.frameCallbacks.size, 0);
});


test('App.onFrame, detail adaptation', async () => {
    const window = windowNew('#page=video');
    window.innerWidth = 320;
    window.innerHeight = 364;
    const app = await appMain(window);
    assert.equal(app.quality, 'auto');
    assert.equal(app.level, 1);

    // The first frame has no frame rate
    window.flushFrames(1000);
    assert.deepEqual(hudTexts(app), ['1 / 11 · Title', '', 'Detail: Medium (auto)']);

    // The frame rate is measured
    window.flushFrames(1050);
    assert.deepEqual(hudTexts(app), ['1 / 11 · Title', '', 'Detail: Medium (auto) · 20 fps']);

    // A run of slow frames drops the detail level
    for (let now = 1100; now < 2500; now += 50) {
        window.flushFrames(now);
    }
    assert.equal(app.level, 1);
    assert.deepEqual(app.perf, {'average': 50, 'slowFrames': 29, 'fastFrames': 0, 'raiseRun': 50});
    overlayTexts(app);
    window.flushFrames(2500);
    assert.equal(app.level, 0);
    assert.deepEqual(app.perf, perfNew(200));
    assert.deepEqual(hudTexts(app), ['1 / 11 · Title', '', 'Detail: Low (auto)']);
});


test('App.onFrame, look-around', async () => {
    const window = windowNew('#page=video&quality=low');
    window.sessionStorage.setItem(videoKey, JSON.stringify({'time': 0, 'playing': false}));
    const app = await appMain(window);
    window.flushFrames(1000);
    assert.equal(window.frameCallbacks.size, 0);

    // The paused video animates while the viewer looks around
    pointerEvent(app, 'pointerdown', 500, 300);
    pointerEvent(app, 'pointermove', 520, 300);
    assert.equal(app.look.yaw, -0.1);
    assert.equal(window.frameCallbacks.size, 1);
    window.flushFrames(2000);
    assert.equal(app.look.yaw, -0.1);
    assert.equal(app.lastFrame, 2000);
    assert.equal(window.frameCallbacks.size, 1);

    // Letting go eases the view back to the director's framing
    pointerEvent(app, 'pointerup', 520, 300);
    window.flushFrames(2350);
    assert.equal(app.look.yaw, -0.1 * Math.exp(-1));
    window.flushFrames(12000);
    assert.equal(app.look.yaw, 0);
    assert.equal(window.frameCallbacks.size, 1);
    window.flushFrames(12100);
    assert.equal(app.lastFrame, null);
    assert.equal(window.frameCallbacks.size, 0);
    assert.equal(app.player.playing, false);
});


test('App.onFrame, viewer page', async () => {
    const window = windowNew('#page=viewer&quality=low');
    const app = await appMain(window);

    // The ship turns 12 degrees a second
    window.flushFrames(1000);
    assert.equal(app.viewer.spin, 0);
    assert.equal(app.lastFrame, 1000);
    assert.equal(window.frameCallbacks.size, 1);
    window.flushFrames(2500);
    assert.equal(app.viewer.spin, 18);
    app.viewer.spin = 355;
    window.flushFrames(3000);
    assert.equal(app.viewer.spin, 1);
    assert.equal(window.frameCallbacks.size, 1);
    assert.deepEqual(JSON.parse(window.sessionStorage.getItem(viewerKey)), {...playbackDefault.viewer, 'spin': 18});
});


test('App.onFrame, viewer not rotating', async () => {
    const window = windowNew('#page=viewer&quality=low');
    window.localStorage.setItem(settingsKey, JSON.stringify({'autoRotate': false}));
    const app = await appMain(window);

    // The still ship is drawn once
    window.flushFrames(1000);
    assert.equal(app.viewer.spin, 0);
    assert.equal(app.lastFrame, null);
    assert.equal(overlayTexts(app).at(-2), 'Detail: Low');
    assert.equal(window.frameCallbacks.size, 0);
});


test('App.drawVideo', async () => {
    const window = windowNew('#page=video&quality=low');
    window.devicePixelRatio = 2;
    window.sessionStorage.setItem(videoKey, JSON.stringify({'time': 5, 'playing': false}));
    const app = await appMain(window);
    window.flushFrames(1000);

    // The film, in the screen's pixels
    const gl = app.stage.canvas.getContext('webgl');
    assert.deepEqual(gl.calls.filter(([name]) => name === 'viewport'), [['viewport', 0, 0, 2048, 1448]]);

    // The overlay - the titles (no captions), the heads-up display, and the status
    const ctx = app.stage.overlay.getContext('2d');
    assert.deepEqual(ctx.calls.slice(0, 2), [['setTransform', 2, 0, 0, 2, 0, 0], ['clearRect', 0, 0, 2048, 1448]]);
    assert.deepEqual(overlayTexts(app), titleTexts);
    assert.deepEqual(hudTexts(app), ['1 / 11 · Title', '', 'Detail: Low · Paused']);
});


test('App.drawVideo, without telemetry', async () => {
    // A movie without telemetry, a viewer, or an about page - its playback state is its own
    const window = windowNew('#page=video&quality=low');
    window.sessionStorage.setItem('other-video', JSON.stringify({'time': 100, 'playing': false}));
    const movie = {...spaceshipMovie, 'name': 'other', 'telemetryFn': null, 'viewer': null, 'aboutFn': null};
    const app = new App(window, movie);
    await app.main();
    window.flushFrames(1000);
    assert.deepEqual(hudTexts(app), ['4 / 11 · Outbound', '', 'Detail: Low · Paused']);
    assert.deepEqual([...window.document.querySelectorAll('header a')].map((link) => link.textContent), ['Storyboard', 'Cast']);
    app.player.seek(101);
    app.save();
    assert.equal(window.sessionStorage.getItem('other-video'), JSON.stringify({'time': 101, 'playing': false}));
    assert.equal(window.sessionStorage.getItem(videoKey), null);

    // Its viewer and about pages are unknown
    window.location.hash = '#page=viewer';
    app.render();
    assert.equal(window.document.getElementById('page').textContent, 'Error: Unknown page "viewer"');
});


test('App.drawVideo, compact', async () => {
    const window = windowNew('#page=video&quality=low');
    window.innerWidth = 844;
    window.innerHeight = 340;
    window.localStorage.setItem(settingsKey, JSON.stringify({'captions': true}));
    window.sessionStorage.setItem(videoKey, JSON.stringify({'time': 5, 'playing': false}));
    const app = await appMain(window);
    window.flushFrames(1000);
    const ctx = app.stage.overlay.getContext('2d');
    const frameCalls = (name) => {
        const frameStart = ctx.calls.findLastIndex((call) => call[0] === 'clearRect');
        return ctx.calls.slice(frameStart).filter((call) => call[0] === name);
    };

    // A phone in landscape - the picture fills the stage, without the letterbox's bars, and the main title is higher
    assert.equal(app.stage.element.className, 'stage compact');
    const [mainTitle] = frameCalls('fillText');
    assert.deepEqual(mainTitle.slice(1), ['SPACESHIP HIGGS-BOSON', 422, Math.round(296 * 0.3)]);
    const [captionBox] = frameCalls('fillRect');

    // While the film plays and its controls are hidden, the captions fall to the picture's bottom
    app.onPlay();
    window.now = 1000 + 3000 + 300 + 1;
    window.flushFrames(window.now);
    assert.equal(app.stage.element.classList.contains('idle'), true);
    assert.equal(frameCalls('fillRect')[0][2], captionBox[2] + 6);
});


test('App.drawVideo, captions', async () => {
    const window = windowNew('#page=video&quality=low');
    window.localStorage.setItem(settingsKey, JSON.stringify({'captions': true}));
    window.sessionStorage.setItem(videoKey, JSON.stringify({'time': 5, 'playing': false}));
    const app = await appMain(window);
    window.flushFrames(1000);
    const texts = overlayTexts(app);
    assert.deepEqual(texts.slice(0, 3), titleTexts);
    assert.match(texts[3], /^>> NARRATOR: EVERY HUMAN /);
    assert.equal(texts.at(-1), 'CC');
});


test('App.drawVideo, waiting', async () => {
    const window = windowNew('#page=video&quality=low');
    const app = await appMain(window);

    // The browser didn't let the sound start - the video waits for a click
    app.output.context.state = 'suspended';
    assert.equal(app.player.waiting, true);
    window.flushFrames(1000);
    assert.deepEqual(overlayTexts(app), ['Click to play']);
    assert.deepEqual(hudTexts(app), ['1 / 11 · Title', '', 'Detail: Low']);

    // A click starts the sound, and the video plays
    overlayClick(app, 512, 300);
    assert.equal(app.output.context.state, 'running');
    assert.equal(app.player.waiting, false);
    assert.equal(app.player.playing, true);
    window.flushFrames(1100);
    assert.deepEqual(hudTexts(app), ['1 / 11 · Title', '', 'Detail: Low · 10 fps']);
});


test('App.drawViewer', async () => {
    const window = windowNew('#page=viewer&quality=low');
    window.devicePixelRatio = 2;
    const app = await appMain(window);
    window.flushFrames(1000);

    // The ship, in the screen's pixels
    const gl = app.stage.canvas.getContext('webgl');
    assert.deepEqual(gl.calls.filter(([name]) => name === 'viewport'), [['viewport', 0, 0, 2048, 1448]]);

    // The overlay - the labels, the specifications, the status, and the keyboard help
    const ctx = app.stage.overlay.getContext('2d');
    assert.deepEqual(ctx.calls.slice(0, 2), [['setTransform', 2, 0, 0, 2, 0, 0], ['clearRect', 0, 0, 2048, 1448]]);
    assert.deepEqual(overlayTexts(app), [...shipLabelTexts, ...viewerSpecs, 'Detail: Low', viewerKeysHelp]);

    // Without labels, and with the drive off
    app.onToggle('labels');
    app.onToggle('drive');
    window.flushFrames(1100);
    assert.deepEqual(overlayTexts(app), [...viewerSpecs.slice(0, -1), 'Off', 'Detail: Low · 10 fps', viewerKeysHelp]);
});


test('App.statusText', async () => {
    const window = windowNew('#page=video&quality=low');
    const app = await appMain(window);
    assert.equal(app.statusText(), 'Detail: Low');
    app.player.pause();
    assert.equal(app.statusText(), 'Detail: Low · Paused');
    app.settings.sound = false;
    assert.equal(app.statusText(), 'Detail: Low · Paused · Muted');
    app.player.play();
    app.quality = 'auto';
    app.perf.average = 40;
    assert.equal(app.statusText(), 'Detail: Low (auto) · 25 fps · Muted');

    // The viewer's frame rate shows while it rotates, and it has no sound
    await navigate(window, '#page=viewer&quality=high');
    assert.equal(app.statusText(), 'Detail: High');
    app.perf.average = 50;
    assert.equal(app.statusText(), 'Detail: High · 20 fps');
    app.settings.autoRotate = false;
    assert.equal(app.statusText(), 'Detail: High');
});


test('App.controls, video page', async () => {
    const window = windowNew('#page=video&quality=low', true);
    const app = await appMain(window);
    fullscreenMock(window);
    await navigate(window, '#page=video&quality=low&fullscreen');
    const calls = recordHandlers(app);

    // The buttons, and the end card's replay button
    for (const element of window.document.querySelectorAll('.controls button')) {
        element.click();
    }
    app.stage.ui.replay.click();

    // The volume and the detail menu
    const {ui, element} = app.stage;
    ui.volume.value = '35';
    ui.volume.dispatchEvent(new window.Event('input'));
    ui.quality.value = 'high';
    ui.quality.dispatchEvent(new window.Event('change'));

    // The timeline's pointer events, and the pointer moving over the stage
    for (const type of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'pointerleave']) {
        ui.timeline.dispatchEvent(new window.PointerEvent(type, {'pointerId': 9}));
    }
    element.dispatchEvent(new window.PointerEvent('pointermove'));
    assert.deepEqual(calls, [
        ['onPlay'], ['onChapter', -1], ['onChapter', 1], ['onToggle', 'sound'], ['onToggle', 'captions'], ['onEnterVR'], ['onFullscreen'],
        ['onRestart'], ['onVolume', 0.35], ['onQuality', 'high'],
        ['onScrubStart', 'pointerdown'], ['onScrubMove', 'pointermove'], ['onScrubEnd'], ['onScrubEnd'], ['onScrubLeave'],
        ['onActivity']
    ]);
});


test('App.controls, viewer page', async () => {
    const window = windowNew('#page=viewer&quality=low');
    const app = await appMain(window);
    const calls = recordHandlers(app);
    for (const element of window.document.querySelectorAll('.controls button')) {
        element.click();
    }
    assert.deepEqual(calls, [
        ['onRotate', -15, 0], ['onRotate', 15, 0], ['onRotate', 0, 10], ['onRotate', 0, -10], ['onZoom', 1.25], ['onZoom', 0.8],
        ['onToggle', 'autoRotate'], ['onToggle', 'drive'], ['onToggle', 'labels'], ['onReset'], ['onQuality']
    ]);
});


test('App.onPlay', async () => {
    const window = windowNew('#page=video&quality=low');
    window.sessionStorage.setItem(videoKey, JSON.stringify({'time': 5, 'playing': false}));
    const app = await appMain(window);
    window.flushFrames(1000);
    assert.equal(window.frameCallbacks.size, 0);

    // Play
    app.onPlay();
    assert.equal(app.player.playing, true);
    assert.equal(app.player.time, 5);
    assert.equal(window.frameCallbacks.size, 1);

    // Pause
    app.onPlay();
    assert.equal(app.player.playing, false);
    assert.equal(window.frameCallbacks.size, 1);

    // A waiting video starts its sound
    app.onPlay();
    app.output.context.state = 'suspended';
    assert.equal(app.player.waiting, true);
    app.onPlay();
    assert.equal(app.player.waiting, false);
    assert.equal(app.player.playing, true);
});


test('App.onRestart', async () => {
    const window = windowNew('#page=video&quality=low');
    window.sessionStorage.setItem(videoKey, JSON.stringify({'time': 50, 'playing': false}));
    const app = await appMain(window);
    window.flushFrames(1000);
    app.onRestart();
    assert.equal(app.player.time, 0);
    assert.equal(app.player.playing, true);
    assert.equal(window.frameCallbacks.size, 1);
});


test('App.onChapter', async () => {
    const window = windowNew('#page=video&quality=low');
    window.sessionStorage.setItem(videoKey, JSON.stringify({'time': 70, 'playing': false}));
    const app = await appMain(window);
    window.flushFrames(1000);

    // The start of the scene, and then the previous scene
    app.onChapter(-1);
    assert.equal(app.player.time, 54);
    assert.equal(window.frameCallbacks.size, 1);
    app.onChapter(-1);
    assert.equal(app.player.time, 16);

    // The next scene
    app.onChapter(1);
    assert.equal(app.player.time, 54);
    assert.equal(app.player.playing, false);
});


test('App.onSeek', async () => {
    const window = windowNew('#page=video&quality=low');
    window.sessionStorage.setItem(videoKey, JSON.stringify({'time': 70, 'playing': false}));
    const app = await appMain(window);
    window.flushFrames(1000);

    // The film moves - within the film
    app.onSeek(100);
    assert.equal(app.player.time, 100);
    assert.equal(app.player.playing, false);
    assert.equal(window.frameCallbacks.size, 1);
    app.onSeek(-5);
    assert.equal(app.player.time, 0);
    app.onSeek(500);
    assert.equal(app.player.time, reel.duration);
});


test('App.onVolume', async () => {
    const window = windowNew('#page=video&quality=low');
    window.sessionStorage.setItem(videoKey, JSON.stringify({'time': 5, 'playing': false}));
    const app = await appMain(window);
    window.flushFrames(1000);

    // The volume - rounded to a percent, and saved in the settings
    app.onVolume(0.456);
    assert.equal(app.settings.volume, 0.46);
    assert.equal(app.output.volume, 0.46);
    assert.deepEqual(JSON.parse(window.localStorage.getItem(settingsKey)), {...settingsDefault, 'volume': 0.46, 'quality': 'low'});
    assert.equal(window.frameCallbacks.size, 1);

    // The volume is 0 to 1
    app.onVolume(1.1);
    assert.equal(app.settings.volume, 1);
    app.onVolume(-0.1);
    assert.equal(app.settings.volume, 0);

    // Turning the volume up turns the sound on - turning it down doesn't
    app.onToggle('sound');
    app.onVolume(0);
    assert.equal(app.settings.sound, false);
    app.onVolume(0.5);
    assert.equal(app.settings.sound, true);
    assert.equal(app.player.sound, true);
});


test('App.onFullscreen', async () => {
    const window = windowNew('#page=video&quality=low');
    window.sessionStorage.setItem(videoKey, JSON.stringify({'time': 5, 'playing': false}));
    const app = await appMain(window);
    window.flushFrames(1000);
    const {document} = window;

    // Without the Fullscreen API (an iPhone's browser), the stage fills the window
    app.onFullscreen();
    assert.equal(document.fullscreenElement, undefined);
    assert.equal(app.fullWindow, true);
    assert.equal(app.stage.element.className, 'stage full-window');
    assert.equal(app.stage.height, 768);
    window.flushFrames(1500);
    assert.equal(app.stage.ui.fullscreen.getAttribute('data-icon'), 'exitFullscreen');

    // The page drawn again stays in the full window - another page leaves it
    await navigate(window, '#page=video&quality=medium');
    assert.equal(app.stage.element.className, 'stage full-window');
    await navigate(window, '#page=about');
    assert.equal(app.fullWindow, false);
    await navigate(window, '#page=video&quality=low');
    assert.equal(app.stage.element.className, 'stage');

    // The stage leaves the full window
    app.onFullscreen();
    app.onFullscreen();
    assert.equal(app.fullWindow, false);
    assert.equal(app.stage.element.className, 'stage');
    assert.equal(app.stage.height, 724);

    // The stage fills the screen, and leaves it
    fullscreenMock(window);
    app.onFullscreen();
    assert.equal(document.fullscreenElement, app.stage.element);
    assert.equal(app.fullWindow, false);
    window.flushFrames(2000);
    assert.equal(app.stage.ui.fullscreen.getAttribute('data-icon'), 'exitFullscreen');
    app.onFullscreen();
    assert.equal(document.fullscreenElement, null);

    // The browser refuses
    fullscreenMock(window, true);
    app.onFullscreen();
    await settled();
    assert.equal(document.fullscreenElement, app.stage.element);
});


test('App.onEscape', async () => {
    const window = windowNew('#page=video&quality=low');
    const app = await appMain(window);

    // Escape leaves the full window - and otherwise does nothing
    app.onFullscreen();
    app.onEscape();
    assert.equal(app.fullWindow, false);
    assert.equal(app.stage.element.className, 'stage');
    app.onEscape();
    assert.equal(app.fullWindow, false);
    assert.equal(app.stage.element.className, 'stage');
});


test('App.onScrubStart', async () => {
    const window = windowNew('#page=video&quality=low');
    window.sessionStorage.setItem(videoKey, JSON.stringify({'time': 10, 'playing': true}));
    const app = await appMain(window);
    window.flushFrames(1000);

    // A pointer down on the timeline captures the pointer, and the film pauses and moves there
    timelineEvent(app, 'pointerdown', 18 + 964 / 2);
    assert.deepEqual(window.pointerCaptures, [9]);
    assert.deepEqual(app.scrub, {'playing': true});
    assert.equal(app.player.playing, false);
    assert.equal(app.player.time, reel.duration / 2);
    assert.equal(window.frameCallbacks.size, 1);

    // While scrubbing, the timeline's thumb shows
    window.flushFrames(1100);
    assert.equal(app.stage.ui.timeline.classList.contains('scrubbing'), true);
});


test('App.onScrubMove', async () => {
    const window = windowNew('#page=video&quality=low');
    window.sessionStorage.setItem(videoKey, JSON.stringify({'time': 10, 'playing': false}));
    const app = await appMain(window);
    window.flushFrames(1000);
    const {tip} = app.stage.ui;

    // Hovering shows the tip - the time and the chapter there - and doesn't move the film
    timelineEvent(app, 'pointermove', 18 + 241);
    assert.equal(tip.textContent, '1:35 · Outbound');
    assert.equal(tip.style.left, '241px');
    assert.equal(tip.classList.contains('shown'), true);
    assert.equal(app.player.time, 10);
    assert.equal(window.frameCallbacks.size, 0);

    // The tip stays on the timeline, and the time is within the film
    Object.defineProperty(tip, 'offsetWidth', {'value': 100});
    timelineEvent(app, 'pointermove', 0);
    assert.deepEqual([tip.textContent, tip.style.left], ['0:00 · Title', '50px']);
    timelineEvent(app, 'pointermove', 2000);
    assert.deepEqual([tip.textContent, tip.style.left], ['6:20 · The End', '914px']);

    // Scrubbing moves the film
    timelineEvent(app, 'pointerdown', 18);
    timelineEvent(app, 'pointermove', 18 + 964 / 4);
    assert.equal(app.player.time, reel.duration / 4);
    assert.equal(window.frameCallbacks.size, 1);
});


test('App.onScrubEnd', async () => {
    const window = windowNew('#page=video&quality=low');
    window.sessionStorage.setItem(videoKey, JSON.stringify({'time': 10, 'playing': true}));
    const app = await appMain(window);
    window.flushFrames(1000);

    // The film plays on from where it was scrubbed to
    timelineEvent(app, 'pointerdown', 18 + 964 / 2);
    window.flushFrames(1100);
    timelineEvent(app, 'pointerup', 18 + 964 / 2);
    assert.equal(app.scrub, null);
    assert.equal(app.player.playing, true);
    assert.equal(app.player.time, reel.duration / 2);
    assert.equal(window.frameCallbacks.size, 1);

    // A film scrubbed to its end doesn't restart, and a paused film stays paused
    timelineEvent(app, 'pointerdown', 2000);
    timelineEvent(app, 'pointercancel', 2000);
    assert.equal(app.player.playing, false);
    assert.equal(app.player.time, reel.duration);
    timelineEvent(app, 'pointerdown', 18);
    timelineEvent(app, 'pointerup', 18);
    assert.equal(app.player.playing, false);

    // A pointer up without scrubbing is ignored
    window.flushFrames(1200);
    timelineEvent(app, 'pointerup', 18);
    assert.equal(window.frameCallbacks.size, 0);
});


test('App.onScrubLeave', async () => {
    const window = windowNew('#page=video&quality=low');
    window.sessionStorage.setItem(videoKey, JSON.stringify({'time': 10, 'playing': false}));
    const app = await appMain(window);
    const {tip} = app.stage.ui;

    // The tip stays while scrubbing, and hides when the pointer leaves the timeline
    timelineEvent(app, 'pointerdown', 100);
    timelineEvent(app, 'pointerleave', 2000);
    assert.equal(tip.classList.contains('shown'), true);
    timelineEvent(app, 'pointerup', 2000);
    timelineEvent(app, 'pointerleave', 2000);
    assert.equal(tip.classList.contains('shown'), false);
});


test('App.onActivity', async () => {
    const window = windowNew('#page=video&quality=low');
    const app = await appMain(window);
    window.flushFrames(1000);

    // The controls hide while the film plays and the user is idle
    window.now = 3001;
    window.flushFrames(3001);
    assert.equal(controlStates(app).idle, true);

    // The pointer moves - the controls show
    app.stage.element.dispatchEvent(new window.PointerEvent('pointermove'));
    assert.equal(app.lastActivity, 3001);
    window.flushFrames(3017);
    assert.equal(controlStates(app).idle, false);
});


test('App.updateControls', async () => {
    const window = windowNew('#page=video&quality=low');
    fullscreenMock(window);
    const app = await appMain(window);
    window.flushFrames(1000);
    const {ui} = app.stage;

    // The film plays - the timeline, the time, and the controls' states
    assert.deepEqual(controlStates(app), {
        'play': 'pause', 'sound': 'sound', 'volume': '100', 'time': '0:00 / 6:20', 'captions': 'false', 'quality': 'low', 'idle': false,
        'replay': false
    });
    assert.deepEqual([ui.play.getAttribute('aria-label'), ui.play.getAttribute('title')], ['Pause', 'Pause (Space)']);
    assert.deepEqual([ui.played.style.width, ui.thumb.style.left], ['0%', '0%']);
    assert.deepEqual([ui.timeline.getAttribute('aria-valuenow'), ui.timeline.getAttribute('aria-valuetext')], ['0', '0:00 of 6:20, Title']);
    assert.equal(ui.fullscreen.getAttribute('data-icon'), 'fullscreen');

    // Paused, muted, quieter, with captions, at a fixed detail, in full screen
    app.onPlay();
    app.onSeek(95);
    app.onToggle('sound');
    app.onVolume(0);
    app.onToggle('captions');
    app.onQuality('high');
    app.onFullscreen();
    window.flushFrames(1100);
    assert.deepEqual(controlStates(app), {
        'play': 'play', 'sound': 'muted', 'volume': '0', 'time': '1:35 / 6:20', 'captions': 'true', 'quality': 'high', 'idle': false,
        'replay': false
    });
    assert.deepEqual([ui.played.style.width, ui.thumb.style.left], ['25%', '25%']);
    assert.equal(ui.timeline.getAttribute('aria-valuetext'), '1:35 of 6:20, Outbound');
    assert.deepEqual(
        [ui.fullscreen.getAttribute('data-icon'), ui.fullscreen.getAttribute('title')], ['exitFullscreen', 'Exit full screen (F)']
    );

    // The film's end - replay it, with the play button or the end card's
    app.onSeek(reel.duration);
    window.flushFrames(1200);
    assert.equal(controlStates(app).play, 'replay');
    assert.equal(controlStates(app).replay, true);
    app.onRestart();
    window.flushFrames(1300);
    assert.equal(controlStates(app).replay, false);
    app.onSeek(reel.duration);
    window.flushFrames(1400);

    // A playing film doesn't hide its controls while the pointer is down, or while it waits for its sound
    app.onToggle('sound');
    app.onPlay();
    window.now = 5000;
    app.pointer = {};
    window.flushFrames(5000);
    assert.equal(controlStates(app).idle, false);
    app.pointer = null;
    app.output.context.state = 'suspended';
    window.flushFrames(5017);
    assert.equal(controlStates(app).idle, false);

    // A film waiting for its sound offers to play
    assert.equal(controlStates(app).play, 'play');
});


test('App.onStoryboardPlay', async () => {
    const window = windowNew('#page=storyboard');
    const app = await appMain(window);

    // Click the second shot's still - the film plays from the shot
    const [, shotStart] = reel.scenes.flatMap(({shotStarts}) => shotStarts);
    const changed = hashChange(window);
    window.document.querySelectorAll('.still')[1].click();
    assert.equal(window.location.hash, '#page=video');
    assert.deepEqual(JSON.parse(window.sessionStorage.getItem(videoKey)), {'time': shotStart, 'playing': true});
    await changed;
    assert.equal(app.page, 'video');
    assert.equal(app.player.time, shotStart);
    assert.equal(app.player.playing, true);
});


test('App.onRotate', async () => {
    const window = windowNew('#page=viewer&quality=low');
    window.sessionStorage.setItem(viewerKey, JSON.stringify({'yaw': 350, 'pitch': 75, 'zoom': 1, 'spin': 0}));
    const app = await appMain(window);

    // The yaw wraps, and the pitch is limited
    app.onRotate(15, 10);
    assert.deepEqual(app.viewer, {'yaw': 5, 'pitch': 80, 'zoom': 1, 'spin': 0});
    app.onRotate(-15, -170);
    assert.deepEqual(app.viewer, {'yaw': -10, 'pitch': -80, 'zoom': 1, 'spin': 0});
    assert.equal(window.frameCallbacks.size, 1);
});


test('App.onZoom', async () => {
    const window = windowNew('#page=viewer&quality=low');
    const app = await appMain(window);
    app.onZoom(1.25);
    assert.equal(app.viewer.zoom, 1.25);
    app.onZoom(0.8);
    assert.equal(app.viewer.zoom, 1);

    // The zoom is limited
    app.onZoom(5);
    assert.equal(app.viewer.zoom, 4);
    app.onZoom(0.01);
    assert.equal(app.viewer.zoom, 0.4);
    assert.equal(window.frameCallbacks.size, 1);
});


test('App.onReset', async () => {
    const window = windowNew('#page=viewer&quality=low');
    window.sessionStorage.setItem(viewerKey, JSON.stringify({'yaw': 10, 'pitch': -5, 'zoom': 2, 'spin': 90}));
    const app = await appMain(window);
    app.onReset();
    assert.deepEqual(app.viewer, playbackDefault.viewer);
    assert.notEqual(app.viewer, playbackDefault.viewer);
    assert.equal(window.frameCallbacks.size, 1);
});


test('App.onToggle', async () => {
    const window = windowNew('#page=video&quality=low');
    window.sessionStorage.setItem(videoKey, JSON.stringify({'time': 5, 'playing': false}));
    const app = await appMain(window);
    window.flushFrames(1000);

    // The sound - the player's sound, too - saved in the settings with the detail level
    app.onToggle('sound');
    assert.equal(app.settings.sound, false);
    assert.equal(app.player.sound, false);
    assert.deepEqual(JSON.parse(window.localStorage.getItem(settingsKey)), {...settingsDefault, 'sound': false, 'quality': 'low'});
    assert.equal(window.frameCallbacks.size, 1);

    // The captions
    app.onToggle('captions');
    assert.equal(app.settings.captions, true);
    assert.equal(app.player.sound, false);
    assert.deepEqual(
        JSON.parse(window.localStorage.getItem(settingsKey)),
        {...settingsDefault, 'sound': false, 'captions': true, 'quality': 'low'}
    );
});


test('App.onQuality', async () => {
    const window = windowNew('#page=viewer&quality=low');
    const app = await appMain(window);

    // The detail cycles through the fixed levels, and automatic (from the current level), and is saved
    const qualities = [];
    for (let ixQuality = 0; ixQuality < qualitySettings.length; ixQuality++) {
        app.perf.average = 10;
        app.onQuality();
        assert.deepEqual(app.perf, perfNew());
        qualities.push([app.quality, app.level, JSON.parse(window.localStorage.getItem(settingsKey)).quality]);
    }
    assert.deepEqual(qualities, [
        ['medium', 1, 'medium'], ['high', 2, 'high'], ['ultra', 3, 'ultra'], ['auto', 3, 'auto'], ['low', 0, 'low']
    ]);
    assert.equal(window.frameCallbacks.size, 1);

    // A detail setting
    app.onQuality('high');
    assert.deepEqual([app.quality, app.level], ['high', 2]);
    app.onQuality('auto');
    assert.deepEqual([app.quality, app.level], ['auto', 2]);
});


test('App.onEnterVR', async () => {
    const window = windowNew('#page=video&quality=low', true);
    window.sessionStorage.setItem(videoKey, JSON.stringify({'time': 5, 'playing': false}));
    const app = await appMain(window);
    await app.onEnterVR();
    const [session] = window.navigator.xr.sessions;
    assert.equal(app.vr.session, session);
    assert.equal(app.vr.renderer, app.renderer);
    assert.equal(session.frameCallbacks.length, 1);

    // The page doesn't draw the film while in VR
    window.flushFrames(1000);
    assert.deepEqual(overlayTexts(app), []);
    assert.equal(window.frameCallbacks.size, 0);

    // The VR frame - the film's frame and scene, and the titles panel (without captions)
    const {frame, scene, panel} = app.vr.frameFn(0);
    assert.equal(frame.time, 5);
    assert.deepEqual(scene, filmScene(frame, app.level));
    const titles = frame.titles.map(({text}) => [text, 20, 0]);
    assert.equal(panel.key, JSON.stringify([titles, null]));
    const panelCanvas = panel.imageFn();
    assert.equal(panelCanvas.width, 1024);
    assert.equal(panelCanvas.height, 512);
    assert.deepEqual(panelCanvas.getContext('2d').fills.map(([text]) => text), titleTexts);

    // With captions
    app.settings.captions = true;
    const {'panel': panelCaptions} = app.vr.frameFn(0);
    assert.equal(panelCaptions.key, JSON.stringify([titles, frame.dialogue]));
    const captionTexts = panelCaptions.imageFn().getContext('2d').fills.map(([text]) => text);
    assert.match(captionTexts[3], /^>> NARRATOR: EVERY HUMAN /);
    assert.equal(captionTexts.at(-1), 'CC');

    // Select plays the film, and the frame function advances it
    session.emit('select');
    assert.equal(app.player.playing, true);
    assert.equal(app.vr.frameFn(0).frame.time, 5);
    app.output.context.currentTime = 1;
    assert.equal(app.vr.frameFn(0).frame.time, 6);
    session.emit('select');
    assert.equal(app.player.playing, false);
    window.flushFrames(2000);
    assert.equal(window.frameCallbacks.size, 0);

    // The session ends - the page draws the film again
    session.end();
    assert.equal(app.vr, null);
    assert.equal(window.frameCallbacks.size, 1);
    window.flushFrames(3000);
    assert.deepEqual(overlayTexts(app).slice(0, 3), titleTexts);
    assert.deepEqual(hudTexts(app), ['1 / 11 · Title', '', 'Detail: Low · Paused']);
});


test('App.onEnterVR, end credits', async () => {
    const window = windowNew('#page=video&quality=low', true);
    window.sessionStorage.setItem(videoKey, JSON.stringify({'time': 359.78, 'playing': false}));
    const app = await appMain(window);
    await app.onEnterVR();

    // The panel's key includes the credits roll's progress, so that the panel is redrawn as the credits roll
    assert.equal(app.vr.frameFn(0).panel.key, JSON.stringify([[[filmCredits(), 20, 960]], null]));
    app.player.seek(360.25);
    assert.equal(app.vr.frameFn(0).panel.key, JSON.stringify([[[filmCredits(), 20, 1000]], null]));
});


test('App.onEnterVR, in VR', async () => {
    const window = windowNew('#page=video&quality=low', true);
    const app = await appMain(window);
    await app.onEnterVR();
    const {vr} = app;
    await app.onEnterVR();
    assert.equal(app.vr, vr);
    assert.equal(window.navigator.xr.sessions.length, 1);
});


test('App.onEnterVR, error', async () => {
    const window = windowNew('#page=video&quality=low', true);
    const app = await appMain(window);
    window.navigator.xr.requestSession = () => Promise.reject(new Error('denied'));
    await app.onEnterVR();
    assert.equal(app.vr, null);
});


test('App.onEnterVR, button', async () => {
    const window = windowNew('#page=video&quality=low', true);
    const app = await appMain(window);
    window.document.querySelector('.controls .vr').click();
    await settled();
    assert.equal(app.vr.session, window.navigator.xr.sessions[0]);
});


test('App.onKeyDown', async () => {
    const window = windowNew('#page=video&quality=low');
    const app = await appMain(window);

    // Unknown keys are ignored
    assert.equal(keyDown(window, 'x').defaultPrevented, false);
    assert.equal(app.player.playing, true);

    // Keys with modifiers are ignored
    for (const modifier of ['altKey', 'ctrlKey', 'metaKey']) {
        assert.equal(keyDown(window, ' ', {[modifier]: true}).defaultPrevented, false);
        assert.equal(app.player.playing, true);
    }

    // A key is handled
    assert.equal(keyDown(window, ' ').defaultPrevented, true);
    assert.equal(app.player.playing, false);

    // A key is activity - it shows the video's controls
    window.now = 1234;
    keyDown(window, 'x');
    assert.equal(app.lastActivity, 1234);

    // A focused form control keeps its keys, and a focused button its space bar
    const keyTo = (element, key) => {
        const event = new window.KeyboardEvent('keydown', {key, 'bubbles': true, 'cancelable': true});
        element.dispatchEvent(event);
        return event.defaultPrevented;
    };
    const {ui} = app.stage;
    assert.equal(keyTo(ui.volume, 'ArrowUp'), false);
    assert.equal(keyTo(ui.quality, 'ArrowDown'), false);
    assert.equal(keyTo(ui.captions, ' '), false);
    assert.deepEqual([app.settings.volume, app.player.time, app.settings.captions, app.player.playing], [1, 0, false, false]);
    assert.equal(keyTo(ui.captions, 'm'), true);
    assert.equal(app.settings.sound, false);

    // Pages without a stage have no keys
    await navigate(window, '#page=bogus');
    assert.equal(keyDown(window, 'r').defaultPrevented, false);
    assert.equal(app.player.playing, false);
});


test('videoKeys', async () => {
    const window = windowNew('#page=video&quality=low');
    const app = await appMain(window);
    app.player.time = 100;
    app.settings.volume = 0.5;
    const calls = recordHandlers(app);
    const digits = [...'0123456789'];
    const keys = [
        ' ', 'k', 'ArrowLeft', 'ArrowRight', 'J', 'l', 'Home', 'End', ...digits, 'p', 'N', 'ArrowUp', 'ArrowDown', 'R', 'm', 'c', 'q', 'f',
        'Escape'
    ];
    assert.deepEqual(keys.map((key) => key.toLowerCase()).sort(), Object.keys(videoKeys).sort());
    for (const key of keys) {
        assert.equal(keyDown(window, key).defaultPrevented, true);
    }
    assert.deepEqual(calls.filter(([name]) => name !== 'onActivity'), [
        ['onPlay'], ['onPlay'], ['onSeek', 95], ['onSeek', 105], ['onSeek', 90], ['onSeek', 110], ['onSeek', 0], ['onSeek', reel.duration],
        ...digits.map((digit) => ['onSeek', reel.duration * Number(digit) / 10]),
        ['onChapter', -1], ['onChapter', 1], ['onVolume', 0.6], ['onVolume', 0.4], ['onRestart'], ['onToggle', 'sound'],
        ['onToggle', 'captions'], ['onQuality'], ['onFullscreen'], ['onEscape']
    ]);
});


test('viewerKeys', async () => {
    const window = windowNew('#page=viewer&quality=low');
    const app = await appMain(window);
    const calls = recordHandlers(app);
    const keys = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', '+', '=', '-', '_', ' ', 'D', 'l', 'r', 'q'];
    assert.deepEqual(keys.map((key) => key.toLowerCase()).sort(), Object.keys(viewerKeys).sort());
    for (const key of keys) {
        assert.equal(keyDown(window, key).defaultPrevented, true);
    }
    assert.deepEqual(calls.filter(([name]) => name !== 'onActivity'), [
        ['onRotate', -15, 0], ['onRotate', 15, 0], ['onRotate', 0, 10], ['onRotate', 0, -10], ['onZoom', 1.25], ['onZoom', 1.25],
        ['onZoom', 0.8], ['onZoom', 0.8], ['onToggle', 'autoRotate'], ['onToggle', 'drive'], ['onToggle', 'labels'], ['onReset'],
        ['onQuality']
    ]);
});


test('App.onPointerDown', async () => {
    const window = windowNew('#page=video&quality=low');
    const app = await appMain(window);
    window.now = 5000;
    pointerEvent(app, 'pointerdown', 100, 200);
    assert.deepEqual(app.pointer, {'lastX': 100, 'lastY': 200, 'startX': 100, 'startY': 200, 'isDrag': false, 'wasIdle': true});
    assert.deepEqual(window.pointerCaptures, [7]);

    // The pointer shows the video's controls
    assert.equal(app.lastActivity, 5000);
});


test('App.onPointerMove', async () => {
    const window = windowNew('#page=video&quality=low');
    window.sessionStorage.setItem(videoKey, JSON.stringify({'time': 0, 'playing': false}));
    const app = await appMain(window);
    window.flushFrames(1000);

    // A move without a pointer down is ignored
    pointerEvent(app, 'pointermove', 150, 150);
    assert.equal(app.pointer, null);

    // A small move isn't a drag
    pointerEvent(app, 'pointerdown', 100, 100);
    pointerEvent(app, 'pointermove', 103, 100);
    assert.deepEqual(app.pointer, {'lastX': 103, 'lastY': 100, 'startX': 100, 'startY': 100, 'isDrag': false, 'wasIdle': false});
    assert.equal(app.look.yaw, 0);
    assert.equal(window.frameCallbacks.size, 0);

    // A farther move is a drag - it looks around the film
    pointerEvent(app, 'pointermove', 107, 104);
    assert.deepEqual(app.pointer, {'lastX': 107, 'lastY': 104, 'startX': 100, 'startY': 100, 'isDrag': true, 'wasIdle': false});
    assert.equal(app.look.yaw, -0.02);
    assert.equal(app.look.pitch, 0.02);
    assert.equal(app.look.dragging, true);
    assert.equal(window.frameCallbacks.size, 1);

    // A drag that returns near its start is still a drag
    pointerEvent(app, 'pointermove', 103, 100);
    assert.equal(app.pointer.isDrag, true);
    assert.equal(app.look.yaw, 0);
    assert.equal(app.look.pitch, 0);
});


test('App.onPointerMove, viewer page', async () => {
    const window = windowNew('#page=viewer&quality=low');
    const app = await appMain(window);

    // A drag turns the camera
    pointerEvent(app, 'pointerdown', 100, 100);
    pointerEvent(app, 'pointermove', 120, 110);
    assert.equal(app.viewer.yaw, 24);
    assert.equal(app.viewer.pitch, 25);
    assert.equal(app.look.yaw, 0);
});


test('App.onPointerUp', async () => {
    const window = windowNew('#page=video&quality=low');
    window.sessionStorage.setItem(videoKey, JSON.stringify({'time': 0, 'playing': false}));
    const app = await appMain(window);
    window.flushFrames(1000);

    // A click plays the video
    overlayClick(app, 512, 300);
    assert.equal(app.pointer, null);
    assert.equal(app.player.playing, true);
    assert.equal(app.player.time, 0);
    assert.equal(window.frameCallbacks.size, 1);

    // The end of a drag lets go of the look
    pointerEvent(app, 'pointerdown', 512, 300);
    pointerEvent(app, 'pointermove', 540, 300);
    assert.equal(app.look.dragging, true);
    pointerEvent(app, 'pointerup', 540, 300);
    assert.equal(app.pointer, null);
    assert.equal(app.look.dragging, false);
    assert.equal(app.player.playing, true);

    // A pointer up without a pointer down is ignored
    pointerEvent(app, 'pointerup', 512, 300);
    assert.equal(app.player.playing, true);

    // A tap while the controls are hidden only shows them
    window.now = 10000;
    overlayClick(app, 512, 300);
    assert.equal(app.player.playing, true);
    assert.equal(app.lastActivity, 10000);
    overlayClick(app, 512, 300);
    assert.equal(app.player.playing, false);
});


test('App.onPointerUp, viewer page', async () => {
    const window = windowNew('#page=viewer&quality=low');
    window.localStorage.setItem(settingsKey, JSON.stringify({'autoRotate': false}));
    const app = await appMain(window);
    window.flushFrames(1000);

    // A click on the viewer does nothing but draw
    overlayClick(app, 512, 300);
    assert.equal(app.pointer, null);
    assert.deepEqual(app.viewer, playbackDefault.viewer);
    assert.equal(app.settings.autoRotate, false);
    assert.equal(window.frameCallbacks.size, 1);
});


test('App.onPointerCancel', async () => {
    const window = windowNew('#page=video&quality=low');
    window.sessionStorage.setItem(videoKey, JSON.stringify({'time': 0, 'playing': false}));
    const app = await appMain(window);
    window.flushFrames(1000);

    // A canceled pointer isn't a click
    pointerEvent(app, 'pointerdown', 100, 100);
    pointerEvent(app, 'pointercancel', 100, 100);
    assert.equal(app.pointer, null);
    assert.equal(window.frameCallbacks.size, 1);
    pointerEvent(app, 'pointerup', 100, 100);
    assert.equal(app.player.playing, false);

    // A canceled drag lets go of the look
    pointerEvent(app, 'pointerdown', 100, 100);
    pointerEvent(app, 'pointermove', 120, 100);
    assert.equal(app.look.dragging, true);
    pointerEvent(app, 'pointercancel', 120, 100);
    assert.equal(app.pointer, null);
    assert.equal(app.look.dragging, false);
    pointerEvent(app, 'pointermove', 140, 100);
    assert.equal(app.look.yaw, -0.1);
});


test('appPages', () => {
    // The spaceship's pages - with its viewer and about pages
    assert.deepEqual(appPages(spaceshipMovie).map(({name, title}) => `${name}: ${title}`), [
        'video: Video', 'storyboard: Storyboard', 'cast: Cast', 'viewer: Viewer', 'about: About'
    ]);

    // A movie without a viewer or an about page
    assert.deepEqual(appPages({...spaceshipMovie, 'viewer': null, 'aboutFn': null}).map(({name}) => name), ['video', 'storyboard', 'cast']);
});


test('headerElements', () => {
    const pages = appPages(spaceshipMovie);
    assert.deepEqual(headerElements('Spaceship Higgs-Boson', pages, 'cast'), {'html': 'header', 'elem': [
        {'html': 'b', 'elem': {'text': 'Spaceship Higgs-Boson'}},
        [
            {'html': 'a', 'attr': {'href': '#page=video'}, 'elem': {'text': 'Video'}},
            {'html': 'a', 'attr': {'href': '#page=storyboard'}, 'elem': {'text': 'Storyboard'}},
            {'html': 'span', 'attr': {'class': 'current'}, 'elem': {'text': 'Cast'}},
            {'html': 'a', 'attr': {'href': '#page=viewer'}, 'elem': {'text': 'Viewer'}},
            {'html': 'a', 'attr': {'href': '#page=about'}, 'elem': {'text': 'About'}}
        ]
    ]});
    assert.equal(headerElements('Title', pages, 'bogus').elem[1].length, pages.length);
    assert.ok(headerElements('Title', pages, 'bogus').elem[1].every((element) => element.html === 'a'));
});


test('drawPrompt', () => {
    const ctx = mockContext2D();
    drawPrompt(ctx, 'Click to play', 1000, 601);
    assert.deepEqual(ctx.calls, [
        ['beginPath'],
        ['roundRect', 381, 271, 238, 60, 10],
        ['fill'],
        ['stroke'],
        ['fillText', 'Click to play', 500, 308.5]
    ]);
    assert.equal(ctx.strokeStyle, accentColor);
    assert.equal(ctx.lineWidth, 1.5);
    assert.deepEqual(ctx.fills, [['Click to play', textColor, `bold 24px ${fontFamily}`, 'center']]);
});
