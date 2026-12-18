// Licensed under the MIT License
// https://github.com/craigahobbs/craigahobbs.github.io/blob/main/LICENSE

/**
 * Being in the movie - the viewer's placement in the film's 3D scene, and the comfort measures that keep it from
 * causing motion sickness.
 *
 * The viewer is placed where the director put the camera - the recommended placement - facing the director's framing.
 * In VR, the viewer's head turns freely from there, and in the flat film the viewer can drag to look around, and
 * the view eases back to the director's framing when they let go.
 *
 * In VR, the viewer's position follows the director's camera through a critically damped spring, which smooths its
 * starts, stops, and jerks. The viewer is never turned - their heading changes only at a cut, under a blink to black,
 * and the horizon stays level - and a jump (a cut, or a seek) is a teleport under the blink, never a glide. A comfort
 * vignette narrows the view while the viewer moves fast. The viewer can grab the world with a controller and pull
 * themselves around; the next cut puts them back at the recommended placement.
 *
 * @module lib/comfort
 */

import {mat4View, vecAdd, vecLength, vecNormalize, vecScale, vecSub} from './math3d.js';


/** The VR world's scale - meters per scene unit (the ship is 134 meters long, at its true size) */
export const vrScale = 10;


// The placement spring's angular frequency (radians per second) - a critically damped spring settles in about 1/w
const springOmega = 3;


// The blink at a cut - its fade out before the cut, and its fade in after it (seconds)
const blinkOut = 0.12;
const blinkIn = 0.22;


// The comfort vignette - the speeds (meters per second) at which it starts and is strongest, and its strength
const vignetteSpeedMin = 4;
const vignetteSpeedMax = 40;
const vignetteStrength = 0.85;


// A time jump of more than this (seconds) is a seek - the viewer teleports
const seekSeconds = 0.5;


/**
 * The blink's opacity at a film time - it fades out before each cut, and in after it
 *
 * @param {number[]} cuts - The film's cuts - their times, in seconds
 * @param {number} time - The film time, in seconds
 * @returns {number}
 */
export function blinkAlpha(cuts, time) {
    let alpha = 0;
    for (const cut of cuts) {
        const delta = time - cut;
        if (delta >= -blinkOut && delta < 0) {
            alpha = Math.max(alpha, 1 + delta / blinkOut);
        } else if (delta >= 0 && delta < blinkIn) {
            alpha = Math.max(alpha, 1 - delta / blinkIn);
        }
    }
    return alpha;
}


/**
 * The comfort vignette's strength at a speed
 *
 * @param {number} speed - The viewer's speed, in meters per second
 * @returns {number}
 */
export function vignetteAt(speed) {
    const fraction = Math.max(0, Math.min(1, (speed - vignetteSpeedMin) / (vignetteSpeedMax - vignetteSpeedMin)));
    return vignetteStrength * fraction * fraction * (3 - 2 * fraction);
}


/**
 * The level (yaw-only) axes of a camera's heading - its "right", "up" (+y), and "forward" unit vectors
 *
 * @param {number[]} eye - The eye
 * @param {number[]} target - The target
 * @returns {Object}
 */
export function levelAxes(eye, target) {
    const direction = vecSub(target, eye);
    const level = [direction[0], 0, direction[2]];
    const forward = vecLength(level) > 1e-9 ? vecNormalize(level) : [0, 0, 1];
    return {'right': [forward[2], 0, -forward[0]], 'up': [0, 1, 0], forward};
}


/**
 * The viewer's rig in VR - their placement in the film's scene
 *
 * @property {?number[]} position - The rig's position (the viewer's seat), in scene units - null until it's placed
 * @property {Object} axes - The rig's level axes - see [levelAxes]{@link module:lib/comfort.levelAxes}
 * @property {number[]} offset - The viewer's own offset from the recommended placement (they pulled themselves), in
 *     scene units
 * @property {number} vignette - The comfort vignette's strength
 */
export class ComfortRig {
    /**
     * Create a rig
     */
    constructor() {
        this.position = null;
        this.velocity = [0, 0, 0];
        this.axes = levelAxes([0, 0, 0], [0, 0, 1]);
        this.offset = [0, 0, 0];
        this.shot = null;
        this.time = null;
        this.vignette = 0;
    }

    /**
     * Update the rig for a film frame - place the viewer at a cut or a seek, and follow the director's camera
     * smoothly between them
     *
     * @param {module:lib/cinema~Frame} frame - The frame
     * @param {number} seconds - The time since the last update, in seconds
     */
    update(frame, seconds) {
        const {eye, target} = frame.camera;
        const shot = `${frame.sceneIndex}.${frame.shotIndex}`;
        const isJump = this.position === null || shot !== this.shot || Math.abs(frame.time - this.time) > seekSeconds + seconds;
        this.shot = shot;
        this.time = frame.time;
        if (isJump) {
            // Teleport to the recommended placement, facing the director's framing
            this.position = eye;
            this.velocity = [0, 0, 0];
            this.axes = levelAxes(eye, target);
            this.offset = [0, 0, 0];
            this.vignette = 0;
            return;
        }

        // Follow the director's camera with a critically damped spring (a step that's too long is taken in parts)
        const steps = Math.max(1, Math.ceil(seconds / 0.02));
        const step = seconds / steps;
        for (let ixStep = 0; ixStep < steps; ixStep++) {
            const accel = vecSub(vecScale(vecSub(eye, this.position), springOmega * springOmega), vecScale(this.velocity, 2 * springOmega));
            this.velocity = vecAdd(this.velocity, vecScale(accel, step));
            this.position = vecAdd(this.position, vecScale(this.velocity, step));
        }
        this.vignette = vignetteAt(vecLength(this.velocity) * vrScale);
    }

    /**
     * Pull the viewer by a distance in the VR reference space (the viewer grabbed the world and moved their hand)
     *
     * @param {number[]} delta - The hand's movement, in meters
     */
    pull(delta) {
        this.offset = vecSub(this.offset, this.toScene(delta));
    }

    /**
     * Put the viewer back at the recommended placement
     */
    recenter() {
        this.offset = [0, 0, 0];
    }

    /**
     * The rig's matrix - from the scene to the VR reference space (meters, with the viewer's seat at the origin and
     * the director's framing ahead, along -z)
     *
     * @returns {Float32Array}
     */
    matrix() {
        const matrix = mat4View(vecAdd(this.position, this.offset), this.axes);
        for (const index of [0, 1, 2, 4, 5, 6, 8, 9, 10, 12, 13, 14]) {
            matrix[index] *= vrScale;
        }
        return matrix;
    }

    /**
     * A point in the VR reference space, in the scene
     *
     * @param {number[]} point - The point, in meters
     * @returns {number[]}
     */
    scenePoint(point) {
        return vecAdd(vecAdd(this.position, this.offset), this.toScene(point));
    }

    // A direction in the VR reference space (meters), in the scene
    toScene(direction) {
        const {right, up, forward} = this.axes;
        const sceneDirection = vecAdd(vecAdd(vecScale(right, direction[0]), vecScale(up, direction[1])), vecScale(forward, -direction[2]));
        return vecScale(sceneDirection, 1 / vrScale);
    }
}


// The flat film's look-around - how quickly the view eases back to the director's framing (a time constant, in
// seconds), and the drag's radians per pixel
const lookEaseSeconds = 0.35;
const lookRadiansPerPixel = 0.005;


/**
 * The flat film's look-around - the viewer drags to look away from the director's framing, and the view eases back
 * when they let go
 *
 * @property {number} yaw - The look's yaw from the director's framing (radians, to the right)
 * @property {number} pitch - The look's pitch from the director's framing (radians, up)
 * @property {boolean} dragging - If true, the viewer is dragging
 */
export class LookAround {
    /**
     * Create a look-around
     */
    constructor() {
        this.yaw = 0;
        this.pitch = 0;
        this.dragging = false;
    }

    /**
     * Drag the look by a distance
     *
     * @param {number} deltaX - The drag's x distance, in pixels
     * @param {number} deltaY - The drag's y distance, in pixels
     */
    drag(deltaX, deltaY) {
        this.dragging = true;
        this.yaw = Math.max(-Math.PI, Math.min(Math.PI, this.yaw - deltaX * lookRadiansPerPixel));
        this.pitch = Math.max(-1.4, Math.min(1.4, this.pitch + deltaY * lookRadiansPerPixel));
    }

    /**
     * Let go - the view eases back to the director's framing
     */
    release() {
        this.dragging = false;
    }

    /**
     * Ease the look back toward the director's framing, if the viewer isn't dragging
     *
     * @param {number} seconds - The time since the last update, in seconds
     * @returns {boolean} True if the view is looking away from the director's framing
     */
    update(seconds) {
        if (!this.dragging) {
            const decay = Math.exp(-seconds / lookEaseSeconds);
            this.yaw = Math.abs(this.yaw * decay) < 1e-4 ? 0 : this.yaw * decay;
            this.pitch = Math.abs(this.pitch * decay) < 1e-4 ? 0 : this.pitch * decay;
        }
        return this.yaw !== 0 || this.pitch !== 0;
    }
}
