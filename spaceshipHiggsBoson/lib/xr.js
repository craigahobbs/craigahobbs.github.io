// Licensed under the MIT License
// https://github.com/craigahobbs/craigahobbs.github.io/blob/main/LICENSE

/**
 * The film in VR, with WebXR - the viewer sits in the film's scene at the director's camera (see
 * [module:lib/comfort]{@link module:lib/comfort}), with the titles and the captions on a panel ahead
 *
 * @module lib/xr
 */

import {ComfortRig, blinkAlpha, vrScale} from './comfort.js';
import {mat4Mul, vecSub} from './math3d.js';
import {farPlane} from './renderer.js';


// The panel of titles and captions - its center (meters, in the VR reference space - ahead, and below eye level) and
// its width (meters)
const panelCenter = [0, -0.45, -3];
const panelWidth = 2.6;


// The vignette's start and end radii (1 is the eye's view's edge)
const vignetteRange = [0.45, 1.1];


// The scene pixel's size in a VR view - a flat film's focal length, in pixels
const flatFocal = 900;


// The button that recenters the viewer - the thumbstick's press, in the xr-standard gamepad mapping
const recenterButton = 3;


/**
 * Is VR supported?
 *
 * @param {Navigator} navigator - The navigator
 * @returns {Promise<boolean>}
 */
export async function vrSupported(navigator) {
    try {
        return 'xr' in navigator && await navigator.xr.isSessionSupported('immersive-vr');
    } catch {
        return false;
    }
}


/**
 * A VR session of the film
 */
export class VRSession {
    /**
     * Create a VR session
     *
     * @param {Object} options - The options
     * @param {Window} options.window - The window - its navigator and XRWebGLLayer class
     * @param {module:lib/renderer.Renderer} options.renderer - The renderer
     * @param {number[]} options.cuts - The film's cuts - their times, in seconds
     * @param {function} options.frameFn - The frame function, frameFn(seconds) - it advances the film, and returns its
     *     "frame", its "scene", and its "panel" (the "key" and "imageFn" of the titles and captions panel's image)
     * @param {function} options.onSelect - The function that's called when the viewer selects (pulls a trigger)
     * @param {function} options.onEnd - The function that's called when the session ends
     */
    constructor({window, renderer, cuts, frameFn, onSelect, onEnd}) {
        this.window = window;
        this.renderer = renderer;
        this.cuts = cuts;
        this.frameFn = frameFn;
        this.onSelect = onSelect;
        this.onEnd = onEnd;
        this.session = null;
        this.rig = new ComfortRig();
        this.grabs = new Map();
        this.pressed = new Set();
        this.lastTime = null;
    }

    /**
     * Start the session. Call it from a click.
     *
     * @returns {Promise}
     */
    async start() {
        const {gl} = this.renderer;
        const session = await this.window.navigator.xr.requestSession('immersive-vr');

        // A session that can't be set up is ended
        try {
            await gl.makeXRCompatible();
            this.layer = new this.window.XRWebGLLayer(session, gl);
            session.updateRenderState({'baseLayer': this.layer, 'depthNear': 1, 'depthFar': farPlane * vrScale});
            this.space = await session.requestReferenceSpace('local');
        } catch (error) {
            session.end();
            throw error;
        }
        session.addEventListener('end', () => {
            gl.bindFramebuffer(gl.FRAMEBUFFER, null);
            this.session = null;
            this.onEnd();
        });
        session.addEventListener('select', () => this.onSelect());
        session.addEventListener('squeezestart', (event) => this.grabs.set(event.inputSource, null));
        session.addEventListener('squeezeend', (event) => this.grabs.delete(event.inputSource));
        this.session = session;
        session.requestAnimationFrame((time, xrFrame) => this.onFrame(time, xrFrame));
    }

    /**
     * End the session
     */
    end() {
        if (this.session !== null) {
            this.session.end();
        }
    }

    // Draw a frame - in the session's animation frame
    onFrame(time, xrFrame) {
        const {session, rig, renderer} = this;
        session.requestAnimationFrame((timeNext, xrFrameNext) => this.onFrame(timeNext, xrFrameNext));
        const seconds = this.lastTime === null ? 0 : Math.min(0.1, (time - this.lastTime) / 1000);
        this.lastTime = time;
        const {frame, scene, panel} = this.frameFn(seconds);

        // The viewer pulls themselves with a squeezed controller, and recenters with a thumbstick press
        for (const [source, last] of this.grabs) {
            const pose = xrFrame.getPose(source.gripSpace, this.space) ?? null;
            if (pose !== null) {
                const {position} = pose.transform;
                const point = [position.x, position.y, position.z];
                if (last !== null) {
                    rig.pull(vecSub(point, last));
                }
                this.grabs.set(source, point);
            }
        }
        for (const source of session.inputSources) {
            const isPressed = source.gamepad?.buttons[recenterButton]?.pressed ?? false;
            if (isPressed && !this.pressed.has(source)) {
                rig.recenter();
            }
            if (isPressed) {
                this.pressed.add(source);
            } else {
                this.pressed.delete(source);
            }
        }

        // Place the viewer, and draw each eye's view
        rig.update(frame, seconds);
        const pose = xrFrame.getViewerPose(this.space) ?? null;
        if (pose === null) {
            return;
        }
        const {gl} = renderer;
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.layer.framebuffer);
        const rigMatrix = rig.matrix();
        const views = pose.views.map((view) => {
            const {'x': left, 'y': bottom, width, height} = this.layer.getViewport(view);
            const local = view.transform.inverse.matrix;
            const viewport = [left, bottom, width, height];
            return {viewport, 'projection': view.projectionMatrix, local, 'view': mat4Mul(local, rigMatrix)};
        });
        const [{projection, viewport}] = views;
        const head = pose.transform.position;
        renderer.render(scene, views, {
            'eye': rig.scenePoint([head.x, head.y, head.z]),
            'pixelScale': projection[5] * viewport[3] / 2 / flatFocal,
            'background': false,
            'labels': true
        });
        renderer.drawPanel(views, {...panel, 'center': panelCenter, 'width': panelWidth});
        renderer.drawOverlays(views, [
            ['black', rig.vignette, vignetteRange],
            ['black', Math.max(frame.fade, blinkAlpha(this.cuts, frame.time)), [-2, -1]]
        ]);
    }
}
