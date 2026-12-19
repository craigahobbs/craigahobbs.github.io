// Licensed under the MIT License
// https://github.com/craigahobbs/craigahobbs.github.io/blob/main/LICENSE

/**
 * The 3D scene model and the mesh primitives. A scene is a camera, a light, and what's in view - meshes, paths, glows,
 * suns, stars, and labels - in world space, for the renderer ([module:lib/renderer]{@link module:lib/renderer}) to
 * draw. A mesh is an array of faces, built with the mesh primitives.
 *
 * A camera is an eye looking at a target, with a lens zoom. Its space has +x to the right of the frame, +y up, and +z
 * forward, so a camera-space direction is right, up, and ahead.
 *
 * @module lib/scene
 */

import {
    deg, facingMatrix, matApply, matRotX, vecAdd, vecCross, vecDot, vecLength, vecNormalize, vecScale, vecSub
} from './math3d.js';


/** The near plane's distance */
export const nearPlane = 0.5;


/**
 * A camera - an eye looking at a target, through a lens
 *
 * @typedef {Object} Camera
 * @property {number[]} eye - The eye
 * @property {number[]} target - The target
 * @property {number} lens - The lens's zoom factor - the focal length is the frame's smaller side times the zoom
 */


/**
 * A camera that orbits a target, at a yaw and a pitch (degrees) - a positive pitch looks down from above
 *
 * @param {Object} view - The "yaw", "pitch", and "zoom"
 * @param {number[]} target - The target
 * @param {number} distance - The eye's distance from the target
 * @returns {module:lib/scene~Camera}
 */
export function cameraOrbit(view, target, distance) {
    const yaw = view.yaw * deg;
    const pitch = view.pitch * deg;
    const offset = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];
    return {'eye': vecAdd(target, vecScale(offset, distance)), target, 'lens': view.zoom};
}


/**
 * A camera's axes in world space - its "right", "up", and "forward" unit vectors
 *
 * @param {module:lib/scene~Camera} camera - The camera
 * @returns {Object}
 */
export function cameraAxes(camera) {
    const forward = vecNormalize(vecSub(camera.target, camera.eye));
    const rightCross = vecCross([0, 1, 0], forward);
    const right = vecLength(rightCross) > 0 ? vecNormalize(rightCross) : [1, 0, 0];
    return {right, 'up': vecCross(forward, right), forward};
}


/**
 * Rotate a camera-space direction to world space
 *
 * @param {module:lib/scene~Camera} camera - The camera
 * @param {number[]} direction - The camera-space direction - right, up, and ahead
 * @returns {number[]}
 */
export function cameraToWorld(camera, direction) {
    const {right, up, forward} = cameraAxes(camera);
    return vecAdd(vecAdd(vecScale(right, direction[0]), vecScale(up, direction[1])), vecScale(forward, direction[2]));
}


/**
 * A camera turned from its target - it looks from its eye toward the direction that's a yaw (to the right) and a
 * pitch (up) from its target (radians)
 *
 * @param {module:lib/scene~Camera} camera - The camera
 * @param {number} yaw - The yaw
 * @param {number} pitch - The pitch
 * @returns {module:lib/scene~Camera}
 */
export function cameraTurn(camera, yaw, pitch) {
    const distance = vecLength(vecSub(camera.target, camera.eye));
    const direction = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
    return {...camera, 'target': vecAdd(camera.eye, vecScale(cameraToWorld(camera, direction), distance))};
}


/**
 * Project a world point to a frame
 *
 * @param {module:lib/scene~Camera} camera - The camera
 * @param {number} width - The frame's width
 * @param {number} height - The frame's height
 * @param {number[]} point - The point
 * @returns {?number[]} The frame point, or null if it's behind the near plane
 */
export function projectPoint(camera, width, height, point) {
    const {right, up, forward} = cameraAxes(camera);
    const offset = vecSub(point, camera.eye);
    return projectView(camera, width, height, [vecDot(offset, right), vecDot(offset, up), vecDot(offset, forward)], nearPlane);
}


/**
 * Project a world direction (a point at infinity) to a frame
 *
 * @param {module:lib/scene~Camera} camera - The camera
 * @param {number} width - The frame's width
 * @param {number} height - The frame's height
 * @param {number[]} direction - The direction
 * @returns {?number[]} The frame point, or null if it's behind the camera
 */
export function projectDirection(camera, width, height, direction) {
    const {right, up, forward} = cameraAxes(camera);
    return projectView(camera, width, height, [vecDot(direction, right), vecDot(direction, up), vecDot(direction, forward)], 0.05);
}


// Project a camera-space point to a frame - null if it's nearer than the minimum depth
function projectView(camera, width, height, view, depthMin) {
    if (view[2] < depthMin) {
        return null;
    }
    const scale = Math.min(width, height) * camera.lens / view[2];
    return [width / 2 + view[0] * scale, height / 2 - view[1] * scale];
}


/**
 * A scene - a camera, a light, and what's in view
 *
 * @typedef {Object} Scene
 * @property {module:lib/scene~Camera} camera - The camera
 * @property {number[]} light - The unit direction toward the light
 * @property {Object[]} meshes - The meshes - each its "mesh", its model "matrix", its "position", and its "surface"
 *     (null for none)
 * @property {Object[]} paths - The polylines - each its "points", "color" ([r, g, b, a] - 0-255, and alpha 0-1),
 *     "width" (pixels), "dash" ([on, off] pixels, or null), "dashOffset" (pixels), "closed", "soft" (a soft edge), and
 *     "offset" toward the eye (a path drawn in front of the surface it lies on)
 * @property {Object[]} glows - The glow discs - each its "center", its world "radius", its "gradient" (a
 *     [gradient]{@link module:lib/renderer.gradients}'s name, or its stops), its "offset" toward the eye (a glow in
 *     front of its body, or behind it if negative), and its "opacity"
 * @property {Object[]} suns - The suns - each its "direction", its "glow" gradient (a name, or stops), its glow's
 *     "radius" and its core's "coreRadius" (radians), and its "core" color
 * @property {Object[]} stars - The stars - each its "direction", "radius" (pixels), and "color" ([r, g, b, a])
 * @property {Object[]} labels - The labels - each its "point" (or its "direction") and its "text"
 * @property {?Object} sky - The sky, behind the stars - its "surface" (a map of directions) and its "opacity" - or null
 *     for none
 */


/**
 * Create a scene
 *
 * @param {module:lib/scene~Camera} camera - The camera
 * @param {number[]} lightDirection - The direction toward the light
 * @returns {module:lib/scene~Scene}
 */
export function sceneNew(camera, lightDirection) {
    return {
        camera,
        'light': vecNormalize(lightDirection),
        'meshes': [],
        'paths': [],
        'glows': [],
        'suns': [],
        'stars': [],
        'labels': [],
        'sky': null
    };
}


/**
 * Set a scene's sky, drawn behind the stars
 *
 * @param {module:lib/scene~Scene} scene - The scene
 * @param {module:lib/surfaces~Surface} surface - The sky's surface - a map of directions
 * @param {number} opacity - The sky's opacity, 0 to 1
 */
export function sceneSetSky(scene, surface, opacity) {
    scene.sky = {surface, opacity};
}


/**
 * Add a mesh to a scene
 *
 * @param {module:lib/scene~Scene} scene - The scene
 * @param {Object[]} mesh - The mesh
 * @param {number[]} matrix - The model matrix
 * @param {number[]} position - The position
 * @param {?module:lib/surfaces~Surface} [surface = null] - The surface, for a planet's mesh
 */
export function sceneAddMesh(scene, mesh, matrix, position, surface = null) {
    scene.meshes.push({mesh, matrix, position, surface});
}


/**
 * Add a polyline to a scene
 *
 * @param {module:lib/scene~Scene} scene - The scene
 * @param {number[][]} points - The world points
 * @param {Object} style - The path's "color", "width", and optional "dash", "dashOffset", "open" (if true, the path
 *     isn't closed), "soft", and "offset"
 */
export function sceneAddPath(scene, points, style) {
    scene.paths.push({
        points,
        'color': style.color,
        'width': style.width,
        'dash': style.dash ?? null,
        'dashOffset': style.dashOffset ?? 0,
        'closed': !(style.open ?? false),
        'soft': style.soft ?? false,
        'offset': style.offset ?? 0
    });
}


/**
 * Add a glow disc to a scene
 *
 * @param {module:lib/scene~Scene} scene - The scene
 * @param {number[]} center - The center
 * @param {number} radius - The world radius
 * @param {string|Array[]} gradient - The gradient - a [gradient]{@link module:lib/renderer.gradients}'s name, or its stops
 * @param {number} offset - The offset toward the eye - in front of its body, or behind it if negative
 * @param {number} [opacity = 1] - The opacity, 0 to 1 - a glow fades, or pulses
 */
export function sceneAddGlow(scene, center, radius, gradient, offset, opacity = 1) {
    scene.glows.push({center, radius, gradient, offset, opacity});
}


/**
 * Add a text label at a world point to a scene
 *
 * @param {module:lib/scene~Scene} scene - The scene
 * @param {number[]} point - The point
 * @param {string} text - The text
 */
export function sceneAddLabel(scene, point, text) {
    scene.labels.push({point, 'direction': null, text});
}


// A sun's apparent size, in radians per unit of scale - its glow's and its core's (and the core's size at no scale)
const sunGlowSize = 0.16;
const sunCoreSize = 0.0115;
const sunCoreMin = 0.0045;


/**
 * Add a sun in a direction to a scene, scaled by its apparent size
 *
 * @param {module:lib/scene~Scene} scene - The scene
 * @param {number[]} direction - The direction
 * @param {number} scale - The apparent size
 * @param {string|Array[]} glow - The glow's gradient - a name, or stops
 * @param {number[]} core - The core's color
 * @param {?string} label - The label, or null for none
 */
export function sceneAddSun(scene, direction, scale, glow, core, label) {
    const unit = vecNormalize(direction);
    scene.suns.push({
        'direction': unit,
        glow,
        'radius': sunGlowSize * scale,
        'coreRadius': sunCoreMin + sunCoreSize * scale,
        core
    });
    if (label !== null) {
        scene.labels.push({'point': null, 'direction': unit, 'text': label});
    }
}


/**
 * Add a point of light at infinity to a scene - a body too far away to see as a disc
 *
 * @param {module:lib/scene~Scene} scene - The scene
 * @param {number[]} direction - The direction
 * @param {number} radius - The point's radius, in pixels
 * @param {number[]} color - The [r, g, b, a] color (0-255, and an alpha of 0 to 1)
 */
export function sceneAddPoint(scene, direction, radius, color) {
    scene.stars.push({'direction': vecNormalize(direction), radius, color});
}


/**
 * Add stars to a scene, aberrated and Doppler-shifted for a ship velocity (+x)
 *
 * @param {module:lib/scene~Scene} scene - The scene
 * @param {Object[]} stars - The stars - each its "direction" and "brightness"
 * @param {number} beta - The ship's velocity, as a fraction of c
 */
export function sceneAddStars(scene, stars, beta) {
    for (const star of stars) {
        let {direction} = star;
        let doppler = 1;
        if (beta > 0) {
            ({direction, doppler} = aberrate(direction, beta));
        }
        const level = Math.min(1, star.brightness * Math.sqrt(doppler));
        if (level >= 0.05) {
            scene.stars.push({direction, 'radius': 0.4 + 1.3 * level, 'color': starColor(level, doppler)});
        }
    }
}


/**
 * Relativistic aberration and the Doppler factor of a star's direction, for a ship velocity (+x)
 *
 * @param {number[]} direction - The star's direction
 * @param {number} beta - The ship's velocity, as a fraction of c
 * @returns {Object} The apparent "direction" and the "doppler" factor
 */
export function aberrate(direction, beta) {
    const [cosTheta, perpY, perpZ] = direction;
    const cosApparent = (cosTheta + beta) / (1 + beta * cosTheta);
    const sinApparent = Math.sqrt(Math.max(0, 1 - cosApparent * cosApparent));
    const perpLength = Math.sqrt(perpY * perpY + perpZ * perpZ);
    const perpScale = perpLength > 0 ? sinApparent / perpLength : 0;
    const gamma = 1 / Math.sqrt(1 - beta * beta);
    return {
        'direction': [cosApparent, perpY * perpScale, perpZ * perpScale],
        'doppler': 1 / (gamma * (1 - beta * cosApparent))
    };
}


/**
 * The color of a star of a brightness level, blue-shifted (doppler > 1) or red-shifted (doppler < 1)
 *
 * @param {number} level - The brightness level, 0 to 1
 * @param {number} doppler - The Doppler factor
 * @returns {number[]} The [r, g, b, a] color
 */
export function starColor(level, doppler) {
    const blueShift = doppler >= 1;
    const [tintR, tintG, tintB] = blueShift ? starBlue : starRed;
    const mix = blueShift ? Math.min(1, (doppler - 1) / 2) : Math.min(1, (1 - doppler) * 1.5);
    return [
        Math.round(255 + (tintR - 255) * mix),
        Math.round(255 + (tintG - 255) * mix),
        Math.round(255 + (tintB - 255) * mix),
        level
    ];
}


// The colors that stars are tinted toward - blue-shifted and red-shifted
const starBlue = [150, 180, 255];
const starRed = [255, 130, 90];


//
// Meshes
//


/**
 * A mesh face - its points, its normal, its center, and its properties
 *
 * @typedef {Object} Face
 * @property {number[][]} pts - The points
 * @property {?number[][]} normals - The points' normals, for a smooth surface - null for a flat face
 * @property {number[]} normal - The face's normal (not unit length)
 * @property {number[]} center - The face's center
 * @property {number[]} color - The [r, g, b] color (0-255)
 * @property {number} ambient - The ambient light, 0 to 1
 * @property {number} alpha - The opacity, 0 to 1
 * @property {boolean} double - If true, the face is double-sided
 * @property {number} specular - The specular highlight's strength, 0 to 1
 * @property {number} shininess - The specular highlight's exponent
 * @property {boolean} alphaLit - If true, the face fades into the night side (clouds)
 * @property {?number[][]} uvs - The points' texture coordinates, on a planet's
 *     [surface]{@link module:lib/surfaces~Surface} - null for none
 */


/**
 * Create mesh face properties
 *
 * @param {?number[]} color - The [r, g, b] color (null for a surface function's)
 * @param {number} ambient - The ambient light
 * @param {number} alpha - The opacity
 * @param {boolean} doubleSided - If true, the faces are double-sided
 * @param {number} specular - The specular highlight's strength
 * @returns {Object}
 */
export function meshProps(color, ambient, alpha, doubleSided, specular) {
    return {color, ambient, alpha, 'double': doubleSided, specular, 'shininess': 24, 'alphaLit': false};
}


/**
 * Add a face to a mesh, wound so that its normal points away from an inner point
 *
 * @param {Object[]} mesh - The mesh
 * @param {number[][]} points - The points
 * @param {?number[]} inner - The inner point - null for the x-axis
 * @param {Object} props - The face properties
 * @param {?number[][]} [normals = null] - The points' normals, for a smooth surface
 * @param {?number[][]} [uvs = null] - The points' texture coordinates
 */
export function meshFace(mesh, points, inner, props, normals = null, uvs = null) {
    const [pointFirst] = points;
    let normal = vecCross(vecSub(points[1], pointFirst), vecSub(points[2], pointFirst));
    const center = vecScale(points.reduce(vecAdd, [0, 0, 0]), 1 / points.length);
    const innerPoint = inner ?? [center[0], 0, 0];
    let pts = points;
    let ptsNormals = normals;
    let ptsUVs = uvs;
    if (vecDot(normal, vecSub(center, innerPoint)) < 0) {
        pts = [...points].reverse();
        ptsNormals = normals !== null ? [...normals].reverse() : null;
        ptsUVs = uvs !== null ? [...uvs].reverse() : null;
        normal = vecScale(normal, -1);
    }
    mesh.push({...props, pts, 'normals': ptsNormals, 'uvs': ptsUVs, normal, center});
}


/**
 * Add a frustum about the x-axis to a mesh - a zero end radius makes a cone. Its sides are smooth.
 *
 * @param {Object[]} mesh - The mesh
 * @param {number} x0 - The start x
 * @param {number} x1 - The end x
 * @param {number} radius0 - The start radius
 * @param {number} radius1 - The end radius
 * @param {number} segments - The number of segments
 * @param {Object} props - The face properties
 */
export function meshFrustum(mesh, x0, x1, radius0, radius1, segments, props) {
    // The side's normal in the x-radius plane, pointing away from the axis
    const sign = Math.sign(x1 - x0);
    const slope = vecNormalize([(radius0 - radius1) * sign, Math.abs(x1 - x0), 0]);
    const sideNormal = (angle) => [slope[0], slope[1] * Math.cos(angle), slope[1] * Math.sin(angle)];
    for (let segment = 0; segment < segments; segment++) {
        const angle0 = 2 * Math.PI * segment / segments;
        const angle1 = 2 * Math.PI * (segment + 1) / segments;
        const points = [
            [x0, radius0 * Math.cos(angle0), radius0 * Math.sin(angle0)],
            [x0, radius0 * Math.cos(angle1), radius0 * Math.sin(angle1)],
            [x1, radius1 * Math.cos(angle1), radius1 * Math.sin(angle1)]
        ];
        const normals = [sideNormal(angle0), sideNormal(angle1), sideNormal(radius1 > 0 ? angle1 : (angle0 + angle1) / 2)];
        if (radius1 > 0) {
            points.push([x1, radius1 * Math.cos(angle0), radius1 * Math.sin(angle0)]);
            normals.push(sideNormal(angle0));
        }
        meshFace(mesh, points, null, props, normals);
    }
}


/**
 * Add a disk about the x-axis to a mesh
 *
 * @param {Object[]} mesh - The mesh
 * @param {number} diskX - The disk's x
 * @param {number} radius - The radius
 * @param {number} segments - The number of segments
 * @param {number[]} inner - The inner point
 * @param {Object} props - The face properties
 */
export function meshDisk(mesh, diskX, radius, segments, inner, props) {
    const points = [];
    for (let segment = 0; segment < segments; segment++) {
        const angle = 2 * Math.PI * segment / segments;
        points.push([diskX, radius * Math.cos(angle), radius * Math.sin(angle)]);
    }
    meshFace(mesh, points, inner, props);
}


/**
 * Add a flat annulus in the x-z plane to a mesh - its texture coordinates are radial (0 inside, 1 outside) and around
 * (0 to 1 from the x-axis)
 *
 * @param {Object[]} mesh - The mesh
 * @param {number} radiusInner - The inner radius
 * @param {number} radiusOuter - The outer radius
 * @param {number} segments - The number of segments
 * @param {Object} props - The face properties
 */
export function meshAnnulus(mesh, radiusInner, radiusOuter, segments, props) {
    for (let segment = 0; segment < segments; segment++) {
        const angle0 = 2 * Math.PI * segment / segments;
        const angle1 = 2 * Math.PI * (segment + 1) / segments;
        const around0 = segment / segments;
        const around1 = (segment + 1) / segments;
        meshFace(mesh, [
            [radiusInner * Math.cos(angle0), 0, radiusInner * Math.sin(angle0)],
            [radiusOuter * Math.cos(angle0), 0, radiusOuter * Math.sin(angle0)],
            [radiusOuter * Math.cos(angle1), 0, radiusOuter * Math.sin(angle1)],
            [radiusInner * Math.cos(angle1), 0, radiusInner * Math.sin(angle1)]
        ], [0, -1, 0], props, null, [[0, around0], [1, around0], [1, around1], [0, around1]]);
    }
}


/**
 * Add an axis-aligned box to a mesh
 *
 * @param {Object[]} mesh - The mesh
 * @param {number[]} pointMin - The minimum corner
 * @param {number[]} pointMax - The maximum corner
 * @param {Object} props - The face properties
 */
export function meshBox(mesh, pointMin, pointMax, props) {
    const [x0, y0, z0] = pointMin;
    const [x1, y1, z1] = pointMax;
    const inner = vecScale(vecAdd(pointMin, pointMax), 0.5);
    meshFace(mesh, [[x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1]], inner, props);
    meshFace(mesh, [[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], inner, props);
    meshFace(mesh, [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], inner, props);
    meshFace(mesh, [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], inner, props);
    meshFace(mesh, [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], inner, props);
    meshFace(mesh, [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], inner, props);
}


/**
 * Add a part's faces to a mesh, rotated and moved into place
 *
 * @param {Object[]} mesh - The mesh
 * @param {Object[]} part - The part's faces
 * @param {number[]} matrix - The rotation matrix
 * @param {number[]} offset - The part's position
 */
export function meshPlace(mesh, part, matrix, offset) {
    const place = (point) => vecAdd(matApply(matrix, point), offset);
    for (const face of part) {
        mesh.push({
            ...face,
            'pts': face.pts.map(place),
            'normals': face.normals !== null ? face.normals.map((normal) => matApply(matrix, normal)) : null,
            'normal': matApply(matrix, face.normal),
            'center': place(face.center)
        });
    }
}


/**
 * Add a strut - a cylinder from one point to another - to a mesh
 *
 * @param {Object[]} mesh - The mesh
 * @param {number[]} pointA - The strut's start
 * @param {number[]} pointB - The strut's end
 * @param {number} radius - The strut's radius
 * @param {number} segments - The number of segments around
 * @param {Object} props - The face properties
 * @param {boolean} [capped = false] - If true, the strut's ends are capped
 */
export function meshStrut(mesh, pointA, pointB, radius, segments, props, capped = false) {
    const axis = vecSub(pointB, pointA);
    const length = vecLength(axis);
    const part = [];
    meshFrustum(part, 0, length, radius, radius, segments, props);
    if (capped) {
        meshDisk(part, 0, radius, segments, [length, 0, 0], props);
        meshDisk(part, length, radius, segments, [0, 0, 0], props);
    }
    meshPlace(mesh, part, facingMatrix(axis), pointA);
}


/**
 * Add a torus about the x-axis to a mesh - its surface is smooth
 *
 * @param {Object[]} mesh - The mesh
 * @param {number} xCenter - The center's x
 * @param {number} radiusMajor - The major radius
 * @param {number} radiusMinor - The minor (tube) radius
 * @param {number} segmentsMajor - The number of segments around the axis
 * @param {number} segmentsMinor - The number of segments around the tube
 * @param {Object} props - The face properties
 */
export function meshTorus(mesh, xCenter, radiusMajor, radiusMinor, segmentsMajor, segmentsMinor, props) {
    const torusPoint = (angle, tube) => {
        const radius = radiusMajor + radiusMinor * Math.cos(tube);
        return [xCenter + radiusMinor * Math.sin(tube), radius * Math.cos(angle), radius * Math.sin(angle)];
    };
    const torusNormal = (angle, tube) => [Math.sin(tube), Math.cos(tube) * Math.cos(angle), Math.cos(tube) * Math.sin(angle)];
    for (let major = 0; major < segmentsMajor; major++) {
        const angle0 = 2 * Math.PI * major / segmentsMajor;
        const angle1 = 2 * Math.PI * (major + 1) / segmentsMajor;
        const angleMid = (angle0 + angle1) / 2;
        const inner = [xCenter, radiusMajor * Math.cos(angleMid), radiusMajor * Math.sin(angleMid)];
        for (let minor = 0; minor < segmentsMinor; minor++) {
            const tube0 = 2 * Math.PI * minor / segmentsMinor;
            const tube1 = 2 * Math.PI * (minor + 1) / segmentsMinor;
            const corners = [[angle0, tube0], [angle1, tube0], [angle1, tube1], [angle0, tube1]];
            meshFace(
                mesh, corners.map(([angle, tube]) => torusPoint(angle, tube)), inner, props,
                corners.map(([angle, tube]) => torusNormal(angle, tube))
            );
        }
    }
}


/**
 * A point on a sphere
 *
 * @param {number[]} center - The sphere's center
 * @param {number} radius - The sphere's radius
 * @param {number} lat - The latitude, in degrees
 * @param {number} lon - The longitude, in degrees
 * @returns {number[]}
 */
export function spherePoint(center, radius, lat, lon) {
    const cosLat = Math.cos(lat * deg);
    return vecAdd(center, [radius * cosLat * Math.cos(lon * deg), radius * Math.sin(lat * deg), -radius * cosLat * Math.sin(lon * deg)]);
}


/**
 * Add a latitude/longitude sphere to a mesh - its surface is smooth, and its texture coordinates map a planet's
 * [surface]{@link module:lib/surfaces~Surface}
 *
 * @param {Object[]} mesh - The mesh
 * @param {number[]} center - The center
 * @param {number} radius - The radius
 * @param {number} bands - The number of latitude bands
 * @param {number} segments - The number of longitude segments
 * @param {Object} props - The face properties
 */
export function meshSphere(mesh, center, radius, bands, segments, props) {
    for (let band = 0; band < bands; band++) {
        const lat0 = -90 + 180 * band / bands;
        const lat1 = -90 + 180 * (band + 1) / bands;
        for (let segment = 0; segment < segments; segment++) {
            const lon0 = 360 * segment / segments;
            const lon1 = 360 * (segment + 1) / segments;
            let corners;
            if (band === 0) {
                corners = [[lat0, lon0], [lat1, lon1], [lat1, lon0]];
            } else if (band === bands - 1) {
                corners = [[lat0, lon0], [lat0, lon1], [lat1, lon0]];
            } else {
                corners = [[lat0, lon0], [lat0, lon1], [lat1, lon1], [lat1, lon0]];
            }
            meshFace(
                mesh, corners.map(([lat, lon]) => spherePoint(center, radius, lat, lon)), center, props,
                corners.map(([lat, lon]) => spherePoint([0, 0, 0], 1, lat, lon)), corners.map(sphereTexCoord)
            );
        }
    }
}


/**
 * Create a unit sphere's band within 44 degrees of the equator - its surface is smooth, and its texture coordinates
 * map a planet's [surface]{@link module:lib/surfaces~Surface}
 *
 * @param {number} step - The faces' size, in degrees
 * @param {Object} props - The face properties
 * @returns {Object[]} The mesh
 */
export function meshSphereBand(step, props) {
    const mesh = [];
    for (let lon = 0; lon < 360; lon += step) {
        for (let lat = -44; lat < 44; lat += step) {
            const corners = [[lat, lon], [lat, lon + step], [lat + step, lon + step], [lat + step, lon]];
            const points = corners.map(([cornerLat, cornerLon]) => spherePoint([0, 0, 0], 1, cornerLat, cornerLon));
            meshFace(mesh, points, [0, 0, 0], props, points, corners.map(sphereTexCoord));
        }
    }
    return mesh;
}


// A sphere point's texture coordinates - eastward from 0 longitude, and northward from the south pole
function sphereTexCoord([lat, lon]) {
    return [lon / 360, (lat + 90) / 180];
}


/**
 * A point rotated about the x-axis
 *
 * @param {number[]} vec - The point
 * @param {number} angle - The angle, in radians
 * @returns {number[]}
 */
export function rotateX(vec, angle) {
    return matApply(matRotX(angle), vec);
}
