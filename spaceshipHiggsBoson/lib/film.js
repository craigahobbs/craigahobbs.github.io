// Licensed under the MIT License
// https://github.com/craigahobbs/craigahobbs.github.io/blob/main/LICENSE

/**
 * The film of the voyage of the ISV Scalar Dawn, in the cinema model, and its sets and cast.
 *
 * The film's sets, each with its own coordinates:
 *
 * - earthClose - the ship at the origin, heading +x, in a 400 km orbit over a 1:1000 scale Earth (so the view from
 *   the ship matches a real orbit), with the Earth's surface 37.7 units below. Its lighting setups are "sunrise" (the
 *   sun rising over the horizon ahead) and "day".
 * - earthWide - the Earth at the origin, with the ship (enlarged) in a 400 km orbit
 * - voyage - the ship at the origin, traveling +x from its origin body behind to its destination ahead
 * - alphaApproach - the ship at the origin, arriving at Alpha Centauri Ab, which grows from a point of light to a
 *   ringed globe that fills the sky, under Alpha Centauri A and B
 * - alphaClose - the ship at the origin over the gas giant Alpha Centauri Ab, which fills the sky
 * - alphaWide - Alpha Centauri Ab at the origin, with its moons, and with the ship (enlarged) in orbit
 *
 *   The Alpha Centauri sets' lighting setups are the months in orbit - "month2", "month4", "month5", and "month6" - as
 *   the suns turn and the moons move. Without one, it's the month of the ship's arrival.
 * - earthApproach - the ship at the origin, arriving home - the Earth grows from a point of light to a globe that
 *   fills the sky. The Moon, beside it, grows and passes in front of it, the ship passes low over the Moon as the
 *   Earth rises over its edge, and the Earth fills the sky.
 * - end - the stars
 *
 * The approach sets are to scale (a set unit is 10 m), and their far bodies are drawn nearer and smaller, so that
 * they're within the renderer's far plane.
 *
 * The ship's beats are "assemble" (its modules fly in on tugs and dock), "power" (it powers up), "bubble" (the
 * mass-suppression bubble forms), "ignite" (the drive fires), "cutoff" (the drive cuts off at the voyage's midpoint),
 * "turnover" (the ship flips to decelerate), "fluctuate" (the bubble's field fluctuates), "misfire" (the drive fails to
 * relight, and its ring's luminosity drops until it does), "reignite" (the drive relights), "shutdown" (the drive shuts
 * down at the voyage's end, and the bubble collapses), and "about" (the ship turns slowly about, to face its
 * destination).
 *
 * @module lib/film
 */

import {
    accelG, alphaCentauriLy, earthRadiusKm, mission, missionState, orbitAltitudeKm, roundTrip, shipName, surveyMonths
} from './physics.js';
import {accentColor, fontFamily, textColor, textDim} from './style.js';
import {
    cameraToWorld, sceneAddGlow, sceneAddLabel, sceneAddMesh, sceneAddPath, sceneAddPoint, sceneAddSun, sceneNew
} from './scene.js';
import {cinemaCast, cinemaMusic, cinemaReel, cinemaSceneIndex, drawText} from './cinema.js';
import {
    deg, facingMatrix, matApply, matMul, matRotX, matRotY, matRotZ, matScale, vecAdd, vecLength, vecNormalize, vecScale,
    vecSub
} from './math3d.js';
import {
    earthDisplayRadius, meshes, qualityLevels, sceneAddEarth, sceneAddHorizon, sceneAddShip, sceneAddStarfield,
    viewerPitch, viewerScene, viewerYaw
} from './models.js';
import {smoothstep, surface} from './surfaces.js';
import {score} from './score.js';


// The Earth close-up set's Earth radius and the ship's altitude above it, in set units - a 400 km orbit at 1:1000
const closeEarthRadius = 600;
const closeAltitude = closeEarthRadius * orbitAltitudeKm / earthRadiusKm;


// The wide sets' orbits - the Earth's display radius plus 400 km, and the gas giant's radius and orbit radius
const wideOrbitRadius = earthDisplayRadius * (earthRadiusKm + orbitAltitudeKm) / earthRadiusKm;
const giantRadius = 30;
const giantOrbitRadius = 36;


// The ship's assembly, in assembly order - each module flies in, pushed by a tug, from its start offset (ship
// coordinates), along a curve through its approach point (so that it ends on its docking axis), and docks at its time
// after the "assemble" beat. Its tug pushes at its grapple point, and it's welded at its joints.
const assembly = [
    {'from': [-16, -7, 6], 'via': [-6, 0, 0], 'grapple': [-3.4, 0, 0], 'joints': [], 'docks': 4.4},
    {'from': [18, 5, -6], 'via': [6, 0, 0], 'grapple': [6.82, 0, 0], 'joints': [[3, 0.3, 0.3], [3, -0.3, -0.3]], 'docks': 8.2},
    {'from': [-14, 8, -8], 'via': [-6, 0, 0], 'grapple': [1.75, 2.45, 0], 'joints': [[1, 0.3, 0.3], [1.8, -0.3, -0.3]], 'docks': 12.2},
    {
        'from': [16, -6, -8], 'via': [7, 0, 0], 'grapple': [1.4, 3, 0],
        'joints': [[1.4, 2.42, 0], [1.4, -2.42, 0], [1.4, 0, 2.42], [1.4, 0, -2.42]], 'docks': 16.2
    },
    {'from': [-4, -14, 0], 'via': [0, -5, 0], 'grapple': [-0.7, -0.05, 0], 'joints': [[-0.7, 0, 0.3], [-0.7, 0, -0.3]], 'docks': 20.4},
    {
        'from': [-16, 6, -8], 'via': [-6, 0, 0], 'grapple': [-4.45, 0, 0],
        'joints': [[-2.4, 0.3, 0.3], [-2.4, -0.3, -0.3], [1.4, 1.91, 1.91], [1.4, -1.91, -1.91]], 'docks': 24.6
    },
    {'from': [-18, -6, 8], 'via': [-7, 0, 0], 'grapple': [-6.6, 1.7, 0], 'joints': [[-4.4, 0.45, 0], [-4.4, -0.45, 0]], 'docks': 28.6}
];


// The assembly's timing, in seconds - a module's flight, its tug's release after it docks and its tug's retreat, and
// the docking's flash and the welders' sparks
const assemblyFlight = 4.5;
const tugRelease = 0.5;
const tugSeconds = 4;
const flashSeconds = 0.4;
const sparkSeconds = 2;


// The ship's beats' timing, in seconds - its power-up, its bubble's forming (and collapse), its flip, the thrusters'
// puffs that start and stop a turn, its bubble's fluctuation, and its drive's misfire
const powerSeconds = 1.5;
const bubbleSeconds = 2;
const flipSeconds = 5;
const puffSeconds = 0.8;
const fluctuateSeconds = 3.5;
const misfireSeconds = 1.5;
const falterSeconds = 2.5;


// The ship's turns, and how long each takes, in seconds - its flip at the voyage's midpoint, and its slow turn about,
// to face its destination
const turnSeconds = {'turnover': flipSeconds, 'about': 10};


// The construction's beats - the ship assembles, and powers up once it's complete
const constructionBeats = [{'at': 0, 'name': 'assemble'}, {'at': 33, 'name': 'power'}];


// The voyages' timelines - the drive cuts off at the midpoint, the ship flips, and the drive relights. Outbound, the
// bubble's field fluctuates during the flip; homeward, the drive's first relight misfires, its ring is cycled, and
// its second misfires too, before it catches.
const voyageCutoff = 18;
const voyageFlip = 22;
const voyageRelight = {'outbound': 28.2, 'homeward': 40.2};
const voyageMisfires = [28, 37];


// The ship's blocking - on its mark at the origin, or in orbit on a wide set (enlarged)
const shipOnMark = {'type': 'mark'};
const shipInEarthOrbit = {'type': 'orbit', 'center': [0, 0, 0], 'radius': wideOrbitRadius, 'period': 32};
const shipInGiantOrbit = {'type': 'orbit', 'center': [0, 0, 0], 'radius': giantOrbitRadius, 'period': 20, 'inclination': -28.65};
const shipEnlarged = `${shipName} (enlarged)`;


// The gas giant's rings' tilt, and its moons - each [its orbit's radius, its radius, its phase (radians), its period
// (months)], in the rings' plane, where they are at a month in orbit
const giantRingTilt = 0.35;
const giantMoons = [[50, 1.4, 0.4, 1.3], [68, 2.2, 2, 2.2], [92, 1.1, 4.1, 3.6]];
function giantMoonPosition([orbitRadius, , phase, period], months) {
    const angle = phase + 2 * Math.PI * months / period;
    return matApply(matRotX(giantRingTilt), [orbitRadius * Math.cos(angle), 0, -orbitRadius * Math.sin(angle)]);
}


// The Alpha Centauri sets' lighting setups - the months in orbit. The suns turn 30 degrees a month as the gas giant
// orbits Alpha Centauri A, and its moons move in their orbits.
const alphaMonths = {'month2': 2, 'month4': 4, 'month5': 5, 'month6': 6};


// The survey's moon - the camera looks past it to the gas giant as the probes land
const surveyMoon = giantMoonPosition(giantMoons[1], alphaMonths.month2);
const surveyMoonSide = vecNormalize([surveyMoon[2], 0, -surveyMoon[0]]);


// The ship at Alpha Centauri - on its mark over the gas giant, and in orbit about it (enlarged) on the wide set
const alphaCast = [
    {'name': 'ship', 'set': 'alphaClose', 'blocking': {'type': 'mark', 'facing': [Math.cos(0.4), 0, -Math.sin(0.4)]}},
    {'name': 'ship', 'set': 'alphaWide', 'blocking': shipInGiantOrbit, 'scale': 0.15, 'label': shipEnlarged}
];


// The approaches - the ship arrives braking, its nozzle toward its destination. Its drive shuts down, its bubble
// collapses, and it turns about to face its destination.
const shipBraking = {'type': 'mark', 'facing': [-1, 0, 0]};
const approachShutdown = 4;
function approachBeats(about) {
    return [{'at': 0, 'name': 'ignite'}, {'at': approachShutdown, 'name': 'shutdown'}, {'at': about, 'name': 'about'}];
}


// The approaches' sound - the drive's last seconds, its shutdown and the bubble's collapse, and the thrusters' puffs
// that start and stop the turn about
function approachSounds(about) {
    const aboutEnd = about + turnSeconds.about - puffSeconds;
    return [
        {'at': 0, 'sound': 'drive', 'duration': approachShutdown, 'volume': 0.8},
        {'at': 0, 'sound': 'field', 'duration': approachShutdown + 2, 'volume': 0.5},
        {'at': approachShutdown, 'sound': 'cutoff'},
        {'at': approachShutdown + 0.2, 'sound': 'collapse'},
        {'at': about, 'sound': 'thruster', 'pan': -0.5},
        {'at': about + 0.3, 'sound': 'thruster', 'pan': 0.5},
        {'at': aboutEnd, 'sound': 'thruster', 'pan': 0.5},
        {'at': aboutEnd + 0.3, 'sound': 'thruster', 'pan': -0.5}
    ];
}


// The wide Earth orbit camera - it orbits above the Earth between two angles, following the ship along the near side
// of its orbit
function earthWideCamera(angle, angleEnd) {
    return {'move': 'orbit', 'ease': 'linear', 'center': [0, -1, 0], 'radius': 17.34, 'height': 13.54, angle, angleEnd};
}


// The voyages' departure shot, looking back past the ship
const voyageDeparture = {
    'duration': 7, 'framing': 'overTheShoulder', 'set': 'voyage',
    'camera': {'move': 'dolly', 'eye': [15, 3, 11], 'eyeEnd': [9, 1.5, 7], 'target': [-6, -0.5, 0], 'targetEnd': [-5, -0.5, 0]}
};


// The voyages' shots - the departure, then alongside the ship as it accelerates, close on the drive as it cuts off,
// and above the ship as it flips, until the flip's shot ends - then the braking's shots
function voyageShots(departure, flipEnd, braking) {
    return [
        departure,
        {
            'duration': 10, 'framing': 'wide', 'set': 'voyage', 'fadeIn': 0.5,
            'camera': {'move': 'dolly', 'eye': [-8, 9, 25], 'eyeEnd': [9, 4, 22], 'target': [3, 0, 0], 'targetEnd': [1, 0, 0]}
        },
        {
            'duration': 5, 'framing': 'insert', 'set': 'voyage',
            'camera': {'move': 'dolly', 'eye': [-7.5, 2, 9], 'eyeEnd': [-7, 1.6, 8], 'target': [-6, 0, 0], 'targetEnd': [-6.5, 0, 0]}
        },
        {
            'duration': flipEnd - voyageFlip, 'framing': 'medium', 'set': 'voyage',
            'camera': {'move': 'dolly', 'eye': [3, 15, 15], 'eyeEnd': [2, 12, 12], 'target': [0, 0, 0], 'targetEnd': [0, -0.5, 0]}
        },
        ...braking
    ];
}


// The voyages' braking shot, ahead past the ship to its destination
function voyageBraking(duration) {
    return {
        duration, 'framing': 'overTheShoulder', 'set': 'voyage', 'fadeIn': 0.5,
        'camera': {'move': 'dolly', 'eye': [-17, 4, -11], 'eyeEnd': [-11, 2.5, -8], 'target': [8, 0, 0], 'targetEnd': [8, 0.5, 0]}
    };
}


// The voyages' sound - the drive fires, the bubble hums, the drive cuts off, and the thrusters puff as the ship
// starts and stops its flip, and the drive relights
function voyageSounds(relight, duration) {
    return [
        {'at': 0, 'sound': 'ignition'},
        {'at': 0, 'sound': 'drive', 'duration': voyageCutoff, 'volume': 0.8},
        {'at': 0, 'sound': 'field', duration, 'volume': 0.5},
        {'at': voyageCutoff, 'sound': 'cutoff'},
        {'at': voyageFlip, 'sound': 'thruster', 'pan': -0.5},
        {'at': voyageFlip + 0.3, 'sound': 'thruster', 'pan': 0.5},
        {'at': voyageFlip + flipSeconds - puffSeconds, 'sound': 'thruster', 'pan': 0.5},
        {'at': voyageFlip + flipSeconds - puffSeconds + 0.3, 'sound': 'thruster', 'pan': -0.5},
        {'at': relight, 'sound': 'ignition'},
        {'at': relight, 'sound': 'drive', 'duration': duration - relight, 'volume': 0.8}
    ];
}


// The construction's sound - each module's tug brakes, the module docks, and it's welded (the spine isn't), then the
// ship powers up
const constructionSounds = [
    ...assembly.flatMap(({docks}, ixPart) => [
        {'at': docks - 1.6, 'sound': 'thruster', 'volume': 0.6, 'pan': ixPart % 2 ? 0.4 : -0.4},
        {'at': docks, 'sound': 'dock'},
        ...(ixPart ? [{'at': docks + 0.3, 'sound': 'crackle', 'duration': 1.6, 'volume': 0.35}] : [])
    ]),
    {'at': 16.6, 'sound': 'servo', 'duration': 1.2},
    {'at': 33, 'sound': 'powerUp'},
    {'at': 33.3, 'sound': 'hum', 'duration': 4.7, 'volume': 0.5},
    {'at': 34, 'sound': 'ringSpin', 'volume': 0.4}
];


/**
 * The film model
 *
 * @type {Object}
 */
export const filmModel = {
    'title': 'Spaceship Higgs-Boson',
    'voices': {
        'Narrator': {'actor': 'male'},
        'Engineer': {'actor': 'robert', 'radio': true},
        'Tug': {'actor': 'michael', 'rate': 1.1, 'radio': true},
        'Commander': {'actor': 'helen'},
        'Flight': {'actor': 'james', 'radio': true},
        'Collider': {'actor': 'kate', 'radio': true},
        'FIDO': {'actor': 'david', 'radio': true},
        'Field': {'actor': 'thomas', 'radio': true},
        'Surgeon': {'actor': 'grace', 'radio': true},
        'Launch': {'actor': 'michael', 'radio': true},
        'CAPCOM': {'actor': 'sarah', 'radio': true},
        'Pilot': {'actor': 'female'},
        'Science': {'actor': 'amy'}
    },
    'effects': {
        'ignition': {'layers': [
            {'source': 'sine', 'frequency': 64, 'frequencyEnd': 26, 'volume': 0.9, 'release': 1.6},
            {
                'source': 'noise', 'filter': {'type': 'lowpass', 'frequency': 2600, 'frequencyEnd': 140}, 'volume': 0.8, 'attack': 0.02,
                'release': 2.5
            },
            {
                'source': 'noise', 'filter': {'type': 'bandpass', 'frequency': 250, 'frequencyEnd': 1600, 'resonance': 1.5}, 'volume': 0.3,
                'attack': 0.5, 'release': 1
            }
        ]},
        'drive': {'layers': [
            {
                'source': 'noise', 'filter': {'type': 'lowpass', 'frequency': 150}, 'volume': 0.55, 'attack': 1.2, 'hold': 3,
                'release': 1.5, 'sustain': true, 'wobble': {'target': 'volume', 'rate': 7, 'depth': 0.25}
            },
            {'source': 'sine', 'frequency': 38, 'volume': 0.35, 'attack': 1.2, 'hold': 3, 'release': 1.5, 'sustain': true},
            {
                'source': 'sawtooth', 'frequency': 330, 'filter': {'type': 'lowpass', 'frequency': 800}, 'volume': 0.04, 'attack': 1.2,
                'hold': 3, 'release': 1.5, 'sustain': true, 'wobble': {'target': 'pitch', 'rate': 0.3, 'depth': 0.02}
            },
            {
                'source': 'noise', 'filter': {'type': 'bandpass', 'frequency': 900, 'resonance': 0.7}, 'volume': 0.07, 'attack': 1.2,
                'hold': 3, 'release': 1.5, 'sustain': true
            }
        ]},
        'cutoff': {'layers': [
            {'source': 'sine', 'frequency': 130, 'frequencyEnd': 60, 'volume': 0.5, 'release': 0.35},
            {
                'source': 'sawtooth', 'frequency': 330, 'frequencyEnd': 50,
                'filter': {'type': 'lowpass', 'frequency': 800, 'frequencyEnd': 120},
                'volume': 0.06, 'release': 2.5
            },
            {'source': 'noise', 'filter': {'type': 'lowpass', 'frequency': 150, 'frequencyEnd': 40}, 'volume': 0.5, 'release': 2.2}
        ]},
        'misfire': {'layers': [
            {
                'source': 'noise', 'filter': {'type': 'lowpass', 'frequency': 700}, 'volume': 0.6, 'release': 0.12,
                'repeat': {'count': 5, 'interval': 0.16, 'jitter': 0.6, 'vary': 0.6}
            },
            {
                'source': 'sine', 'frequency': 70, 'frequencyEnd': 35, 'volume': 0.6, 'release': 0.25,
                'repeat': {'count': 3, 'interval': 0.27, 'jitter': 0.4, 'vary': 0.3}
            },
            {
                'source': 'sawtooth', 'frequency': 330, 'frequencyEnd': 60, 'filter': {'type': 'lowpass', 'frequency': 700}, 'volume': 0.05,
                'delay': 0.8, 'release': 1.2
            }
        ]},
        'field': {'layers': [
            {
                'source': 'sine', 'frequency': 110, 'volume': 0.1, 'attack': 2, 'hold': 4, 'release': 2, 'sustain': true,
                'wobble': {'target': 'pitch', 'rate': 0.4, 'depth': 0.01}
            },
            {'source': 'sine', 'frequency': 165.6, 'volume': 0.07, 'attack': 2, 'hold': 4, 'release': 2, 'sustain': true},
            {
                'source': 'noise', 'filter': {'type': 'bandpass', 'frequency': 3200, 'resonance': 8}, 'volume': 0.05, 'attack': 2,
                'hold': 4, 'release': 2, 'sustain': true, 'wobble': {'target': 'filter', 'rate': 0.25, 'depth': 0.4}
            }
        ]},
        'bubble': {'layers': [
            {'source': 'sine', 'frequency': 80, 'frequencyEnd': 660, 'volume': 0.18, 'attack': 1.5, 'hold': 0.5, 'release': 1.5},
            {
                'source': 'noise', 'filter': {'type': 'bandpass', 'frequency': 400, 'frequencyEnd': 4000, 'resonance': 3}, 'volume': 0.15,
                'attack': 1.2, 'hold': 0.3, 'release': 1.5
            },
            {'source': 'sine', 'frequency': 1320, 'volume': 0.12, 'delay': 2, 'release': 1.8}
        ]},
        'collapse': {'layers': [
            {'source': 'sine', 'frequency': 660, 'frequencyEnd': 70, 'volume': 0.18, 'attack': 0.3, 'hold': 0.4, 'release': 1.6},
            {
                'source': 'noise', 'filter': {'type': 'bandpass', 'frequency': 4000, 'frequencyEnd': 300, 'resonance': 3}, 'volume': 0.14,
                'attack': 0.2, 'hold': 0.3, 'release': 1.6
            },
            {'source': 'sine', 'frequency': 90, 'frequencyEnd': 40, 'volume': 0.45, 'delay': 1.7, 'release': 0.9}
        ]},
        'fluctuate': {'layers': [
            {
                'source': 'sine', 'frequency': 110, 'volume': 0.2, 'attack': 0.2, 'hold': 2, 'release': 0.6, 'sustain': true,
                'wobble': {'target': 'pitch', 'rate': 7, 'depth': 0.08}
            },
            {
                'source': 'sawtooth', 'frequency': 55, 'filter': {'type': 'bandpass', 'frequency': 500, 'resonance': 5}, 'volume': 0.15,
                'attack': 0.2, 'hold': 2, 'release': 0.6, 'sustain': true, 'wobble': {'target': 'filter', 'rate': 3.3, 'depth': 0.6}
            },
            {
                'source': 'noise', 'filter': {'type': 'highpass', 'frequency': 3000}, 'volume': 0.2, 'release': 0.02, 'sustain': true,
                'repeat': {'count': 20, 'interval': 0.11, 'jitter': 1, 'vary': 0.8}
            }
        ]},
        'ringSpin': {'layers': [
            {
                'source': 'sawtooth', 'frequency': 55, 'frequencyEnd': 880,
                'filter': {'type': 'lowpass', 'frequency': 300, 'frequencyEnd': 4000},
                'volume': 0.08, 'attack': 0.5, 'hold': 2.5, 'release': 1
            },
            {
                'source': 'sine', 'frequency': 110, 'frequencyEnd': 1760, 'volume': 0.06, 'attack': 0.5, 'hold': 2.5, 'release': 1,
                'wobble': {'target': 'volume', 'rate': 9, 'depth': 0.4}
            }
        ]},
        'thruster': {'layers': [
            {
                'source': 'noise', 'filter': {'type': 'bandpass', 'frequency': 1600, 'resonance': 0.8}, 'volume': 0.35, 'attack': 0.01,
                'hold': 0.15, 'release': 0.2
            },
            {'source': 'noise', 'filter': {'type': 'lowpass', 'frequency': 300}, 'volume': 0.25, 'hold': 0.1, 'release': 0.15}
        ]},
        'dock': {'layers': [
            {'source': 'noise', 'filter': {'type': 'lowpass', 'frequency': 1200}, 'volume': 0.5, 'release': 0.08},
            {'source': 'sine', 'frequency': 187, 'volume': 0.45, 'release': 0.7},
            {'source': 'sine', 'frequency': 513, 'volume': 0.3, 'release': 0.45},
            {'source': 'sine', 'frequency': 1093, 'volume': 0.18, 'release': 0.3},
            {
                'source': 'square', 'frequency': 900, 'filter': {'type': 'bandpass', 'frequency': 1800}, 'volume': 0.15, 'delay': 0.35,
                'release': 0.03, 'repeat': {'count': 4, 'interval': 0.07, 'vary': 0.2}
            },
            {
                'source': 'noise', 'filter': {'type': 'highpass', 'frequency': 3500}, 'volume': 0.12, 'delay': 0.7, 'attack': 0.05,
                'hold': 0.3, 'release': 0.5
            }
        ]}
    },
    'scenes': [
        {
            'name': 'title',
            'title': 'Title',
            'chapterCard': false,
            'shots': [
                {
                    'duration': 16, 'framing': 'establishing', 'set': 'earthClose', 'lighting': 'sunrise', 'fadeIn': 2,
                    'camera': {
                        'move': 'dolly', 'eye': [-44, 2, 30], 'eyeEnd': [-32, 8, 20], 'target': [12, -10, 0], 'targetEnd': [12, -3, 0]
                    }
                }
            ],
            'titles': [
                {'at': 2.5, 'duration': 12, 'style': 'main', 'text': 'Spaceship Higgs-Boson'},
                {'at': 2.5, 'duration': 12, 'style': 'subtitle', 'text': `The Voyage of the ${shipName}`},
                {'at': 2.5, 'duration': 12, 'style': 'credit', 'text': 'A theoretical mission to α Centauri'}
            ],
            'dialogue': [
                {'at': 3, 'duration': 5, 'speaker': 'Narrator', 'text': 'Every human who has ever lived has lived under one sun.'},
                {'at': 9, 'duration': 5.5, 'speaker': 'Narrator', 'text': 'This is the story of the ship that changed that.'}
            ],
            'music': [{'at': 0, 'cue': 'title'}]
        },
        {
            'name': 'construction',
            'title': 'Construction',
            'shots': [
                {
                    'duration': 8, 'framing': 'medium', 'set': 'earthClose', 'lighting': 'day', 'fadeIn': 0.5,
                    'camera': {'move': 'dolly', 'eye': [6, 7, 24], 'eyeEnd': [3, 5, 19], 'target': [-1, -1, 0], 'targetEnd': [1, 0, 0]}
                },
                {
                    'duration': 9, 'framing': 'closeUp', 'set': 'earthClose', 'lighting': 'day', 'fadeIn': 0.5,
                    'camera': {
                        'move': 'dolly', 'eye': [6, 3.5, 8.5], 'eyeEnd': [5, 4, 7.5], 'target': [1.4, 0.5, 0], 'targetEnd': [1.4, 1, 0]
                    }
                },
                {'duration': 6, 'framing': 'establishing', 'set': 'earthWide', 'fadeIn': 0.5, 'camera': earthWideCamera(198, 252)},
                {
                    'duration': 8, 'framing': 'medium', 'set': 'earthClose', 'lighting': 'day', 'fadeIn': 0.5,
                    'camera': {
                        'move': 'dolly', 'eye': [-15, 4, 12], 'eyeEnd': [-12.5, 3, 10], 'target': [-3, 0, 0], 'targetEnd': [-2.5, 0, 0]
                    }
                },
                {
                    'duration': 7, 'framing': 'wide', 'set': 'earthClose', 'lighting': 'sunrise', 'fadeIn': 0.5,
                    'camera': {'move': 'dolly', 'eye': [-22, 3, 14], 'eyeEnd': [-18, 4.5, 11], 'target': [3, -1, 0], 'targetEnd': [3, 0, 0]}
                }
            ],
            'cast': [
                {'name': 'ship', 'set': 'earthClose', 'blocking': shipOnMark, 'beats': constructionBeats},
                {
                    'name': 'ship', 'set': 'earthWide', 'blocking': shipInEarthOrbit, 'scale': 0.1, 'label': shipEnlarged,
                    'beats': constructionBeats
                }
            ],
            'dialogue': [
                {'at': 0.5, 'duration': 4, 'speaker': 'Narrator', 'text': "Humanity's first starship takes shape in Earth orbit."},
                {'at': 4.8, 'duration': 2.5, 'speaker': 'Tug', 'text': 'Spine is in position.'},
                {'at': 8.4, 'duration': 2.5, 'speaker': 'Engineer', 'text': 'Command module, hard dock.'},
                {
                    'at': 11.2, 'duration': 4.5, 'speaker': 'Narrator',
                    'text': 'Then the Higgs factory - a particle collider wrapped around the ship.'
                },
                {'at': 16.4, 'duration': 3, 'speaker': 'Engineer', 'text': 'Ring locked in. Spinning up the magnets.'},
                {'at': 19.6, 'duration': 2.5, 'speaker': 'Tug', 'text': 'Radiators, ten meters... contact.'},
                {'at': 23, 'duration': 4.5, 'speaker': 'Narrator', 'text': 'Then the decay chamber, and the nozzle.'},
                {'at': 29, 'duration': 3, 'speaker': 'Engineer', 'text': 'Nozzle mated. All modules secured.'},
                {'at': 31.6, 'duration': 1.4, 'speaker': 'Commander', 'text': 'Bring her to life.'},
                {
                    'at': 34.5, 'duration': 3.5, 'speaker': 'Commander', 'emotion': 'soft',
                    'text': "She's beautiful. Ready for the final poll."
                }
            ],
            'sounds': constructionSounds,
            'music': [{'at': 0, 'cue': 'construction'}]
        },
        {
            'name': 'countdown',
            'title': 'Countdown',
            'shots': [
                {
                    'duration': 7, 'framing': 'medium', 'set': 'earthClose', 'lighting': 'day', 'fadeIn': 0.5,
                    'camera': {
                        'move': 'dolly', 'eye': [28, -3, 24], 'eyeEnd': [18, -1, 17], 'target': [-2, -3, 0], 'targetEnd': [-1, -2, 0]
                    }
                },
                {
                    'duration': 5, 'framing': 'closeUp', 'set': 'earthClose', 'lighting': 'day',
                    'camera': {
                        'move': 'dolly', 'eye': [6, 4.5, 7], 'eyeEnd': [5, 4, 6], 'target': [1.4, 1.5, 0], 'targetEnd': [1.4, 1.2, 0]
                    }
                },
                {
                    'duration': 5, 'framing': 'wide', 'set': 'earthClose', 'lighting': 'day', 'fadeIn': 0.5,
                    'camera': {'move': 'dolly', 'eye': [-38, 7, 9], 'eyeEnd': [-30, 5, 7], 'target': [7, -1, 0], 'targetEnd': [6, -1, 0]}
                },
                {
                    'duration': 5, 'framing': 'insert', 'set': 'earthClose', 'lighting': 'day',
                    'camera': {
                        'move': 'dolly', 'eye': [-12, 2, 5], 'eyeEnd': [-10.5, 1.5, 4.2], 'target': [-5.5, 0, 0], 'targetEnd': [-5.5, 0, 0]
                    }
                }
            ],
            'cast': [
                {'name': 'ship', 'blocking': shipOnMark, 'beats': [{'at': 7.5, 'name': 'bubble'}]}
            ],
            'dialogue': [
                {'at': 0, 'duration': 2.5, 'speaker': 'Flight', 'text': 'Final poll for ignition.'},
                {'at': 2.5, 'duration': 2.5, 'speaker': 'Collider', 'text': 'Ring at full luminosity. Go.'},
                {'at': 5, 'duration': 2.5, 'speaker': 'FIDO', 'text': 'Trajectory locked. Go.'},
                {'at': 7.5, 'duration': 2.5, 'speaker': 'Field', 'text': 'Bubble forming...'},
                {'at': 10, 'duration': 2, 'speaker': 'Field', 'text': 'Bubble stable. Go.'},
                {'at': 12, 'duration': 1.5, 'speaker': 'Surgeon', 'text': 'Crew is go.'},
                {'at': 13.5, 'duration': 2, 'speaker': 'Commander', 'text': 'Scalar Dawn is go.'},
                {'at': 15.5, 'duration': 1.5, 'speaker': 'Flight', 'text': 'Go for ignition.'},
                {'at': 17, 'duration': 1, 'speaker': 'Launch', 'text': 'T-minus 5...'},
                {'at': 18, 'duration': 1, 'speaker': 'Launch', 'text': '4...'},
                {'at': 19, 'duration': 1, 'speaker': 'Launch', 'text': '3...'},
                {'at': 20, 'duration': 1, 'speaker': 'Launch', 'text': '2...'},
                {'at': 21, 'duration': 1, 'speaker': 'Launch', 'text': '1...'}
            ],
            'sounds': [
                {'at': 0, 'sound': 'quindar'},
                {'at': 2.5, 'sound': 'ringSpin', 'volume': 0.6},
                {'at': 7.5, 'sound': 'bubble'},
                {'at': 9.5, 'sound': 'field', 'duration': 12.5, 'volume': 0.6},
                {'at': 17, 'sound': 'blip'}, {'at': 18, 'sound': 'blip'}, {'at': 19, 'sound': 'blip'}, {'at': 20, 'sound': 'blip'},
                {'at': 21, 'sound': 'blip'}
            ],
            'music': [{'at': 0, 'cue': 'countdown'}]
        },
        {
            'name': 'outbound',
            'title': 'Outbound',
            'shots': voyageShots(voyageDeparture, 30, [voyageBraking(14)]),
            'cast': [
                {
                    'name': 'ship', 'blocking': shipOnMark, 'beats': [
                        {'at': 0, 'name': 'ignite'}, {'at': voyageCutoff, 'name': 'cutoff'}, {'at': voyageFlip, 'name': 'turnover'},
                        {'at': 23, 'name': 'fluctuate'}, {'at': voyageRelight.outbound, 'name': 'reignite'}
                    ]
                }
            ],
            'dialogue': [
                {'at': 0, 'duration': 3.5, 'speaker': 'Launch', 'emotion': 'exclaim', 'text': 'Ignition! Scalar Dawn is underway.'},
                {'at': 4, 'duration': 4, 'speaker': 'CAPCOM', 'text': 'Bubble stable. Mass at 0.1 percent.'},
                {'at': 8.5, 'duration': 4, 'speaker': 'FIDO', 'text': 'Velocity {velocity} c and climbing.'},
                {'at': 13, 'duration': 3.5, 'speaker': 'Surgeon', 'text': 'Crew time runs {gamma} times slower.'},
                {'at': 16.5, 'duration': 1.5, 'speaker': 'Flight', 'text': 'Stand by for cut off.'},
                {'at': 18, 'duration': 2, 'speaker': 'Pilot', 'text': 'Main drive cut off.'},
                {'at': 20, 'duration': 2, 'speaker': 'Commander', 'text': 'Begin the flip.'},
                {'at': 23, 'duration': 3, 'speaker': 'Field', 'emotion': 'fearful', 'text': 'Field fluctuating! Bubble at ninety percent!'},
                {'at': 26, 'duration': 1, 'speaker': 'Commander', 'emotion': 'soft', 'text': 'Steady...'},
                {'at': 26.8, 'duration': 1.4, 'speaker': 'Field', 'text': 'Field holding.'},
                {'at': 28.2, 'duration': 1.5, 'speaker': 'Pilot', 'emotion': 'exclaim', 'text': 'Reignition!'},
                {'at': 30, 'duration': 3, 'speaker': 'Flight', 'text': 'Turnover complete. Braking.'},
                {'at': 33.5, 'duration': 5, 'speaker': 'CAPCOM', 'text': 'Signal delay now {delay} years.'},
                {'at': 39.5, 'duration': 4, 'speaker': 'FIDO', 'text': 'Final approach to Alpha Centauri.'}
            ],
            'sounds': [
                ...voyageSounds(voyageRelight.outbound, 44),
                {'at': 23, 'sound': 'fluctuate', 'duration': fluctuateSeconds},
                {'at': 23.2, 'sound': 'alarm', 'duration': 3, 'volume': 0.5},
                {'at': 24.5, 'sound': 'creak', 'volume': 0.7}
            ],
            'music': [{'at': 0, 'cue': 'outbound'}]
        },
        {
            'name': 'arrival',
            'title': 'Arrival',
            'shots': [
                {
                    'duration': 14, 'framing': 'establishing', 'set': 'alphaApproach', 'fadeIn': 0.5,
                    'camera': {
                        'move': 'dolly', 'eye': [-6, 3, -26], 'eyeEnd': [-3, 2.5, -23], 'target': [0, 8, 20], 'targetEnd': [-1, 8, 20]
                    }
                },
                {
                    'duration': 14, 'framing': 'closeUp', 'set': 'alphaApproach', 'fadeIn': 0.5,
                    'camera': {
                        'move': 'dolly', 'lens': 1.6, 'eye': [-36, 10, -18], 'eyeEnd': [-32, 9, -16], 'target': [40, 3, -13],
                        'targetEnd': [40, 1, -11]
                    }
                },
                {
                    'duration': 12, 'framing': 'wide', 'set': 'alphaApproach', 'fadeIn': 0.5,
                    'camera': {
                        'move': 'dolly', 'eye': [-16, 9, -14], 'eyeEnd': [-12, 7, -12], 'target': [30, -6, 20], 'targetEnd': [30, -8, 24]
                    }
                }
            ],
            'cast': [{'name': 'ship', 'blocking': shipBraking, 'beats': approachBeats(16)}],
            'dialogue': [
                {'at': 0.8, 'duration': 3, 'speaker': 'Pilot', 'text': 'Shutdown in three... two... one.'},
                {'at': 4.5, 'duration': 2.5, 'speaker': 'Pilot', 'text': 'Main drive off. The bubble is down.'},
                {'at': 8, 'duration': 3.5, 'speaker': 'Science', 'emotion': 'soft', 'text': 'Alpha Centauri A, and B. We made it.'},
                {'at': 16, 'duration': 3, 'speaker': 'Commander', 'text': "Bring her about. Let's see where we're going."},
                {
                    'at': 22.5, 'duration': 3.5, 'speaker': 'Science', 'emotion': 'soft',
                    'text': "There's the gas giant - Alpha Centauri Ab."
                },
                {'at': 32.5, 'duration': 2.5, 'speaker': 'Pilot', 'emotion': 'soft', 'text': 'Look at those rings...'},
                {'at': 36, 'duration': 3, 'speaker': 'Commander', 'text': 'Prepare for orbit insertion.'}
            ],
            'sounds': approachSounds(16),
            'music': [{'at': 0, 'cue': 'arrival'}]
        },
        {
            'name': 'alpha',
            'title': 'α Centauri',
            'shots': [
                {
                    'duration': 8, 'framing': 'establishing', 'set': 'alphaWide', 'fadeIn': 0.5,
                    'camera': {'move': 'dolly', 'eye': [70, 34, 100], 'eyeEnd': [30, 38, 112], 'target': [0, 0, 0], 'targetEnd': [8, 0, 0]}
                },
                {
                    'duration': 8, 'framing': 'overTheShoulder', 'set': 'alphaClose', 'fadeIn': 0.5,
                    'camera': {
                        'move': 'dolly', 'eye': [26, 10, 30], 'eyeEnd': [17, 7, 23], 'target': [-5, -4, -9], 'targetEnd': [-4, -3, -8]
                    }
                }
            ],
            'cast': alphaCast,
            'dialogue': [
                {
                    'at': 0, 'duration': 5, 'speaker': 'CAPCOM',
                    'text': 'Arrived at Alpha Centauri - {earthLeg} years for us, {shipLeg} for them.'
                },
                {'at': 5.2, 'duration': 2.8, 'speaker': 'Commander', 'text': 'In orbit. Two suns in the sky.'},
                {
                    'at': 8.5, 'duration': 4, 'speaker': 'Pilot', 'emotion': 'soft',
                    'text': 'Look at that storm. It could swallow the Earth.'
                }
            ],
            'sounds': [{'at': 0, 'sound': 'quindar'}],
            'music': [{'at': 0, 'cue': 'alpha'}]
        },
        {
            'name': 'survey',
            'title': 'The Survey',
            'shots': [
                {
                    'duration': 10, 'framing': 'wide', 'set': 'alphaWide', 'lighting': 'month2', 'fadeIn': 1, 'fadeOut': 0.8,
                    'camera': {
                        'move': 'dolly', 'eye': vecAdd(vecScale(surveyMoon, 1.13), vecAdd(vecScale(surveyMoonSide, 7), [0, 3, 0])),
                        'eyeEnd': vecAdd(vecScale(surveyMoon, 1.11), vecAdd(vecScale(surveyMoonSide, 5), [0, 2.5, 0])),
                        'target': vecScale(surveyMoon, 0.55), 'targetEnd': vecScale(surveyMoon, 0.5)
                    }
                },
                {
                    'duration': 10, 'framing': 'closeUp', 'set': 'alphaClose', 'lighting': 'month4', 'fadeIn': 1, 'fadeOut': 0.8,
                    'camera': {'move': 'dolly', 'eye': [9, 3, 9], 'eyeEnd': [7.5, 2.5, 8], 'target': [0, 0, 0], 'targetEnd': [-1, -0.5, -1]}
                },
                {
                    'duration': 10, 'framing': 'medium', 'set': 'alphaClose', 'lighting': 'month5', 'fadeIn': 1, 'fadeOut': 0.8,
                    'camera': {
                        'move': 'dolly', 'eye': [4, -2.5, 14], 'eyeEnd': [3, -2, 12], 'target': [-3, 5, -16], 'targetEnd': [-3, 5.5, -16]
                    }
                },
                {
                    'duration': 10, 'framing': 'wide', 'set': 'alphaWide', 'lighting': 'month6', 'fadeIn': 1,
                    'camera': {'move': 'dolly', 'eye': [104, 5, -66], 'eyeEnd': [84, 4, -92], 'target': [0, 6, 0], 'targetEnd': [0, 4, 0]}
                }
            ],
            'cast': alphaCast,
            'titles': ['Month 2', 'Month 4', 'Month 5', 'Month 6'].map(
                (text, ixMonth) => ({'at': 10 * ixMonth + 0.8, 'duration': 4.2, 'style': 'time', text})
            ),
            'dialogue': [
                {'at': 2.5, 'duration': 4, 'speaker': 'Science', 'text': 'Month two. Probes are down on three moons.'},
                {'at': 12.5, 'duration': 4, 'speaker': 'Science', 'text': 'Month four. The first spectra are headed home.'},
                {'at': 23, 'duration': 3, 'speaker': 'Pilot', 'emotion': 'soft', 'text': 'Two shadows on everything.'},
                {'at': 32.5, 'duration': 4.5, 'speaker': 'Commander', 'text': 'Survey complete. Coming home.'}
            ],
            'music': [{'at': 0, 'cue': 'survey'}]
        },
        {
            'name': 'homeward',
            'title': 'Homeward',
            'shots': voyageShots({...voyageDeparture, 'fadeIn': 0.5}, 31, [
                {
                    'duration': 10, 'framing': 'insert', 'set': 'voyage',
                    'camera': {
                        'move': 'dolly', 'eye': [8.5, 2.5, 10.5], 'eyeEnd': [8, 2, 9], 'target': [5, 0, 0], 'targetEnd': [5.5, 0, 0]
                    }
                },
                voyageBraking(11)
            ]),
            'cast': [
                {
                    'name': 'ship', 'blocking': shipOnMark, 'beats': [
                        {'at': 0, 'name': 'ignite'}, {'at': voyageCutoff, 'name': 'cutoff'}, {'at': voyageFlip, 'name': 'turnover'},
                        ...voyageMisfires.map((at) => ({at, 'name': 'misfire'})), {'at': voyageRelight.homeward, 'name': 'reignite'}
                    ]
                }
            ],
            'dialogue': [
                {'at': 0, 'duration': 3.5, 'speaker': 'Commander', 'text': 'Ignition. We are coming home.'},
                {'at': 4, 'duration': 4, 'speaker': 'FIDO', 'text': 'The Sun is dead ahead.'},
                {'at': 8.5, 'duration': 4.5, 'speaker': 'Surgeon', 'text': 'Crew healthy after {crewYears} years.'},
                {'at': 13.5, 'duration': 2.5, 'speaker': 'Pilot', 'text': 'Approaching midpoint.'},
                {'at': 16.5, 'duration': 1.5, 'speaker': 'Flight', 'text': 'Turnover for home.'},
                {'at': 18, 'duration': 2, 'speaker': 'Pilot', 'text': 'Main drive cut off.'},
                {'at': 20, 'duration': 2, 'speaker': 'Commander', 'text': 'Flip her around.'},
                {'at': 24, 'duration': 3, 'speaker': 'FIDO', 'text': 'Flip complete in three... two... one.'},
                {'at': 27.2, 'duration': 1, 'speaker': 'Pilot', 'text': 'Reignition.'},
                {
                    'at': 28.5, 'duration': 2.5, 'speaker': 'Collider', 'emotion': 'fearful',
                    'text': 'No ignition! Ring luminosity dropping!'
                },
                {'at': 31.2, 'duration': 1.2, 'speaker': 'Commander', 'emotion': 'shouting', 'text': 'Cycle the ring!'},
                {'at': 33.4, 'duration': 2.6, 'speaker': 'FIDO', 'text': 'Every second we coast, we overshoot home.'},
                {'at': 35.6, 'duration': 1.4, 'speaker': 'Pilot', 'text': 'Second relight.'},
                {'at': 37.4, 'duration': 1.2, 'speaker': 'Collider', 'emotion': 'fearful', 'text': 'Still nothing!'},
                {'at': 38.8, 'duration': 1.2, 'speaker': 'Commander', 'emotion': 'soft', 'text': 'Come on...'},
                {'at': 40.2, 'duration': 1.2, 'speaker': 'Pilot', 'emotion': 'exclaim', 'text': 'Ignition!'},
                {'at': 42, 'duration': 2.5, 'speaker': 'Flight', 'text': 'Braking for home.'},
                {'at': 45, 'duration': 3, 'speaker': 'CAPCOM', 'emotion': 'happy', 'text': 'Earth says welcome back.'},
                {'at': 48.5, 'duration': 3.5, 'speaker': 'FIDO', 'text': 'Final approach to Earth.'}
            ],
            'sounds': [
                ...voyageSounds(voyageRelight.homeward, 52),
                ...voyageMisfires.map((at) => ({at, 'sound': 'misfire'})),
                {'at': 28.6, 'sound': 'alarm', 'duration': 3.2, 'volume': 0.5},
                {'at': 32.2, 'sound': 'ringSpin', 'volume': 0.6},
                {'at': 37.5, 'sound': 'alarm', 'duration': 2.4, 'volume': 0.5}
            ],
            'music': [{'at': 0, 'cue': 'homeward'}]
        },
        {
            'name': 'earthrise',
            'title': 'Earthrise',
            'shots': [
                {
                    'duration': 16, 'framing': 'establishing', 'set': 'earthApproach', 'fadeIn': 0.5,
                    'camera': {
                        'move': 'dolly', 'eye': [-26, 7, -12], 'eyeEnd': [-21, 5, -10], 'target': [30, 0, 6], 'targetEnd': [30, 0, 4]
                    }
                },
                {
                    'duration': 12, 'framing': 'closeUp', 'set': 'earthApproach', 'fadeIn': 0.5,
                    'camera': {
                        'move': 'dolly', 'lens': 3.5, 'eye': [13, 2.5, -3], 'eyeEnd': [14, 2.5, -3], 'target': [60, 0.5, -4],
                        'targetEnd': [60, -0.5, -4.5]
                    }
                },
                {
                    'duration': 14, 'framing': 'wide', 'set': 'earthApproach', 'fadeIn': 0.5,
                    'camera': {
                        'move': 'dolly', 'lens': 2, 'eye': [-24, 8, -6], 'eyeEnd': [-21, 7, -5], 'target': [40, -4, 2],
                        'targetEnd': [40, -5, 2]
                    }
                },
                {
                    'duration': 14, 'framing': 'establishing', 'set': 'earthApproach', 'fadeIn': 0.5,
                    'camera': {
                        'move': 'dolly', 'ease': 'easeIn', 'lens': 1.2, 'eye': [-30, 9, 7], 'eyeEnd': [-24, 7, 5],
                        'target': [40, -4, -2], 'targetEnd': [40, -34, -2]
                    }
                }
            ],
            'cast': [{'name': 'ship', 'blocking': shipBraking, 'beats': approachBeats(11)}],
            'dialogue': [
                {'at': 0.5, 'duration': 3.5, 'speaker': 'FIDO', 'text': 'Scalar Dawn, you are crossing the orbit of Mars.'},
                {'at': 4.5, 'duration': 2, 'speaker': 'Pilot', 'text': 'Main drive shutdown.'},
                {'at': 7, 'duration': 2.5, 'speaker': 'Field', 'text': 'Bubble down. Full mass.'},
                {'at': 10, 'duration': 3, 'speaker': 'Commander', 'emotion': 'soft', 'text': "Bring her about. Let's see home."},
                {'at': 19, 'duration': 2, 'speaker': 'Pilot', 'emotion': 'soft', 'text': 'There she is.'},
                {'at': 22, 'duration': 2.5, 'speaker': 'Science', 'text': 'And the Moon, right beside her.'},
                {'at': 25, 'duration': 3, 'speaker': 'CAPCOM', 'text': "You're going behind the Moon. See you on the other side."},
                {'at': 36.5, 'duration': 2, 'speaker': 'Pilot', 'emotion': 'soft', 'text': 'Earthrise.'},
                {'at': 39, 'duration': 2.5, 'speaker': 'CAPCOM', 'emotion': 'happy', 'text': 'Scalar Dawn, we have you again.'},
                {'at': 46, 'duration': 2, 'speaker': 'Commander', 'emotion': 'soft', 'text': 'Take us home.'}
            ],
            'sounds': [
                ...approachSounds(11),
                {'at': 24.8, 'sound': 'quindar'},
                {'at': 28, 'sound': 'static', 'duration': 0.6, 'volume': 0.4},
                {'at': 38.6, 'sound': 'static', 'duration': 0.4, 'volume': 0.4},
                {'at': 38.8, 'sound': 'quindar'}
            ],
            'music': [{'at': 0, 'cue': 'earthrise'}]
        },
        {
            'name': 'home',
            'title': 'Home',
            'shots': [
                {'duration': 8, 'framing': 'establishing', 'set': 'earthWide', 'fadeIn': 0.5, 'camera': earthWideCamera(1.7, 46)},
                {
                    'duration': 8, 'framing': 'medium', 'set': 'earthClose', 'lighting': 'day', 'fadeIn': 0.5,
                    'camera': {'move': 'dolly', 'eye': [14, 4, 16], 'eyeEnd': [10, 3, 12.5], 'target': [0, 0, 0], 'targetEnd': [-1, 0, 0]}
                },
                {
                    'duration': 8, 'framing': 'wide', 'set': 'earthClose', 'lighting': 'sunrise', 'fadeIn': 0.5, 'fadeOut': 1.5,
                    'camera': {'move': 'dolly', 'eye': [-36, 4, 20], 'eyeEnd': [-30, 7, 16], 'target': [7, -3, 0], 'targetEnd': [7, -1, 0]}
                }
            ],
            'cast': [
                {'name': 'ship', 'set': 'earthWide', 'blocking': shipInEarthOrbit, 'scale': 0.1, 'label': shipEnlarged},
                {'name': 'ship', 'set': 'earthClose', 'blocking': shipOnMark}
            ],
            'dialogue': [
                {
                    'at': 0, 'duration': 6, 'speaker': 'CAPCOM', 'emotion': 'happy',
                    'text': 'Welcome home - {roundEarth} years for us, {roundCrew} for you.'
                },
                {'at': 6.5, 'duration': 2.5, 'speaker': 'Commander', 'emotion': 'happy', 'text': "It's good to be home."},
                {'at': 10, 'duration': 5, 'speaker': 'Narrator', 'text': 'The first voyage to another star is complete.'},
                {'at': 16, 'duration': 4, 'speaker': 'Narrator', 'text': 'For all of human history, we lived under one sun.'},
                {'at': 20.5, 'duration': 3, 'speaker': 'Narrator', 'text': 'Now, a few of us have seen two.'}
            ],
            'sounds': [{'at': 0, 'sound': 'quindar'}],
            'music': [{'at': 0, 'cue': 'home'}]
        },
        {
            'name': 'end',
            'title': 'The End',
            'chapterCard': false,
            'shots': [
                {
                    'duration': 32, 'framing': 'wide', 'set': 'end',
                    'camera': {'move': 'orbit', 'ease': 'linear', 'radius': 10, 'height': -3, 'angle': 4, 'angleEnd': -24}
                }
            ],
            'titles': [
                {'at': 0.5, 'duration': 23.5, 'style': 'roll', 'text': '{credits}'},
                {'at': 24, 'duration': 8, 'style': 'main', 'text': 'Spaceship Higgs-Boson', 'hold': true},
                {'at': 24, 'duration': 8, 'style': 'subtitle', 'text': 'The End', 'hold': true},
                {'at': 24, 'duration': 8, 'style': 'credit', 'text': `The voyage of the ${shipName} - a theoretical mission`, 'hold': true}
            ],
            'music': [{'at': 0, 'cue': 'end'}]
        }
    ]
};


/**
 * The film's reel - the validated film model and its timeline
 *
 * @type {module:lib/cinema~Reel}
 */
export const reel = cinemaReel(filmModel);


/**
 * The names of the film's sets
 *
 * @type {Object}
 */
export const filmSetNames = {
    'earthClose': 'Earth orbit, close',
    'earthWide': 'Earth orbit, wide',
    'voyage': 'Interstellar space',
    'alphaApproach': 'Approaching α Centauri Ab',
    'alphaClose': 'α Centauri Ab, close',
    'alphaWide': 'α Centauri Ab, wide',
    'earthApproach': 'Approaching Earth',
    'end': 'The stars'
};


/**
 * The film's speaking roles (the film model's "voices" casts their voice actors)
 *
 * @type {Object}
 */
export const filmVoices = {
    'Narrator': 'The narrator',
    'Engineer': 'Construction engineer, Earth orbit',
    'Tug': 'Tug pilot, Earth orbit',
    'Commander': `Mission commander, ${shipName}`,
    'Flight': 'Flight director, Mission Control',
    'Collider': 'Higgs factory ring controller, Mission Control',
    'Field': 'Field modulator officer, Mission Control',
    'FIDO': 'Flight dynamics officer, Mission Control',
    'Launch': 'Launch control, Mission Control',
    'CAPCOM': 'Capsule communicator, Mission Control',
    'Surgeon': 'Flight surgeon, Mission Control',
    'Pilot': `Pilot, ${shipName}`,
    'Science': `Science officer, ${shipName}`
};


/**
 * The ship's portrait scene - a three-quarter view with the drive running
 *
 * @returns {module:lib/scene~Scene}
 */
export function shipPortraitScene() {
    return viewerScene({'yaw': viewerYaw, 'pitch': viewerPitch, 'zoom': 1.2, 'spin': 0, 'time': 1, 'drive': true, 'labels': false}, 1);
}


/**
 * The film's billing - its actors' screen names, roles, and portrait scene functions
 *
 * @type {Object}
 */
export const filmBilling = {
    'ship': {'name': shipName, 'role': "As herself - humanity's first starship", 'portraitFn': shipPortraitScene}
};


/**
 * A voice actor's name - PicoVox's "male" and "female" voices are John and Mary, and a speaker without a voice actor
 * has the default voice, John's
 *
 * @param {?string} actor - The voice actor, or null for the default voice
 * @returns {string}
 */
export function voiceActorName(actor) {
    const voice = actor ?? 'male';
    if (voice === 'male') {
        return 'John';
    } else if (voice === 'female') {
        return 'Mary';
    }
    return voice[0].toUpperCase() + voice.slice(1);
}


/**
 * The film's end credits - the end titles' roll: its cast and its voices, in order of appearance, its score (each
 * scene's music cue), and the tools that made it
 *
 * @returns {string}
 */
export function filmCredits() {
    const cast = cinemaCast(reel);
    return [
        'Starring',
        ...cast.actors.map((actor) => `${filmBilling[actor.name].role} | ${filmBilling[actor.name].name}`),
        '',
        'Voices',
        ...cast.voices.map((voice) => `${voice.speaker} | ${voiceActorName(voice.actor)}`),
        '',
        'Music',
        ...cinemaMusic(reel, -1, reel.duration).map(
            (music) => `${reel.film.scenes[cinemaSceneIndex(reel, music.time)].title} | ${score[music.cue].title}`
        ),
        '',
        'Made with',
        'Voices | PicoVox',
        'Score | picosong',
        'Pictures | WebGL',
        '',
        '',
        reel.film.title
    ].join('\n');
}


// The film's end credits
const credits = filmCredits();


/**
 * Format a film time as minutes and seconds (e.g. "2:05")
 *
 * @param {number} seconds - The time, in seconds
 * @returns {string}
 */
export function filmTime(seconds) {
    const wholeSeconds = Math.floor(seconds);
    return `${Math.floor(wholeSeconds / 60)}:${String(wholeSeconds % 60).padStart(2, '0')}`;
}


/**
 * The film's variables - the values of the titles' and the dialogue's "{name}" placeholders (the end credits, and the
 * mission's numbers)
 *
 * @param {module:lib/cinema~Frame} frame - The frame
 * @returns {Object}
 */
export function filmVariables(frame) {
    const profile = mission(accelG);
    const trip = roundTrip();
    const variables = {
        credits,
        'earthLeg': profile.tTotal.toFixed(1),
        'shipLeg': profile.tauTotal.toFixed(1),
        'roundEarth': trip.earthYears.toFixed(1),
        'roundCrew': trip.crewYears.toFixed(1)
    };
    if (frame.scene === 'outbound' || frame.scene === 'homeward') {
        const state = filmVoyageState(frame);
        Object.assign(variables, {
            'velocity': state.beta.toFixed(2),
            'gamma': state.gamma.toFixed(2),
            'delay': state.x.toFixed(1),
            'crewYears': (profile.tauTotal + surveyMonths / 12 + state.tau).toFixed(1)
        });
    }
    return variables;
}


/**
 * The mission state of a voyage scene's frame - the voyage's ship time scales to the scene's burns: its first half to
 * the burn before the drive's cutoff, and its second half to the burn after its relight. Between them, the ship coasts
 * at its top speed.
 *
 * @param {module:lib/cinema~Frame} frame - The frame
 * @returns {Object} The mission state - see [missionState]{@link module:lib/physics.missionState}
 */
export function filmVoyageState(frame) {
    const profile = mission(accelG);
    const {sceneTime, sceneDuration} = frame;
    const relight = voyageRelight[frame.scene];
    const fraction = sceneTime < relight
        ? 0.5 * Math.min(1, sceneTime / voyageCutoff)
        : 0.5 + 0.5 * (sceneTime - relight) / (sceneDuration - relight);
    return missionState(profile, profile.tauTotal * fraction);
}


/**
 * The 3D scene of a film frame - its set and its cast, through the frame's camera
 *
 * @param {module:lib/cinema~Frame} frame - The frame
 * @param {number} level - The detail level
 * @returns {module:lib/scene~Scene}
 */
export function filmScene(frame, level) {
    const quality = qualityLevels[level];
    const levelMeshes = meshes(level);
    const {set} = frame;
    let scene;
    if (set === 'earthClose') {
        scene = filmEarthClose(frame, quality, levelMeshes);
    } else if (set === 'earthWide') {
        scene = filmEarthWide(frame, quality, levelMeshes);
    } else if (set === 'voyage') {
        scene = filmVoyage(frame, quality, levelMeshes);
    } else if (set === 'alphaClose' || set === 'alphaWide') {
        scene = filmAlpha(frame, quality, levelMeshes);
    } else if (set in approachSets) {
        scene = filmApproach(frame, quality, levelMeshes);
    } else {
        scene = sceneNew(frame.camera, [0, 0, -1]);
        sceneAddStarfield(scene, quality, 0);
    }

    // The cast
    const ship = frame.actors.ship ?? null;
    if (ship !== null) {
        filmShip(scene, frame, ship, quality, levelMeshes);
    }
    return scene;
}


//
// Sets
//


// The sun's core colors - the Sun's, Alpha Centauri A's, and Alpha Centauri B's
const sunCore = [255, 253, 244];
const alphaACore = [255, 246, 220];
const alphaBCore = [255, 214, 168];


// The Earth close-up set - the curve of the Earth below, the atmosphere glowing along the horizon, under a high sun
// or a sun rising over the horizon ahead
function filmEarthClose(frame, quality, levelMeshes) {
    const {eye, target} = frame.camera;
    const sunrise = frame.lighting === 'sunrise';
    let sunDirection;
    if (sunrise) {
        const heading = matApply(matRotY(0.25), vecNormalize([target[0] - eye[0], 0, target[2] - eye[2]]));
        const elevation = -0.5 + 0.035 * frame.shotTime;
        sunDirection = vecAdd(vecScale(heading, Math.cos(elevation)), [0, Math.sin(elevation), 0]);
    } else {
        sunDirection = vecNormalize([0.35, 0.85, 0.4]);
    }
    const scene = sceneNew(frame.camera, sunDirection);
    sceneAddStarfield(scene, quality, 0);
    sceneAddSun(scene, sunDirection, sunrise ? 0.9 : 0.5, 'sunGlow', sunCore, null);

    // The Earth below - its polar axis along z, so the ship flies an equatorial ground track from 0N 0E, eastward over Africa
    // - turning beneath the ship. Only the band of the surface near the ground track is drawn.
    const earthCenter = [0, -(closeEarthRadius + closeAltitude), 0];
    const earthRotation = matMul(matMul(matRotZ(frame.time * 0.02), matRotX(-Math.PI / 2)), matRotY(-90 * deg));
    sceneAddMesh(scene, levelMeshes.earthBand, matScale(earthRotation, closeEarthRadius), earthCenter, surface('earth'));
    if (levelMeshes.cloudBand !== null) {
        sceneAddMesh(
            scene, levelMeshes.cloudBand, matScale(earthRotation, closeEarthRadius * 1.0015), earthCenter, surface('clouds')
        );
    }
    sceneAddHorizon(scene, earthCenter, closeEarthRadius * 1.002, eye, quality.glow);
    return scene;
}


// The Earth wide set - the Earth and the ship's orbit, lit over the camera's left shoulder so the Earth is a sunlit
// globe
function filmEarthWide(frame, quality, levelMeshes) {
    const scene = sceneNew(frame.camera, cameraToWorld(frame.camera, [-0.55, 0.5, -0.65]));
    sceneAddStarfield(scene, quality, 0);
    sceneAddEarth(scene, levelMeshes, [0, 0, 0], frame.time);

    // The orbit path
    const orbitPoints = [];
    for (let segment = 0; segment < 90; segment++) {
        const angle = segment * 4 * deg;
        orbitPoints.push([wideOrbitRadius * Math.cos(angle), 0, -wideOrbitRadius * Math.sin(angle)]);
    }
    sceneAddPath(scene, orbitPoints, {'color': [255, 210, 120, 0.5], 'width': 1, 'dash': [5, 4]});
    return scene;
}


// The voyage set - outbound to Alpha Centauri and homeward to Earth. Earth recedes into the distance (compressed for
// display), and Alpha Centauri A and B are points of light until the ship arrives. Homeward, the Earth stays a point
// of light - it comes into view as the ship arrives (the earthApproach set).
function filmVoyage(frame, quality, levelMeshes) {
    const homeward = frame.scene === 'homeward';
    const state = filmVoyageState(frame);
    const fraction = state.x / alphaCentauriLy;
    const earthFraction = homeward ? 1 - fraction : fraction;
    const alphaFraction = 1 - earthFraction;

    // The sunlight comes from the camera's side; the Sun itself is drawn near the Earth
    const earthSide = homeward ? 1 : -1;
    const scene = sceneNew(frame.camera, homeward ? [-0.7, 0.35, 0.6] : [0.7, 0.35, 0.6]);
    sceneAddStarfield(scene, quality, state.beta);
    sceneAddSun(scene, [earthSide, 0.06, 0.1], 0.15 + 0.85 * (1 - Math.sqrt(earthFraction)), 'sunGlow', sunCore, null);

    // Earth, receding behind or approaching ahead
    const earthX = earthSide * ((homeward ? 3000 : 30) + 4000 * Math.sqrt(earthFraction));
    sceneAddEarth(scene, levelMeshes, [earthX, 0, 0], frame.time);
    sceneAddLabel(scene, [earthX, earthDisplayRadius + 1.5, 0], 'Earth');

    // Alpha Centauri A and B, brightening as the ship nears them
    const alphaScale = 0.08 + 0.5 * (1 - alphaFraction) ** 6;
    sceneAddSun(scene, [-earthSide, 0.01, 0], alphaScale, 'sunGlow', alphaACore, 'α Centauri A & B');
    sceneAddSun(scene, [-earthSide, -0.004, 0.006], alphaScale * 0.7, 'starB', alphaBCore, null);

    // The course
    sceneAddPath(
        scene, [[-400, 0, 0], [-60, 0, 0], [-15, 0, 0], [15, 0, 0], [60, 0, 0], [400, 0, 0]],
        {'color': [255, 210, 120, 0.4], 'width': 1, 'dash': [6, 5], 'open': true}
    );
    return scene;
}


// The Alpha Centauri sets - the gas giant Alpha Centauri Ab and its rings, under two suns, filling the sky on the
// close-up set, and with its moons on the wide set. The lighting setups are the months in orbit.
function filmAlpha(frame, quality, levelMeshes) {
    const months = alphaMonths[frame.lighting] ?? 0;
    const sunTurn = matRotY(months * 30 * deg);
    const sunDirection = matApply(sunTurn, [0.8, 0.3, 0.3]);
    const scene = sceneNew(frame.camera, sunDirection);
    sceneAddStarfield(scene, quality, 0);
    sceneAddSun(scene, sunDirection, 0.8, 'sunGlow', sunCore, 'α Centauri A');
    sceneAddSun(scene, matApply(sunTurn, [0.25, 0.3, 0.92]), 0.4, 'starB', alphaBCore, 'α Centauri B');

    // The planet and its rings - on the close-up set, the planet is tilted toward the camera, so that its equatorial
    // bands and its great storm fill the sky (the storm turns into view behind the ship as the Pilot remarks on it)
    const close = frame.set === 'alphaClose';
    const planetRadius = close ? 2000 : giantRadius;
    const planetCenter = close ? [-500, -1500, -1900] : [0, 0, 0];
    const planetSpin = matRotY(frame.sceneTime * 0.02 + (close ? -2.28 : 0));
    const planetRotation = close ? matMul(matRotX(-1.1), planetSpin) : planetSpin;
    filmAddGiant(scene, levelMeshes, planetRotation, planetRadius, planetCenter);
    if (!close) {
        sceneAddLabel(scene, [0, giantRadius + 1, 0], 'α Centauri Ab');
        for (const moon of giantMoons) {
            sceneAddMesh(scene, levelMeshes.globe, matScale(matRotY(months), moon[1]), giantMoonPosition(moon, months), surface('moon'));
        }
    }
    return scene;
}


// Add the gas giant Alpha Centauri Ab and its rings to a scene
function filmAddGiant(scene, levelMeshes, rotation, radius, center) {
    sceneAddMesh(scene, levelMeshes.globe, matScale(rotation, radius), center, surface('giant'));
    sceneAddMesh(
        scene, levelMeshes.giantRings, matScale(matMul(matRotX(giantRingTilt), rotation), radius), center, surface('rings')
    );
}


// The approach sets' bodies' radii - to scale, in set units of 10 m
const unitsPerKm = 100;
const approachEarthRadius = earthRadiusKm * unitsPerKm;
const approachMoonRadius = 1737 * unitsPerKm;
const approachGiantRadius = 58000 * unitsPerKm;


// The approach sets' suns - Alpha Centauri A and B, and the Sun, behind the ship's shoulder, so that the Earth is
// gibbous (the Earth's sets' only sun)
const approachAlphaA = vecNormalize([-0.2, 0.3, 0.93]);
const approachAlphaB = vecNormalize([0.6, 0.12, 0.79]);
const approachSun = vecNormalize([-0.35, 0.35, 0.87]);
const approachSuns = [{'direction': approachSun, 'scale': 1, 'glow': 'sunGlow', 'core': sunCore, 'label': null}];


// The approach sets - the ship at the origin, heading +x toward its destination, with the bodies ahead, to scale. A
// body's position is where it is when the ship is at x = 0 on its track. The track is the ship's distance before x = 0
// by scene time - [time, distance] knots, interpolated in log space, so that the bodies grow steadily. Each body is a
// point of light (its "point" color), with its "label", until it's near enough to see as a disc.
//
// Arriving home, the Moon is on the ship's track, a quarter of its radius below it, and the Earth is beyond it and
// below the track, so that from afar the Moon is beside the Earth. The Moon grows and passes in front of the Earth,
// the ship slows over the Moon as the Earth rises over its edge, and then it crosses to the Earth.
const approachMoonX = -33 * approachEarthRadius;
const approachSets = {
    'earthApproach': {
        'light': approachSun,
        'suns': approachSuns,
        'bodies': [
            {
                'body': 'earth', 'position': [0, -2.5 * approachEarthRadius, 0], 'radius': approachEarthRadius,
                'point': [176, 210, 255, 1], 'label': 'Earth'
            },
            {
                'body': 'moon', 'position': [approachMoonX, -1.25 * approachMoonRadius, 0], 'radius': approachMoonRadius,
                'point': [224, 220, 212, 0.75], 'label': null
            }
        ],
        'track': [
            ...[[0, 12000], [16, 600], [19, 169], [22, 65.7]].map(([at, radii]) => [at, radii * approachEarthRadius]),
            ...[[25, 43], [27, 23], [28, 15], [31, 8.8], [34, 5.2], [37, 3], [40, 1.8], [42, 1.2], [46, -2.4]].map(
                ([at, moonRadii]) => [at, moonRadii * approachMoonRadius - approachMoonX]
            ),
            ...[[48, 30.5], [51, 20], [53.5, 9], [56, 2.4]].map(([at, radii]) => [at, radii * approachEarthRadius])
        ]
    },
    'alphaApproach': {
        'light': approachAlphaA,
        'suns': [
            {'direction': approachAlphaA, 'scale': 0.8, 'glow': 'sunGlow', 'core': alphaACore, 'label': 'α Centauri A'},
            {'direction': approachAlphaB, 'scale': 0.4, 'glow': 'starB', 'core': alphaBCore, 'label': 'α Centauri B'}
        ],
        'bodies': [
            {
                'body': 'giant', 'position': [0, -0.3 * approachGiantRadius, 0.8 * approachGiantRadius], 'radius': approachGiantRadius,
                'point': [255, 234, 200, 1], 'label': 'α Centauri Ab'
            }
        ],
        'track': [[0, 3000], [14, 400], [28, 12], [40, 3]].map(([at, radii]) => [at, radii * approachGiantRadius])
    }
};


// The approach scenes' sets for their telemetry - the range to the set's first body, its destination
const approachScenes = {'arrival': 'alphaApproach', 'earthrise': 'earthApproach'};


// The approach sets' bodies, always far past this, are drawn nearer and smaller - their distance from the eye past it is
// compressed logarithmically - and a body smaller than this (its radius over its distance) is a point of light
const approachNear = 500;
const approachPoint = 0.004;


// The distance on an approach set's track at a scene time
function approachTrack(track, time) {
    const ixKnot = Math.max(0, Math.min(track.length - 2, track.findLastIndex(([at]) => at <= time)));
    const [timeA, distanceA] = track[ixKnot];
    const [timeB, distanceB] = track[ixKnot + 1];
    return distanceA * (distanceB / distanceA) ** Math.max(0, Math.min(1, (time - timeA) / (timeB - timeA)));
}


// An approach set - the ship nears its destination, which grows from a point of light to a globe that fills the sky.
// The bodies are to scale, and they're drawn as they appear from the eye - nearer and smaller, within the far plane,
// and in depth order.
function filmApproach(frame, quality, levelMeshes) {
    const {light, suns, bodies, track} = approachSets[frame.set];
    const scene = sceneNew(frame.camera, light);
    sceneAddStarfield(scene, quality, 0);
    for (const sun of suns) {
        sceneAddSun(scene, sun.direction, sun.scale, sun.glow, sun.core, sun.label);
    }
    const distance = approachTrack(track, frame.sceneTime);
    const {eye} = frame.camera;
    for (const body of bodies) {
        const toBody = vecSub(vecAdd(body.position, [distance, 0, 0]), eye);
        const bodyDistance = vecLength(toBody);
        const scale = approachNear * (1 + Math.log(bodyDistance / approachNear)) / bodyDistance;
        const center = vecAdd(eye, vecScale(toBody, scale));
        const radius = body.radius * scale;
        if (body.body === 'earth') {
            sceneAddEarth(scene, levelMeshes, center, frame.time, radius);
        } else if (body.body === 'moon') {
            // Its near side (0 longitude, +x) toward the Earth
            sceneAddMesh(scene, levelMeshes.globe, matScale(matRotY(0), radius), center, surface('moon'));
        } else {
            filmAddGiant(scene, levelMeshes, matMul(matRotZ(-0.45), matRotY(frame.sceneTime * 0.02)), radius, center);
        }

        // The point of light, and its label, while the body is too small to see
        if (body.point !== null && body.radius < approachPoint * bodyDistance) {
            sceneAddPoint(scene, toBody, 2.2, body.point);
            if (body.label !== null) {
                sceneAddLabel(scene, center, body.label);
            }
        }
    }
    return scene;
}


//
// Cast
//


// Add the ship actor to a scene - its modules docking while it's assembling, or the ship with its lights, its bubble,
// and its drive by its beats, turned by its flip or its turn about
function filmShip(scene, frame, actor, quality, levelMeshes) {
    const {beats, scale, position} = actor;
    const turn = 'about' in beats ? 'about' : 'turnover';
    const turnTime = beats[turn] ?? 0;
    const turnEnd = turnSeconds[turn];
    const matrix = matScale(matMul(facingMatrix(actor.facing), matRotY(Math.PI * smoothstep(0, turnEnd, turnTime))), scale);
    const shipPoint = (point) => vecAdd(matApply(matrix, point), position);
    if ('assemble' in beats && !('power' in beats)) {
        filmAssembly(scene, frame.time, beats.assemble, matrix, shipPoint, scale, levelMeshes);
    } else {
        sceneAddShip(scene, levelMeshes, quality, matrix, position, frame.time, filmShipDrive(beats, frame.time));
    }

    // The thrusters' puffs, at the bow and the stern, that start the turn and stop it
    if (turn in beats) {
        const starting = turnTime < puffSeconds;
        if (starting || (turnTime > turnEnd - puffSeconds && turnTime < turnEnd)) {
            const side = starting ? 1 : -1;
            sceneAddGlow(scene, shipPoint([5, 0, 0.95 * side]), 0.6 * scale, 'thruster', 0);
            sceneAddGlow(scene, shipPoint([-4.45, 0, -1.15 * side]), 0.6 * scale, 'thruster', 0);
        }
    }
    if (actor.label !== null) {
        sceneAddLabel(scene, vecAdd(position, [0, 7 * scale, 0]), actor.label);
    }
}


/**
 * The ship's state at its beats - its power (its lights and its ring's luminosity), its bubble's strength, and whether
 * its drive is firing
 *
 * @param {Object} beats - The time since each of the ship's beats began, by name
 * @param {number} time - The film time, in seconds
 * @returns {Object} The ship's "power" (0 to 1), its "bubble" (0 to 1), and its "plume" (true if the drive is firing)
 */
export function filmShipDrive(beats, time) {
    // The bubble forms, holds while the drive is lit, and flickers while its field fluctuates
    let bubble = 'ignite' in beats ? 1 : 0;
    if ('bubble' in beats) {
        bubble = Math.min(1, beats.bubble / bubbleSeconds);
    }
    if ((beats.fluctuate ?? fluctuateSeconds) < fluctuateSeconds) {
        bubble = 0.3 + 0.7 * Math.abs(Math.sin(time * 17) * Math.sin(time * 5.3));
    }
    if ('shutdown' in beats) {
        bubble = Math.max(0, 1 - beats.shutdown / bubbleSeconds);
    }

    // The drive fires until its cutoff, and again once it relights, until it shuts down - it sputters while it misfires,
    // and after a misfire, until it relights, the ring's luminosity drops
    const firing = 'ignite' in beats && (!('cutoff' in beats) || 'reignite' in beats) && !('shutdown' in beats);
    const sputtering = (beats.misfire ?? misfireSeconds) < misfireSeconds && Math.sin(time * 41) > 0.2;
    let power = Math.min(1, (beats.power ?? powerSeconds) / powerSeconds);
    if ('misfire' in beats && !('reignite' in beats)) {
        power *= 1 - 0.75 * smoothstep(0, falterSeconds, beats.misfire);
    }
    return {power, bubble, 'plume': firing || sputtering};
}


// The ship's assembly - each module flies in, pushed by its tug, along a curve that ends on its docking axis, and
// eases into place. It docks with a flash, the welders' sparks flicker at its joints, and its tug lets go and backs
// away.
function filmAssembly(scene, time, sinceAssemble, matrix, shipPoint, scale, levelMeshes) {
    levelMeshes.shipParts.forEach((part, ixPart) => {
        const {from, via, grapple, joints, docks} = assembly[ixPart];
        const since = sinceAssemble - docks;
        const progress = Math.min(1, 1 + since / assemblyFlight);
        if (progress <= 0) {
            return;
        }

        // The module, on a quadratic curve from its start, through its approach point, to its dock
        const ease = 1 - (1 - progress) ** 3;
        const remain = 1 - ease;
        const offset = vecAdd(vecScale(from, remain * remain), vecScale(via, 2 * remain * ease));
        sceneAddMesh(scene, part, matrix, shipPoint(offset));

        // The tug, pushing at the grapple point along the module's heading - its engine pushes, and its retros brake
        // it, and back it away once it lets go
        const backing = Math.max(0, since - tugRelease);
        if (backing < tugSeconds) {
            const heading = vecNormalize(vecSub(vecScale(vecSub(via, from), remain), vecScale(via, ease)));
            const tug = vecAdd(offset, vecSub(grapple, vecScale(heading, 0.9 + backing * backing)));
            const tugMatrix = facingMatrix(heading);
            const tugPoint = (point) => shipPoint(vecAdd(tug, matApply(tugMatrix, point)));
            sceneAddMesh(scene, levelMeshes.tug, matMul(matrix, tugMatrix), shipPoint(tug));
            if (progress < 0.5) {
                sceneAddGlow(scene, tugPoint([-0.95, 0, 0]), 0.5 * scale, 'thruster', 0);
            } else if (since < 0 ? progress > 0.6 : backing > 0) {
                sceneAddGlow(scene, tugPoint([0.3, 0, 0.45]), 0.35 * scale, 'thruster', 0);
                sceneAddGlow(scene, tugPoint([0.3, 0, -0.45]), 0.35 * scale, 'thruster', 0);
            }
        }

        // The docking's flash at the joints, then the welders' sparks
        if (since >= 0 && since < sparkSeconds) {
            joints.forEach((joint, ixJoint) => {
                const flicker = Math.sin(time * 53 + ixJoint * 2.3);
                if (since < flashSeconds) {
                    sceneAddGlow(scene, shipPoint(joint), 1.2 * (1 - since / flashSeconds) * scale, 'strobe', 0);
                } else if (flicker > -0.2) {
                    sceneAddGlow(scene, shipPoint(joint), (0.2 + 0.15 * flicker) * scale, 'spark', 0);
                }
            });
        }
    });
}


//
// Heads-up display
//


/**
 * The film's telemetry text - the countdown clock, the voyage's relativity, the range to the destination as the ship
 * arrives, or the months in orbit - empty when there's none
 *
 * @param {module:lib/cinema~Frame} frame - The frame
 * @returns {string}
 */
export function filmTelemetry(frame) {
    const {scene, sceneTime} = frame;
    if (scene === 'countdown') {
        const seconds = Math.ceil(frame.sceneDuration - sceneTime);
        return `T-00:00:${String(seconds).padStart(2, '0')}`;
    } else if (scene === 'outbound' || scene === 'homeward') {
        const state = filmVoyageState(frame);
        return `v ${state.beta.toFixed(3)} c · γ ${state.gamma.toFixed(2)} · ship ${state.tau.toFixed(2)} yr · ` +
            `Earth ${state.t.toFixed(2)} yr`;
    } else if (scene === 'alpha' || scene === 'survey') {
        return `Month ${alphaMonths[frame.lighting] ?? 1} of ${surveyMonths} in orbit`;
    } else if (scene in approachScenes) {
        const {bodies: [destination], track} = approachSets[approachScenes[scene]];
        const range = vecLength(vecAdd(destination.position, [approachTrack(track, sceneTime), 0, 0])) / unitsPerKm;
        return `Range to ${destination.label} ${Math.round(range).toLocaleString('en-US')} km`;
    }
    return '';
}


/** The film's top letterbox bar's height, in pixels */
export const filmLetterboxTop = 44;


/**
 * Draw the film's heads-up display on a 2D canvas - the scene and status in the top bar, and the telemetry between
 * them
 *
 * @param {CanvasRenderingContext2D} ctx - The canvas's 2D context
 * @param {module:lib/cinema~Frame} frame - The frame
 * @param {number} width - The frame's width
 * @param {string} status - The player's status text
 */
export function filmHud(ctx, frame, width, status) {
    const sceneCount = reel.scenes.length;
    const text = (value, textX, textY, size, fill, align, bold) => {
        drawText(ctx, value, textX, textY, {'font': fontFamily, size, fill, bold, align});
    };
    text(`${frame.sceneIndex + 1} / ${sceneCount} · ${frame.sceneTitle}`, 18, 28, 13, accentColor, 'start', true);
    text(status, width - 18, 28, 12, textDim, 'end', false);
    const telemetry = filmTelemetry(frame);
    if (width >= 760 && telemetry !== '') {
        text(telemetry, width / 2, 28, 13, textColor, 'center', true);
    }
}


/**
 * The film time of the start of the next (direction > 0) or previous chapter - previous goes to the start of the
 * scene, or to the previous scene when near its start; next goes to the next scene, or to the end
 *
 * @param {number} time - The film time, in seconds
 * @param {number} direction - The direction - -1 or 1
 * @returns {number}
 */
export function filmChapterTime(time, direction) {
    let index = cinemaSceneIndex(reel, time);
    if (direction < 0) {
        index = time - reel.scenes[index].start < 2 && index > 0 ? index - 1 : index;
        return reel.scenes[index].start;
    }
    return index < reel.scenes.length - 1 ? reel.scenes[index + 1].start : reel.duration;
}
