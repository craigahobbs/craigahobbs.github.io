// Licensed under the MIT License
// https://github.com/craigahobbs/craigahobbs.github.io/blob/main/LICENSE

/**
 * The movie player - Spaceship Higgs-Boson's, which plays any [movie]{@link module:lib/movie~Movie}.
 *
 * The application's pages are the movie's film - with its dialogue said aloud, closed captions, sound effects, and a
 * score, which can be watched in VR - its storyboard and cast, and the movie's viewer (its subject in 3D) and about
 * pages, if it has them. The 3D renderer adjusts its detail to the machine's measured performance.
 *
 * @module lib/app
 */

import {Renderer, drawLabels, flatView} from './renderer.js';
import {Stills, castPage, storyboardPage} from './pages.js';
import {VRSession, vrSupported} from './xr.js';
import {accentColor, fontFamily, overlayStyle, textColor} from './style.js';
import {
    cinemaChapterTime, cinemaCuts, cinemaFrame, cinemaOverlay, cinemaSceneIndex, cinemaTimeText, drawText
} from './cinema.js';
import {qualityLevels, viewerPitch, viewerYaw} from './models.js';
import {FilmPlayer} from './player.js';
import {LookAround} from './comfort.js';
import {Music} from './music.js';
import {Output} from './audio.js';
import {Voices} from './voice.js';
import {cameraTurn} from './scene.js';
import {renderElements} from './elements.js';


/**
 * A movie's pages - the video, the storyboard, and the cast, and the viewer and the about page if the movie has them
 *
 * @param {module:lib/movie~Movie} movie - The movie
 * @returns {Object[]} The pages - each its "name" and "title"
 */
export function appPages(movie) {
    return [
        {'name': 'video', 'title': 'Video'},
        {'name': 'storyboard', 'title': 'Storyboard'},
        {'name': 'cast', 'title': 'Cast'},
        movie.viewer !== null ? {'name': 'viewer', 'title': 'Viewer'} : null,
        movie.aboutFn !== null ? {'name': 'about', 'title': 'About'} : null
    ].filter((page) => page !== null);
}


// The storage key of the user settings (local storage) - the player's, which every movie shares
const settingsKey = 'spaceshipHiggsBoson';


// The heads-up display's height - the top letterbox bar's - in pixels
const hudHeight = 44;


/**
 * The default user settings
 *
 * @type {Object}
 */
export const settingsDefault = {
    'quality': 'auto', 'autoRotate': true, 'drive': true, 'labels': true, 'sound': true, 'volume': 1, 'captions': false
};


/**
 * The default playback state of each page - the video's position and play state, and the viewer's camera
 *
 * @type {Object}
 */
export const playbackDefault = {
    'video': {'time': 0, 'playing': true},
    'viewer': {'yaw': viewerYaw, 'pitch': viewerPitch, 'zoom': 1, 'spin': 0}
};


/** The detail settings - automatic, or a fixed detail level */
export const qualitySettings = ['auto', 'low', 'medium', 'high', 'ultra'];


// The frame budget - the frame interval of the frame rate the detail levels target (milliseconds)
const frameBudget = 1000 / 30;


// The run of slow frames that drops a detail level - a hitch of up to a second slows the smoothed interval for less
// than the run - and the first run of fast frames that raises one
const slowRun = 30;
const fastRun = 50;


// The prompt of a video that's waiting to start
const waitingPrompt = 'Click to play';


// A pointer that moves farther than this (pixels) is a drag, not a click
const dragPixels = 4;


// The video's controls hide while it plays, when the pointer and the keys have been idle this long, and they fade out
// for this long (index.html's transitions) (milliseconds)
const idleMs = 3000;
const fadeMs = 300;


// A stage shorter than this (pixels) is compact (a phone in landscape) - the picture fills it, and the heads-up display
// and the controls are over the picture, and hide with the controls. Its main title is higher (as is the end card's
// "Watch again" button, in index.html).
const compactHeight = 500;
const compactTitleY = 0.3;


// The video's control bar's icons - each its label, and its SVG path in a 24 x 24 box
const icons = {
    'play': ['Play', 'M8 5v14l11-7z'],
    'pause': ['Pause', 'M6 5h4v14H6zM14 5h4v14h-4z'],
    'replay': ['Replay', 'M12 5V2L7.5 6 12 10V7a5 5 0 1 1-5 5H5a7 7 0 1 0 7-7z'],
    'previous': ['Previous chapter', 'M6 6h2v12H6zM8.5 12 18 18V6z'],
    'next': ['Next chapter', 'M16 6h2v12h-2zM6 6v12l9.5-6z'],
    'sound': ['Mute', 'M3 9v6h4l5 5V4L7 9zM14 8a4 4 0 0 1 0 8zM14 4v2a6 6 0 0 1 0 12v2a8 8 0 0 0 0-16z'],
    'muted': [
        'Unmute',
        'M3 9v6h4l5 5V4L7 9zM14.6 9.8l1.4-1.4 2.2 2.2 2.2-2.2 1.4 1.4-2.2 2.2 2.2 2.2-1.4 1.4-2.2-2.2-2.2 2.2-1.4-1.4 2.2-2.2z'
    ],
    'fullscreen': ['Full screen', 'M5 5h5v2H7v3H5zM14 5h5v5h-2V7h-3zM5 14h2v3h3v2H5zM17 14h2v5h-5v-2h3z'],
    'exitFullscreen': ['Exit full screen', 'M8 5h2v5H5V8h3zM14 5h2v3h3v2h-5zM5 14h5v5H8v-3H5zM14 14h5v2h-3v3h-2z']
};


/**
 * Load values from storage - invalid or missing values are the defaults
 *
 * @param {Storage} storage - The storage
 * @param {string} key - The storage key
 * @param {Object} defaults - The default values
 * @returns {Object}
 */
export function storageLoad(storage, key, defaults) {
    let saved;
    try {
        saved = JSON.parse(storage.getItem(key));
    } catch {
        saved = null;
    }
    const values = {...defaults};
    if (saved !== null && typeof saved === 'object' && !Array.isArray(saved)) {
        for (const [name, value] of Object.entries(defaults)) {
            if (typeof saved[name] === typeof value) {
                values[name] = saved[name];
            }
        }
    }
    return values;
}


/**
 * Parse the application's URL hash parameters - "page" and "quality"
 *
 * @param {string} hash - The URL's hash (e.g. "#page=viewer")
 * @returns {Object} The "page" and the "quality" (null if it's not given)
 */
export function hashParams(hash) {
    const params = new URLSearchParams(hash.replace(/^#/, ''));
    return {'page': params.get('page') ?? 'video', 'quality': params.get('quality')};
}


/**
 * The starting detail level for a screen size - small (mobile) screens start at medium detail, very large screens at
 * high detail, and others at ultra
 *
 * @param {number} pixels - The screen's pixels
 * @returns {number}
 */
export function qualityStart(pixels) {
    if (pixels < 400000) {
        return 1;
    }
    return pixels > 4000000 ? 2 : 3;
}


/**
 * Create a new frame performance tracker - the smoothed frame interval, the runs of slow and fast frames, and the run
 * of fast frames that raises the detail level
 *
 * @param {number} [raiseRun] - The run of fast frames that raises the detail level
 * @returns {Object}
 */
export function perfNew(raiseRun = fastRun) {
    return {'average': null, 'slowFrames': 0, 'fastFrames': 0, raiseRun};
}


/**
 * Measure a frame interval - the smoothed interval is the status's frame rate, at any detail setting - and adapt the
 * automatic detail level to it. A sustained run of frames over the budget drops a level - a hitch (one-time work,
 * such as making a surface's texture) doesn't. A sustained run of frames well within the budget tries the next level
 * - the display's refresh rate caps the frame rate, so a fast frame can't say how much more it could draw. A level
 * that's too slow is dropped, and each drop makes the next try wait four times as long, so that the level doesn't
 * seesaw.
 *
 * @param {Object} state - The state - its "quality", "level", and "perf"
 * @param {number} frameMs - The frame interval, in milliseconds
 */
export function qualityAdapt(state, frameMs) {
    if (frameMs > 1000) {
        return;
    }
    const {perf} = state;
    perf.average = perf.average === null ? frameMs : 0.85 * perf.average + 0.15 * frameMs;
    if (state.quality !== 'auto') {
        return;
    }
    const {level} = state;
    perf.slowFrames = perf.average > frameBudget && level > 0 ? perf.slowFrames + 1 : 0;
    perf.fastFrames = perf.average < 0.8 * frameBudget && level < qualityLevels.length - 1 ? perf.fastFrames + 1 : 0;
    if (perf.slowFrames >= slowRun) {
        state.level = level - 1;
        state.perf = perfNew(perf.raiseRun * 4);
    } else if (perf.fastFrames >= perf.raiseRun) {
        state.level = level + 1;
        state.perf = perfNew(perf.raiseRun);
    }
}


/**
 * The application
 */
export class App {
    /**
     * Create the application
     *
     * @param {Window} window - The window
     * @param {module:lib/movie~Movie} movie - The movie
     */
    constructor(window, movie) {
        this.window = window;
        this.movie = movie;
        this.pages = appPages(movie);
        this.page = null;
        this.settings = storageLoad(window.localStorage, settingsKey, settingsDefault);
        this.quality = 'auto';
        this.level = 1;
        this.perf = perfNew();
        this.renderer = null;
        this.stills = null;
        this.stage = null;
        this.frameRequest = null;
        this.lastFrame = null;
        this.lastSave = 0;
        this.pointer = null;
        this.scrub = null;
        this.lastActivity = 0;
        this.fullWindow = false;
        this.vr = null;
        this.isVRSupported = false;
        this.look = new LookAround();
        this.viewer = {...playbackDefault.viewer};
        this.resizeObserver = new window.ResizeObserver(() => this.resize());

        // The film's sound - the audio output, the voices, and the music
        const output = new Output(window);
        output.setVolume(this.settings.volume);
        this.output = output;
        this.voices = new Voices({
            window,
            output,
            'workerURL': new URL('voiceWorker.js', import.meta.url).href,
            'picovoxURL': import.meta.resolve('picovox/lib/index.js')
        });
        this.music = new Music(output, movie.score);
        this.player = new FilmPlayer({
            'reel': movie.reel, 'variablesFn': movie.variablesFn, output, 'voices': this.voices, 'music': this.music,
            'clockFn': () => window.performance.now()
        });
        this.player.sound = this.settings.sound;
    }

    /**
     * Start the application - render the page, and re-render it when the URL's hash changes
     *
     * @returns {Promise}
     */
    async main() {
        const {window} = this;
        window.document.title = this.movie.reel.film.title;
        window.addEventListener('hashchange', () => this.render());
        window.addEventListener('keydown', (event) => this.onKeyDown(event));
        window.addEventListener('pagehide', () => this.save());
        this.isVRSupported = await vrSupported(window.navigator);
        this.render();
    }

    // Is the stage full screen - or, without the Fullscreen API, filling the window?
    isFullScreen() {
        return (this.window.document.fullscreenElement ?? null) !== null || this.fullWindow;
    }

    /**
     * Render the page of the URL's hash
     */
    render() {
        const {window} = this;
        const {document} = window;
        const params = hashParams(window.location.hash);
        this.save();
        this.stopPage();
        if (params.page !== this.page) {
            this.fullWindow = false;
        }
        this.page = params.page;

        // The detail level - set by the URL or the settings, or detected
        const quality = (params.quality ?? this.settings.quality).toLowerCase();
        const level = qualitySettings.indexOf(quality) - 1;
        const {innerWidth, innerHeight, devicePixelRatio} = window;
        this.quality = level >= 0 ? quality : 'auto';
        this.level = level >= 0 ? level : qualityStart(innerWidth * innerHeight * devicePixelRatio ** 2);
        this.perf = perfNew();

        // The header, and the page - the video and viewer pages fill the window, which doesn't scroll
        document.documentElement.classList.toggle('stage-page', this.page === 'video' || this.page === 'viewer');
        renderElements(document.body, [
            headerElements(this.movie.reel.film.title, this.pages, this.page), {'html': 'div', 'attr': {'id': 'page'}}
        ]);
        const pageElement = document.getElementById('page');
        if (!this.pages.some((pageInfo) => pageInfo.name === this.page)) {
            renderElements(pageElement, {'html': 'div', 'attr': {'class': 'document'}, 'elem': {'html': 'p', 'elem': [
                {'html': 'b', 'elem': {'text': 'Error:'}}, {'text': ` Unknown page "${this.page}"`}
            ]}});
        } else if (this.page === 'video' || this.page === 'viewer') {
            this.renderStage(pageElement);
        } else {
            this.stills ??= new Stills(window, this.movie);
            const documentWidth = Math.min(innerWidth, 1000) - 36;
            let elements;
            if (this.page === 'storyboard') {
                elements = storyboardPage(this.movie, this.stills, documentWidth, (time) => this.onStoryboardPlay(time));
            } else if (this.page === 'cast') {
                elements = castPage(this.movie, this.stills, documentWidth);
            } else {
                elements = this.movie.aboutFn(this.stills, documentWidth);
            }
            renderElements(pageElement, {'html': 'div', 'attr': {'class': 'document'}, 'elem': elements});
        }
    }

    // Render the video or viewer page's stage - the WebGL canvas, the overlay canvas, the video's heads-up display and
    // end card's button, and the controls - sized to the stage the page's layout gives it
    renderStage(pageElement) {
        const {document} = this.window;
        const isVideo = this.page === 'video';
        const canvas = document.createElement('canvas');
        const overlay = document.createElement('canvas');
        overlay.className = 'overlay';
        overlay.setAttribute('aria-label', isVideo ? `Film - ${this.movie.reel.film.title}` : this.movie.viewer.label);
        overlay.setAttribute('role', 'img');
        overlay.addEventListener('pointerdown', (event) => this.onPointerDown(event));
        overlay.addEventListener('pointermove', (event) => this.onPointerMove(event));
        overlay.addEventListener('pointerup', () => this.onPointerUp());
        overlay.addEventListener('pointercancel', () => this.onPointerCancel());
        const controls = document.createElement('div');
        controls.className = `controls${isVideo ? ' controls-video' : ''}`;
        renderElements(controls, isVideo ? this.videoControls() : this.controls().map(([text, onClick]) => (
            {'html': 'button', 'attr': {'type': 'button'}, 'callback': {'click': onClick}, 'elem': {text}}
        )));
        const hud = isVideo ? {'html': 'div', 'attr': {'class': 'hud'}, 'elem': [
            {'html': 'span', 'attr': {'class': 'chapter'}},
            {'html': 'span', 'attr': {'class': 'telemetry'}},
            {'html': 'span', 'attr': {'class': 'status'}}
        ]} : null;
        const replay = isVideo ? {
            'html': 'button', 'attr': {'type': 'button', 'class': 'replay', 'hidden': ''},
            'callback': {'click': () => this.onRestart()}, 'elem': [iconElements('replay'), {'text': 'Watch again'}]
        } : null;
        renderElements(pageElement, {
            'html': 'div', 'attr': {'class': `stage${this.fullWindow ? ' full-window' : ''}`},
            'callback': {'pointermove': () => this.onActivity()},
            'elem': [canvas, overlay, hud, replay, controls]
        });
        this.renderer = new Renderer(canvas.getContext('webgl', {'antialias': true}));
        const ui = isVideo ? Object.fromEntries([
            'timeline', 'played', 'thumb', 'tip', 'play', 'sound', 'volume', 'time', 'captions', 'quality', 'fullscreen', 'replay',
            'chapter', 'telemetry', 'status'
        ].map((name) => [name, pageElement.querySelector(`.${name}`)])) : null;
        const element = pageElement.firstChild;
        this.stage = {element, canvas, overlay, controls, ui, 'width': 1, 'height': 1, 'ratio': 1, 'controlsHeight': 0, 'compact': false};
        this.resizeObserver.observe(element);
        this.lastActivity = this.window.performance.now();

        // Restore the page's playback state
        const playback = storageLoad(this.window.sessionStorage, `${this.movie.name}-${this.page}`, playbackDefault[this.page]);
        if (isVideo) {
            this.player.seek(playback.time);
            this.player.playing = false;
            if (playback.playing) {
                this.player.play();
            }
        } else {
            this.viewer = playback;
        }
        this.resize();
    }

    // Stop the page - its animation, its sound, and its VR session (ended without a stage, so that it doesn't request
    // a frame of the page that's gone)
    stopPage() {
        if (this.frameRequest !== null) {
            this.window.cancelAnimationFrame(this.frameRequest);
            this.frameRequest = null;
        }
        this.resizeObserver.disconnect();
        this.stage = null;
        this.lastFrame = null;
        if (this.vr !== null) {
            this.vr.end();
        }
        this.player.pause();
    }

    // Save the page's playback state to session storage
    save() {
        if (this.page === 'video') {
            const {time, playing} = this.player;
            this.window.sessionStorage.setItem(`${this.movie.name}-video`, JSON.stringify({time, playing}));
        } else if (this.page === 'viewer') {
            this.window.sessionStorage.setItem(`${this.movie.name}-viewer`, JSON.stringify(this.viewer));
        }
    }

    // Save the user settings to local storage
    saveSettings() {
        this.window.localStorage.setItem(settingsKey, JSON.stringify({...this.settings, 'quality': this.quality}));
    }

    // Size the stage's canvases to the stage, in the screen's pixels, and draw - the stage's size is the one its layout
    // gives it (the window less the header, or the screen or the window in full screen), measured, so that the canvases
    // fill it whatever the browser's toolbars do
    resize() {
        const {stage} = this;
        const width = Math.max(1, stage.element.clientWidth);
        const height = Math.max(1, stage.element.clientHeight);
        const ratio = this.window.devicePixelRatio;
        const compact = height < compactHeight;
        Object.assign(stage, {width, height, ratio, compact, 'controlsHeight': stage.controls.offsetHeight});
        for (const canvas of [stage.canvas, stage.overlay]) {
            canvas.width = Math.round(width * ratio);
            canvas.height = Math.round(height * ratio);
        }
        stage.element.classList.toggle('compact', compact);
        this.requestFrame();
    }

    // Request an animation frame, to draw the page
    requestFrame() {
        if (this.frameRequest === null && this.stage !== null) {
            this.frameRequest = this.window.requestAnimationFrame((now) => this.onFrame(now));
        }
    }

    // The animation frame handler - advance the page's animation, draw it, and adapt the detail level
    onFrame(now) {
        this.frameRequest = null;
        const seconds = this.lastFrame === null ? 0 : (now - this.lastFrame) / 1000;
        const isAnimating = this.page === 'video' ?
            this.player.playing || this.look.yaw !== 0 || this.look.pitch !== 0 :
            this.settings.autoRotate;
        if (this.lastFrame !== null && isAnimating) {
            qualityAdapt(this, now - this.lastFrame);
        }
        this.lastFrame = isAnimating ? now : null;

        // While in VR, the session draws the film
        if (this.vr === null) {
            if (this.page === 'video') {
                this.player.tick();
                this.look.update(seconds);
                this.drawVideo();
            } else {
                if (this.settings.autoRotate) {
                    this.viewer.spin = (this.viewer.spin + 12 * seconds) % 360;
                }
                this.drawViewer();
            }
        }

        // Save the playback state each second, and continue while animating
        if (now - this.lastSave > 1000) {
            this.lastSave = now;
            this.save();
        }
        if (isAnimating) {
            this.requestFrame();
        }
    }

    // Draw the video's frame - the film through the viewer's look, and the cinematic overlay - and update its heads-up
    // display and controls
    drawVideo() {
        const {width, height, ratio, compact, controlsHeight} = this.stage;
        const {reel, sceneFn, variablesFn} = this.movie;
        const frame = cinemaFrame(reel, this.player.time, variablesFn);
        const scene = sceneFn(frame, this.level);
        const camera = cameraTurn(frame.camera, this.look.yaw, this.look.pitch);
        this.renderer.render(scene, [flatView(camera, Math.round(width * ratio), Math.round(height * ratio))], {
            'eye': camera.eye, 'pixelScale': ratio, 'background': true, 'labels': false
        });
        const ctx = this.overlayContext();
        drawLabels(ctx, scene, camera, width, height);

        // The letterbox's bars are behind the heads-up display and the controls - on a compact stage, the picture fills
        // the stage, and the titles and captions keep clear of the heads-up display and the controls while they show
        const overlayFrame = this.settings.captions ? frame : {...frame, 'dialogue': null};
        const letterboxBottom = compact && this.isIdle(fadeMs) ? 0 : controlsHeight + 6;
        cinemaOverlay(ctx, overlayFrame, width, height, {
            ...overlayStyle, 'letterboxTop': hudHeight, letterboxBottom, 'bars': !compact, 'titleY': compact ? compactTitleY : 0.38
        });
        if (this.player.waiting) {
            drawPrompt(ctx, waitingPrompt, width, height);
        }
        this.updateControls(frame);
    }

    // Update the video's heads-up display and controls to the film - the chapter, the telemetry, and the status, the
    // timeline, the time, and the controls' states - and hide the controls while the film plays and the user is idle
    updateControls(frame) {
        const {element, ui} = this.stage;
        const {reel, telemetryFn} = this.movie;
        textSet(ui.chapter, `${frame.sceneIndex + 1} / ${reel.scenes.length} · ${frame.sceneTitle}`);
        textSet(ui.telemetry, telemetryFn !== null ? telemetryFn(frame) : '');
        textSet(ui.status, this.statusText());
        const {time, playing} = this.player;
        const percent = `${100 * time / reel.duration}%`;
        ui.played.style.width = percent;
        ui.thumb.style.left = percent;
        const timeText = `${cinemaTimeText(time)} / ${cinemaTimeText(reel.duration)}`;
        if (ui.time.textContent !== timeText) {
            ui.time.textContent = timeText;
            ui.timeline.setAttribute('aria-valuenow', String(Math.floor(time)));
            const durationText = cinemaTimeText(reel.duration);
            ui.timeline.setAttribute('aria-valuetext', `${cinemaTimeText(time)} of ${durationText}, ${frame.sceneTitle}`);
        }
        const ended = !playing && time >= reel.duration;
        let playIcon = playing && !this.player.waiting ? 'pause' : 'play';
        if (ended) {
            playIcon = 'replay';
        }
        iconButtonSet(ui.play, playIcon, 'Space');
        ui.replay.hidden = !ended;
        iconButtonSet(ui.sound, this.settings.sound ? 'sound' : 'muted', 'M');
        const volume = String(Math.round(100 * this.settings.volume));
        if (ui.volume.value !== volume) {
            ui.volume.value = volume;
        }
        ui.captions.setAttribute('aria-pressed', String(this.settings.captions));
        ui.quality.value = this.quality;
        iconButtonSet(ui.fullscreen, this.isFullScreen() ? 'exitFullscreen' : 'fullscreen', 'F');
        ui.timeline.classList.toggle('scrubbing', this.scrub !== null);
        element.classList.toggle('idle', this.isIdle(0));
    }

    // Is the video's user idle while it plays - the pointer is up, the film isn't waiting for its sound, and there's been
    // no activity for a while (and the given milliseconds more)?
    isIdle(delay) {
        return this.player.playing && !this.player.waiting && this.pointer === null && this.scrub === null &&
            this.window.performance.now() - this.lastActivity > idleMs + delay;
    }

    // Draw the viewer's frame - the movie's subject, its heads-up display, and the status
    drawViewer() {
        const {width, height, ratio, controlsHeight} = this.stage;
        const {drive, labels} = this.settings;
        const {viewer} = this.movie;
        const scene = viewer.sceneFn({...this.viewer, 'time': this.window.performance.now() / 1000, drive, labels}, this.level);
        this.renderer.render(scene, [flatView(scene.camera, Math.round(width * ratio), Math.round(height * ratio))], {
            'eye': scene.camera.eye, 'pixelScale': ratio, 'background': true, 'labels': false
        });
        const ctx = this.overlayContext();
        drawLabels(ctx, scene, scene.camera, width, height);
        viewer.hudFn(ctx, drive, width, height - controlsHeight - 26, this.statusText());
    }

    // The overlay canvas's 2D context, cleared and scaled to the screen's pixels
    overlayContext() {
        const {overlay, ratio} = this.stage;
        const ctx = overlay.getContext('2d');
        ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
        ctx.clearRect(0, 0, overlay.width, overlay.height);
        return ctx;
    }

    // The status text - the detail level, the frame rate or paused, and the video's sound muted
    statusText() {
        const isVideo = this.page === 'video';
        const isPlaying = isVideo ? this.player.playing : this.settings.autoRotate;
        const {average} = this.perf;
        const levelText = `Detail: ${qualityLevels[this.level].name}${this.quality === 'auto' ? ' (auto)' : ''}`;
        let playText = '';
        if (isVideo && !isPlaying) {
            playText = ' · Paused';
        } else if (average !== null && isPlaying) {
            playText = ` · ${(1000 / average).toFixed(0)} fps`;
        }
        return `${levelText}${playText}${isVideo && !this.settings.sound ? ' · Muted' : ''}`;
    }

    // The video's controls' element model - the timeline, with its chapter marks, and the control bar
    videoControls() {
        const {reel} = this.movie;
        const textButton = (name, text, label, title, onClick) => ({
            'html': 'button', 'attr': {'type': 'button', 'class': `${name} text`, 'aria-label': label, title},
            'callback': {'click': onClick}, 'elem': {text}
        });
        return [
            {
                'html': 'div',
                'attr': {
                    'class': 'timeline', 'role': 'slider', 'tabindex': '0', 'aria-label': 'Film position',
                    'aria-valuemin': '0', 'aria-valuemax': String(Math.round(reel.duration))
                },
                'callback': {
                    'pointerdown': (event) => this.onScrubStart(event),
                    'pointermove': (event) => this.onScrubMove(event),
                    'pointerup': () => this.onScrubEnd(),
                    'pointercancel': () => this.onScrubEnd(),
                    'pointerleave': () => this.onScrubLeave()
                },
                'elem': [
                    {'html': 'div', 'attr': {'class': 'track'}, 'elem': [
                        {'html': 'div', 'attr': {'class': 'played'}},
                        reel.scenes.slice(1).map((scene) => (
                            {'html': 'div', 'attr': {'class': 'mark', 'style': `left: ${100 * scene.start / reel.duration}%;`}}
                        ))
                    ]},
                    {'html': 'div', 'attr': {'class': 'thumb'}},
                    {'html': 'div', 'attr': {'class': 'tip'}}
                ]
            },
            {'html': 'div', 'attr': {'class': 'bar'}, 'elem': [
                iconButton('play', 'play', 'Space', () => this.onPlay()),
                iconButton('previous', 'previous', 'P', () => this.onChapter(-1)),
                iconButton('next', 'next', 'N', () => this.onChapter(1)),
                iconButton('sound', this.settings.sound ? 'sound' : 'muted', 'M', () => this.onToggle('sound')),
                {
                    'html': 'input',
                    'attr': {
                        'class': 'volume', 'type': 'range', 'min': '0', 'max': '100', 'step': '5',
                        'value': String(Math.round(100 * this.settings.volume)), 'aria-label': 'Volume', 'title': 'Volume (↑ ↓)'
                    },
                    'callback': {'input': (event) => this.onVolume(Number(event.target.value) / 100)}
                },
                {'html': 'span', 'attr': {'class': 'time'}},
                {'html': 'span', 'attr': {'class': 'spacer'}},
                textButton('captions', 'CC', 'Captions', 'Captions (C)', () => this.onToggle('captions')),
                {
                    'html': 'select',
                    'attr': {'class': 'quality', 'aria-label': 'Detail', 'title': 'Detail (Q)'},
                    'callback': {'change': (event) => this.onQuality(event.target.value)},
                    'elem': qualitySettings.map((quality, index) => ({
                        'html': 'option',
                        'attr': {'value': quality, 'selected': quality === this.quality ? '' : null},
                        'elem': {'text': `Detail: ${index === 0 ? 'Auto' : qualityLevels[index - 1].name}`}
                    }))
                },
                this.isVRSupported ? textButton('vr', 'VR', 'Enter VR', 'Watch in VR', () => this.onEnterVR()) : null,
                iconButton('fullscreen', 'fullscreen', 'F', () => this.onFullscreen())
            ]}
        ];
    }

    // The viewer page's control buttons - [text, onClick] arrays
    controls() {
        return [
            ['Rotate left', () => this.onRotate(-15, 0)],
            ['Rotate right', () => this.onRotate(15, 0)],
            ['Tilt up', () => this.onRotate(0, 10)],
            ['Tilt down', () => this.onRotate(0, -10)],
            ['Zoom in', () => this.onZoom(1.25)],
            ['Zoom out', () => this.onZoom(0.8)],
            ['Auto-rotate', () => this.onToggle('autoRotate')],
            ['Drive', () => this.onToggle('drive')],
            ['Labels', () => this.onToggle('labels')],
            ['Reset view', () => this.onReset()],
            ['Detail', () => this.onQuality()]
        ];
    }


    //
    // Handlers
    //


    /**
     * Video play/pause handler - playing the finished video restarts it, and a waiting video starts
     */
    onPlay() {
        if (this.player.waiting) {
            this.output.start();
        } else if (this.player.playing) {
            this.player.pause();
        } else {
            this.player.play();
        }
        this.requestFrame();
    }

    /**
     * Video restart handler
     */
    onRestart() {
        this.player.seek(0);
        this.player.play();
        this.requestFrame();
    }

    /**
     * Video chapter handler - previous (-1) or next (1)
     *
     * @param {number} direction - The direction
     */
    onChapter(direction) {
        this.player.seek(cinemaChapterTime(this.movie.reel, this.player.time, direction));
        this.requestFrame();
    }

    /**
     * Video seek handler - move the film to a time
     *
     * @param {number} time - The film time, in seconds
     */
    onSeek(time) {
        this.player.seek(time);
        this.requestFrame();
    }

    /**
     * Video volume handler - setting the volume above zero turns the sound on
     *
     * @param {number} volume - The volume (0 to 1)
     */
    onVolume(volume) {
        this.settings.volume = Math.round(100 * Math.max(0, Math.min(1, volume))) / 100;
        this.output.setVolume(this.settings.volume);
        if (this.settings.volume > 0 && !this.settings.sound) {
            this.settings.sound = true;
            this.player.setSound(true);
        }
        this.saveSettings();
        this.requestFrame();
    }

    /**
     * Video full screen handler - the stage fills the screen, or leaves it. Without the Fullscreen API (an iPhone's
     * browser), the stage fills the window.
     */
    onFullscreen() {
        const {document} = this.window;
        if (document.fullscreenEnabled === true) {
            const request = (document.fullscreenElement ?? null) === null ?
                this.stage.element.requestFullscreen() :
                document.exitFullscreen();
            request.catch(() => null);
        } else {
            this.fullWindow = !this.fullWindow;
            this.stage.element.classList.toggle('full-window', this.fullWindow);
            this.resize();
        }
    }

    /**
     * Video escape handler - the stage leaves the full window
     */
    onEscape() {
        if (this.fullWindow) {
            this.onFullscreen();
        }
    }

    // The film time at a pointer event's x on the video's timeline
    timelineTime(event) {
        const rect = this.stage.ui.timeline.getBoundingClientRect();
        return Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)) * this.movie.reel.duration;
    }

    /**
     * Video timeline pointer down handler - start scrubbing the film (it pauses while scrubbing)
     *
     * @param {PointerEvent} event - The event
     */
    onScrubStart(event) {
        this.stage.ui.timeline.setPointerCapture(event.pointerId);
        this.scrub = {'playing': this.player.playing};
        this.player.pause();
        this.onScrubMove(event);
    }

    /**
     * Video timeline pointer move handler - the tip shows the time and the chapter there, and scrubbing moves the film
     *
     * @param {PointerEvent} event - The event
     */
    onScrubMove(event) {
        const time = this.timelineTime(event);
        const {reel} = this.movie;
        const {timeline, tip} = this.stage.ui;
        tip.textContent = `${cinemaTimeText(time)} · ${reel.film.scenes[cinemaSceneIndex(reel, time)].title}`;
        const halfTip = tip.offsetWidth / 2;
        const trackWidth = timeline.getBoundingClientRect().width;
        tip.style.left = `${Math.max(halfTip, Math.min(trackWidth - halfTip, trackWidth * time / reel.duration))}px`;
        tip.classList.add('shown');
        if (this.scrub !== null) {
            this.player.seek(time);
            this.requestFrame();
        }
    }

    /**
     * Video timeline pointer up handler - stop scrubbing, and play on if the film was playing
     */
    onScrubEnd() {
        if (this.scrub !== null) {
            if (this.scrub.playing && this.player.time < this.movie.reel.duration) {
                this.player.play();
            }
            this.scrub = null;
            this.requestFrame();
        }
    }

    /**
     * Video timeline pointer leave handler - hide the tip, unless scrubbing
     */
    onScrubLeave() {
        if (this.scrub === null) {
            this.stage.ui.tip.classList.remove('shown');
        }
    }

    /**
     * User activity handler - the pointer moved or a key was pressed, so show the video's controls
     */
    onActivity() {
        this.lastActivity = this.window.performance.now();
    }

    /**
     * Storyboard still click handler - play the film from a time
     *
     * @param {number} time - The film time, in seconds
     */
    onStoryboardPlay(time) {
        this.window.sessionStorage.setItem(`${this.movie.name}-video`, JSON.stringify({time, 'playing': true}));
        this.window.location.hash = '#page=video';
    }

    /**
     * Viewer camera rotate handler (degrees)
     *
     * @param {number} yawDelta - The yaw change
     * @param {number} pitchDelta - The pitch change
     */
    onRotate(yawDelta, pitchDelta) {
        this.viewer.yaw = (this.viewer.yaw + yawDelta) % 360;
        this.viewer.pitch = Math.max(-80, Math.min(80, this.viewer.pitch + pitchDelta));
        this.requestFrame();
    }

    /**
     * Viewer camera zoom handler
     *
     * @param {number} factor - The zoom factor
     */
    onZoom(factor) {
        this.viewer.zoom = Math.max(0.4, Math.min(4, this.viewer.zoom * factor));
        this.requestFrame();
    }

    /**
     * Viewer reset handler
     */
    onReset() {
        this.viewer = {...playbackDefault.viewer};
        this.requestFrame();
    }

    /**
     * Setting toggle handler - the video's "sound" and "captions", and the viewer's "autoRotate", "drive", or "labels"
     *
     * @param {string} name - The setting's name
     */
    onToggle(name) {
        this.settings[name] = !this.settings[name];
        if (name === 'sound') {
            this.player.setSound(this.settings.sound);
        }
        this.saveSettings();
        this.requestFrame();
    }

    /**
     * Detail handler - set the detail setting, or cycle through automatic and the fixed detail levels
     *
     * @param {?string} [quality] - The detail setting - null cycles
     */
    onQuality(quality = null) {
        const index = quality !== null ?
            qualitySettings.indexOf(quality) :
            (qualitySettings.indexOf(this.quality) + 1) % qualitySettings.length;
        this.quality = qualitySettings[index];
        if (index > 0) {
            this.level = index - 1;
        }
        this.perf = perfNew();
        this.saveSettings();
        this.requestFrame();
    }

    /**
     * Enter VR handler - watch the film in VR, from the director's camera
     *
     * @returns {Promise}
     */
    async onEnterVR() {
        if (this.vr !== null) {
            return;
        }
        const vrWidth = 1024;
        const vrHeight = 512;
        const {reel, sceneFn, variablesFn} = this.movie;
        const vr = new VRSession({
            'window': this.window,
            'renderer': this.renderer,
            'cuts': cinemaCuts(reel),
            'frameFn': () => {
                this.player.tick();
                const frame = cinemaFrame(reel, this.player.time, variablesFn);
                const panelFrame = {...frame, 'fade': 0, 'dialogue': this.settings.captions ? frame.dialogue : null};
                const titles = panelFrame.titles.map(({style, text, opacity, progress}) => [
                    text, Math.round(opacity * 20), style === 'roll' ? Math.round(progress * 2000) : 0
                ]);
                const key = JSON.stringify([titles, panelFrame.dialogue]);
                return {
                    frame,
                    'scene': sceneFn(frame, this.level),
                    'panel': {key, 'imageFn': () => {
                        const canvas = this.window.document.createElement('canvas');
                        canvas.width = vrWidth;
                        canvas.height = vrHeight;
                        cinemaOverlay(canvas.getContext('2d'), panelFrame, vrWidth, vrHeight, {...overlayStyle, 'fade': false});
                        return canvas;
                    }}
                };
            },
            'onSelect': () => this.onPlay(),
            'onEnd': () => {
                this.vr = null;
                this.requestFrame();
            }
        });
        this.vr = vr;
        try {
            await vr.start();
        } catch {
            this.vr = null;
        }
    }

    /**
     * Keyboard handler
     *
     * @param {KeyboardEvent} event - The event
     */
    onKeyDown(event) {
        // A focused form control keeps its own keys, and a focused button its space bar
        this.onActivity();
        const tagName = event.target.tagName ?? '';
        if (tagName === 'INPUT' || tagName === 'SELECT' || (tagName === 'BUTTON' && event.key === ' ')) {
            return;
        }
        const handler = (this.page === 'video' ? videoKeys : viewerKeys)[event.key.toLowerCase()] ?? null;
        if (handler !== null && this.stage !== null && !event.altKey && !event.ctrlKey && !event.metaKey) {
            event.preventDefault();
            handler(this);
        }
    }

    // Pointer down handler - the start of a click or a drag, which shows the video's controls
    onPointerDown(event) {
        const {clientX, clientY} = event;
        const wasIdle = this.isIdle(0);
        this.pointer = {'lastX': clientX, 'lastY': clientY, 'startX': clientX, 'startY': clientY, 'isDrag': false, wasIdle};
        this.stage.overlay.setPointerCapture(event.pointerId);
        this.onActivity();
    }

    // Pointer move handler - a drag looks around the film, or turns the viewer's camera
    onPointerMove(event) {
        const {pointer} = this;
        if (pointer === null) {
            return;
        }
        const deltaX = event.clientX - pointer.lastX;
        const deltaY = event.clientY - pointer.lastY;
        pointer.lastX = event.clientX;
        pointer.lastY = event.clientY;
        pointer.isDrag ||= Math.hypot(event.clientX - pointer.startX, event.clientY - pointer.startY) > dragPixels;
        if (pointer.isDrag) {
            if (this.page === 'video') {
                this.look.drag(deltaX, deltaY);
            } else {
                this.onRotate(-deltaX * 0.3, deltaY * 0.3);
            }
            this.requestFrame();
        }
    }

    // Pointer up handler - the end of a drag lets the view ease back, and a click on the video plays or pauses it (a tap
    // while its controls are hidden only shows them)
    onPointerUp() {
        const {pointer} = this;
        this.pointer = null;
        this.look.release();
        if (pointer !== null && !pointer.isDrag && !pointer.wasIdle && this.page === 'video') {
            this.onPlay();
        }
        this.requestFrame();
    }

    // Pointer cancel handler
    onPointerCancel() {
        this.pointer = null;
        this.look.release();
        this.requestFrame();
    }
}


/**
 * The keyboard shortcuts of the video page - key to handler, handler(app)
 *
 * @type {Object}
 */
export const videoKeys = {
    ' ': (app) => app.onPlay(),
    'k': (app) => app.onPlay(),
    'arrowleft': (app) => app.onSeek(app.player.time - 5),
    'arrowright': (app) => app.onSeek(app.player.time + 5),
    'j': (app) => app.onSeek(app.player.time - 10),
    'l': (app) => app.onSeek(app.player.time + 10),
    'home': (app) => app.onSeek(0),
    'end': (app) => app.onSeek(app.movie.reel.duration),
    ...Object.fromEntries([...'0123456789'].map((digit) => [digit, (app) => app.onSeek(app.movie.reel.duration * Number(digit) / 10)])),
    'p': (app) => app.onChapter(-1),
    'n': (app) => app.onChapter(1),
    'arrowup': (app) => app.onVolume(app.settings.volume + 0.1),
    'arrowdown': (app) => app.onVolume(app.settings.volume - 0.1),
    'r': (app) => app.onRestart(),
    'm': (app) => app.onToggle('sound'),
    'c': (app) => app.onToggle('captions'),
    'q': (app) => app.onQuality(),
    'f': (app) => app.onFullscreen(),
    'escape': (app) => app.onEscape()
};


/**
 * The keyboard shortcuts of the viewer page - key to handler, handler(app)
 *
 * @type {Object}
 */
export const viewerKeys = {
    'arrowleft': (app) => app.onRotate(-15, 0),
    'arrowright': (app) => app.onRotate(15, 0),
    'arrowup': (app) => app.onRotate(0, 10),
    'arrowdown': (app) => app.onRotate(0, -10),
    '+': (app) => app.onZoom(1.25),
    '=': (app) => app.onZoom(1.25),
    '-': (app) => app.onZoom(0.8),
    '_': (app) => app.onZoom(0.8),
    ' ': (app) => app.onToggle('autoRotate'),
    'd': (app) => app.onToggle('drive'),
    'l': (app) => app.onToggle('labels'),
    'r': (app) => app.onReset(),
    'q': (app) => app.onQuality()
};


// An icon's element model - an SVG of its path
function iconElements(icon) {
    return {
        'svg': 'svg', 'attr': {'viewBox': '0 0 24 24', 'width': '24', 'height': '24', 'aria-hidden': 'true'},
        'elem': {'svg': 'path', 'attr': {'d': icons[icon][1], 'fill': 'currentColor'}}
    };
}


// A control bar icon button's element model - its icon, labeled, with its key in its tooltip
function iconButton(name, icon, key, onClick) {
    const [label] = icons[icon];
    return {
        'html': 'button',
        'attr': {'type': 'button', 'class': name, 'data-icon': icon, 'aria-label': label, 'title': `${label} (${key})`},
        'callback': {'click': onClick},
        'elem': iconElements(icon)
    };
}


// Set an element's text, if it's changed
function textSet(element, text) {
    if (element.textContent !== text) {
        element.textContent = text;
    }
}


// Set a control bar icon button's icon and label, if it's changed
function iconButtonSet(button, icon, key) {
    if (button.getAttribute('data-icon') !== icon) {
        const [label] = icons[icon];
        button.setAttribute('data-icon', icon);
        button.setAttribute('aria-label', label);
        button.setAttribute('title', `${label} (${key})`);
        renderElements(button, iconElements(icon));
    }
}



/**
 * The header's element model - the title and the page menu
 *
 * @param {string} title - The title
 * @param {Object[]} pages - The pages - each its "name" and "title"
 * @param {string} page - The page's name
 * @returns {Object}
 */
export function headerElements(title, pages, page) {
    return {'html': 'header', 'elem': [
        {'html': 'b', 'elem': {'text': title}},
        pages.map(({name, 'title': pageTitle}) => (
            name === page ?
                {'html': 'span', 'attr': {'class': 'current'}, 'elem': {'text': pageTitle}} :
                {'html': 'a', 'attr': {'href': `#page=${name}`}, 'elem': {'text': pageTitle}}
        ))
    ]};
}


/**
 * Draw a prompt in a box, in the middle of the frame
 *
 * @param {CanvasRenderingContext2D} ctx - The canvas's 2D context
 * @param {string} prompt - The prompt
 * @param {number} width - The frame's width
 * @param {number} height - The frame's height
 */
export function drawPrompt(ctx, prompt, width, height) {
    const boxWidth = 14 * prompt.length + 56;
    ctx.fillStyle = 'rgba(8,14,34,0.85)';
    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(Math.round((width - boxWidth) / 2), Math.round(height / 2 - 30), boxWidth, 60, 10);
    ctx.fill();
    ctx.stroke();
    drawText(ctx, prompt, width / 2, height / 2 + 8, {'font': fontFamily, 'size': 24, 'fill': textColor, 'bold': true, 'align': 'center'});
}
