// Licensed under the MIT License
// https://github.com/craigahobbs/craigahobbs.github.io/blob/main/LICENSE

import {
    cloudImage, colorRamp, detailImage, earthSurface, fractalNoise, giantImage, landField, milkyWayImage, moonImage, noise, rampColor,
    ringImage, smoothstep, surface, tileNoise, wrapDegrees
} from '../lib/surfaces.js';
import {strict as assert} from 'node:assert';
import {deg} from '../lib/math3d.js';
import {stars} from '../lib/models.js';
import test from 'node:test';


// A map image's texel - its red, green, blue, and alpha - at a latitude and longitude, in degrees
function texelAt(image, lat, lon) {
    const row = Math.min(image.height - 1, Math.floor((lat + 90) / 180 * image.height));
    const column = Math.floor((wrapDegrees(lon - 180) + 180) / 360 * image.width) % image.width;
    const offset = 4 * (row * image.width + column);
    return [...image.pixels.slice(offset, offset + 4)];
}


// A map image's mean red, green, blue, and alpha along a latitude
function rowMean(image, lat) {
    const sum = [0, 0, 0, 0];
    for (let column = 0; column < image.width; column++) {
        texelAt(image, lat, 360 * (column + 0.5) / image.width).forEach((value, channel) => {
            sum[channel] += value;
        });
    }
    return sum.map((value) => value / image.width);
}


// The images' alpha values
function alphas(image) {
    return image.pixels.filter((value, ixValue) => ixValue % 4 === 3);
}


// Assert that a texel is a color - its red, green, and blue in order - and opaque
function assertColor(texel, order) {
    const [first, second, third] = [...order].map((channel) => texel['rgb'.indexOf(channel)]);
    assert.ok(first > second && second > third, `${texel} is not ${order}`);
    assert.equal(texel[3], 255);
}


test('noise', () => {
    const values = [];
    for (let ixPoint = 0; ixPoint < 200; ixPoint++) {
        values.push(noise(0.37 * ixPoint, 0.53 * ixPoint - 20, 0.71 * ixPoint + 3));
    }

    // Noise is 0 to 1, and varies
    assert.ok(values.every((value) => value >= 0 && value <= 1));
    assert.ok(Math.max(...values) - Math.min(...values) > 0.5);

    // It repeats every 256 units, and it's smooth across the lattice
    assert.equal(noise(1.5 + 256, 2.25 - 256, 3.75 + 512), noise(1.5, 2.25, 3.75));
    assert.ok(Math.abs(noise(0.999999, 2.25, 3.75) - noise(1, 2.25, 3.75)) < 1e-6);
    assert.ok(Math.abs(noise(1.5, 2.25, -1e-6) - noise(1.5, 2.25, 0)) < 1e-6);
});


test('tileNoise', () => {
    // Gradient noise is 0 at the lattice points, and about -0.7 to 0.7 between them
    assert.equal(tileNoise(3, 2, 8), 0);
    assert.equal(tileNoise(-5, 7, 8), 0);
    const values = [];
    for (let ixPoint = 0; ixPoint < 400; ixPoint++) {
        values.push(tileNoise(0.13 * ixPoint, 0.29 * ixPoint, 16));
    }
    assert.ok(values.every((value) => Math.abs(value) < 0.75));
    assert.ok(Math.max(...values) - Math.min(...values) > 0.5);

    // It tiles - it repeats every period, in both directions
    assert.equal(tileNoise(1.25 + 4, 2.75, 4), tileNoise(1.25, 2.75, 4));
    assert.equal(tileNoise(1.25, 2.75 - 8, 4), tileNoise(1.25, 2.75, 4));
    assert.ok(Math.abs(tileNoise(3.999999, 2.75, 4) - tileNoise(0, 2.75, 4)) < 1e-5);
});


test('fractalNoise', () => {
    // One octave is noise - more octaves add noise at twice the frequency (2.03) and half the amplitude
    assert.equal(fractalNoise(1.5, 2.5, 3.5, 1), noise(1.5, 2.5, 3.5));
    const expected = (0.5 * noise(1.5, 2.5, 3.5) + 0.25 * noise(1.5 * 2.03, 2.5 * 2.03, 3.5 * 2.03)) / 0.75;
    assert.ok(Math.abs(fractalNoise(1.5, 2.5, 3.5, 2) - expected) < 1e-12);
    for (let ixPoint = 0; ixPoint < 100; ixPoint++) {
        const value = fractalNoise(0.7 * ixPoint, 0.3 * ixPoint, 1.1 * ixPoint, 4);
        assert.ok(value >= 0 && value <= 1);
    }
});


test('smoothstep', () => {
    assert.equal(smoothstep(1, 3, 0), 0);
    assert.equal(smoothstep(1, 3, 1), 0);
    assert.equal(smoothstep(1, 3, 1.5), 0.15625);
    assert.equal(smoothstep(1, 3, 2), 0.5);
    assert.equal(smoothstep(1, 3, 3), 1);
    assert.equal(smoothstep(1, 3, 4), 1);
});


test('colorRamp', () => {
    // Each degree's color, interpolated between the stops
    const ramp = colorRamp([[10, [0, 0, 0]], [12, [100, 50, 0]], [13, [100, 50, 30]]]);
    assert.equal(ramp.start, 10);
    assert.deepEqual(ramp.colors, new Float32Array([0, 0, 0, 50, 25, 0, 100, 50, 0, 100, 50, 30]));
});


test('rampColor', () => {
    const ramp = colorRamp([[10, [0, 0, 0]], [12, [100, 50, 0]], [13, [100, 50, 30]]]);
    const color = [0, 0, 0];
    assert.equal(rampColor(ramp, 10.5, color), color);
    assert.deepEqual(color, [25, 12.5, 0]);
    assert.deepEqual(rampColor(ramp, 12.5, color), [100, 50, 15]);

    // The ends, and beyond them
    assert.deepEqual(rampColor(ramp, 10, color), [0, 0, 0]);
    assert.deepEqual(rampColor(ramp, 13, color), [100, 50, 30]);
    assert.deepEqual(rampColor(ramp, -20, color), [0, 0, 0]);
    assert.deepEqual(rampColor(ramp, 40, color), [100, 50, 30]);
});


test('wrapDegrees', () => {
    assert.equal(wrapDegrees(0), 0);
    assert.equal(wrapDegrees(179), 179);
    assert.equal(wrapDegrees(180), -180);
    assert.equal(wrapDegrees(190), -170);
    assert.equal(wrapDegrees(-190), 170);
    assert.equal(wrapDegrees(359), -1);
    assert.equal(wrapDegrees(540), -180);
    assert.equal(wrapDegrees(-725), -5);
});


test('landField', () => {
    // Land - the Sahara, the Amazon, Siberia, Australia, and Antarctica
    for (const [lat, lon] of [[23, 10], [-5, -62], [62, 100], [-25, 130], [-85, 0]]) {
        assert.ok(landField(lat, lon) > 0.99, `${lat}, ${lon}`);
    }

    // Sea - the Pacific, the Atlantic, the Indian Ocean, and the Arctic Ocean
    for (const [lat, lon] of [[0, -150], [30, -40], [-20, 80], [88, 0]]) {
        assert.ok(landField(lat, lon) < 0.01, `${lat}, ${lon}`);
    }

    // A coast is between
    const coast = landField(36.5, -6.5);
    assert.ok(coast > 0.05 && coast < 0.95, `${coast}`);

    // Longitudes wrap, and latitudes beyond the poles are the poles
    assert.equal(landField(23, 370), landField(23, 10));
    assert.equal(landField(23, -350), landField(23, 10));
    assert.equal(landField(10, 180), landField(10, -180));
    assert.equal(landField(95, 0), landField(90, 0));
    assert.equal(landField(-95, 0), landField(-90, 0));
});


test('earthSurface', () => {
    const {color, lights} = earthSurface(256, 128);
    assert.deepEqual([color.width, color.height, color.pixels.length], [256, 128, 256 * 128 * 4]);
    assert.deepEqual([lights.width, lights.height, lights.pixels.length], [256, 128, 256 * 128 * 4]);

    // Deserts (the Sahara and Australia) are sandy, forests (the Amazon and the Congo) are green, and the seas are blue
    assertColor(texelAt(color, 23, 10), 'rgb');
    assertColor(texelAt(color, -25, 130), 'rgb');
    for (const [lat, lon] of [[-5, -62], [0, 22]]) {
        const [red, green, blue] = texelAt(color, lat, lon);
        assert.ok(green > 1.5 * red && green > 1.5 * blue, `${lat}, ${lon}`);
    }
    assertColor(texelAt(color, 0, -150), 'bgr');
    assert.ok(texelAt(color, 23, 10)[0] > 150);

    // The ice - Antarctica, Greenland, and the Arctic Ocean's sea ice
    for (const [lat, lon] of [[-85, 0], [73, -41], [88, 0]]) {
        assert.ok(texelAt(color, lat, lon).slice(0, 3).every((value) => value > 200), `${lat}, ${lon}`);
    }

    // The seas' gloss - the open sea is glossy, the land and the sea ice aren't
    assert.equal(texelAt(lights, 0, -150)[3], 255);
    assert.equal(texelAt(lights, 23, 10)[3], 0);
    assert.ok(texelAt(lights, 88, 0)[3] < 32);

    // The city lights - bright in Europe, dim in the Sahara, and none at sea
    const glow = (latFrom, latTo, lonFrom, lonTo) => {
        let maxGlow = 0;
        for (let lat = latFrom; lat <= latTo; lat += 0.5) {
            for (let lon = lonFrom; lon <= lonTo; lon += 0.5) {
                maxGlow = Math.max(maxGlow, texelAt(lights, lat, lon)[0]);
            }
        }
        return maxGlow;
    };
    assert.ok(glow(44, 56, 0, 20) > 120);
    assert.ok(glow(18, 28, 0, 20) < 40);
    assert.equal(glow(-10, 10, -160, -140), 0);
    const [glowRed, glowGreen, glowBlue] = texelAt(lights, 50, 10);
    assert.ok(glowRed > glowGreen && glowGreen > glowBlue);
});


test('cloudImage', () => {
    const clouds = cloudImage(256, 128);
    assert.deepEqual([clouds.width, clouds.height], [256, 128]);

    // The clouds are white - clear sky and thick cloud
    assert.ok(clouds.pixels.every((value, ixValue) => ixValue % 4 === 3 || value === 255));
    const cloudAlphas = alphas(clouds);
    assert.ok(cloudAlphas.some((alpha) => alpha === 0));
    assert.ok(cloudAlphas.some((alpha) => alpha > 200));
    assert.ok(cloudAlphas.every((alpha) => alpha <= 235));

    // The rain belt and the storm tracks are cloudier than the subtropics
    const cover = (lat) => rowMean(clouds, lat)[3];
    assert.ok(cover(5) > 3 * cover(24));
    assert.ok(cover(5) > 3 * cover(-24));
    assert.ok(cover(56) > 2 * cover(24));
    assert.ok(cover(-56) > 2 * cover(-24));
});


test('moonImage', () => {
    const moon = moonImage(256, 128);
    assert.deepEqual([moon.width, moon.height], [256, 128]);
    assert.ok(alphas(moon).every((alpha) => alpha === 255));

    // A region's mean brightness, by the degree
    const brightness = (lat0, lat1, lon0, lon1) => {
        const values = [];
        for (let lat = lat0; lat <= lat1; lat++) {
            for (let lon = lon0; lon <= lon1; lon++) {
                values.push(texelAt(moon, lat, lon).slice(0, 3).reduce((sum, value) => sum + value, 0) / 3);
            }
        }
        return values.reduce((sum, value) => sum + value, 0) / values.length;
    };

    // The dark maria of the near side - Imbrium, Serenitatis, and Tranquillitatis - and the bright highlands of the
    // far side and the south
    const highlands = Math.min(brightness(30, 45, 160, 200), brightness(-35, -25, 0, 15));
    for (const mare of [brightness(30, 40, -25, -10), brightness(24, 32, 13, 23), brightness(4, 12, 26, 36)]) {
        assert.ok(highlands > 1.6 * mare);
    }

    // Tycho and its rays are bright
    assert.ok(brightness(-50, -36, -18, -4) > brightness(-55, -30, -160, -130) + 15);

    // The Moon is gray, a little warm
    assertColor(texelAt(moon, 35, -17), 'rgb');
    assertColor(texelAt(moon, -30, 170), 'rgb');
});


test('giantImage', () => {
    const giant = giantImage(256, 128);
    assert.deepEqual([giant.width, giant.height], [256, 128]);
    assert.ok(alphas(giant).every((alpha) => alpha === 255));

    // The pale equatorial zones and the dark belts beside them
    const brightness = (lat) => rowMean(giant, lat).slice(0, 3).reduce((sum, value) => sum + value, 0);
    assert.ok(brightness(4) > 1.4 * brightness(11));
    assert.ok(brightness(-6) > 1.4 * brightness(-14));

    // The great storm is red, in its pale collar
    assertColor(texelAt(giant, -22, 40), 'rgb');
    assert.ok(texelAt(giant, -22, 40)[0] > 1.8 * texelAt(giant, -22, 40)[1]);
    assert.ok(texelAt(giant, -22, 40 + 13 * 1.08)[1] > texelAt(giant, -22, 40)[1] + 60);
});


test('ringImage', () => {
    const rings = ringImage(512);
    assert.deepEqual([rings.width, rings.height], [512, 1]);
    const alphaAt = (radius) => rings.pixels[4 * Math.floor(radius * 512) + 3];

    // The faint inner ring, the dense main ring, the dark gap, the outer ring, its narrow gap, and the thin outermost
    // ring - and nothing inside or outside them
    assert.equal(alphaAt(0.001), 0);
    assert.ok(alphaAt(0.1) > 20 && alphaAt(0.1) < 100);
    assert.ok(alphaAt(0.4) > 180);
    assert.ok(alphaAt(0.585) < 40);
    assert.ok(alphaAt(0.7) > 100);
    assert.equal(alphaAt(0.84), 0);
    assert.ok(alphaAt(0.87) > 60);
    assert.equal(alphaAt(0.91), 0);
    assert.ok(alphaAt(0.937) > 60);
    assert.equal(alphaAt(0.97), 0);
});


test('milkyWayImage', () => {
    const sky = milkyWayImage(256, 128);
    assert.deepEqual([sky.width, sky.height], [256, 128]);

    // The Milky Way is faint, and brightest - and warmest - in its central bulge
    const skyAlphas = alphas(sky);
    assert.ok(skyAlphas.every((alpha) => alpha <= 120));
    const brightest = skyAlphas.indexOf(Math.max(...skyAlphas));
    const [red, , blue] = sky.pixels.slice(4 * brightest, 4 * brightest + 3);
    assert.ok(red > blue);

    // The galactic poles are dark
    assert.equal(texelAt(sky, 30, 270)[3], 0);
    assert.equal(texelAt(sky, -30, 90)[3], 0);

    // The Milky Way is along the starfield's band of stars - every third star
    const directionAlpha = ([dirX, dirY, dirZ]) => texelAt(sky, Math.asin(dirY) / deg, Math.atan2(-dirZ, dirX) / deg)[3];
    const meanAlpha = (bandStars) => bandStars.reduce((sum, star) => sum + directionAlpha(star.direction), 0) / bandStars.length;
    const bandAlpha = meanAlpha(stars.filter((star, ixStar) => ixStar % 3 === 0));
    assert.ok(bandAlpha > 2.5 * meanAlpha(stars.filter((star, ixStar) => ixStar % 3 !== 0)));
});


test('detailImage', () => {
    const size = 32;
    const detail = detailImage(size);
    assert.deepEqual([detail.width, detail.height], [size, size]);

    // The detail is gray (its alpha too), and fills 0 to 255
    const values = [];
    for (let offset = 0; offset < detail.pixels.length; offset += 4) {
        const [red, green, blue, alpha] = detail.pixels.slice(offset, offset + 4);
        assert.ok(red === green && green === blue && blue === alpha);
        values.push(red);
    }
    assert.equal(Math.min(...values), 0);
    assert.equal(Math.max(...values), 255);

    // It tiles - its edges' neighbors across the wrap are no farther apart than its neighbors within
    const valueAt = (row, column) => values[row * size + column];
    let insideStep = 0;
    let wrapStep = 0;
    for (let row = 0; row < size; row++) {
        for (let column = 0; column < size - 1; column++) {
            insideStep = Math.max(insideStep, Math.abs(valueAt(row, column + 1) - valueAt(row, column)));
            insideStep = Math.max(insideStep, Math.abs(valueAt(column + 1, row) - valueAt(column, row)));
        }
        wrapStep = Math.max(wrapStep, Math.abs(valueAt(row, 0) - valueAt(row, size - 1)));
        wrapStep = Math.max(wrapStep, Math.abs(valueAt(0, row) - valueAt(size - 1, row)));
    }
    assert.ok(wrapStep <= insideStep, `${wrapStep} > ${insideStep}`);
});


test('surface', () => {
    // Each surface is made once
    const earth = surface('earth');
    assert.equal(surface('earth'), earth);

    // The Earth - its color and its lights, and its land's fine detail
    assert.deepEqual([earth.color.width, earth.color.height, earth.lights.width, earth.lights.height], [1024, 512, 1024, 512]);
    assert.deepEqual({...earth.detail, 'image': null}, {'image': null, 'color': 0.5, 'alpha': 0, 'repeat': [128, 64]});
    assert.deepEqual([earth.detail.image.width, earth.detail.image.height], [256, 256]);

    // The clouds - their fine detail varies their opacity - and the gas giant, stretched along its bands
    const clouds = surface('clouds');
    assert.equal(clouds.lights, null);
    assert.deepEqual({...clouds.detail, 'image': null}, {'image': null, 'color': 0.15, 'alpha': 0.8, 'repeat': [96, 48]});
    assert.equal(clouds.detail.image, earth.detail.image);
    const giant = surface('giant');
    assert.deepEqual([giant.color.width, giant.color.height, giant.lights], [1024, 512, null]);
    assert.deepEqual({...giant.detail, 'image': null}, {'image': null, 'color': 0.3, 'alpha': 0, 'repeat': [8, 96]});
    assert.equal(giant.detail.image, earth.detail.image);

    // The Moon's fine detail
    const moon = surface('moon');
    assert.deepEqual([moon.color.width, moon.color.height, moon.lights], [1024, 512, null]);
    assert.deepEqual({...moon.detail, 'image': null}, {'image': null, 'color': 0.4, 'alpha': 0, 'repeat': [96, 48]});
    assert.equal(moon.detail.image, earth.detail.image);

    // The rings and the sky have no lights or detail
    const rings = surface('rings');
    assert.deepEqual([rings.color.width, rings.color.height, rings.lights, rings.detail], [512, 1, null, null]);
    const sky = surface('sky');
    assert.deepEqual([sky.color.width, sky.color.height, sky.lights, sky.detail], [1024, 512, null, null]);
});
