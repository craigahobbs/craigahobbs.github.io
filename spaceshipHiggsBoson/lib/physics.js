// Licensed under the MIT License
// https://github.com/craigahobbs/craigahobbs.github.io/blob/main/LICENSE

/**
 * The ship's relativistic mission and its Higgs drive. The ship accelerates at a constant proper acceleration to the
 * voyage's midpoint, flips, and decelerates to arrive at rest. Units are years, light-years, and c = 1 unless noted.
 *
 * @module lib/physics
 */


/** The speed of light, in meters per second */
export const speedOfLight = 299792458;

/** Standard gravity, in meters per second squared */
export const standardGravity = 9.80665;

/** The Julian year, in seconds */
export const julianYear = 31557600;

/** The light-year, in meters */
export const lightYear = 9.4607304725808e15;

/** The electron volt, in joules */
export const electronVolt = 1.602176634e-19;

/** The Earth's gravitational parameter, in cubic meters per second squared */
export const earthGM = 3.986004418e14;

/** The Earth's radius, in kilometers */
export const earthRadiusKm = 6371;

/** The distance to Alpha Centauri, in light-years */
export const alphaCentauriLy = 4.37;

/** The Higgs boson's mass, in GeV */
export const higgsMassGeV = 125.1;

/** The world's annual energy use, in joules */
export const worldEnergyJoules = 6.2e20;

/** The ship's name */
export const shipName = 'ISV Scalar Dawn';

/** The ship's rest mass, in tonnes */
export const restMassTonnes = 2000;

/** The ship's Higgs-suppressed inertial mass fraction */
export const massFraction = 0.001;

/** The drive's acceleration, in g */
export const accelG = 1;

/** The parking orbit's altitude, in kilometers */
export const orbitAltitudeKm = 400;

/** The months the ship spends in orbit at Alpha Centauri */
export const surveyMonths = 6;


/**
 * Convert an acceleration in g to light-years per year squared
 *
 * @param {number} accel - The acceleration, in g
 * @returns {number}
 */
export function accelLy(accel) {
    return accel * standardGravity * julianYear * julianYear / lightYear;
}


/**
 * A mission profile - accelerate to the midpoint, flip, and decelerate to arrive at rest
 *
 * @typedef {Object} Mission
 * @property {number} accel - The proper acceleration, in light-years per year squared
 * @property {number} tauHalf - The ship time to the midpoint, in years
 * @property {number} tauTotal - The ship time of the voyage, in years
 * @property {number} tTotal - The Earth time of the voyage, in years
 * @property {number} betaMax - The peak velocity, as a fraction of c
 * @property {number} gammaMax - The peak Lorentz factor
 * @property {number} massRatio - An ideal photon rocket's mass ratio for the voyage
 */


/**
 * Compute the mission profile for a constant proper acceleration
 *
 * @param {number} accel - The acceleration, in g
 * @returns {module:lib/physics~Mission}
 */
export function mission(accel) {
    const accelYears = accelLy(accel);
    const tauHalf = Math.acosh(1 + accelYears * alphaCentauriLy / 2) / accelYears;
    const rapidity = accelYears * tauHalf;
    return {
        'accel': accelYears,
        tauHalf,
        'tauTotal': 2 * tauHalf,
        'tTotal': 2 * Math.sinh(rapidity) / accelYears,
        'betaMax': Math.tanh(rapidity),
        'gammaMax': Math.cosh(rapidity),
        'massRatio': Math.exp(2 * rapidity)
    };
}


/**
 * Compute the mission state at a ship (proper) time
 *
 * @param {module:lib/physics~Mission} profile - The mission profile
 * @param {number} tauShip - The ship time, in years
 * @returns {Object} The "phase" ("accelerate", "decelerate", or "arrived"), the ship time ("tau"), the Earth time
 *     ("t"), the distance traveled ("x", in light-years), the velocity ("beta"), and the Lorentz factor ("gamma")
 */
export function missionState(profile, tauShip) {
    const {'accel': accelYears, tauHalf, tauTotal} = profile;
    const tau = Math.max(0, Math.min(tauShip, tauTotal));
    const firstHalf = tau < tauHalf;

    // The leg is the proper time from the nearest end of the voyage
    const tauLeg = firstHalf ? tau : tauTotal - tau;
    const xLeg = (Math.cosh(accelYears * tauLeg) - 1) / accelYears;
    const tLeg = Math.sinh(accelYears * tauLeg) / accelYears;
    return {
        'phase': tau >= tauTotal ? 'arrived' : (firstHalf ? 'accelerate' : 'decelerate'),
        tau,
        't': firstHalf ? tLeg : profile.tTotal - tLeg,
        'x': firstHalf ? xLeg : alphaCentauriLy - xLeg,
        'beta': Math.tanh(accelYears * tauLeg),
        'gamma': Math.cosh(accelYears * tauLeg)
    };
}


/**
 * Compute the drive's specifications for an acceleration
 *
 * @param {number} accel - The acceleration, in g
 * @returns {Object} The "mission", the inertial mass in the bubble ("effectiveTonnes"), the "thrust" (N), the beam
 *     "power" (W), the Higgs bosons decayed per second ("higgsRate"), and the propellant mass-energy per leg with the
 *     Higgs drive ("propellantTonnes") and without it ("unsuppressedTonnes")
 */
export function driveSpecs(accel) {
    const profile = mission(accel);
    const massKg = restMassTonnes * 1000;
    const effectiveKg = massKg * massFraction;
    const thrust = effectiveKg * accel * standardGravity;
    const power = thrust * speedOfLight;
    return {
        'mission': profile,
        'effectiveTonnes': effectiveKg / 1000,
        thrust,
        power,
        'higgsRate': power / (higgsMassGeV * 1e9 * electronVolt),
        'propellantTonnes': effectiveKg * (profile.massRatio - 1) / 1000,
        'unsuppressedTonnes': massKg * (profile.massRatio - 1) / 1000
    };
}


/**
 * Compute the parking orbit's velocity and period
 *
 * @returns {Object} The orbit's "velocity" (m/s) and "period" (s)
 */
export function orbitParams() {
    const radius = (earthRadiusKm + orbitAltitudeKm) * 1000;
    return {
        'velocity': Math.sqrt(earthGM / radius),
        'period': 2 * Math.PI * Math.sqrt(radius * radius * radius / earthGM)
    };
}


/**
 * The round trip's Earth and crew (ship) time
 *
 * @returns {Object} The "earthYears" and the "crewYears"
 */
export function roundTrip() {
    const profile = mission(accelG);
    const survey = surveyMonths / 12;
    return {
        'earthYears': 2 * profile.tTotal + survey,
        'crewYears': 2 * profile.tauTotal + survey
    };
}


// The superscript digits
const superscripts = {
    '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻'
};


/**
 * Format a number in scientific notation (e.g. "2.94 × 10²⁰")
 *
 * @param {number} value - The value
 * @returns {string}
 */
export function formatScientific(value) {
    let exponent = Math.floor(Math.log10(value));
    let mantissa = value / 10 ** exponent;
    if (mantissa >= 9.995) {
        mantissa /= 10;
        exponent += 1;
    }
    return `${mantissa.toFixed(2)} × 10${[...String(exponent)].map((char) => superscripts[char]).join('')}`;
}
