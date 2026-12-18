// Licensed under the MIT License
// https://github.com/craigahobbs/craigahobbs.github.io/blob/main/LICENSE

import {
    accelLy, alphaCentauriLy, driveSpecs, electronVolt, formatScientific, julianYear, lightYear, massFraction, mission, missionState,
    orbitParams, roundTrip, speedOfLight, standardGravity
} from '../lib/physics.js';
import {strict as assert} from 'node:assert';
import test from 'node:test';


// Assert that a number is near another, relative to the expected value's size
function assertNear(actual, expected, tolerance) {
    assert.ok(Math.abs(actual - expected) <= tolerance * Math.max(1, Math.abs(expected)), `${actual} != ${expected}`);
}


// The relativistic rocket's Earth time to cover a distance from rest, at a constant proper acceleration (c = 1)
function rocketTime(accel, distance) {
    return Math.sqrt(distance * distance + 2 * distance / accel);
}


test('constants', () => {
    // The exact SI values
    assert.equal(speedOfLight, 299792458);
    assert.equal(standardGravity, 9.80665);
    assert.equal(electronVolt, 1.602176634e-19);

    // The Julian year is 365.25 days, and the light-year is the distance light travels in one
    assert.equal(julianYear, 365.25 * 24 * 60 * 60);
    assert.equal(speedOfLight * julianYear, lightYear);
});


test('accelLy', () => {
    // 1 g is about 1.03 light-years per year squared - g * year / c
    assertNear(accelLy(1), 9.80665 * 31557600 / 299792458, 1e-12);
    assertNear(accelLy(1), 1.0323, 1e-4);
    assertNear(accelLy(2.5), 2.5 * accelLy(1), 1e-12);
    assert.equal(accelLy(0), 0);
});


test('mission', () => {
    const profile = mission(1);
    const accel = accelLy(1);
    const half = alphaCentauriLy / 2;
    assert.equal(profile.accel, accel);

    // The peak Lorentz factor of a constant proper acceleration over a distance is 1 + a * d (c = 1)
    const gammaMax = 1 + accel * half;
    const betaMax = Math.sqrt(1 - 1 / (gammaMax * gammaMax));
    assertNear(profile.gammaMax, gammaMax, 1e-12);
    assertNear(profile.betaMax, betaMax, 1e-12);

    // The ship time is the rapidity over the acceleration, and the Earth time is the relativistic rocket's
    assertNear(profile.tauHalf, Math.atanh(betaMax) / accel, 1e-12);
    assert.equal(profile.tauTotal, 2 * profile.tauHalf);
    assertNear(profile.tTotal, 2 * rocketTime(accel, half), 1e-12);

    // An ideal photon rocket's mass ratio for a burn is gamma * (1 + beta), squared for the voyage's two burns
    assertNear(profile.massRatio, (gammaMax * (1 + betaMax)) ** 2, 1e-12);

    // The well-known figures - about 3.6 years of ship time and 6.0 years of Earth time at 0.95 c
    assertNear(profile.tauTotal, 3.58, 1e-3);
    assertNear(profile.tTotal, 6.00, 1e-3);
    assertNear(profile.betaMax, 0.952, 1e-3);

    // A higher acceleration is faster
    const profile2 = mission(2);
    assert.ok(profile2.tTotal < profile.tTotal);
    assert.ok(profile2.tauTotal < profile.tauTotal);
    assert.ok(profile2.betaMax > profile.betaMax);
    assertNear(profile2.tTotal, 2 * rocketTime(accelLy(2), half), 1e-12);
});


test('missionState', () => {
    const profile = mission(1);
    const accel = accelLy(1);

    // The start
    assert.deepEqual(missionState(profile, 0), {'phase': 'accelerate', 'tau': 0, 't': 0, 'x': 0, 'beta': 0, 'gamma': 1});

    // Before the start, it's the start
    assert.deepEqual(missionState(profile, -1), {'phase': 'accelerate', 'tau': 0, 't': 0, 'x': 0, 'beta': 0, 'gamma': 1});

    // A year into the voyage - hyperbolic motion: x = (sqrt(1 + (a * t)^2) - 1) / a and beta = a * t / sqrt(1 + (a * t)^2)
    const state = missionState(profile, 1);
    const tScaled = accel * state.t;
    assert.equal(state.phase, 'accelerate');
    assert.equal(state.tau, 1);
    assertNear(state.t, Math.sinh(accel) / accel, 1e-12);
    assertNear(state.x, (Math.sqrt(1 + tScaled * tScaled) - 1) / accel, 1e-12);
    assertNear(state.beta, tScaled / Math.sqrt(1 + tScaled * tScaled), 1e-12);
    assertNear(state.gamma, 1 / Math.sqrt(1 - state.beta * state.beta), 1e-12);

    // The midpoint - the flip
    const midpoint = missionState(profile, profile.tauHalf);
    assert.equal(midpoint.phase, 'decelerate');
    assertNear(midpoint.t, profile.tTotal / 2, 1e-12);
    assertNear(midpoint.x, alphaCentauriLy / 2, 1e-12);
    assertNear(midpoint.beta, profile.betaMax, 1e-12);
    assertNear(midpoint.gamma, profile.gammaMax, 1e-12);

    // A year before arrival - the deceleration mirrors the acceleration
    const stateEnd = missionState(profile, profile.tauTotal - 1);
    assert.equal(stateEnd.phase, 'decelerate');
    assert.equal(stateEnd.tau, profile.tauTotal - 1);
    assertNear(stateEnd.t, profile.tTotal - state.t, 1e-12);
    assertNear(stateEnd.x, alphaCentauriLy - state.x, 1e-12);
    assertNear(stateEnd.beta, state.beta, 1e-12);
    assertNear(stateEnd.gamma, state.gamma, 1e-12);

    // Arrived, at rest
    const arrived = {'phase': 'arrived', 'tau': profile.tauTotal, 't': profile.tTotal, 'x': alphaCentauriLy, 'beta': 0, 'gamma': 1};
    assert.deepEqual(missionState(profile, profile.tauTotal), arrived);

    // After arrival, it's arrived
    assert.deepEqual(missionState(profile, profile.tauTotal + 1), arrived);
});


test('driveSpecs', () => {
    const specs = driveSpecs(1);
    assert.deepEqual(specs.mission, mission(1));

    // The bubble's inertial mass is the rest mass times the mass fraction - 2 tonnes
    assert.equal(specs.effectiveTonnes, 2);

    // The thrust is F = m * a, and a photon drive's beam power is P = F * c
    assert.equal(specs.thrust, 2000 * 9.80665);
    assertNear(specs.power, 2000 * 9.80665 * 299792458, 1e-12);
    assertNear(specs.power, 5.88e12, 1e-3);

    // The Higgs bosons decayed per second - the power over the Higgs boson's rest energy (125.1 GeV)
    assertNear(specs.higgsRate, specs.power / (125.1e9 * 1.602176634e-19), 1e-12);
    assertNear(specs.higgsRate, 2.934e20, 1e-3);

    // The propellant mass-energy - the photon rocket's mass ratio, less the payload
    const {massRatio} = specs.mission;
    assertNear(specs.propellantTonnes, 2 * (massRatio - 1), 1e-12);
    assertNear(specs.unsuppressedTonnes, 2000 * (massRatio - 1), 1e-12);
    assertNear(specs.unsuppressedTonnes / specs.propellantTonnes, 1 / massFraction, 1e-12);

    // Twice the acceleration is twice the thrust
    const specs2 = driveSpecs(2);
    assertNear(specs2.thrust, 2 * specs.thrust, 1e-12);
    assertNear(specs2.higgsRate, 2 * specs.higgsRate, 1e-12);
    assert.ok(specs2.propellantTonnes > specs.propellantTonnes);
});


test('orbitParams', () => {
    const {velocity, period} = orbitParams();

    // The circular orbit velocity is sqrt(GM / r) - about 7.67 km/s at 400 km
    const radius = 6771e3;
    assertNear(velocity, Math.sqrt(3.986004418e14 / radius), 1e-12);
    assertNear(velocity, 7672.6, 1e-5);

    // The period is the circumference over the velocity - about 92.4 minutes
    assertNear(period, 2 * Math.PI * radius / velocity, 1e-12);
    assertNear(period / 60, 92.41, 1e-4);
});


test('roundTrip', () => {
    const accel = accelLy(1);
    const half = alphaCentauriLy / 2;
    const {earthYears, crewYears} = roundTrip();

    // There and back, and six months in orbit
    assertNear(earthYears, 4 * rocketTime(accel, half) + 0.5, 1e-12);
    assertNear(crewYears, 4 * Math.acosh(1 + accel * half) / accel + 0.5, 1e-12);
    assertNear(earthYears, 12.51, 1e-3);
    assertNear(crewYears, 7.66, 1e-3);
});


test('formatScientific', () => {
    assert.equal(formatScientific(2.934e20), '2.93 × 10²⁰');
    assert.equal(formatScientific(1234), '1.23 × 10³');
    assert.equal(formatScientific(1), '1.00 × 10⁰');
    assert.equal(formatScientific(0.00012), '1.20 × 10⁻⁴');
    assert.equal(formatScientific(6.2e-19), '6.20 × 10⁻¹⁹');

    // A mantissa that rounds to 10 is the next exponent
    assert.equal(formatScientific(9.996), '1.00 × 10¹');
    assert.equal(formatScientific(9.994), '9.99 × 10⁰');
    assert.equal(formatScientific(99960), '1.00 × 10⁵');

    // Every superscript digit
    const digits = '⁰¹²³⁴⁵⁶⁷⁸⁹';
    for (let exponent = 0; exponent < 10; exponent++) {
        assert.equal(formatScientific(5 * 10 ** exponent), `5.00 × 10${digits[exponent]}`);
    }
});
