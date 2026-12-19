// Licensed under the MIT License
// https://github.com/craigahobbs/craigahobbs.github.io/blob/main/LICENSE

/**
 * The WebGL renderer - it draws a [scene]{@link module:lib/scene~Scene} through one or more views: one for the flat
 * film, and one per eye in VR. It draws on WebGL 1 or 2, with the shaders' GLSL ES 1.00.
 *
 * A scene draws in order: the sky (the stars and the suns, at infinity), the opaque meshes, then the transparent
 * meshes, the glows, and the paths, blended back to front. Meshes are uploaded once and drawn with their model
 * matrix, and a planet's mesh is covered by its [surface]{@link module:lib/surfaces~Surface} textures; the faces'
 * shading - diffuse, ambient, night-side emission (city lights), specular highlights, and sunlit-only alpha (clouds) -
 * is the fragment shader's.
 *
 * @module lib/renderer
 */

import {cameraAxes, meshProps, meshSphere, nearPlane, projectDirection, projectPoint} from './scene.js';
import {fontFamily, textColor, textDim} from './style.js';
import {
    mat4Model, mat4Mul, mat4Perspective, mat4View, vecAdd, vecLength, vecNormalize, vecScale, vecSub
} from './math3d.js';


/** The far plane's distance */
export const farPlane = 20000;


/**
 * The radial gradients of glows, suns, and screen overlays, by name - each stop's offset (0 to 1), [r, g, b] color, and
 * opacity. A glow's or a sun's gradient is a name, or a movie's own stops (keep them in a constant - each array's
 * texture is made once).
 *
 * @type {Object}
 */
export const gradients = {
    'space': [[0, [14, 22, 56], 1], [0.6, [6, 10, 28], 1], [1, [2, 3, 9], 1]],
    'atmosphere': [[0.82, [120, 180, 255], 0], [0.9, [120, 180, 255], 0.6], [1, [120, 180, 255], 0]],
    'haze': [[0.6, [160, 208, 255], 0], [1, [160, 208, 255], 0.45]],
    'sunGlow': [[0, [255, 255, 255], 1], [0.1, [255, 244, 208], 0.9], [0.35, [255, 216, 144], 0.28], [1, [255, 216, 144], 0]],
    'starB': [[0, [255, 240, 224], 1], [0.3, [255, 190, 120], 0.6], [1, [255, 190, 120], 0]],
    'engine': [[0, [255, 255, 255], 0.95], [0.25, [216, 184, 255], 0.7], [1, [138, 92, 255], 0]],
    'particle': [[0, [255, 255, 255], 1], [0.35, [140, 240, 255], 0.85], [1, [140, 240, 255], 0]],
    'navRed': [[0, [255, 255, 255], 1], [0.25, [255, 90, 80], 0.85], [1, [255, 40, 40], 0]],
    'navGreen': [[0, [255, 255, 255], 1], [0.25, [100, 255, 150], 0.85], [1, [40, 255, 100], 0]],
    'strobe': [[0, [255, 255, 255], 1], [0.2, [235, 242, 255], 0.75], [1, [200, 220, 255], 0]],
    'spark': [[0, [255, 255, 255], 1], [0.3, [255, 220, 150], 0.8], [1, [255, 150, 50], 0]],
    'thruster': [[0, [255, 255, 255], 0.8], [0.4, [220, 230, 255], 0.35], [1, [200, 215, 255], 0]],
    'disc': [[0, [255, 255, 255], 1], [0.8, [255, 255, 255], 1], [1, [255, 255, 255], 0]],
    'black': [[0, [0, 0, 0], 0], [1, [0, 0, 0], 1]]
};


/** The gradient textures' size, in texels */
const gradientSize = 256;


/**
 * A gradient's premultiplied RGBA texels - before the first stop is its color, and after the last stop, the last's
 *
 * @param {Array[]} stops - The gradient's stops
 * @returns {Uint8Array}
 */
export function gradientPixels(stops) {
    const pixels = new Uint8Array(gradientSize * 4);
    for (let texel = 0; texel < gradientSize; texel++) {
        const offset = texel / (gradientSize - 1);
        let ixStop = 0;
        while (ixStop < stops.length - 1 && offset > stops[ixStop + 1][0]) {
            ixStop += 1;
        }
        const [offsetA, colorA, alphaA] = stops[ixStop];
        const [offsetB, colorB, alphaB] = stops[Math.min(ixStop + 1, stops.length - 1)];
        const span = offsetB - offsetA;
        const mix = span > 0 ? Math.max(0, Math.min(1, (offset - offsetA) / span)) : 0;
        const alpha = alphaA + (alphaB - alphaA) * mix;
        for (let channel = 0; channel < 3; channel++) {
            pixels[texel * 4 + channel] = Math.round((colorA[channel] + (colorB[channel] - colorA[channel]) * mix) * alpha);
        }
        pixels[texel * 4 + 3] = Math.round(alpha * 255);
    }
    return pixels;
}


/**
 * A view - where and how a renderer draws a scene
 *
 * @typedef {Object} View
 * @property {number[]} viewport - The viewport - [x, y, width, height], in pixels
 * @property {Float32Array} projection - The projection matrix
 * @property {Float32Array} view - The view matrix - world to eye
 * @property {?Float32Array} local - The local view matrix - the VR reference space to eye (VR only)
 */


/**
 * The flat film's view of a camera
 *
 * @param {module:lib/scene~Camera} camera - The camera
 * @param {number} width - The frame's width, in pixels
 * @param {number} height - The frame's height, in pixels
 * @returns {module:lib/renderer~View}
 */
export function flatView(camera, width, height) {
    return {
        'viewport': [0, 0, width, height],
        'projection': mat4Perspective(Math.min(width, height) * camera.lens, width, height, nearPlane, farPlane),
        'view': mat4View(camera.eye, cameraAxes(camera)),
        'local': null
    };
}


// A view matrix's rotation alone - for things at infinity
function viewRotation(view) {
    const rotation = new Float32Array(view);
    rotation[12] = 0;
    rotation[13] = 0;
    rotation[14] = 0;
    return rotation;
}


// A view matrix's world-space right and up unit vectors
function viewAxes(view) {
    return {
        'right': vecNormalize([view[0], view[4], view[8]]),
        'up': vecNormalize([view[1], view[5], view[9]])
    };
}


//
// Shaders
//


const shaderPrecision = `\
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
`;


const meshVertexShader = `\
attribute vec3 aPosition;
attribute vec3 aNormal;
attribute vec4 aColor;
attribute vec4 aMaterial;
attribute vec2 aTexCoord;
uniform mat4 uModel;
uniform mat4 uViewProjection;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec4 vColor;
varying vec4 vMaterial;
varying vec2 vTexCoord;
void main() {
    vec4 world = uModel * vec4(aPosition, 1.0);
    vWorld = world.xyz;
    vNormal = (uModel * vec4(aNormal, 0.0)).xyz;
    vColor = aColor;
    vMaterial = aMaterial;
    vTexCoord = aTexCoord;
    gl_Position = uViewProjection * world;
}
`;


const meshFragmentShader = `${shaderPrecision}\
uniform vec3 uLight;
uniform vec3 uEye;
uniform sampler2D uSurface;
uniform sampler2D uLights;
uniform sampler2D uDetail;
uniform vec4 uDetailParams;
uniform float uOpacity;
varying vec3 vWorld;
varying vec3 vNormal;
varying vec4 vColor;
varying vec4 vMaterial;
varying vec2 vTexCoord;
void main() {
    vec3 normal = normalize(vNormal);
    if (!gl_FrontFacing) {
        normal = -normal;
    }
    vec4 surface = texture2D(uSurface, vTexCoord);
    vec4 lights = texture2D(uLights, vTexCoord);
    float detail = 0.0;
    if (uDetailParams.x + uDetailParams.y > 0.0) {
        vec2 detailCoord = vTexCoord * uDetailParams.zw;
        detail = 1.2 * texture2D(uDetail, detailCoord).r + 0.8 * texture2D(uDetail, mat2(4.0, 3.0, -3.0, 4.0) * detailCoord).r - 1.0;
    }
    float diffuse = max(0.0, dot(normal, uLight));
    float ambient = vMaterial.x;
    float detailColor = 1.0 + uDetailParams.x * detail * (1.0 - 0.75 * lights.a);
    vec3 color = vColor.rgb * surface.rgb * detailColor * (ambient + (1.0 - ambient) * diffuse);
    float dark = 1.0 - min(1.0, diffuse * 4.0);
    color += lights.rgb * dark * dark;
    float specular = vMaterial.y * lights.a;
    if (specular > 0.0 && diffuse > 0.0) {
        vec3 halfway = normalize(uLight + normalize(uEye - vWorld));
        color += vec3(specular * pow(max(0.0, dot(normal, halfway)), vMaterial.z));
    }
    float alpha = uOpacity * vColor.a * clamp(surface.a + uDetailParams.y * 4.0 * detail * surface.a * (1.0 - surface.a), 0.0, 1.0);
    if (vMaterial.w > 0.5) {
        alpha *= min(1.0, diffuse * 3.0);
        if (alpha < 0.03) {
            discard;
        }
    }
    gl_FragColor = vec4(min(color, 1.0) * alpha, alpha);
}
`;


const starVertexShader = `\
attribute vec3 aDirection;
attribute vec4 aColor;
attribute float aSize;
uniform mat4 uViewProjection;
uniform float uPixelScale;
varying vec4 vColor;
void main() {
    vColor = aColor;
    gl_PointSize = max(1.0, aSize * uPixelScale);
    gl_Position = uViewProjection * vec4(aDirection, 1.0);
}
`;


const starFragmentShader = `${shaderPrecision}\
varying vec4 vColor;
void main() {
    float alpha = vColor.a * clamp(2.0 * (1.0 - length(gl_PointCoord * 2.0 - 1.0)), 0.0, 1.0);
    gl_FragColor = vec4(vColor.rgb * alpha, alpha);
}
`;


const spriteVertexShader = `\
attribute vec2 aCorner;
uniform mat4 uViewProjection;
uniform vec3 uCenter;
uniform vec3 uRight;
uniform vec3 uUp;
varying vec2 vCorner;
void main() {
    vCorner = aCorner;
    gl_Position = uViewProjection * vec4(uCenter + uRight * aCorner.x + uUp * aCorner.y, 1.0);
}
`;


const spriteFragmentShader = `${shaderPrecision}\
uniform sampler2D uTexture;
uniform vec4 uTint;
uniform float uImage;
varying vec2 vCorner;
void main() {
    vec4 color;
    if (uImage > 0.5) {
        color = texture2D(uTexture, vec2(vCorner.x * 0.5 + 0.5, 0.5 - vCorner.y * 0.5));
    } else {
        float radius = length(vCorner);
        if (radius > 1.0) {
            discard;
        }
        color = texture2D(uTexture, vec2(radius, 0.5));
    }
    gl_FragColor = color * uTint;
}
`;


const screenVertexShader = `\
attribute vec2 aCorner;
varying vec2 vCorner;
void main() {
    vCorner = aCorner;
    gl_Position = vec4(aCorner, 0.0, 1.0);
}
`;


const screenFragmentShader = `${shaderPrecision}\
uniform sampler2D uTexture;
uniform float uAlpha;
uniform vec2 uRange;
varying vec2 vCorner;
void main() {
    float offset = clamp((length(vCorner) - uRange.x) / (uRange.y - uRange.x), 0.0, 1.0);
    gl_FragColor = texture2D(uTexture, vec2(offset, 0.5)) * uAlpha;
}
`;


const pathVertexShader = `\
attribute vec3 aPointA;
attribute vec3 aPointB;
attribute vec3 aVertex;
uniform mat4 uViewProjection;
uniform vec2 uViewport;
uniform float uExtent;
varying float vSide;
varying float vDistance;
void main() {
    vec4 clipA = uViewProjection * vec4(aPointA, 1.0);
    vec4 clipB = uViewProjection * vec4(aPointB, 1.0);
    if (clipA.w < 0.01 || clipB.w < 0.01) {
        gl_Position = vec4(0.0, 0.0, 2.0, 1.0);
        return;
    }
    vec2 halfViewport = uViewport * 0.5;
    vec2 delta = (clipB.xy / clipB.w - clipA.xy / clipA.w) * halfViewport;
    vec2 direction = length(delta) > 0.0001 ? normalize(delta) : vec2(1.0, 0.0);
    vec4 clip = aVertex.y > 0.5 ? clipB : clipA;
    clip.xy += vec2(-direction.y, direction.x) * aVertex.x * uExtent / halfViewport * clip.w;
    vSide = aVertex.x * uExtent;
    vDistance = aVertex.z;
    gl_Position = clip;
}
`;


const pathFragmentShader = `${shaderPrecision}\
uniform vec4 uColor;
uniform float uHalfWidth;
uniform float uBlur;
uniform vec3 uDash;
varying float vSide;
varying float vDistance;
void main() {
    if (uDash.x > 0.0 && mod(vDistance + uDash.z, uDash.x + uDash.y) > uDash.x) {
        discard;
    }
    float outside = abs(vSide) - uHalfWidth;
    float alpha;
    if (uBlur > 0.0) {
        float blurred = max(outside, 0.0) / uBlur;
        alpha = exp(-0.5 * blurred * blurred);
    } else {
        alpha = clamp(0.5 - outside, 0.0, 1.0);
    }
    gl_FragColor = vec4(uColor.rgb * uColor.a * alpha, uColor.a * alpha);
}
`;


// The mesh vertex's attributes - their names and sizes, in order
const meshAttributes = [['aPosition', 3], ['aNormal', 3], ['aColor', 4], ['aMaterial', 4], ['aTexCoord', 2]];
const meshStride = meshAttributes.reduce((total, [, size]) => total + size, 0);


// The sky's model matrix - the sky's sphere is drawn around the eye, within the far plane
const skyMatrix = [farPlane / 2, 0, 0, 0, farPlane / 2, 0, 0, 0, farPlane / 2];


// The texture coordinates of a face without a surface, and the detail parameters of a surface without detail
const noTexCoord = [0, 0];
const noDetail = [0, 0, 1, 1];


// The mesh face categories - opaque or transparent, and single- or double-sided
const meshCategories = ['opaque', 'opaqueDouble', 'blend', 'blendDouble'];


/**
 * A mesh's vertex data, by category - opaque or transparent ("blend"), and single- or double-sided ("Double")
 *
 * @param {Object[]} mesh - The mesh
 * @returns {Object} The "data" (the vertices) and each category's "ranges" - [first, count] vertices
 */
export function meshVertices(mesh) {
    // Count each category's vertices - each face is a fan of triangles
    const faceCategory = (face) => (face.alpha < 1 || face.alphaLit ? 2 : 0) + (face.double ? 1 : 0);
    const counts = meshCategories.map(() => 0);
    for (const face of mesh) {
        counts[faceCategory(face)] += 3 * (face.pts.length - 2);
    }
    const ranges = {};
    const offsets = [];
    let first = 0;
    meshCategories.forEach((category, ixCategory) => {
        ranges[category] = [first, counts[ixCategory]];
        offsets.push(first * meshStride);
        first += counts[ixCategory];
    });

    // Write each face's vertices at its category's next vertex
    const data = new Float32Array(first * meshStride);
    for (const face of mesh) {
        const ixCategory = faceCategory(face);
        const faceNormal = vecNormalize(face.normal);
        const [red, green, blue] = face.color;
        const vertex = (ixPoint) => {
            const offset = offsets[ixCategory];
            [data[offset], data[offset + 1], data[offset + 2]] = face.pts[ixPoint];
            [data[offset + 3], data[offset + 4], data[offset + 5]] = face.normals !== null ? face.normals[ixPoint] : faceNormal;
            data[offset + 6] = red / 255;
            data[offset + 7] = green / 255;
            data[offset + 8] = blue / 255;
            data[offset + 9] = face.alpha;
            data[offset + 10] = face.ambient;
            data[offset + 11] = face.specular;
            data[offset + 12] = face.shininess;
            data[offset + 13] = face.alphaLit ? 1 : 0;
            [data[offset + 14], data[offset + 15]] = face.uvs !== null ? face.uvs[ixPoint] : noTexCoord;
            offsets[ixCategory] = offset + meshStride;
        };
        for (let ixPoint = 1; ixPoint < face.pts.length - 1; ixPoint++) {
            vertex(0);
            vertex(ixPoint);
            vertex(ixPoint + 1);
        }
    }
    return {data, ranges};
}


// A path segment's quad's corners - its side and its end
const pathCorners = [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]];


/**
 * A path's segments' vertex data - each segment is a quad of two triangles, each vertex its segment's two points,
 * its side (-1 or 1), its end (0 or 1), and its distance along the path
 *
 * @param {number[][]} points - The path's points
 * @param {boolean} closed - If true, the path is closed
 * @returns {Float32Array}
 */
export function pathVertices(points, closed) {
    const segments = closed ? points.length : points.length - 1;
    const data = new Float32Array(segments * 54);
    let offset = 0;
    let distance = 0;
    for (let segment = 0; segment < segments; segment++) {
        const pointA = points[segment];
        const pointB = points[(segment + 1) % points.length];
        const distanceB = distance + vecLength(vecSub(pointB, pointA));
        for (const [side, end] of pathCorners) {
            [data[offset], data[offset + 1], data[offset + 2]] = pointA;
            [data[offset + 3], data[offset + 4], data[offset + 5]] = pointB;
            data[offset + 6] = side;
            data[offset + 7] = end;
            data[offset + 8] = end ? distanceB : distance;
            offset += 9;
        }
        distance = distanceB;
    }
    return data;
}


/**
 * The WebGL renderer
 */
export class Renderer {
    /**
     * Create a renderer
     *
     * @param {WebGLRenderingContext} gl - The WebGL context
     */
    constructor(gl) {
        this.gl = gl;
        this.meshProgram = programNew(gl, meshVertexShader, meshFragmentShader);
        this.starProgram = programNew(gl, starVertexShader, starFragmentShader);
        this.spriteProgram = programNew(gl, spriteVertexShader, spriteFragmentShader);
        this.screenProgram = programNew(gl, screenVertexShader, screenFragmentShader);
        this.pathProgram = programNew(gl, pathVertexShader, pathFragmentShader);
        this.meshBuffers = new WeakMap();
        this.dynamicBuffer = gl.createBuffer();
        this.quadBuffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]), gl.STATIC_DRAW);
        this.gradientTextures = Object.fromEntries(Object.entries(gradients).map(([name, stops]) => [name, gradientTexture(gl, stops)]));
        this.stopsTextures = new WeakMap();
        this.imageTextures = new Map();
        this.panelImage = null;
        this.anisotropic = gl.getExtension('EXT_texture_filter_anisotropic');
        this.surfaceTextures = new WeakMap();
        this.surfaceDefault = surfaceTexture(gl, {'width': 1, 'height': 1, 'pixels': new Uint8Array([255, 255, 255, 255])}, null);
        this.lightsDefault = surfaceTexture(gl, {'width': 1, 'height': 1, 'pixels': new Uint8Array([0, 0, 0, 255])}, null);
        this.skyMesh = [];
        meshSphere(this.skyMesh, [0, 0, 0], 1, 24, 48, meshProps([255, 255, 255], 1, 1, true, 0));
    }


    /**
     * Draw a scene through views
     *
     * @param {module:lib/scene~Scene} scene - The scene
     * @param {module:lib/renderer~View[]} views - The views
     * @param {Object} options - The "eye" (the viewer's world point - glows and paths face it), the "pixelScale" (the
     *     size of a scene pixel, in viewport pixels), the "background" (if true, the space gradient is drawn behind
     *     the scene), and the "labels" (if true, the labels are drawn as sprites)
     */
    render(scene, views, options) {
        const {gl} = this;
        const {eye, pixelScale} = options;
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        gl.frontFace(gl.CW);
        gl.cullFace(gl.BACK);
        gl.polygonOffset(-1, -2);

        // The transparent things, back to front - transparent meshes, glows, and paths
        const blended = [];
        for (const item of scene.meshes) {
            blended.push({'type': 'mesh', item, 'depth': vecLength(vecSub(item.position, eye))});
        }
        for (const glow of scene.glows) {
            const toEye = vecSub(eye, glow.center);
            const distance = vecLength(toEye);
            const center = vecAdd(glow.center, vecScale(toEye, glow.offset / distance));
            const centerDistance = distance - glow.offset;

            // The disc's radius has the apparent size of a sphere of the glow's radius
            const radius = glow.radius * centerDistance / Math.sqrt(Math.max(distance * distance - glow.radius * glow.radius, 1));
            const item = {center, radius, 'gradient': glow.gradient, 'opacity': glow.opacity};
            blended.push({'type': 'glow', item, 'depth': centerDistance});
        }
        for (const path of scene.paths) {
            const points = path.offset !== 0 ?
                path.points.map((point) => vecAdd(point, vecScale(vecNormalize(vecSub(eye, point)), path.offset))) :
                path.points;
            const centroid = vecScale(points.reduce(vecAdd, [0, 0, 0]), 1 / points.length);
            const data = pathVertices(points, path.closed);
            blended.push({'type': 'path', 'item': {path, data}, 'depth': vecLength(vecSub(centroid, eye))});
        }
        blended.sort((itemA, itemB) => itemB.depth - itemA.depth);

        // Each view
        for (const view of views) {
            gl.viewport(...view.viewport);
            gl.enable(gl.SCISSOR_TEST);
            gl.scissor(...view.viewport);
            gl.clearColor(6 / 255, 10 / 255, 28 / 255, 1);
            gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
            gl.disable(gl.SCISSOR_TEST);
            gl.disable(gl.DEPTH_TEST);
            gl.depthMask(false);
            if (options.background) {
                this.drawScreen('space', 1, [0, 1.42]);
            }

            // The sky - the sky's map, the stars, and the suns
            const viewProjection = mat4Mul(view.projection, view.view);
            const skyProjection = mat4Mul(view.projection, viewRotation(view.view));
            const axes = viewAxes(view.view);
            if (scene.sky !== null) {
                const sky = {'mesh': this.skyMesh, 'matrix': skyMatrix, 'position': [0, 0, 0], 'surface': scene.sky.surface};
                this.drawMesh(sky, ['opaqueDouble'], skyProjection, scene.light, [0, 0, 0], scene.sky.opacity);
            }
            this.drawStars(scene.stars, skyProjection, pixelScale);
            for (const sun of scene.suns) {
                const glow = this.gradientTexture(sun.glow);
                this.drawSprite(skyProjection, sun.direction, axes, Math.tan(sun.radius), glow, [1, 1, 1, 1], false);
                const core = [...sun.core.map((value) => value / 255), 1];
                this.drawSprite(skyProjection, sun.direction, axes, Math.tan(sun.coreRadius), this.gradientTextures.disc, core, false);
            }

            // The opaque meshes
            gl.enable(gl.DEPTH_TEST);
            gl.depthFunc(gl.LEQUAL);
            gl.depthMask(true);
            for (const item of scene.meshes) {
                this.drawMesh(item, ['opaque', 'opaqueDouble'], viewProjection, scene.light, eye);
            }

            // The transparent things, back to front - a transparent mesh is drawn a little toward the eye (a few steps of
            // the depth buffer), so that a shell on an opaque surface, like the clouds on the Earth, is in front of it
            // however far away it is
            gl.depthMask(false);
            for (const {type, item} of blended) {
                if (type === 'mesh') {
                    gl.enable(gl.POLYGON_OFFSET_FILL);
                    this.drawMesh(item, ['blend', 'blendDouble'], viewProjection, scene.light, eye);
                    gl.disable(gl.POLYGON_OFFSET_FILL);
                } else if (type === 'glow') {
                    const texture = this.gradientTexture(item.gradient);
                    const {opacity} = item;
                    this.drawSprite(viewProjection, item.center, axes, item.radius, texture, [opacity, opacity, opacity, opacity], false);
                } else {
                    this.drawPath(item.path, item.data, viewProjection, view, pixelScale, eye);
                }
            }

            // The labels, as sprites
            if (options.labels) {
                gl.disable(gl.DEPTH_TEST);
                for (const label of scene.labels) {
                    this.drawLabel(label, label.point !== null ? viewProjection : skyProjection, axes, eye);
                }
            }
        }
        gl.depthMask(true);
    }


    // Draw a mesh's face categories
    drawMesh(item, categories, viewProjection, light, eye, opacity = 1) {
        const {gl} = this;
        let buffer = this.meshBuffers.get(item.mesh);
        if (buffer === undefined) {
            const {data, ranges} = meshVertices(item.mesh);
            buffer = {'buffer': gl.createBuffer(), ranges};
            gl.bindBuffer(gl.ARRAY_BUFFER, buffer.buffer);
            gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
            this.meshBuffers.set(item.mesh, buffer);
        }
        const program = this.meshProgram;
        gl.useProgram(program.program);
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer.buffer);
        let offset = 0;
        for (const [name, size] of meshAttributes) {
            attributePointer(gl, program, name, size, meshStride, offset);
            offset += size;
        }
        gl.uniformMatrix4fv(program.uniforms.uModel, false, mat4Model(item.matrix, item.position));
        gl.uniformMatrix4fv(program.uniforms.uViewProjection, false, viewProjection);
        gl.uniform3fv(program.uniforms.uLight, light);
        gl.uniform3fv(program.uniforms.uEye, eye);
        gl.uniform1f(program.uniforms.uOpacity, opacity);
        const {surface} = item;
        const detail = surface !== null ? surface.detail : null;
        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, detail !== null ? this.surfaceImage(detail.image) : this.surfaceDefault);
        gl.uniform1i(program.uniforms.uDetail, 2);
        gl.uniform4fv(program.uniforms.uDetailParams, detail !== null ? [detail.color, detail.alpha, ...detail.repeat] : noDetail);
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, surface !== null && surface.lights !== null ? this.surfaceImage(surface.lights) : this.lightsDefault);
        gl.uniform1i(program.uniforms.uLights, 1);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, surface !== null ? this.surfaceImage(surface.color) : this.surfaceDefault);
        gl.uniform1i(program.uniforms.uSurface, 0);
        for (const category of categories) {
            const [first, count] = buffer.ranges[category];
            if (count > 0) {
                if (category.endsWith('Double')) {
                    gl.disable(gl.CULL_FACE);
                } else {
                    gl.enable(gl.CULL_FACE);
                }
                gl.drawArrays(gl.TRIANGLES, first, count);
            }
        }
        disableAttributes(gl, program);
    }


    // Draw the stars, at infinity
    drawStars(stars, skyProjection, pixelScale) {
        const {gl} = this;
        const data = new Float32Array(stars.length * 8);
        let offset = 0;
        for (const {direction, 'color': [red, green, blue, alpha], radius} of stars) {
            [data[offset], data[offset + 1], data[offset + 2]] = direction;
            data[offset + 3] = red / 255;
            data[offset + 4] = green / 255;
            data[offset + 5] = blue / 255;
            data[offset + 6] = alpha;
            data[offset + 7] = radius * 2;
            offset += 8;
        }
        const program = this.starProgram;
        gl.useProgram(program.program);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.dynamicBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, data, gl.STREAM_DRAW);
        attributePointer(gl, program, 'aDirection', 3, 8, 0);
        attributePointer(gl, program, 'aColor', 4, 8, 3);
        attributePointer(gl, program, 'aSize', 1, 8, 7);
        gl.uniformMatrix4fv(program.uniforms.uViewProjection, false, skyProjection);
        gl.uniform1f(program.uniforms.uPixelScale, pixelScale);
        gl.drawArrays(gl.POINTS, 0, stars.length);
        disableAttributes(gl, program);
    }


    // Draw a sprite - a gradient disc (or an image) facing the view
    drawSprite(viewProjection, center, axes, size, texture, tint, image, aspect = 1) {
        const {gl} = this;
        const program = this.spriteProgram;
        gl.useProgram(program.program);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuffer);
        attributePointer(gl, program, 'aCorner', 2, 2, 0);
        gl.uniformMatrix4fv(program.uniforms.uViewProjection, false, viewProjection);
        gl.uniform3fv(program.uniforms.uCenter, center);
        gl.uniform3fv(program.uniforms.uRight, vecScale(axes.right, size * aspect));
        gl.uniform3fv(program.uniforms.uUp, vecScale(axes.up, size));
        gl.uniform4fv(program.uniforms.uTint, tint);
        gl.uniform1f(program.uniforms.uImage, image ? 1 : 0);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.uniform1i(program.uniforms.uTexture, 0);
        gl.disable(gl.CULL_FACE);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
        disableAttributes(gl, program);
    }


    // Draw a path
    drawPath(path, data, viewProjection, view, pixelScale, eye) {
        const {gl} = this;
        const program = this.pathProgram;
        gl.useProgram(program.program);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.dynamicBuffer);
        gl.bufferData(gl.ARRAY_BUFFER, data, gl.STREAM_DRAW);
        attributePointer(gl, program, 'aPointA', 3, 9, 0);
        attributePointer(gl, program, 'aPointB', 3, 9, 3);
        attributePointer(gl, program, 'aVertex', 3, 9, 6);
        const halfWidth = path.width * pixelScale / 2;
        const blur = path.soft ? 3 * pixelScale : 0;
        gl.uniformMatrix4fv(program.uniforms.uViewProjection, false, viewProjection);
        gl.uniform2f(program.uniforms.uViewport, view.viewport[2], view.viewport[3]);
        gl.uniform1f(program.uniforms.uExtent, halfWidth + (blur > 0 ? 3 * blur : 1));
        gl.uniform1f(program.uniforms.uHalfWidth, halfWidth);
        gl.uniform1f(program.uniforms.uBlur, blur);
        gl.uniform4fv(program.uniforms.uColor, [...path.color.slice(0, 3).map((value) => value / 255), path.color[3]]);

        // The dashes are measured in world units at the path's first point's distance - the focal length (in viewport
        // pixels) is the projection's y scale times half the viewport height
        if (path.dash !== null) {
            const distance = Math.max(nearPlane, vecLength(vecSub([data[0], data[1], data[2]], eye)));
            const unitsPerPixel = distance * pixelScale / (view.projection[5] * view.viewport[3] / 2);
            const [dashOn, dashOff] = path.dash;
            gl.uniform3f(program.uniforms.uDash, dashOn * unitsPerPixel, dashOff * unitsPerPixel, path.dashOffset * unitsPerPixel);
        } else {
            gl.uniform3f(program.uniforms.uDash, 0, 0, 0);
        }
        gl.disable(gl.CULL_FACE);
        gl.drawArrays(gl.TRIANGLES, 0, data.length / 9);
        disableAttributes(gl, program);
    }


    // Draw a label as a sprite, above and to the right of its point
    drawLabel(label, viewProjection, axes, eye) {
        const image = this.imageTexture(label.text, () => labelCanvas(this.gl.canvas.ownerDocument, label.text));
        const point = label.point !== null ? label.point : label.direction;
        const distance = label.point !== null ? vecLength(vecSub(label.point, eye)) : 1;
        const size = 0.012 * distance;
        const aspect = image.width / image.height;
        const center = vecAdd(point, vecAdd(vecScale(axes.right, size * (aspect + 0.5)), vecScale(axes.up, size * 1.5)));
        this.drawSprite(viewProjection, center, axes, size, image.texture, [1, 1, 1, 1], true, aspect);
    }


    // Get a gradient's texture - a named gradient's, or its stops', created on first use
    gradientTexture(gradient) {
        if (typeof gradient === 'string') {
            return this.gradientTextures[gradient];
        }
        let texture = this.stopsTextures.get(gradient);
        if (texture === undefined) {
            texture = gradientTexture(this.gl, gradient);
            this.stopsTextures.set(gradient, texture);
        }
        return texture;
    }

    // Get a surface image's texture, created on first use
    surfaceImage(image) {
        let texture = this.surfaceTextures.get(image);
        if (texture === undefined) {
            texture = surfaceTexture(this.gl, image, this.anisotropic);
            this.surfaceTextures.set(image, texture);
        }
        return texture;
    }


    // Get an image texture, drawn on first use by imageFn() - an image's "texture", "width", and "height"
    imageTexture(key, imageFn) {
        let image = this.imageTextures.get(key);
        if (image === undefined) {
            const {gl} = this;
            const canvas = imageFn();
            image = {'texture': textureNew(gl), 'width': canvas.width, 'height': canvas.height};
            gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
            this.imageTextures.set(key, image);
        }
        return image;
    }


    /**
     * Draw a full-viewport overlay - a radial gradient, mapped from a range of radii (1 is the viewport's edge)
     *
     * @param {string} gradient - The gradient's name
     * @param {number} alpha - The opacity
     * @param {number[]} range - The radii of the gradient's start and end
     */
    drawScreen(gradient, alpha, range) {
        const {gl} = this;
        const program = this.screenProgram;
        gl.useProgram(program.program);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuffer);
        attributePointer(gl, program, 'aCorner', 2, 2, 0);
        gl.uniform1f(program.uniforms.uAlpha, alpha);
        gl.uniform2fv(program.uniforms.uRange, range);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.gradientTextures[gradient]);
        gl.uniform1i(program.uniforms.uTexture, 0);
        gl.disable(gl.CULL_FACE);
        gl.disable(gl.DEPTH_TEST);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
        disableAttributes(gl, program);
    }


    /**
     * Draw an image panel in the VR reference space - the panel's image is redrawn when its key changes
     *
     * @param {module:lib/renderer~View[]} views - The views
     * @param {Object} panel - The panel's "key", its image function ("imageFn", imageFn() returns a canvas), its
     *     "center", and its "width" (its height is its image's)
     */
    drawPanel(views, panel) {
        const {gl} = this;
        let image = this.panelImage;
        if (image === null || image.key !== panel.key) {
            const canvas = panel.imageFn();
            image = {'texture': image?.texture ?? textureNew(gl), 'width': canvas.width, 'height': canvas.height, 'key': panel.key};
            gl.bindTexture(gl.TEXTURE_2D, image.texture);
            gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
            this.panelImage = image;
        }
        const halfHeight = panel.width / 2 * image.height / image.width;
        const aspect = image.width / image.height;
        const axes = {'right': [1, 0, 0], 'up': [0, 1, 0]};
        for (const view of views) {
            gl.viewport(...view.viewport);
            gl.disable(gl.DEPTH_TEST);
            const projection = mat4Mul(view.projection, view.local);
            this.drawSprite(projection, panel.center, axes, halfHeight, image.texture, [1, 1, 1, 1], true, aspect);
        }
    }


    /**
     * Draw full-viewport overlays on views - see [drawScreen]{@link module:lib/renderer.Renderer#drawScreen}
     *
     * @param {module:lib/renderer~View[]} views - The views
     * @param {Array[]} overlays - The overlays - each its drawScreen arguments
     */
    drawOverlays(views, overlays) {
        const {gl} = this;
        for (const view of views) {
            gl.viewport(...view.viewport);
            for (const [gradient, alpha, range] of overlays) {
                if (alpha > 0) {
                    this.drawScreen(gradient, alpha, range);
                }
            }
        }
    }
}


// The label sprites' font size, in pixels
const labelFontSize = 32;


/**
 * Draw a label's text on a new canvas
 *
 * @param {Document} document - The document
 * @param {string} text - The text
 * @returns {HTMLCanvasElement}
 */
export function labelCanvas(document, text) {
    const canvas = document.createElement('canvas');
    let ctx = canvas.getContext('2d');
    const font = `${labelFontSize}px ${fontFamily}`;
    ctx.font = font;
    canvas.width = Math.ceil(ctx.measureText(text).width) + 8;
    canvas.height = Math.round(labelFontSize * 1.4);
    ctx = canvas.getContext('2d');
    ctx.font = font;
    ctx.fillStyle = textColor;
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 4, canvas.height / 2);
    return canvas;
}


// Create a shader program and look up its attributes and uniforms
function programNew(gl, vertexSource, fragmentSource) {
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertexSource], [gl.FRAGMENT_SHADER, fragmentSource]]) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
            throw new Error(`Shader compile failed: ${gl.getShaderInfoLog(shader)}`);
        }
        gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        throw new Error(`Shader link failed: ${gl.getProgramInfoLog(program)}`);
    }
    const names = (pattern) => [...`${vertexSource}${fragmentSource}`.matchAll(pattern)].map((match) => match[1]);
    const attributes = {};
    for (const name of new Set(names(/attribute \w+ (\w+);/g))) {
        attributes[name] = gl.getAttribLocation(program, name);
    }
    const uniforms = {};
    for (const name of new Set(names(/uniform \w+ (\w+);/g))) {
        uniforms[name] = gl.getUniformLocation(program, name);
    }
    return {program, attributes, uniforms};
}


// Point a program's attribute at the bound buffer (stride and offset in floats)
function attributePointer(gl, program, name, size, stride, offset) {
    const location = program.attributes[name];
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, size, gl.FLOAT, false, stride * 4, offset * 4);
}


// Disable a program's attributes
function disableAttributes(gl, program) {
    for (const location of Object.values(program.attributes)) {
        gl.disableVertexAttribArray(location);
    }
}


// Create a gradient's texture from its stops
function gradientTexture(gl, stops) {
    const texture = textureNew(gl);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gradientSize, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, gradientPixels(stops));
    return texture;
}


// Create a surface's texture from its image - mipmapped, anisotropic (if supported), and repeating
function surfaceTexture(gl, image, anisotropic) {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, image.width, image.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, image.pixels);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    if (anisotropic !== null) {
        gl.texParameterf(gl.TEXTURE_2D, anisotropic.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    }
    return texture;
}


// Create a texture - linear, clamped, and bound
function textureNew(gl) {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return texture;
}


/**
 * Draw a scene's labels on a 2D canvas, through a camera - each with a leader line, leading left near the right edge
 *
 * @param {CanvasRenderingContext2D} ctx - The canvas's 2D context
 * @param {module:lib/scene~Scene} scene - The scene
 * @param {module:lib/scene~Camera} camera - The camera
 * @param {number} width - The frame's width
 * @param {number} height - The frame's height
 */
export function drawLabels(ctx, scene, camera, width, height) {
    ctx.font = `13px ${fontFamily}`;
    ctx.lineWidth = 1;
    for (const label of scene.labels) {
        const screen = label.point !== null ?
            projectPoint(camera, width, height, label.point) :
            projectDirection(camera, width, height, label.direction);
        if (screen !== null) {
            const [screenX, screenY] = screen.map(Math.round);
            const textWidth = ctx.measureText(label.text).width;
            const flip = screenX + 13 + textWidth > width - 8 && screenX - 13 - textWidth >= 8;
            const lead = flip ? -10 : 10;
            ctx.strokeStyle = textDim;
            ctx.beginPath();
            ctx.moveTo(screenX, screenY);
            ctx.lineTo(screenX + lead, screenY - 10);
            ctx.stroke();
            ctx.fillStyle = textColor;
            ctx.textAlign = flip ? 'end' : 'start';
            ctx.fillText(label.text, screenX + 1.3 * lead, screenY - 13);
        }
    }
}

