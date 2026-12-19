// Licensed under the MIT License
// https://github.com/craigahobbs/craigahobbs.github.io/blob/main/LICENSE

import {
    Renderer, drawLabels, farPlane, flatView, gradientPixels, gradients, labelCanvas, meshVertices, pathVertices
} from '../lib/renderer.js';
import {filmScene, filmVariables, reel} from '../lib/film.js';
import {fontFamily, textColor, textDim} from '../lib/style.js';
import {
    meshBox, meshFace, meshProps, nearPlane, projectPoint, sceneAddGlow, sceneAddLabel, sceneAddMesh, sceneAddPath, sceneAddStars,
    sceneAddSun, sceneNew, sceneSetSky
} from '../lib/scene.js';
import {meshes, viewerPitch, viewerScene, viewerYaw} from '../lib/models.js';
import {mockContext2D, mockGL, windowNew} from './mocks.js';
import {strict as assert} from 'node:assert';
import {cinemaFrame} from '../lib/cinema.js';
import {mat4Apply} from './util.js';
import {mat4Mul} from '../lib/math3d.js';
import test from 'node:test';


// The identity 3x3 matrix
const identity = [1, 0, 0, 0, 1, 0, 0, 0, 1];


// The camera of most tests - ten units behind the origin, looking at it
const camera = {'eye': [0, 0, -10], 'target': [0, 0, 0], 'lens': 1};


// Create a renderer on a mock WebGL context of a jsdom canvas (for the label sprites), with its calls cleared
function rendererNew() {
    const window = windowNew();
    const renderer = new Renderer(window.document.createElement('canvas').getContext('webgl'));
    renderer.gl.calls.length = 0;
    return renderer;
}


// A mock WebGL context's calls of a name
function callsNamed(gl, name) {
    return gl.calls.filter(([callName]) => callName === name);
}


// The values a mock WebGL context's uniform was set to, in order - each the call's arguments after the location
function uniformValues(gl, uniform) {
    return gl.calls.
        filter(([name, location]) => name.startsWith('uniform') && location.uniform === uniform).
        map(([, , ...values]) => values);
}


// A test surface image of a texel value
function surfaceImageNew(value) {
    return {'width': 2, 'height': 1, 'pixels': new Uint8ClampedArray(8).fill(value)};
}


// A renderer's draws - each its program, mode, first vertex, vertex count, texture unit 0's texture (gradient name,
// image key, "surface" for the default surface, or a surface image's name), and its depth mask, depth test, and face
// culling state
function glDraws(renderer, surfaceNames = []) {
    const {gl} = renderer;
    const names = new Map([
        [renderer.surfaceDefault, 'surface'],
        ...surfaceNames.map(([image, name]) => [renderer.surfaceTextures.get(image), name]),
        [gl.POINTS, 'POINTS'],
        [gl.TRIANGLES, 'TRIANGLES'],
        [renderer.meshProgram.program, 'mesh'],
        [renderer.starProgram.program, 'star'],
        [renderer.spriteProgram.program, 'sprite'],
        [renderer.screenProgram.program, 'screen'],
        [renderer.pathProgram.program, 'path'],
        ...Object.entries(renderer.gradientTextures).map(([name, texture]) => [texture, name]),
        ...[...renderer.imageTextures].map(([key, image]) => [image.texture, key]),
        ...(renderer.panelImage !== null ? [[renderer.panelImage.texture, 'panel']] : [])
    ]);
    const enabled = new Set();
    const state = {'program': null, 'unit': gl.TEXTURE0, 'textures': new Map(), 'depthMask': null};
    const draws = [];
    for (const [name, ...args] of gl.calls) {
        if (name === 'enable') {
            enabled.add(args[0]);
        } else if (name === 'disable') {
            enabled.delete(args[0]);
        } else if (name === 'useProgram') {
            state.program = names.get(args[0]);
            state.textures.clear();
        } else if (name === 'activeTexture') {
            [state.unit] = args;
        } else if (name === 'bindTexture') {
            state.textures.set(state.unit, names.get(args[1]));
        } else if (name === 'depthMask') {
            [state.depthMask] = args;
        } else if (name === 'drawArrays') {
            draws.push([
                state.program, names.get(args[0]), args[1], args[2], state.textures.get(gl.TEXTURE0) ?? null, state.depthMask,
                enabled.has(gl.DEPTH_TEST), enabled.has(gl.CULL_FACE)
            ]);
        }
    }
    return draws;
}


// Assert that numbers are near expected numbers
function assertNear(actual, expected) {
    assert.equal(actual.length, expected.length);
    actual.forEach((value, index) => {
        assert.ok(Math.abs(value - expected[index]) < 1e-6, `[${[...actual]}] is not near [${expected}]`);
    });
}


test('gradientPixels', () => {
    const pixels = gradientPixels([[0, [255, 0, 0], 1], [1, [0, 0, 255], 0]]);
    assert.equal(pixels.length, 1024);
    assert.deepEqual([...pixels.slice(0, 4)], [255, 0, 0, 255]);

    // The texel at 0.2 - the colors mixed, and premultiplied by the alpha (0.8)
    assert.deepEqual([...pixels.slice(51 * 4, 52 * 4)], [163, 0, 41, 204]);
    assert.deepEqual([...pixels.slice(255 * 4)], [0, 0, 0, 0]);
});


test('gradientPixels, before the first stop and after the last', () => {
    const pixels = gradientPixels([[0.5, [100, 100, 100], 1], [0.75, [200, 200, 200], 0.5]]);
    assert.deepEqual([...pixels.slice(0, 4)], [100, 100, 100, 255]);
    assert.deepEqual([...pixels.slice(127 * 4, 128 * 4)], [100, 100, 100, 255]);
    assert.deepEqual([...pixels.slice(255 * 4)], [100, 100, 100, 128]);
});


test('gradientPixels, one stop', () => {
    const pixels = gradientPixels([[0.5, [10, 20, 30], 1]]);
    for (let texel = 0; texel < 256; texel++) {
        assert.deepEqual([...pixels.slice(texel * 4, texel * 4 + 4)], [10, 20, 30, 255]);
    }
});


test('gradientPixels, gradients', () => {
    const pixels = Object.fromEntries(Object.entries(gradients).map(([name, stops]) => [name, gradientPixels(stops)]));
    for (const texels of Object.values(pixels)) {
        assert.equal(texels.length, 1024);
    }
    assert.deepEqual([...pixels.black.slice(0, 4)], [0, 0, 0, 0]);
    assert.deepEqual([...pixels.black.slice(255 * 4)], [0, 0, 0, 255]);
    assert.deepEqual([...pixels.disc.slice(0, 4)], [255, 255, 255, 255]);
    assert.deepEqual([...pixels.disc.slice(255 * 4)], [0, 0, 0, 0]);
    assert.deepEqual([...pixels.space.slice(0, 4)], [14, 22, 56, 255]);
});


test('flatView', () => {
    const lensCamera = {...camera, 'lens': 1.5};
    const view = flatView(lensCamera, 800, 400);
    assert.deepEqual(view.viewport, [0, 0, 800, 400]);
    assert.equal(view.local, null);

    // The focal length is the frame's smaller side times the lens zoom
    assert.equal(view.projection[0], 1.5);
    assert.equal(view.projection[5], 3);

    // A point projects to the frame where the camera projects it
    const viewProjection = mat4Mul(view.projection, view.view);
    const [clipX, clipY, , clipW] = mat4Apply(viewProjection, [1, 0.5, 0, 1]);
    assertNear([(clipX / clipW + 1) / 2 * 800, (1 - clipY / clipW) / 2 * 400], projectPoint(lensCamera, 800, 400, [1, 0.5, 0]));
    assertNear(projectPoint(lensCamera, 800, 400, [1, 0.5, 0]), [460, 170]);

    // The near and far planes
    const near = mat4Apply(viewProjection, [0, 0, -10 + nearPlane, 1]);
    assertNear([near[2] / near[3]], [-1]);
    const far = mat4Apply(viewProjection, [0, 0, 19990, 1]);
    assertNear([far[2] / far[3]], [1]);
});


test('meshVertices', () => {
    const triangle = [[0, 0, 0], [2, 0, 0], [0, 2, 0]];
    const opaque = meshProps([255, 51, 0], 0.25, 1, false, 0.5);
    const opaqueDouble = meshProps([0, 0, 0], 0.5, 1, true, 0);
    const blend = meshProps([255, 255, 255], 0, 0.5, false, 0);
    const blendDouble = meshProps([255, 255, 255], 0, 0.5, true, 0);
    const alphaLit = {...meshProps([255, 255, 255], 0.1, 1, false, 0), 'alphaLit': true};
    const mesh = [];
    meshFace(mesh, triangle, [0, 0, -1], blend);
    meshFace(mesh, triangle, [0, 0, -1], opaque);
    meshFace(mesh, triangle, [0, 0, -1], alphaLit);
    meshFace(mesh, triangle, [0, 0, -1], blendDouble);
    meshFace(
        mesh, [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], [0.5, 0.5, 0], opaqueDouble, [[0, 0, 2], [0, 0, 1], [0, 0, 1], [0, 0, 1]],
        [[0, 0], [0.5, 0], [0.5, 1], [0, 1]]
    );

    // The vertices are grouped by category - the quad is two triangles
    const {data, ranges} = meshVertices(mesh);
    assert.deepEqual(ranges, {'opaque': [0, 3], 'opaqueDouble': [3, 6], 'blend': [9, 6], 'blendDouble': [15, 3]});
    assert.equal(data.length, 18 * 16);

    // The opaque triangle - its position, unit face normal, color and alpha, material, and texture coordinates (none)
    assert.deepEqual(data.slice(0, 3 * 16), new Float32Array([
        0, 0, 0, 0, 0, 1, 1, 0.2, 0, 1, 0.25, 0.5, 24, 0, 0, 0,
        2, 0, 0, 0, 0, 1, 1, 0.2, 0, 1, 0.25, 0.5, 24, 0, 0, 0,
        0, 2, 0, 0, 0, 1, 1, 0.2, 0, 1, 0.25, 0.5, 24, 0, 0, 0
    ]));

    // The double-sided quad's triangles - its smooth normals, and its texture coordinates
    assert.deepEqual(data.slice(3 * 16, 9 * 16), new Float32Array([
        0, 0, 1, 0, 0, 2, 0, 0, 0, 1, 0.5, 0, 24, 0, 0, 0,
        1, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0.5, 0, 24, 0, 0.5, 0,
        1, 1, 1, 0, 0, 1, 0, 0, 0, 1, 0.5, 0, 24, 0, 0.5, 1,
        0, 0, 1, 0, 0, 2, 0, 0, 0, 1, 0.5, 0, 24, 0, 0, 0,
        1, 1, 1, 0, 0, 1, 0, 0, 0, 1, 0.5, 0, 24, 0, 0.5, 1,
        0, 1, 1, 0, 0, 1, 0, 0, 0, 1, 0.5, 0, 24, 0, 0, 1
    ]));

    // The transparent faces, in order - the half-transparent face, then the sunlit-only (alphaLit) face
    assert.deepEqual(data.slice(9 * 16, 10 * 16), new Float32Array([0, 0, 0, 0, 0, 1, 1, 1, 1, 0.5, 0, 0, 24, 0, 0, 0]));
    assert.deepEqual(data.slice(12 * 16, 13 * 16), new Float32Array([0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 0.1, 0, 24, 1, 0, 0]));
});


test('meshVertices, empty', () => {
    const {data, ranges} = meshVertices([]);
    assert.equal(data.length, 0);
    assert.deepEqual(ranges, {'opaque': [0, 0], 'opaqueDouble': [0, 0], 'blend': [0, 0], 'blendDouble': [0, 0]});
});


test('meshVertices, model meshes', () => {
    // The gas giant's rings are double-sided and transparent - a quad per segment
    const levelMeshes = meshes(0);
    const rings = meshVertices(levelMeshes.giantRings);
    assert.deepEqual(rings.ranges, {'opaque': [0, 0], 'opaqueDouble': [0, 0], 'blend': [0, 0], 'blendDouble': [0, 40 * 6]});
    assert.equal(rings.data.length, 40 * 6 * 16);

    // The ship - each face is a fan of triangles, and the categories are contiguous
    const ship = meshVertices(levelMeshes.ship);
    const vertexCount = levelMeshes.ship.reduce((total, face) => total + (face.pts.length - 2) * 3, 0);
    assert.equal(ship.data.length, vertexCount * 16);
    const {opaque, opaqueDouble, blend, blendDouble} = ship.ranges;
    assert.equal(opaque[0], 0);
    assert.equal(opaqueDouble[0], opaque[0] + opaque[1]);
    assert.equal(blend[0], opaqueDouble[0] + opaqueDouble[1]);
    assert.equal(blendDouble[0], blend[0] + blend[1]);
    assert.equal(blendDouble[0] + blendDouble[1], vertexCount);
    assert.ok(opaque[1] > 0);
});


test('pathVertices', () => {
    // Each segment is two triangles - each vertex its segment's points, side, end, and distance
    const points = [[0, 0, 0], [3, 0, 0], [3, 4, 0]];
    assert.deepEqual(pathVertices(points, false), new Float32Array([
        0, 0, 0, 3, 0, 0, -1, 0, 0,
        0, 0, 0, 3, 0, 0, 1, 0, 0,
        0, 0, 0, 3, 0, 0, 1, 1, 3,
        0, 0, 0, 3, 0, 0, -1, 0, 0,
        0, 0, 0, 3, 0, 0, 1, 1, 3,
        0, 0, 0, 3, 0, 0, -1, 1, 3,
        3, 0, 0, 3, 4, 0, -1, 0, 3,
        3, 0, 0, 3, 4, 0, 1, 0, 3,
        3, 0, 0, 3, 4, 0, 1, 1, 7,
        3, 0, 0, 3, 4, 0, -1, 0, 3,
        3, 0, 0, 3, 4, 0, 1, 1, 7,
        3, 0, 0, 3, 4, 0, -1, 1, 7
    ]));
});


test('pathVertices, closed', () => {
    // A closed path has a segment back to its first point
    const points = [[0, 0, 0], [3, 0, 0], [3, 4, 0]];
    const data = pathVertices(points, true);
    assert.equal(data.length, 3 * 6 * 9);
    assert.deepEqual(data.slice(0, 12 * 9), pathVertices(points, false));
    assert.deepEqual(data.slice(12 * 9), new Float32Array([
        3, 4, 0, 0, 0, 0, -1, 0, 7,
        3, 4, 0, 0, 0, 0, 1, 0, 7,
        3, 4, 0, 0, 0, 0, 1, 1, 12,
        3, 4, 0, 0, 0, 0, -1, 0, 7,
        3, 4, 0, 0, 0, 0, 1, 1, 12,
        3, 4, 0, 0, 0, 0, -1, 1, 12
    ]));
});


test('pathVertices, one point', () => {
    assert.equal(pathVertices([[1, 2, 3]], false).length, 0);
});


test('Renderer', () => {
    const gl = mockGL();
    const renderer = new Renderer(gl);
    assert.equal(renderer.gl, gl);

    // The shader programs - each compiled, linked, and with its attributes' and uniforms' locations
    assert.equal(callsNamed(gl, 'createProgram').length, 5);
    assert.equal(callsNamed(gl, 'createShader').length, 10);
    assert.equal(callsNamed(gl, 'compileShader').length, 10);
    assert.equal(callsNamed(gl, 'attachShader').length, 10);
    assert.equal(callsNamed(gl, 'linkProgram').length, 5);
    assert.deepEqual(callsNamed(gl, 'createShader').map(([, type]) => type), Array(5).fill([gl.VERTEX_SHADER, gl.FRAGMENT_SHADER]).flat());
    assert.deepEqual(renderer.meshProgram.attributes, {'aPosition': 0, 'aNormal': 1, 'aColor': 2, 'aMaterial': 3, 'aTexCoord': 4});
    assert.deepEqual(renderer.starProgram.attributes, {'aDirection': 5, 'aColor': 2, 'aSize': 6});
    assert.deepEqual(renderer.spriteProgram.attributes, {'aCorner': 7});
    assert.deepEqual(renderer.screenProgram.attributes, {'aCorner': 7});
    assert.deepEqual(renderer.pathProgram.attributes, {'aPointA': 8, 'aPointB': 9, 'aVertex': 10});
    const uniformNames = (program) => Object.entries(program.uniforms).map(([name, location]) => {
        assert.deepEqual(location, {'uniform': name});
        return name;
    }).sort();
    assert.deepEqual(
        uniformNames(renderer.meshProgram),
        ['uDetail', 'uDetailParams', 'uEye', 'uLight', 'uLights', 'uModel', 'uOpacity', 'uSurface', 'uViewProjection']
    );
    assert.deepEqual(uniformNames(renderer.starProgram), ['uPixelScale', 'uViewProjection']);
    assert.deepEqual(uniformNames(renderer.spriteProgram), ['uCenter', 'uImage', 'uRight', 'uTexture', 'uTint', 'uUp', 'uViewProjection']);
    assert.deepEqual(uniformNames(renderer.screenProgram), ['uAlpha', 'uRange', 'uTexture']);
    assert.deepEqual(
        uniformNames(renderer.pathProgram),
        ['uBlur', 'uColor', 'uDash', 'uExtent', 'uHalfWidth', 'uViewProjection', 'uViewport']
    );

    // The dynamic buffer and the quad buffer
    assert.equal(callsNamed(gl, 'createBuffer').length, 2);
    assert.notEqual(renderer.dynamicBuffer, renderer.quadBuffer);
    assert.deepEqual(callsNamed(gl, 'bufferData'), [
        ['bufferData', gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]), gl.STATIC_DRAW]
    ]);

    // The gradient textures - linear, clamped, and not premultiplied (their texels are) - then the default surface's
    // textures, white and dark (without lights)
    assert.deepEqual(Object.keys(renderer.gradientTextures).sort(), Object.keys(gradients).sort());
    assert.equal(callsNamed(gl, 'createTexture').length, Object.keys(gradients).length + 2);
    assert.deepEqual(callsNamed(gl, 'texImage2D'), [
        ...Object.values(gradients).map((stops) => [
            'texImage2D', gl.TEXTURE_2D, 0, gl.RGBA, 256, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, gradientPixels(stops)
        ]),
        ['texImage2D', gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255])],
        ['texImage2D', gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255])]
    ]);
    assert.deepEqual(new Set(callsNamed(gl, 'pixelStorei').map(([, , value]) => value)), new Set([false]));
    assert.deepEqual(callsNamed(gl, 'texParameteri').slice(0, 4), [
        ['texParameteri', gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR],
        ['texParameteri', gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR],
        ['texParameteri', gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
        ['texParameteri', gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]
    ]);
    assert.equal(renderer.imageTextures.size, 0);

    // The surface textures are mipmapped and repeating - without anisotropic filtering, which isn't supported
    assert.deepEqual(callsNamed(gl, 'getExtension'), [['getExtension', 'EXT_texture_filter_anisotropic']]);
    assert.equal(renderer.anisotropic, null);
    assert.equal(callsNamed(gl, 'generateMipmap').length, 2);
    assert.deepEqual(callsNamed(gl, 'texParameteri').slice(-4), [
        ['texParameteri', gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR],
        ['texParameteri', gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR],
        ['texParameteri', gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT],
        ['texParameteri', gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT]
    ]);
    assert.equal(callsNamed(gl, 'texParameterf').length, 0);

    // The sky's sphere
    assert.equal(renderer.skyMesh.length, 24 * 48);
    assert.ok(renderer.skyMesh.every((face) => face.double && face.ambient === 1));
});


test('Renderer, anisotropic filtering', () => {
    const gl = mockGL();
    const anisotropic = {'TEXTURE_MAX_ANISOTROPY_EXT': 0x84fe};
    gl.extensions = {'EXT_texture_filter_anisotropic': anisotropic};
    const renderer = new Renderer(gl);
    assert.equal(renderer.anisotropic, anisotropic);

    // The default surface's textures aren't filtered - a surface's textures are
    assert.equal(callsNamed(gl, 'texParameterf').length, 0);
    const image = surfaceImageNew(1);
    const texture = renderer.surfaceImage(image);
    assert.deepEqual(callsNamed(gl, 'texParameterf'), [['texParameterf', gl.TEXTURE_2D, 0x84fe, 8]]);

    // A surface image's texture is created once
    assert.equal(renderer.surfaceImage(image), texture);
    assert.equal(callsNamed(gl, 'texParameterf').length, 1);
});


test('Renderer, shader compile error', () => {
    const gl = mockGL();
    gl.compileStatus = false;
    assert.throws(() => new Renderer(gl), {'message': 'Shader compile failed: shader log'});
});


test('Renderer, shader link error', () => {
    const gl = mockGL();
    gl.linkStatus = false;
    assert.throws(() => new Renderer(gl), {'message': 'Shader link failed: program log'});
});


test('Renderer.render', () => {
    const scene = sceneNew(camera, [1, 1, -1]);
    sceneAddStars(scene, [{'direction': [0, 0, 1], 'brightness': 1}, {'direction': [1, 0, 0], 'brightness': 0.5}], 0);
    sceneAddSun(scene, [0, 0, 1], 1, 'sunGlow', [255, 240, 200], 'Sun');

    // An opaque box, twice, and a mesh with a face of each of the other categories
    const box = [];
    meshBox(box, [-1, -1, -1], [1, 1, 1], meshProps([200, 200, 200], 0.1, 1, false, 0.5));
    const mixed = [];
    const triangle = [[0, 0, 0], [1, 0, 0], [0, 1, 0]];
    meshFace(mixed, triangle, [0, 0, -1], meshProps([255, 0, 0], 0.1, 1, true, 0));
    meshFace(mixed, triangle, [0, 0, -1], meshProps([0, 255, 0], 0.1, 0.5, false, 0));
    meshFace(mixed, triangle, [0, 0, -1], meshProps([0, 0, 255], 0.1, 0.5, true, 0));
    sceneAddMesh(scene, box, identity, [0, 0, 0]);
    sceneAddMesh(scene, box, identity, [2, 0, 0]);
    sceneAddMesh(scene, mixed, identity, [0, 0, 5]);

    // A glow (4 units away), a far path (30 units away), and a near path (about 10.6 units away)
    sceneAddGlow(scene, [0, 0, -5], 3, 'atmosphere', 1);
    sceneAddPath(scene, [[-1, 0, 20], [1, 0, 20]], {'color': [255, 0, 0, 0.5], 'width': 2, 'open': true});
    sceneAddPath(scene, [[-1, 1, 1], [1, 1, 1], [0, 2, 1]], {'color': [0, 255, 0, 1], 'width': 1, 'soft': true, 'offset': 0.5});
    sceneAddLabel(scene, [0, 2, 0], 'Ship');

    // Draw it through two views, side by side
    const renderer = rendererNew();
    const {gl} = renderer;
    const view = flatView(camera, 800, 400);
    const views = [view, {...view, 'viewport': [800, 0, 800, 400]}];
    const options = {'eye': camera.eye, 'pixelScale': 2, 'background': true, 'labels': true};
    renderer.render(scene, views, options);

    // Premultiplied alpha blending, and clockwise front faces
    assert.deepEqual(gl.calls.slice(0, 4), [
        ['enable', gl.BLEND], ['blendFunc', gl.ONE, gl.ONE_MINUS_SRC_ALPHA], ['frontFace', gl.CW], ['cullFace', gl.BACK]
    ]);
    assert.deepEqual(gl.calls.at(-1), ['depthMask', true]);

    // Each view is cleared within its viewport
    assert.deepEqual(callsNamed(gl, 'viewport'), [['viewport', 0, 0, 800, 400], ['viewport', 800, 0, 800, 400]]);
    assert.deepEqual(callsNamed(gl, 'scissor'), [['scissor', 0, 0, 800, 400], ['scissor', 800, 0, 800, 400]]);
    const clearBits = gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT;
    assert.deepEqual(callsNamed(gl, 'clear'), [['clear', clearBits], ['clear', clearBits]]);
    assert.equal(callsNamed(gl, 'enable').filter(([, cap]) => cap === gl.SCISSOR_TEST).length, 2);

    // Each view draws the background and the sky, the opaque meshes with depth writes, the transparent things back to
    // front without depth writes, and the labels without the depth test
    const viewDraws = [
        ['screen', 'TRIANGLES', 0, 6, 'space', false, false, false],
        ['star', 'POINTS', 0, 2, null, false, false, false],
        ['sprite', 'TRIANGLES', 0, 6, 'sunGlow', false, false, false],
        ['sprite', 'TRIANGLES', 0, 6, 'disc', false, false, false],
        ['mesh', 'TRIANGLES', 0, 36, 'surface', true, true, true],
        ['mesh', 'TRIANGLES', 0, 36, 'surface', true, true, true],
        ['mesh', 'TRIANGLES', 0, 3, 'surface', true, true, false],
        ['path', 'TRIANGLES', 0, 6, null, false, true, false],
        ['mesh', 'TRIANGLES', 3, 3, 'surface', false, true, true],
        ['mesh', 'TRIANGLES', 6, 3, 'surface', false, true, false],
        ['path', 'TRIANGLES', 0, 18, null, false, true, false],
        ['sprite', 'TRIANGLES', 0, 6, 'atmosphere', false, true, false],
        ['sprite', 'TRIANGLES', 0, 6, 'Sun', false, false, false],
        ['sprite', 'TRIANGLES', 0, 6, 'Ship', false, false, false]
    ];
    const draws = glDraws(renderer);
    assert.deepEqual(draws, [...viewDraws, ...viewDraws]);

    // The transparent meshes, and only they, are drawn a little toward the eye - so that a shell on a surface (clouds on
    // a planet) is in front of it
    assert.deepEqual(callsNamed(gl, 'polygonOffset'), [['polygonOffset', -1, -2]]);
    const offsetDraws = [];
    let offset = false;
    for (const [name, ...args] of gl.calls) {
        if ((name === 'enable' || name === 'disable') && args[0] === gl.POLYGON_OFFSET_FILL) {
            offset = name === 'enable';
        } else if (name === 'drawArrays' && offset) {
            offsetDraws.push(args.slice(1));
        }
    }
    assert.deepEqual(offsetDraws, [[3, 3], [6, 3], [3, 3], [6, 3]]);
    assert.equal(offset, false);

    // The meshes - in order, then the transparent ones back to front
    const meshPositions = [[0, 0, 0], [2, 0, 0], [0, 0, 5], [0, 0, 5], [2, 0, 0], [0, 0, 0]];
    assert.deepEqual(uniformValues(gl, 'uModel').map(([, matrix]) => [...matrix.slice(12, 15)]), [...meshPositions, ...meshPositions]);
    assert.deepEqual(new Set(uniformValues(gl, 'uEye').map(([eye]) => eye)), new Set([camera.eye]));
    assert.deepEqual(new Set(uniformValues(gl, 'uLight').map(([light]) => light)), new Set([scene.light]));

    // The meshes are uploaded once, and the label textures are drawn once
    const meshUploads = callsNamed(gl, 'bufferData').filter(([, , , usage]) => usage === gl.STATIC_DRAW);
    assert.deepEqual(meshUploads.map(([, , data]) => data.length), [36 * 16, 9 * 16]);
    assert.equal(callsNamed(gl, 'createBuffer').length, 2);
    assert.equal(callsNamed(gl, 'createTexture').length, 2);
    assert.deepEqual([...renderer.imageTextures.keys()].sort(), ['Ship', 'Sun']);

    // The next frame reuses the mesh buffers and the label textures
    gl.calls.length = 0;
    renderer.render(scene, views, options);
    assert.deepEqual(glDraws(renderer), draws);
    assert.equal(callsNamed(gl, 'createBuffer').length, 0);
    assert.equal(callsNamed(gl, 'createTexture').length, 0);
    assert.equal(callsNamed(gl, 'texImage2D').length, 0);
});


test('Renderer.render, surfaces', () => {
    // A box covered by a surface with lights and detail, one covered by a surface without them, and one without a surface
    const detail = {'image': surfaceImageNew(128), 'color': 0.5, 'alpha': 0.25, 'repeat': [8, 4]};
    const full = {'color': surfaceImageNew(1), 'lights': surfaceImageNew(2), detail};
    const plain = {'color': surfaceImageNew(3), 'lights': null, 'detail': null};
    const box = [];
    meshBox(box, [-1, -1, -1], [1, 1, 1], meshProps([255, 255, 255], 0.1, 1, false, 0));
    const scene = sceneNew(camera, [0, 0, -1]);
    sceneAddMesh(scene, box, identity, [0, 0, 0], full);
    sceneAddMesh(scene, box, identity, [0, 0, 4], plain);
    sceneAddMesh(scene, box, identity, [0, 0, 8]);
    const renderer = rendererNew();
    const {gl} = renderer;
    const options = {'eye': camera.eye, 'pixelScale': 1, 'background': false, 'labels': false};
    renderer.render(scene, [flatView(camera, 640, 360)], options);

    // Each surface image's texture is created on first use
    assert.deepEqual(callsNamed(gl, 'texImage2D').map(([, , , , , , , , , pixels]) => pixels), [
        detail.image.pixels, full.lights.pixels, full.color.pixels, plain.color.pixels
    ]);
    assert.equal(callsNamed(gl, 'generateMipmap').length, 4);
    const surfaceNames = [[full.color, 'full'], [plain.color, 'plain']];
    assert.deepEqual(glDraws(renderer, surfaceNames), [
        ['star', 'POINTS', 0, 0, null, false, false, false],
        ['mesh', 'TRIANGLES', 0, 36, 'full', true, true, true],
        ['mesh', 'TRIANGLES', 0, 36, 'plain', true, true, true],
        ['mesh', 'TRIANGLES', 0, 36, 'surface', true, true, true]
    ]);

    // The next frame reuses the textures - each mesh's opaque and transparent faces bind its detail (unit 2), its lights
    // (unit 1), and its color (unit 0), or the default surface's - the transparent faces back to front
    gl.calls.length = 0;
    renderer.render(scene, [flatView(camera, 640, 360)], options);
    assert.equal(callsNamed(gl, 'createTexture').length, 0);
    const textureNames = new Map([
        [renderer.surfaceDefault, 'white'],
        [renderer.lightsDefault, 'dark'],
        ...[[detail.image, 'detail'], [full.lights, 'lights'], [full.color, 'full'], [plain.color, 'plain']].map(
            ([image, name]) => [renderer.surfaceTextures.get(image), name]
        )
    ]);
    const units = new Map([[gl.TEXTURE0, 0], [gl.TEXTURE1, 1], [gl.TEXTURE2, 2]]);
    let unit = null;
    const bindings = [];
    for (const [name, ...args] of gl.calls) {
        if (name === 'activeTexture') {
            unit = units.get(args[0]);
        } else if (name === 'bindTexture') {
            bindings.push([unit, textureNames.get(args[1])]);
        }
    }
    const fullBindings = [[2, 'detail'], [1, 'lights'], [0, 'full']];
    const plainBindings = [[2, 'white'], [1, 'dark'], [0, 'plain']];
    const noBindings = [[2, 'white'], [1, 'dark'], [0, 'white']];
    assert.deepEqual(bindings, [...fullBindings, ...plainBindings, ...noBindings, ...noBindings, ...plainBindings, ...fullBindings]);
    assert.deepEqual(callsNamed(gl, 'activeTexture').at(-1), ['activeTexture', gl.TEXTURE0]);

    // The surfaces' detail parameters - their strengths and repeats - and the texture units
    const noDetail = [[0, 0, 1, 1]];
    const fullDetail = [[0.5, 0.25, 8, 4]];
    assert.deepEqual(uniformValues(gl, 'uDetailParams'), [fullDetail, noDetail, noDetail, noDetail, noDetail, fullDetail]);
    assert.deepEqual(uniformValues(gl, 'uDetail'), Array(6).fill([2]));
    assert.deepEqual(uniformValues(gl, 'uLights'), Array(6).fill([1]));
    assert.deepEqual(uniformValues(gl, 'uSurface'), Array(6).fill([0]));
    assert.deepEqual(uniformValues(gl, 'uOpacity'), Array(6).fill([1]));
});


test('Renderer.render, sky', () => {
    const scene = sceneNew(camera, [0, 0, -1]);
    const sky = {'color': surfaceImageNew(9), 'lights': null, 'detail': null};
    sceneSetSky(scene, sky, 0.75);
    const renderer = rendererNew();
    const {gl} = renderer;
    const view = flatView(camera, 640, 360);
    renderer.render(scene, [view], {'eye': camera.eye, 'pixelScale': 1, 'background': true, 'labels': false});

    // The sky's sphere - double-sided, without the depth test - after the background and before the stars
    const skyVertices = 2 * 48 * 3 + 22 * 48 * 6;
    assert.deepEqual(glDraws(renderer, [[sky.color, 'sky']]), [
        ['screen', 'TRIANGLES', 0, 6, 'space', false, false, false],
        ['mesh', 'TRIANGLES', 0, skyVertices, 'sky', false, false, false],
        ['star', 'POINTS', 0, 0, null, false, false, false]
    ]);

    // The sky's sphere is around the eye, at half the far plane, drawn with the sky's projection and opacity
    const rotation = new Float32Array(view.view);
    rotation.fill(0, 12, 15);
    const [[, model]] = uniformValues(gl, 'uModel');
    assert.deepEqual([...model], [farPlane / 2, 0, 0, 0, 0, farPlane / 2, 0, 0, 0, 0, farPlane / 2, 0, 0, 0, 0, 1]);
    assert.deepEqual(uniformValues(gl, 'uViewProjection').slice(0, 1), [[false, mat4Mul(view.projection, rotation)]]);
    assert.deepEqual(uniformValues(gl, 'uEye'), [[[0, 0, 0]]]);
    assert.deepEqual(uniformValues(gl, 'uOpacity'), [[0.75]]);
});


test('Renderer.render, no background or labels', () => {
    const scene = sceneNew(camera, [0, 0, -1]);
    sceneAddLabel(scene, [0, 0, 0], 'Ship');
    const renderer = rendererNew();
    renderer.render(scene, [flatView(camera, 640, 360)], {'eye': camera.eye, 'pixelScale': 1, 'background': false, 'labels': false});
    assert.deepEqual(glDraws(renderer), [['star', 'POINTS', 0, 0, null, false, false, false]]);
    assert.equal(renderer.imageTextures.size, 0);
});


test('Renderer.render, stars', () => {
    const scene = sceneNew(camera, [0, 0, -1]);
    sceneAddStars(scene, [{'direction': [0, 0, 1], 'brightness': 1}, {'direction': [0, 1, 0], 'brightness': 0.5}], 0);
    const renderer = rendererNew();
    const {gl} = renderer;
    const view = flatView(camera, 640, 360);
    renderer.render(scene, [view], {'eye': camera.eye, 'pixelScale': 1.5, 'background': false, 'labels': false});

    // Each star's direction, color, and size (its diameter)
    const [, , starData] = callsNamed(gl, 'bufferData').find(([, , , usage]) => usage === gl.STREAM_DRAW);
    assert.deepEqual(starData, new Float32Array([0, 0, 1, 1, 1, 1, 1, 3.4, 0, 1, 0, 1, 1, 1, 0.5, 2.1]));
    assert.deepEqual(callsNamed(gl, 'vertexAttribPointer'), [
        ['vertexAttribPointer', 5, 3, gl.FLOAT, false, 32, 0],
        ['vertexAttribPointer', 2, 4, gl.FLOAT, false, 32, 12],
        ['vertexAttribPointer', 6, 1, gl.FLOAT, false, 32, 28]
    ]);
    assert.deepEqual(uniformValues(gl, 'uPixelScale'), [[1.5]]);

    // The stars are at infinity - the sky is drawn with the view's rotation alone
    const rotation = new Float32Array(view.view);
    rotation.fill(0, 12, 15);
    assert.deepEqual(uniformValues(gl, 'uViewProjection'), [[false, mat4Mul(view.projection, rotation)]]);
    assert.deepEqual(callsNamed(gl, 'disableVertexAttribArray').map(([, location]) => location), [5, 2, 6]);
});


test('Renderer.render, suns', () => {
    const scene = sceneNew(camera, [0, 0, -1]);
    sceneAddSun(scene, [0, 0, 1], 0.5, 'starB', [255, 204, 0], null);
    const renderer = rendererNew();
    const {gl} = renderer;
    renderer.render(scene, [flatView(camera, 640, 360)], {'eye': camera.eye, 'pixelScale': 1, 'background': false, 'labels': true});

    // The sun's glow and its core, tinted its core color, sized by their apparent radii
    const [sun] = scene.suns;
    assert.deepEqual(glDraws(renderer).slice(1), [
        ['sprite', 'TRIANGLES', 0, 6, 'starB', false, false, false],
        ['sprite', 'TRIANGLES', 0, 6, 'disc', false, false, false]
    ]);
    assert.deepEqual(uniformValues(gl, 'uCenter'), [[sun.direction], [sun.direction]]);
    assertNear(uniformValues(gl, 'uUp').flat(2), [0, Math.tan(sun.radius), 0, 0, Math.tan(sun.coreRadius), 0]);
    assert.deepEqual(uniformValues(gl, 'uTint'), [[[1, 1, 1, 1]], [[1, 0.8, 0, 1]]]);
    assert.deepEqual(uniformValues(gl, 'uImage'), [[0], [0]]);
    assert.deepEqual(uniformValues(gl, 'uTexture'), [[0], [0]]);
    assert.deepEqual(callsNamed(gl, 'activeTexture'), [['activeTexture', gl.TEXTURE0], ['activeTexture', gl.TEXTURE0]]);
});


test('Renderer.render, glow', () => {
    // A glow 5 units away, 1 unit in front of its body
    const scene = sceneNew(camera, [0, 0, -1]);
    sceneAddGlow(scene, [0, 0, -5], 3, 'haze', 1);
    const renderer = rendererNew();
    const {gl} = renderer;
    renderer.render(scene, [flatView(camera, 640, 360)], {'eye': camera.eye, 'pixelScale': 1, 'background': false, 'labels': false});
    assert.deepEqual(glDraws(renderer).slice(1), [['sprite', 'TRIANGLES', 0, 6, 'haze', false, true, false]]);

    // The disc is moved toward the eye, and sized to the apparent size of a sphere of the glow's radius
    assert.deepEqual(uniformValues(gl, 'uCenter'), [[[0, 0, -6]]]);
    assert.deepEqual(uniformValues(gl, 'uRight'), [[[3, 0, 0]]]);
    assert.deepEqual(uniformValues(gl, 'uUp'), [[[0, 3, 0]]]);
    assert.deepEqual(uniformValues(gl, 'uTint'), [[[1, 1, 1, 1]]]);
});


test('Renderer.render, gradient stops', () => {
    // A glow and a sun of a movie's own gradient stops - their texture is made on first use, and drawn again after
    const stops = [[0, [255, 255, 255], 1], [1, [255, 40, 80], 0]];
    const scene = sceneNew(camera, [0, 0, -1]);
    sceneAddGlow(scene, [0, 0, -5], 3, stops, 1, 0.5);
    sceneAddSun(scene, [0, 0, 1], 0.5, stops, [255, 204, 0], null);
    const renderer = rendererNew();
    const {gl} = renderer;
    const textureCount = callsNamed(gl, 'createTexture').length;
    renderer.render(scene, [flatView(camera, 640, 360)], {'eye': camera.eye, 'pixelScale': 1, 'background': false, 'labels': false});
    renderer.render(scene, [flatView(camera, 640, 360)], {'eye': camera.eye, 'pixelScale': 1, 'background': false, 'labels': false});
    assert.equal(callsNamed(gl, 'createTexture').length, textureCount + 1);
    assert.deepEqual(callsNamed(gl, 'texImage2D').at(-1).slice(1), [
        gl.TEXTURE_2D, 0, gl.RGBA, 256, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, gradientPixels(stops)
    ]);

    // The texture is bound when it's made, and for the glow and the sun in each render - the glow at half opacity
    const texture = renderer.stopsTextures.get(stops);
    assert.equal(callsNamed(gl, 'bindTexture').filter(([, , bound]) => bound === texture).length, 5);
    assert.deepEqual(uniformValues(gl, 'uTint').slice(0, 3), [[[1, 1, 1, 1]], [[1, 0.8, 0, 1]], [[0.5, 0.5, 0.5, 0.5]]]);
});


test('Renderer.render, paths', () => {
    // A dashed path, and a soft path in front of the surface it lies on
    const scene = sceneNew(camera, [0, 0, -1]);
    sceneAddPath(scene, [[0, 0, 10], [4, 0, 10]], {'color': [255, 0, 0, 0.5], 'width': 2, 'dash': [4, 2], 'dashOffset': 1, 'open': true});
    sceneAddPath(scene, [[0, 0, 0], [0, 0, 10]], {'color': [0, 255, 0, 1], 'width': 1, 'soft': true, 'offset': 1, 'open': true});
    const renderer = rendererNew();
    const {gl} = renderer;
    renderer.render(scene, [flatView(camera, 800, 400)], {'eye': camera.eye, 'pixelScale': 2, 'background': false, 'labels': false});
    assert.deepEqual(glDraws(renderer).slice(1), [
        ['path', 'TRIANGLES', 0, 6, null, false, true, false],
        ['path', 'TRIANGLES', 0, 6, null, false, true, false]
    ]);

    // The paths' vertices - the soft path's points are moved toward the eye
    const pathData = callsNamed(gl, 'bufferData').slice(1).map(([, , data]) => data);
    assert.deepEqual(pathData, [pathVertices([[0, 0, 10], [4, 0, 10]], false), pathVertices([[0, 0, -1], [0, 0, 9]], false)]);

    // The paths' widths (pixels, scaled), blurs, and colors
    assert.deepEqual(uniformValues(gl, 'uViewport'), [[800, 400], [800, 400]]);
    assert.deepEqual(uniformValues(gl, 'uHalfWidth'), [[2], [1]]);
    assert.deepEqual(uniformValues(gl, 'uBlur'), [[0], [6]]);
    assert.deepEqual(uniformValues(gl, 'uExtent'), [[3], [19]]);
    assert.deepEqual(uniformValues(gl, 'uColor'), [[[1, 0, 0, 0.5]], [[0, 1, 0, 1]]]);

    // The dashes are in world units at the path's distance (20 units, at 0.1 units per pixel)
    const [dash, noDash] = uniformValues(gl, 'uDash');
    assertNear(dash, [0.4, 0.2, 0.1]);
    assert.deepEqual(noDash, [0, 0, 0]);
});


test('Renderer.render, labels', () => {
    // A sun's label (at infinity), and two labels with the same text
    const scene = sceneNew(camera, [0, 0, -1]);
    sceneAddSun(scene, [0, 0, 1], 1, 'sunGlow', [255, 255, 255], 'Sun');
    sceneAddLabel(scene, [0, 0, 0], 'Ship');
    sceneAddLabel(scene, [1, 0, 0], 'Ship');
    const renderer = rendererNew();
    const {gl} = renderer;
    const view = flatView(camera, 640, 360);
    renderer.render(scene, [view], {'eye': camera.eye, 'pixelScale': 1, 'background': false, 'labels': true});
    assert.deepEqual(glDraws(renderer).slice(3), [
        ['sprite', 'TRIANGLES', 0, 6, 'Sun', false, false, false],
        ['sprite', 'TRIANGLES', 0, 6, 'Ship', false, false, false],
        ['sprite', 'TRIANGLES', 0, 6, 'Ship', false, false, false]
    ]);

    // Each label's texture is drawn once, premultiplied, from its label canvas
    const textures = callsNamed(gl, 'texImage2D');
    assert.equal(textures.length, 2);
    assert.deepEqual(textures.map(([, , , , , , canvas]) => [canvas.width, canvas.height]), [[56, 45], [72, 45]]);
    assert.deepEqual(callsNamed(gl, 'pixelStorei'), [
        ['pixelStorei', gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true], ['pixelStorei', gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true]
    ]);
    assert.deepEqual(renderer.imageTextures.get('Ship').width, 72);

    // The sun's label is at infinity - with the sky's projection - and the point labels are in the scene
    const rotation = new Float32Array(view.view);
    rotation.fill(0, 12, 15);
    const skyProjection = mat4Mul(view.projection, rotation);
    const viewProjection = mat4Mul(view.projection, view.view);
    assert.deepEqual(
        uniformValues(gl, 'uViewProjection').map(([, matrix]) => matrix),
        [skyProjection, skyProjection, skyProjection, skyProjection, viewProjection, viewProjection]
    );

    // The labels are above and to the right of their points, sized by their distance
    const [, , sunCenter, shipCenter] = uniformValues(gl, 'uCenter').map(([center]) => center);
    assertNear(sunCenter, [0.012 * (56 / 45 + 0.5), 0.018, 1]);
    assertNear(shipCenter, [0.012 * 10 * 2.1, 0.012 * 10 * 1.5, 0]);
    assertNear(uniformValues(gl, 'uRight')[3][0], [0.012 * 10 * 1.6, 0, 0]);
    assertNear(uniformValues(gl, 'uUp')[3][0], [0, 0.012 * 10, 0]);
    assert.deepEqual(uniformValues(gl, 'uImage').slice(2), [[1], [1], [1]]);
});


test('Renderer.render, film scene', () => {
    const renderer = rendererNew();
    const {gl} = renderer;
    const frame = cinemaFrame(reel, 84, filmVariables);
    const filmStill = filmScene(frame, 0);
    const viewer = viewerScene({'yaw': viewerYaw, 'pitch': viewerPitch, 'zoom': 1, 'spin': 0, 'time': 1, 'drive': true, 'labels': true}, 0);
    for (const scene of [filmStill, viewer]) {
        gl.calls.length = 0;
        renderer.render(scene, [flatView(scene.camera, 640, 360)], {
            'eye': scene.camera.eye, 'pixelScale': 1, 'background': true, 'labels': true
        });

        // The draws of each kind - the mesh draws are the sky's, and each mesh's face categories'
        const programDraws = (program) => glDraws(renderer).filter(([drawProgram]) => drawProgram === program).length;
        assert.notEqual(scene.sky, null);
        const meshDraws = scene.meshes.reduce(
            (total, {mesh}) => total + Object.values(meshVertices(mesh).ranges).filter(([, count]) => count > 0).length,
            1
        );
        assert.equal(programDraws('screen'), 1);
        assert.equal(programDraws('star'), 1);
        assert.equal(programDraws('mesh'), meshDraws);
        assert.equal(programDraws('path'), scene.paths.length);
        assert.equal(programDraws('sprite'), 2 * scene.suns.length + scene.glows.length + scene.labels.length);
        assert.ok(scene.labels.length > 0);
    }

    // The scenes share the ship's mesh, which is uploaded once
    const meshCount = new Set([...filmStill.meshes, ...viewer.meshes].map(({mesh}) => mesh)).size;
    assert.equal(callsNamed(gl, 'createBuffer').length, meshCount - new Set(filmStill.meshes.map(({mesh}) => mesh)).size);
    assert.ok(viewer.meshes.some(({mesh}) => filmStill.meshes.some((item) => item.mesh === mesh)));
    assert.equal(renderer.imageTextures.size, new Set([...filmStill.labels, ...viewer.labels].map(({text}) => text)).size);
});


test('Renderer.drawScreen', () => {
    const renderer = rendererNew();
    const {gl} = renderer;
    renderer.drawScreen('black', 0.5, [0.45, 1.1]);
    assert.deepEqual(glDraws(renderer), [['screen', 'TRIANGLES', 0, 6, 'black', null, false, false]]);
    assert.deepEqual(uniformValues(gl, 'uAlpha'), [[0.5]]);
    assert.deepEqual(uniformValues(gl, 'uRange'), [[[0.45, 1.1]]]);
    assert.deepEqual(uniformValues(gl, 'uTexture'), [[0]]);
    assert.deepEqual(callsNamed(gl, 'bindBuffer'), [['bindBuffer', gl.ARRAY_BUFFER, renderer.quadBuffer]]);
    assert.deepEqual(callsNamed(gl, 'vertexAttribPointer'), [['vertexAttribPointer', 7, 2, gl.FLOAT, false, 8, 0]]);
    assert.deepEqual(callsNamed(gl, 'disableVertexAttribArray'), [['disableVertexAttribArray', 7]]);
});


test('Renderer.drawOverlays', () => {
    const renderer = rendererNew();
    const {gl} = renderer;
    const view = flatView(camera, 800, 800);
    const views = [view, {...view, 'viewport': [800, 0, 800, 800]}];
    renderer.drawOverlays(views, [['black', 0.3, [0.45, 1.1]], ['black', 0, [-2, -1]], ['haze', 1, [0, 1]]]);

    // Each view's overlays - the transparent overlay is skipped
    assert.deepEqual(callsNamed(gl, 'viewport'), [['viewport', 0, 0, 800, 800], ['viewport', 800, 0, 800, 800]]);
    const viewDraws = [
        ['screen', 'TRIANGLES', 0, 6, 'black', null, false, false],
        ['screen', 'TRIANGLES', 0, 6, 'haze', null, false, false]
    ];
    assert.deepEqual(glDraws(renderer), [...viewDraws, ...viewDraws]);
    assert.deepEqual(uniformValues(gl, 'uAlpha'), [[0.3], [1], [0.3], [1]]);
    assert.deepEqual(uniformValues(gl, 'uRange'), [[[0.45, 1.1]], [[0, 1]], [[0.45, 1.1]], [[0, 1]]]);
});


test('Renderer.drawPanel', () => {
    const renderer = rendererNew();
    const {gl} = renderer;
    const view = flatView(camera, 800, 800);
    const local = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0.03, 0, 0, 1]);
    const views = [{...view, local}, {...view, 'viewport': [800, 0, 800, 800], local}];
    const images = [];
    const panelNew = (key) => ({key, 'imageFn': () => {
        const image = {'width': 1024, 'height': 512, key};
        images.push(image);
        return image;
    }, 'center': [0, -0.45, -3], 'width': 2.6});

    // The panel's image is drawn to a new texture, and the panel is drawn in each view, in the reference space
    renderer.drawPanel(views, panelNew('A'));
    assert.deepEqual(images.map(({key}) => key), ['A']);
    const {texture} = renderer.panelImage;
    assert.deepEqual(renderer.panelImage, {texture, 'width': 1024, 'height': 512, 'key': 'A'});
    assert.equal(renderer.imageTextures.size, 0);
    assert.equal(callsNamed(gl, 'createTexture').length, 1);
    assert.deepEqual(callsNamed(gl, 'texImage2D'), [['texImage2D', gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, images[0]]]);
    assert.deepEqual(callsNamed(gl, 'pixelStorei'), [['pixelStorei', gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true]]);
    assert.deepEqual(callsNamed(gl, 'viewport'), [['viewport', 0, 0, 800, 800], ['viewport', 800, 0, 800, 800]]);
    const panelDraw = ['sprite', 'TRIANGLES', 0, 6, 'panel', null, false, false];
    assert.deepEqual(glDraws(renderer), [panelDraw, panelDraw]);
    const projection = mat4Mul(view.projection, local);
    assert.deepEqual(uniformValues(gl, 'uViewProjection'), [[false, projection], [false, projection]]);
    assert.deepEqual(uniformValues(gl, 'uCenter'), [[[0, -0.45, -3]], [[0, -0.45, -3]]]);
    assert.deepEqual(uniformValues(gl, 'uRight'), [[[1.3, 0, 0]], [[1.3, 0, 0]]]);
    assert.deepEqual(uniformValues(gl, 'uUp'), [[[0, 0.65, 0]], [[0, 0.65, 0]]]);
    assert.deepEqual(uniformValues(gl, 'uImage'), [[1], [1]]);

    // The same key - the image isn't redrawn
    gl.calls.length = 0;
    renderer.drawPanel(views, panelNew('A'));
    assert.equal(images.length, 1);
    assert.equal(callsNamed(gl, 'texImage2D').length, 0);
    assert.deepEqual(glDraws(renderer), [panelDraw, panelDraw]);

    // A new key - the image is redrawn to the same texture
    gl.calls.length = 0;
    renderer.drawPanel(views, panelNew('B'));
    assert.deepEqual(images.map(({key}) => key), ['A', 'B']);
    assert.equal(callsNamed(gl, 'createTexture').length, 0);
    assert.deepEqual(callsNamed(gl, 'bindTexture')[0], ['bindTexture', gl.TEXTURE_2D, texture]);
    assert.deepEqual(callsNamed(gl, 'texImage2D'), [['texImage2D', gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, images[1]]]);
    assert.equal(renderer.panelImage.key, 'B');
    assert.equal(renderer.panelImage.texture, texture);
});


test('labelCanvas', () => {
    const window = windowNew();
    const canvas = labelCanvas(window.document, 'Hello');
    assert.equal(canvas.ownerDocument, window.document);

    // The canvas fits the text (the mock measures 16 pixels per character), with a margin
    assert.equal(canvas.width, 5 * 16 + 8);
    assert.equal(canvas.height, 45);
    const ctx = canvas.getContext('2d');
    assert.deepEqual(ctx.calls, [['fillText', 'Hello', 4, 22.5]]);
    assert.deepEqual(ctx.fills, [['Hello', textColor, `32px ${fontFamily}`, 'start']]);
    assert.equal(ctx.textBaseline, 'middle');
});


test('drawLabels', () => {
    const scene = sceneNew(camera, [0, 0, -1]);
    sceneAddLabel(scene, [0, 0, 0], 'Ab');
    sceneAddLabel(scene, [9.5, 0, 0], 'Ab');
    sceneAddLabel(scene, [0, 0, -20], 'Behind');
    sceneAddSun(scene, [0.1, 0, 1], 1, 'sunGlow', [255, 255, 255], 'Sun');
    sceneAddSun(scene, [0, 0, -1], 1, 'sunGlow', [255, 255, 255], 'Behind');
    sceneAddLabel(scene, [0, -1, 0], 'A label too long to lead left');
    const ctx = mockContext2D();
    drawLabels(ctx, scene, camera, 400, 200);
    assert.equal(ctx.font, `13px ${fontFamily}`);
    assert.equal(ctx.lineWidth, 1);
    assert.equal(ctx.strokeStyle, textDim);

    // Each label in view has a leader line - leading left near the right edge, if the label fits there
    assert.deepEqual(ctx.calls, [
        ['beginPath'], ['moveTo', 200, 100], ['lineTo', 210, 90], ['stroke'], ['fillText', 'Ab', 213, 87],
        ['beginPath'], ['moveTo', 390, 100], ['lineTo', 380, 90], ['stroke'], ['fillText', 'Ab', 377, 87],
        ['beginPath'], ['moveTo', 220, 100], ['lineTo', 230, 90], ['stroke'], ['fillText', 'Sun', 233, 87],
        ['beginPath'], ['moveTo', 200, 120], ['lineTo', 210, 110], ['stroke'], ['fillText', 'A label too long to lead left', 213, 107]
    ]);
    const font = `13px ${fontFamily}`;
    assert.deepEqual(ctx.fills, [
        ['Ab', textColor, font, 'start'],
        ['Ab', textColor, font, 'end'],
        ['Sun', textColor, font, 'start'],
        ['A label too long to lead left', textColor, font, 'start']
    ]);
});
