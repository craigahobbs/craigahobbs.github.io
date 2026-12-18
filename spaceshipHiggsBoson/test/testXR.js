// Licensed under the MIT License
// https://github.com/craigahobbs/craigahobbs.github.io/blob/main/LICENSE

import {ComfortRig, blinkAlpha, vrScale} from '../lib/comfort.js';
import {MockXRSession, MockXRWebGLLayer, mockXR, mockXRView, windowNew} from './mocks.js';
import {Renderer, farPlane} from '../lib/renderer.js';
import {VRSession, vrSupported} from '../lib/xr.js';
import {cinemaCuts, cinemaFrame} from '../lib/cinema.js';
import {filmScene, filmVariables, reel} from '../lib/film.js';
import {meshBox, meshProps, sceneAddMesh, sceneAddStars, sceneNew} from '../lib/scene.js';
import {strict as assert} from 'node:assert';
import {mat4Apply} from './util.js';
import test from 'node:test';


// The jsdom document - its canvases' WebGL contexts are mocks
const {document} = windowNew();


// The director's camera - ten units behind the origin, looking at it
const camera = {'eye': [0, 0, -10], 'target': [0, 0, 0], 'lens': 1};


// A film frame of the director's camera
function frameNew(time, fade = 0) {
    return {camera, 'sceneIndex': 0, 'shotIndex': 0, time, fade};
}


// Create a VR session on a mock XR. The session's frame function returns "film.frame" (and records its seconds in
// "film.seconds"), the select and end events are recorded in "events", and the renderer's render, drawPanel, and
// drawOverlays calls are recorded in "rendered".
function vrNew(cuts = []) {
    const xr = mockXR();
    const window = {'navigator': {xr}, 'XRWebGLLayer': MockXRWebGLLayer};
    const renderer = new Renderer(document.createElement('canvas').getContext('webgl'));
    renderer.gl.calls.length = 0;
    const rendered = [];
    for (const method of ['render', 'drawPanel', 'drawOverlays']) {
        const draw = renderer[method].bind(renderer);
        renderer[method] = (...args) => {
            rendered.push([method, ...args]);
            draw(...args);
        };
    }

    // The scene - a star and an opaque box
    const scene = sceneNew(camera, [0, 1, -1]);
    sceneAddStars(scene, [{'direction': [0, 0, 1], 'brightness': 1}], 0);
    const box = [];
    meshBox(box, [-1, -1, -1], [1, 1, 1], meshProps([200, 200, 200], 0.1, 1, false, 0));
    sceneAddMesh(scene, box, [1, 0, 0, 0, 1, 0, 0, 0, 1], [0, 0, 0]);
    const panel = {'key': 'titles', 'imageFn': () => ({'width': 1024, 'height': 512})};
    const film = {'frame': frameNew(1), 'seconds': []};
    const frameFn = (seconds) => {
        film.seconds.push(seconds);
        return {'frame': film.frame, scene, panel};
    };

    const events = [];
    const vr = new VRSession({
        window, renderer, cuts, frameFn, 'onSelect': () => events.push('select'), 'onEnd': () => events.push('end')
    });
    return {vr, xr, renderer, film, events, rendered, scene, panel};
}


// A pose at a point (meters)
function pose(point) {
    return {'transform': {'position': {'x': point[0], 'y': point[1], 'z': point[2]}}};
}


// An XR frame - the viewer's head pose (null for none) with its two eyes' views, and the controllers' grip poses by
// grip space. Its pose requests are recorded in "requests".
function xrFrameNew(head, grips = {}) {
    const xrFrame = {'requests': []};
    xrFrame.getViewerPose = (space) => {
        xrFrame.requests.push(['viewer', space]);
        return head !== null ? {...pose(head), 'views': [mockXRView(-0.032, 0), mockXRView(0.032, 800)]} : undefined;
    };
    xrFrame.getPose = (gripSpace, space) => {
        xrFrame.requests.push([gripSpace, space]);
        return grips[gripSpace];
    };
    return xrFrame;
}


// Call a session's animation frame callback
function frameCall(session, time, xrFrame) {
    session.frameCallbacks.at(-1)(time, xrFrame);
}


// Assert that numbers are near expected numbers
function assertNear(actual, expected) {
    assert.equal(actual.length, expected.length);
    actual.forEach((value, index) => {
        assert.ok(Math.abs(value - expected[index]) < 1e-6, `[${[...actual]}] is not near [${expected}]`);
    });
}


test('vrSupported', async () => {
    const xr = mockXR();
    assert.equal(await vrSupported({xr}), true);
});


test('vrSupported, not supported', async () => {
    const xr = mockXR();
    xr.supported = false;
    assert.equal(await vrSupported({xr}), false);
});


test('vrSupported, no XR', async () => {
    assert.equal(await vrSupported({}), false);
});


test('vrSupported, error', async () => {
    const xr = mockXR();
    xr.error = true;
    assert.equal(await vrSupported({xr}), false);
});


test('VRSession', () => {
    const {vr, renderer} = vrNew([5, 10]);
    assert.equal(vr.renderer, renderer);
    assert.deepEqual(vr.cuts, [5, 10]);
    assert.equal(vr.session, null);
    assert.ok(vr.rig instanceof ComfortRig);
    assert.equal(vr.grabs.size, 0);
    assert.equal(vr.pressed.size, 0);
    assert.equal(vr.lastTime, null);
});


test('VRSession.start', async () => {
    const {vr, xr, renderer} = vrNew();
    const {gl} = renderer;
    await vr.start();

    // The session renders to an XR WebGL layer of the renderer's (XR compatible) context
    assert.equal(xr.sessions.length, 1);
    const [session] = xr.sessions;
    assert.ok(session instanceof MockXRSession);
    assert.equal(vr.session, session);
    assert.deepEqual(gl.calls, [['makeXRCompatible']]);
    assert.ok(vr.layer instanceof MockXRWebGLLayer);
    assert.equal(vr.layer.session, session);
    assert.equal(vr.layer.gl, gl);
    assert.deepEqual(session.renderState, {'baseLayer': vr.layer, 'depthNear': 1, 'depthFar': farPlane * vrScale});
    assert.deepEqual(vr.space, {'space': 'local'});
    assert.deepEqual(session.referenceSpaces, ['local']);

    // The session's events, and its first animation frame
    assert.deepEqual(Object.keys(session.events).sort(), ['end', 'select', 'squeezeend', 'squeezestart']);
    assert.equal(session.frameCallbacks.length, 1);
});


test('VRSession.start, failure', async () => {
    const {vr, xr, renderer, events} = vrNew();
    renderer.gl.makeXRCompatible = () => Promise.reject(new Error('not compatible'));

    // A session that can't be set up is ended - and the error is thrown
    await assert.rejects(vr.start(), {'message': 'not compatible'});
    assert.equal(xr.sessions.length, 1);
    const [session] = xr.sessions;
    assert.equal(session.ended, true);
    assert.deepEqual(session.referenceSpaces, []);
    assert.equal(vr.session, null);
    assert.deepEqual(events, []);
    assert.deepEqual(session.frameCallbacks, []);
});


test('VRSession.end', async () => {
    const {vr, xr, renderer, events} = vrNew();
    const {gl} = renderer;

    // Ending a session that hasn't started does nothing
    vr.end();
    assert.deepEqual(events, []);

    // The session ends - the renderer draws to the canvas again
    await vr.start();
    const [session] = xr.sessions;
    vr.end();
    assert.equal(session.ended, true);
    assert.equal(vr.session, null);
    assert.deepEqual(gl.calls.at(-1), ['bindFramebuffer', gl.FRAMEBUFFER, null]);
    assert.deepEqual(events, ['end']);

    // Ending it again does nothing
    vr.end();
    assert.deepEqual(events, ['end']);
});


test('VRSession, select', async () => {
    const {vr, xr, events} = vrNew();
    await vr.start();
    xr.sessions[0].emit('select');
    assert.deepEqual(events, ['select']);
});


test('VRSession, squeeze', async () => {
    const {vr, xr} = vrNew();
    await vr.start();
    const [session] = xr.sessions;
    const inputSource = {'gripSpace': 'grip'};
    session.emit('squeezestart', {inputSource});
    assert.deepEqual([...vr.grabs], [[inputSource, null]]);
    session.emit('squeezeend', {inputSource});
    assert.equal(vr.grabs.size, 0);
});


test('VRSession.onFrame', async () => {
    const {vr, xr, renderer, film, rendered, scene, panel} = vrNew();
    const {gl} = renderer;
    await vr.start();
    const [session] = xr.sessions;
    gl.calls.length = 0;

    // The first frame - the viewer is placed at the director's camera, and each eye's view is drawn to the layer
    const xrFrame = xrFrameNew([0.1, 1.6, 0]);
    frameCall(session, 1000, xrFrame);
    assert.deepEqual(film.seconds, [0]);
    assert.equal(session.frameCallbacks.length, 2);
    assert.deepEqual(xrFrame.requests, [['viewer', vr.space]]);
    assert.deepEqual(gl.calls[0], ['bindFramebuffer', gl.FRAMEBUFFER, vr.layer.framebuffer]);
    assert.deepEqual(vr.rig.position, camera.eye);

    // The scene, through each eye's view - the rig puts the director's camera at the origin, looking along -z
    // (meters), and each eye's view is offset from it
    assert.deepEqual(rendered.map(([method]) => method), ['render', 'drawPanel', 'drawOverlays']);
    const [[, renderScene, views, options], [, panelViews, panelOptions], [, overlayViews, overlays]] = rendered;
    assert.equal(renderScene, scene);
    assert.deepEqual(views.map(({viewport}) => viewport), [[0, 0, 800, 800], [800, 0, 800, 800]]);
    const viewerPose = xrFrame.getViewerPose(vr.space);
    assert.deepEqual(views.map(({projection}) => projection), viewerPose.views.map(({projectionMatrix}) => projectionMatrix));
    assert.deepEqual(views.map(({local}) => local), viewerPose.views.map(({transform}) => transform.inverse.matrix));
    assertNear(mat4Apply(views[0].view, [...camera.eye, 1]), [0.032, 0, 0, 1]);
    assertNear(mat4Apply(views[0].view, [...camera.target, 1]), [0.032, 0, -100, 1]);
    assertNear(mat4Apply(views[1].view, [...camera.target, 1]), [-0.032, 0, -100, 1]);

    // The eye is the viewer's head, in the scene, and the scene pixel's size is the flat film's
    assertNear(options.eye, [0.01, 0.16, -10]);
    assert.deepEqual({...options, 'eye': null}, {'eye': null, 'pixelScale': 800 / 2 / 900, 'background': false, 'labels': true});

    // The titles and captions panel, and the overlays - no vignette, fade, or blink
    assert.equal(panelViews, views);
    assert.deepEqual(panelOptions, {...panel, 'center': [0, -0.45, -3], 'width': 2.6});
    assert.equal(overlayViews, views);
    assert.deepEqual(overlays, [['black', 0, [0.45, 1.1]], ['black', 0, [-2, -1]]]);

    // Each eye's star and box, and the panel
    assert.equal(gl.calls.filter(([name]) => name === 'drawArrays').length, 6);

    // The next frames - the time since the last frame, at most a tenth of a second
    frameCall(session, 1016, xrFrameNew([0, 0, 0]));
    frameCall(session, 3000, xrFrameNew([0, 0, 0]));
    assert.deepEqual(film.seconds, [0, 0.016, 0.1]);
    assert.equal(session.frameCallbacks.length, 4);
    assert.equal(rendered.length, 9);
    assertNear(rendered[6][3].eye, camera.eye);
});


test('VRSession.onFrame, no pose', async () => {
    const {vr, xr, renderer, film, rendered} = vrNew();
    const {gl} = renderer;
    await vr.start();
    const [session] = xr.sessions;
    gl.calls.length = 0;

    // The film advances and the viewer is placed, but nothing is drawn
    frameCall(session, 1000, xrFrameNew(null));
    assert.deepEqual(film.seconds, [0]);
    assert.deepEqual(vr.rig.position, camera.eye);
    assert.equal(session.frameCallbacks.length, 2);
    assert.deepEqual(rendered, []);
    assert.deepEqual(gl.calls, []);
});


test('VRSession.onFrame, grab', async () => {
    const {vr, xr, rendered} = vrNew();
    await vr.start();
    const [session] = xr.sessions;
    const inputSource = {'gripSpace': 'grip'};
    session.emit('squeezestart', {inputSource});

    // The first grab pose is where the pull starts
    const xrFrame = xrFrameNew([0, 0, 0], {'grip': pose([0, 0, 0])});
    frameCall(session, 1000, xrFrame);
    assert.deepEqual(xrFrame.requests, [['grip', vr.space], ['viewer', vr.space]]);
    assert.deepEqual(vr.grabs.get(inputSource), [0, 0, 0]);
    assert.deepEqual(vr.rig.offset, [0, 0, 0]);

    // The viewer pulls themselves - they move opposite the hand (a tenth of the hand's movement, in scene units)
    frameCall(session, 1016, xrFrameNew([0, 0, 0], {'grip': pose([0.5, 0, 0])}));
    assert.deepEqual(vr.grabs.get(inputSource), [0.5, 0, 0]);
    assertNear(vr.rig.offset, [-0.05, 0, 0]);
    assertNear(rendered.at(-3)[3].eye, [-0.05, 0, -10]);

    // The controller isn't tracked - the grab holds
    frameCall(session, 1032, xrFrameNew([0, 0, 0]));
    assert.deepEqual(vr.grabs.get(inputSource), [0.5, 0, 0]);
    assertNear(vr.rig.offset, [-0.05, 0, 0]);

    // The pull continues from the last tracked pose
    frameCall(session, 1048, xrFrameNew([0, 0, 0], {'grip': pose([0.5, 0.2, 0])}));
    assertNear(vr.rig.offset, [-0.05, -0.02, 0]);

    // The grab ends
    session.emit('squeezeend', {inputSource});
    const xrFrameEnd = xrFrameNew([0, 0, 0], {'grip': pose([1, 1, 1])});
    frameCall(session, 1064, xrFrameEnd);
    assert.deepEqual(xrFrameEnd.requests, [['viewer', vr.space]]);
    assertNear(vr.rig.offset, [-0.05, -0.02, 0]);
});


test('VRSession.onFrame, recenter', async () => {
    const {vr, xr} = vrNew();
    await vr.start();
    const [session] = xr.sessions;

    // A controller without a gamepad, a gamepad without a thumbstick, and a gamepad with one
    const buttons = [{'pressed': false}, {'pressed': false}, {'pressed': false}, {'pressed': false}];
    const thumbstick = {'gamepad': {buttons}};
    session.inputSources = [{}, {'gamepad': {'buttons': [{'pressed': true}]}}, thumbstick];
    frameCall(session, 1000, xrFrameNew([0, 0, 0]));
    assert.equal(vr.pressed.size, 0);
    vr.rig.pull([1, 0, 0]);
    assertNear(vr.rig.offset, [-0.1, 0, 0]);

    // The thumbstick press recenters the viewer
    buttons[3].pressed = true;
    frameCall(session, 1016, xrFrameNew([0, 0, 0]));
    assert.deepEqual(vr.rig.offset, [0, 0, 0]);
    assert.deepEqual([...vr.pressed], [thumbstick]);

    // Holding the thumbstick doesn't recenter the viewer again
    vr.rig.pull([1, 0, 0]);
    frameCall(session, 1032, xrFrameNew([0, 0, 0]));
    assertNear(vr.rig.offset, [-0.1, 0, 0]);

    // Release, and press again
    buttons[3].pressed = false;
    frameCall(session, 1048, xrFrameNew([0, 0, 0]));
    assert.equal(vr.pressed.size, 0);
    assertNear(vr.rig.offset, [-0.1, 0, 0]);
    buttons[3].pressed = true;
    frameCall(session, 1064, xrFrameNew([0, 0, 0]));
    assert.deepEqual(vr.rig.offset, [0, 0, 0]);
});


test('VRSession.onFrame, overlays', async () => {
    const {vr, xr, film, rendered} = vrNew([1.05]);
    await vr.start();
    const [session] = xr.sessions;
    const overlays = () => rendered.at(-1)[2];

    // The blink before a cut
    film.frame = frameNew(1, 0.2);
    frameCall(session, 1000, xrFrameNew([0, 0, 0]));
    const blink = blinkAlpha([1.05], 1);
    assert.ok(blink > 0.2);
    assert.deepEqual(overlays(), [['black', 0, [0.45, 1.1]], ['black', blink, [-2, -1]]]);

    // The fade, when it's darker than the blink
    film.frame = frameNew(1, 0.9);
    frameCall(session, 1016, xrFrameNew([0, 0, 0]));
    assert.deepEqual(overlays(), [['black', 0, [0.45, 1.1]], ['black', 0.9, [-2, -1]]]);

    // The director's camera moves quickly - the comfort vignette narrows the view
    film.frame = {...frameNew(1.5), 'camera': {...camera, 'eye': [5, 0, -10]}};
    frameCall(session, 1116, xrFrameNew([0, 0, 0]));
    assert.ok(vr.rig.vignette > 0);
    assert.deepEqual(overlays(), [['black', vr.rig.vignette, [0.45, 1.1]], ['black', 0, [-2, -1]]]);
});


test('VRSession.onFrame, film', async () => {
    const xr = mockXR();
    const renderer = new Renderer(document.createElement('canvas').getContext('webgl'));
    const {gl} = renderer;
    const titles = [];
    const events = [];
    let time = 84;
    const vr = new VRSession({
        'window': {'navigator': {xr}, 'XRWebGLLayer': MockXRWebGLLayer},
        renderer,
        'cuts': cinemaCuts(reel),
        'frameFn': (seconds) => {
            time += seconds;
            const frame = cinemaFrame(reel, time, filmVariables);
            return {frame, 'scene': filmScene(frame, 0), 'panel': {'key': frame.sceneTitle, 'imageFn': () => {
                titles.push(frame.sceneTitle);
                return {'width': 1024, 'height': 512};
            }}};
        },
        'onSelect': () => events.push('select'),
        'onEnd': () => events.push('end')
    });
    await vr.start();
    const [session] = xr.sessions;
    frameCall(session, 1000, xrFrameNew([0, 0, 0]));
    frameCall(session, 1016, xrFrameNew([0, 0, 0]));

    // The film's scene is drawn in each eye, with its labels, and the panel's image is drawn once
    const viewports = gl.calls.filter(([name]) => name === 'viewport').slice(0, 2);
    assert.deepEqual(viewports, [['viewport', 0, 0, 800, 800], ['viewport', 800, 0, 800, 800]]);
    assert.ok(renderer.imageTextures.size > 1);
    assert.deepEqual(titles, ['Outbound']);
    assert.equal(vr.rig.shot, '3.1');
    assert.equal(vr.rig.time, 84.016);

    // The viewer selects, and leaves VR
    session.emit('select');
    vr.end();
    assert.deepEqual(events, ['select', 'end']);
});
