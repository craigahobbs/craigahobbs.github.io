// Licensed under the MIT License
// https://github.com/craigahobbs/craigahobbs.github.io/blob/main/LICENSE

import {JSDOM} from 'jsdom/lib/api.js';


// The WebGL constants that the renderer uses
const glConstants = [
    'ARRAY_BUFFER', 'BACK', 'BLEND', 'CLAMP_TO_EDGE', 'COLOR_BUFFER_BIT', 'COMPILE_STATUS', 'CULL_FACE', 'CW',
    'DEPTH_BUFFER_BIT', 'DEPTH_TEST', 'FLOAT', 'FRAGMENT_SHADER', 'FRAMEBUFFER', 'LEQUAL', 'LINEAR', 'LINEAR_MIPMAP_LINEAR',
    'LINK_STATUS', 'ONE', 'ONE_MINUS_SRC_ALPHA', 'POINTS', 'POLYGON_OFFSET_FILL', 'REPEAT', 'RGBA', 'SCISSOR_TEST', 'STATIC_DRAW',
    'STREAM_DRAW', 'TEXTURE0', 'TEXTURE1', 'TEXTURE2', 'TEXTURE_2D', 'TEXTURE_MAG_FILTER', 'TEXTURE_MIN_FILTER', 'TEXTURE_WRAP_S',
    'TEXTURE_WRAP_T', 'TRIANGLES', 'UNPACK_PREMULTIPLY_ALPHA_WEBGL', 'UNSIGNED_BYTE', 'VERTEX_SHADER'
];


// The WebGL methods that the renderer uses that return nothing
const glVoidMethods = [
    'activeTexture', 'attachShader', 'bindBuffer', 'bindFramebuffer', 'bindTexture', 'blendFunc', 'bufferData', 'clear',
    'clearColor', 'compileShader', 'cullFace', 'depthFunc', 'depthMask', 'disable', 'disableVertexAttribArray', 'drawArrays',
    'enable', 'enableVertexAttribArray', 'frontFace', 'generateMipmap', 'linkProgram', 'pixelStorei', 'polygonOffset', 'scissor',
    'shaderSource', 'texImage2D', 'texParameterf', 'texParameteri', 'uniform1f', 'uniform1i', 'uniform2f', 'uniform2fv',
    'uniform3f', 'uniform3fv', 'uniform4fv', 'uniformMatrix4fv', 'useProgram', 'vertexAttribPointer', 'viewport'
];


/**
 * Create a mock WebGL context that records what's done with it
 *
 * - "calls" are the calls that were made, in order - each [name, ...args]
 * - each constant is a distinct number - e.g. gl.TRIANGLES
 * - created objects (programs, shaders, buffers, and textures) are {kind, id} objects
 * - "compileStatus" and "linkStatus" are the status getShaderParameter and getProgramParameter return (true)
 * - getAttribLocation returns each attribute name's index in the order they were first looked up
 * - getUniformLocation returns a {uniform} object of the uniform's name
 * - getExtension returns the "extensions" object's extension of the name, or null (there are none by default)
 * - makeXRCompatible returns a promise that resolves
 *
 * @param {?HTMLCanvasElement} canvas - The context's canvas
 * @returns {Object}
 */
export function mockGL(canvas = null) {
    const gl = {canvas, 'calls': [], 'compileStatus': true, 'linkStatus': true, 'extensions': {}};
    glConstants.forEach((name, ixConstant) => {
        gl[name] = 0x1000 + ixConstant;
    });
    const method = (name, resultFn) => {
        gl[name] = (...args) => {
            gl.calls.push([name, ...args]);
            return resultFn(...args);
        };
    };
    for (const name of glVoidMethods) {
        method(name, () => undefined);
    }
    let objectCount = 0;
    const objectNew = (kind) => () => {
        objectCount += 1;
        return {kind, 'id': objectCount};
    };
    method('createBuffer', objectNew('buffer'));
    method('createProgram', objectNew('program'));
    method('createShader', objectNew('shader'));
    method('createTexture', objectNew('texture'));
    const attributes = [];
    method('getAttribLocation', (program, name) => {
        if (!attributes.includes(name)) {
            attributes.push(name);
        }
        return attributes.indexOf(name);
    });
    method('getUniformLocation', (program, name) => ({'uniform': name}));
    method('getShaderParameter', () => gl.compileStatus);
    method('getProgramParameter', () => gl.linkStatus);
    method('getShaderInfoLog', () => 'shader log');
    method('getProgramInfoLog', () => 'program log');
    method('getExtension', (name) => gl.extensions[name] ?? null);
    method('makeXRCompatible', () => Promise.resolve());
    return gl;
}


/**
 * Create a mock 2D canvas context that records what's done with it
 *
 * - "calls" are the method calls that were made, in order - each [name, ...args] - and "fills" are the fillText calls'
 *   text, fill style, font, and alignment - each [text, fillStyle, font, textAlign]
 * - properties (fillStyle, font, globalAlpha, ...) are plain properties
 * - measureText returns a width of 0.5 times the font's size per character
 *
 * @param {?HTMLCanvasElement} canvas - The context's canvas
 * @returns {Object}
 */
export function mockContext2D(canvas = null) {
    const ctx = {
        canvas, 'calls': [], 'fills': [],
        'fillStyle': '#000', 'strokeStyle': '#000', 'font': '10px sans-serif', 'globalAlpha': 1, 'lineWidth': 1,
        'textAlign': 'start', 'textBaseline': 'alphabetic'
    };
    for (const name of [
        'beginPath', 'clearRect', 'clip', 'drawImage', 'fill', 'fillRect', 'lineTo', 'moveTo', 'rect', 'restore', 'roundRect', 'save',
        'scale', 'setTransform', 'stroke'
    ]) {
        ctx[name] = (...args) => {
            ctx.calls.push([name, ...args]);
        };
    }
    ctx.fillText = (text, ...args) => {
        ctx.calls.push(['fillText', text, ...args]);
        ctx.fills.push([text, ctx.fillStyle, ctx.font, ctx.textAlign]);
    };
    ctx.measureText = (text) => ({'width': text.length * 0.5 * Number.parseFloat(/(\d+(?:\.\d+)?)px/.exec(ctx.font)[1])});
    return ctx;
}


/**
 * Create a mock audio parameter - its "events" are its scheduled values, in order: ["set", value, time],
 * ["exponential", value, time], and ["target", value, time, timeConstant]
 *
 * @param {number} value - The parameter's value
 * @returns {Object}
 */
export function mockParam(value) {
    const param = {value, 'events': []};
    param.setValueAtTime = (eventValue, time) => {
        param.events.push(['set', eventValue, time]);
    };
    param.exponentialRampToValueAtTime = (eventValue, time) => {
        param.events.push(['exponential', eventValue, time]);
    };
    param.setTargetAtTime = (eventValue, time, timeConstant) => {
        param.events.push(['target', eventValue, time, timeConstant]);
    };
    return param;
}


/**
 * A mock Web Audio context that records what's done with it
 *
 * - "options" are the constructor's options
 * - "nodes" are the nodes that were created, in order - each has its "kind" ("gain", "oscillator", "bufferSource",
 *   "biquadFilter", "stereoPanner", or "dynamicsCompressor") and its "connections" (the nodes and the params it was
 *   connected to). The "destination" is a node of the "destination" kind.
 * - oscillators and buffer sources have the "startTime" and "stopTime" they were started and stopped at (null if they
 *   weren't), and "ended()" calls their "onended" handler
 * - "buffers" are the buffers that were created, in order - each's "channels" are its channels' samples
 * - "state" is "suspended" until resume() is called, which returns a promise that resolves - or rejects, if
 *   "resumeError" is true
 * - "currentTime" is settable
 */
export class MockAudioContext {
    /**
     * Create a mock audio context
     *
     * @param {Object} options - The options
     */
    constructor(options) {
        this.options = options;
        this.nodes = [];
        this.buffers = [];
        this.currentTime = 0;
        this.state = 'suspended';
        this.resumeError = false;
        this.destination = this.node('destination', {});
        this.nodes.pop();
    }

    // Create a node
    node(kind, members) {
        const node = {kind, 'connections': [], ...members};
        node.connect = (target) => {
            node.connections.push(target);
            return target;
        };
        this.nodes.push(node);
        return node;
    }

    // Create a scheduled source node
    source(kind, members) {
        const source = this.node(kind, {'startTime': null, 'stopTime': null, 'onended': null, ...members});
        source.start = (time = 0) => {
            source.startTime = time;
        };
        source.stop = (time = this.currentTime) => {
            source.stopTime = time;
        };
        source.ended = () => source.onended();
        return source;
    }

    resume() {
        if (this.resumeError) {
            return Promise.reject(new Error('resume error'));
        }
        this.state = 'running';
        return Promise.resolve();
    }

    createGain() {
        return this.node('gain', {'gain': mockParam(1)});
    }

    createOscillator() {
        return this.source('oscillator', {'type': 'sine', 'frequency': mockParam(440)});
    }

    createBufferSource() {
        return this.source('bufferSource', {'buffer': null, 'loop': false, 'playbackRate': mockParam(1)});
    }

    createBiquadFilter() {
        return this.node('biquadFilter', {'type': 'lowpass', 'frequency': mockParam(350), 'Q': mockParam(1)});
    }

    createStereoPanner() {
        return this.node('stereoPanner', {'pan': mockParam(0)});
    }

    createDynamicsCompressor() {
        return this.node('dynamicsCompressor', {
            'threshold': mockParam(-24), 'knee': mockParam(30), 'ratio': mockParam(12), 'attack': mockParam(0.003),
            'release': mockParam(0.25)
        });
    }

    createBuffer(numberOfChannels, length, sampleRate) {
        const channels = Array.from({'length': numberOfChannels}, () => new Float32Array(length));
        const buffer = {
            numberOfChannels, length, sampleRate, channels,
            'duration': length / sampleRate,
            'copyToChannel': (samples, channel) => channels[channel].set(samples)
        };
        this.buffers.push(buffer);
        return buffer;
    }
}


/**
 * A mock module worker - "url" and "options" are its constructor's arguments, "messages" are the messages posted to
 * it, "terminated" is true once it's terminated, and "reply(data)" and "fail()" send it a message or an error event
 */
export class MockWorker {
    /**
     * Create a mock worker
     *
     * @param {string} url - The worker's URL
     * @param {Object} options - The worker's options
     */
    constructor(url, options) {
        this.url = url;
        this.options = options;
        this.messages = [];
        this.listeners = {'message': [], 'error': []};
        this.terminated = false;
    }

    addEventListener(type, listener) {
        this.listeners[type].push(listener);
    }

    postMessage(message) {
        this.messages.push(message);
    }

    terminate() {
        this.terminated = true;
    }

    reply(data) {
        for (const listener of this.listeners.message) {
            listener({data});
        }
    }

    fail() {
        for (const listener of this.listeners.error) {
            listener({});
        }
    }
}


/**
 * A mock XR session - "events" are its event listeners by type ("emit(type, event)" calls the type's listener, if
 * there is one), "renderState" is the state it was given, "referenceSpaces" are the types of the reference spaces it
 * was asked for, "frameCallbacks" are the animation frame callbacks it was given, "inputSources" are its input
 * sources, and "ended" is true once it's ended (which emits "end")
 */
export class MockXRSession {
    constructor() {
        this.events = {};
        this.renderState = null;
        this.referenceSpaces = [];
        this.frameCallbacks = [];
        this.inputSources = [];
        this.ended = false;
    }

    addEventListener(type, listener) {
        this.events[type] = listener;
    }

    emit(type, event = {}) {
        this.events[type]?.(event);
    }

    updateRenderState(state) {
        this.renderState = state;
    }

    requestReferenceSpace(type) {
        this.referenceSpaces.push(type);
        return Promise.resolve({'space': type});
    }

    requestAnimationFrame(callback) {
        this.frameCallbacks.push(callback);
    }

    end() {
        this.ended = true;
        this.emit('end');
    }
}


/**
 * A mock XR WebGL layer - its framebuffer, and each view's "viewport" ("views" are the views whose viewports were
 * asked for, in order)
 */
export class MockXRWebGLLayer {
    /**
     * Create a mock XR WebGL layer
     *
     * @param {Object} session - The session
     * @param {Object} gl - The WebGL context
     */
    constructor(session, gl) {
        this.session = session;
        this.gl = gl;
        this.framebuffer = {'kind': 'framebuffer'};
        this.views = [];
    }

    getViewport(view) {
        this.views.push(view);
        return view.viewport;
    }
}


/**
 * Create a mock XR view - an eye's view of 800 x 800 pixels with a 90-degree field of view, offset from the head on
 * the x-axis
 *
 * @param {number} eyeX - The eye's offset (meters)
 * @param {number} viewportX - The eye's viewport's x
 * @returns {Object}
 */
export function mockXRView(eyeX, viewportX) {
    const far = 200000;
    return {
        'projectionMatrix': new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -(far + 1) / (far - 1), -1, 0, 0, -2 * far / (far - 1), 0]),
        'transform': {'inverse': {'matrix': new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -eyeX, 0, 0, 1])}},
        'viewport': {'x': viewportX, 'y': 0, 'width': 800, 'height': 800}
    };
}


/**
 * Create a mock navigator.xr - "supported" is what isSessionSupported resolves, "error" makes it reject, and
 * "sessions" are the sessions requestSession created
 *
 * @returns {Object}
 */
export function mockXR() {
    const xr = {'supported': true, 'error': false, 'sessions': []};
    xr.isSessionSupported = (mode) => {
        if (xr.error) {
            return Promise.reject(new Error(mode));
        }
        return Promise.resolve(xr.supported);
    };
    xr.requestSession = () => {
        const session = new MockXRSession();
        xr.sessions.push(session);
        return Promise.resolve(session);
    };
    return xr;
}


/**
 * Create a jsdom window for the application, with the mocks installed:
 *
 * - canvases' getContext returns a mock 2D context ("2d") or a mock WebGL context ("webgl") - the same one each time
 * - "AudioContext" is MockAudioContext, "Worker" is MockWorker, and "XRWebGLLayer" is MockXRWebGLLayer
 * - "navigator.xr" is a mock XR (see mockXR), if "xr" is true
 * - requestAnimationFrame queues its callbacks in "frameCallbacks" (a Map of ID to callback - cancelAnimationFrame removes
 *   them), and "flushFrames(now)" calls the queued callbacks
 * - performance.now() returns "now" (settable, 0)
 * - elements' setPointerCapture records its pointer ID in "pointerCaptures"
 * - the page's layout - the stage's size (elements' clientWidth and clientHeight) is the window less the 44-pixel header,
 *   or the whole window when it fills the screen or the window (its "full-window" class)
 * - "ResizeObserver" observes elements (in each "resizeObservers" observer's "elements"), and "flushResizes()" calls the
 *   observers of elements
 *
 * @param {string} hash - The URL's hash
 * @param {boolean} xr - If true, the navigator has a mock XR
 * @returns {Window}
 */
export function windowNew(hash = '', xr = false) {
    const {window} = new JSDOM('', {'url': `https://craigahobbs.github.io/spaceshipHiggsBoson/${hash}`});
    const contexts = new WeakMap();
    window.HTMLCanvasElement.prototype.getContext = function getContext(type) {
        if (!contexts.has(this)) {
            contexts.set(this, type === '2d' ? mockContext2D(this) : mockGL(this));
        }
        return contexts.get(this);
    };
    window.AudioContext = MockAudioContext;
    window.Worker = MockWorker;
    window.XRWebGLLayer = MockXRWebGLLayer;
    if (xr) {
        Object.defineProperty(window.navigator, 'xr', {'value': mockXR()});
    }
    window.frameCallbacks = new Map();
    let frameCount = 0;
    window.requestAnimationFrame = (callback) => {
        frameCount += 1;
        window.frameCallbacks.set(frameCount, callback);
        return frameCount;
    };
    window.cancelAnimationFrame = (id) => {
        window.frameCallbacks.delete(id);
    };
    window.flushFrames = (now) => {
        const callbacks = [...window.frameCallbacks.values()];
        window.frameCallbacks.clear();
        for (const callback of callbacks) {
            callback(now);
        }
    };
    window.now = 0;
    Object.defineProperty(window.performance, 'now', {'value': () => window.now});
    window.pointerCaptures = [];
    window.HTMLElement.prototype.setPointerCapture = (pointerId) => {
        window.pointerCaptures.push(pointerId);
    };

    // The page's layout
    Object.defineProperty(window.HTMLElement.prototype, 'clientWidth', {
        get() {
            return window.innerWidth;
        }
    });
    Object.defineProperty(window.HTMLElement.prototype, 'clientHeight', {
        get() {
            const isFull = this.classList.contains('full-window') || window.document.fullscreenElement === this;
            return window.innerHeight - (isFull ? 0 : 44);
        }
    });

    // Resize observers
    window.resizeObservers = [];
    window.ResizeObserver = class ResizeObserver {
        constructor(callback) {
            this.callback = callback;
            this.elements = [];
            window.resizeObservers.push(this);
        }

        observe(element) {
            this.elements.push(element);
        }

        disconnect() {
            this.elements = [];
        }
    };
    window.flushResizes = () => {
        for (const observer of window.resizeObservers) {
            if (observer.elements.length !== 0) {
                observer.callback(observer.elements.map((target) => ({target})));
            }
        }
    };
    return window;
}
