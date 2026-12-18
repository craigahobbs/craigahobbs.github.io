// Licensed under the MIT License
// https://github.com/craigahobbs/craigahobbs.github.io/blob/main/LICENSE

/**
 * The application's document pages - the storyboard (the film, shot by shot), the cast (the film's actors, voices,
 * and locations), and the about page (the ship's design, the physics of its drive, and its mission) - and the stills
 * that they show
 *
 * @module lib/pages
 */

import {Renderer, drawLabels, flatView} from './renderer.js';
import {
    accelG, alphaCentauriLy, driveSpecs, formatScientific, massFraction, orbitAltitudeKm, orbitParams, restMassTonnes,
    roundTrip, shipName, speedOfLight, surveyMonths, worldEnergyJoules
} from './physics.js';
import {addUnique, cinemaCast, cinemaFrame, cinemaOverlay, cinemaStoryboard} from './cinema.js';
import {filmBilling, filmScene, filmSetNames, filmTime, filmVariables, filmVoices, reel, voiceActorName} from './film.js';
import {markdownElements, markdownEscape, markdownParse} from 'bare-script/lib/include.js';
import {viewerPitch, viewerScene, viewerYaw} from './models.js';
import {overlayStyle} from './style.js';


// The stills' detail level
const stillLevel = 1;


/**
 * The pages' stills - pictures of scenes, drawn by one WebGL renderer on a canvas of its own and copied to canvases
 */
export class Stills {
    /**
     * Create the stills' renderer
     *
     * @param {Window} window - The window
     */
    constructor(window) {
        this.window = window;
        this.canvas = window.document.createElement('canvas');
        this.renderer = new Renderer(this.canvas.getContext('webgl', {'preserveDrawingBuffer': true}));
    }

    /**
     * A still of the film at a time - the frame with its titles, but without fades, letterbox, or captions
     *
     * @param {number} time - The film time, in seconds
     * @param {number} width - The still's width
     * @param {number} height - The still's height
     * @returns {HTMLCanvasElement}
     */
    film(time, width, height) {
        const frame = {...cinemaFrame(reel, time, filmVariables), 'fade': 0, 'dialogue': null};
        return this.still(filmScene(frame, stillLevel), width, height, (ctx) => cinemaOverlay(ctx, frame, width, height, overlayStyle));
    }

    /**
     * A still of a scene, with its labels
     *
     * @param {module:lib/scene~Scene} scene - The scene
     * @param {number} width - The still's width
     * @param {number} height - The still's height
     * @param {?function} [overlayFn = null] - The function that draws over the still, overlayFn(ctx)
     * @returns {HTMLCanvasElement}
     */
    still(scene, width, height, overlayFn = null) {
        const ratio = this.window.devicePixelRatio;
        const pixelWidth = Math.round(width * ratio);
        const pixelHeight = Math.round(height * ratio);
        this.canvas.width = pixelWidth;
        this.canvas.height = pixelHeight;
        this.renderer.render(scene, [flatView(scene.camera, pixelWidth, pixelHeight)], {
            'eye': scene.camera.eye, 'pixelScale': ratio, 'background': true, 'labels': false
        });
        const canvas = this.window.document.createElement('canvas');
        canvas.width = pixelWidth;
        canvas.height = pixelHeight;
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;
        canvas.style.display = 'block';
        const ctx = canvas.getContext('2d');
        ctx.drawImage(this.canvas, 0, 0);
        ctx.scale(ratio, ratio);
        drawLabels(ctx, scene, scene.camera, width, height);
        if (overlayFn !== null) {
            overlayFn(ctx);
        }
        return canvas;
    }
}


// The panels' width (pixels)
const panelWidth = 320;


// A row of panels that wraps to the page width
function panelRow(panels) {
    return {'html': 'div', 'attr': {'class': 'panels'}, 'elem': panels};
}


// A panel - a picture and its notes
function panel(picture, width, notes) {
    return {'html': 'div', 'attr': {'class': 'panel', 'style': `width: ${width}px;`}, 'elem': [
        {'html': 'div', 'attr': {'class': 'picture'}, 'elem': picture},
        notes
    ]};
}


// A note
function note(text) {
    return {'html': 'div', 'elem': {text}};
}


// A heading
function heading(text) {
    return {'html': 'h2', 'elem': {text}};
}


// The storyboard's names of the cinema model's framings, camera moves, and ease curves
const storyboardFramings = {
    'establishing': 'Establishing shot',
    'wide': 'Wide shot',
    'medium': 'Medium shot',
    'closeUp': 'Close-up',
    'overTheShoulder': 'Over-the-shoulder shot',
    'insert': 'Insert'
};
const storyboardMoves = {'static': 'Static camera', 'dolly': 'Dolly', 'orbit': 'Orbit', 'track': 'Tracking shot'};
const storyboardEases = {'linear': 'linear', 'easeIn': 'ease in', 'easeOut': 'ease out', 'easeInOut': 'ease in and out'};


/**
 * The storyboard page's element model - each shot's still (click it to play the film from the shot), with its
 * production notes: its timing, framing, set and lighting, camera move, action, dialogue, sound, and music
 *
 * @param {module:lib/pages.Stills} stills - The stills
 * @param {number} width - The page's width
 * @param {function} onPlay - The function that plays the film from a time, onPlay(time)
 * @returns {Object[]}
 */
export function storyboardPage(stills, width, onPlay) {
    const storyboard = cinemaStoryboard(reel, filmVariables);
    const shotCount = storyboard.reduce((total, scene) => total + scene.shots.length, 0);
    const stillWidth = Math.min(panelWidth, width);
    const stillHeight = Math.round(stillWidth * 9 / 16);
    return [
        {'html': 'p', 'elem': {'text': `The film, shot by shot - ${shotCount} shots in ${storyboard.length} scenes, ` +
            `${filmTime(reel.duration)}. Click a still to play the film from its shot.`}},
        storyboard.map((scene) => [
            heading(`${scene.index + 1}. ${scene.title} (${filmTime(scene.start)})`),
            panelRow(scene.shots.map((shot) => {
                const lens = shot.lens !== 1 ? `, lens ${shot.lens}x` : '';
                const fadeIn = shot.fadeIn !== null ? `, fade in ${shot.fadeIn} s` : '';
                const fadeOut = shot.fadeOut !== null ? `, fade out ${shot.fadeOut} s` : '';
                const lighting = shot.lighting !== null ? `, ${shot.lighting}` : '';
                const beats = shot.beats.map(({actor, beat}) => `${beat} (${actor})`);
                return panel(
                    {
                        'html': 'div',
                        'attr': {'class': 'still', 'title': 'Play the film from this shot'},
                        'callback': {'click': () => onPlay(shot.start)},
                        'elem': stills.film(shot.start + shot.duration / 2, stillWidth, stillHeight)
                    },
                    stillWidth,
                    [
                        {'html': 'b', 'elem': {
                            'text': `Shot ${scene.index + 1}.${shot.index + 1} · ${filmTime(shot.start)} · ${shot.duration} s`
                        }},
                        note(`${storyboardFramings[shot.framing]} · ${filmSetNames[shot.set]}${lighting}`),
                        note(`${storyboardMoves[shot.move]}, ${storyboardEases[shot.ease]}${lens}${fadeIn}${fadeOut}`),
                        beats.length ? note(`Action: ${beats.join(', ')}`) : null,
                        shot.dialogue.map((line) => ({'html': 'div', 'elem': [
                            {'html': 'b', 'elem': {
                                'text': `${line.speaker.toUpperCase()}${line.emotion !== null ? ` (${line.emotion})` : ''}: `
                            }},
                            {'html': 'i', 'elem': {'text': line.text}}
                        ]})),
                        shot.sounds.length ? note(`Sound: ${shot.sounds.join(', ')}`) : null,
                        shot.music.length ? note(`Music: ${shot.music.join(', ')}`) : null
                    ]
                );
            }))
        ])
    ];
}


/**
 * The cast page's element model - the film's starring actors, its voices, and its locations
 *
 * @param {module:lib/pages.Stills} stills - The stills
 * @param {number} width - The page's width
 * @returns {Object[]}
 */
export function castPage(stills, width) {
    const cast = cinemaCast(reel);
    const pictureWidth = Math.min(panelWidth, width);
    const pictureHeight = Math.round(pictureWidth * 9 / 16);

    // The locations - each set's first shot, and the scenes filmed on it
    const locations = new Map();
    for (const scene of cinemaStoryboard(reel, null)) {
        for (const shot of scene.shots) {
            if (!locations.has(shot.set)) {
                locations.set(shot.set, {shot, 'scenes': []});
            }
            addUnique(locations.get(shot.set).scenes, scene.title);
        }
    }

    // The voices table, in Markdown
    const voicesMarkdown = [
        '| Voice | Role | Voice actor | Lines | Scenes |',
        '| --- | --- | --- | ---: | --- |',
        ...cast.voices.map((voice) => `| ${markdownEscape(voice.speaker)} | ${markdownEscape(filmVoices[voice.speaker])} | ` +
            `${markdownEscape(voiceActorName(voice.actor))} | ${voice.lines} | ${markdownEscape(voice.scenes.join(', '))} |`)
    ];
    return [
        {'html': 'p', 'elem': {'text': `The cast of ${reel.film.title}, in order of appearance.`}},
        heading('Starring'),
        panelRow(cast.actors.map((actor) => {
            const billing = filmBilling[actor.name];
            return panel(stills.still(billing.portraitFn(), pictureWidth, pictureHeight), pictureWidth, [
                {'html': 'b', 'elem': {'text': billing.name}},
                note(billing.role),
                note(`Scenes: ${actor.scenes.join(', ')}`),
                note(`Beats: ${actor.beats.join(', ')}`)
            ]);
        })),
        heading('Voices'),
        markdownElements(markdownParse(voicesMarkdown)),
        heading('Locations'),
        panelRow([...locations.entries()].map(([set, location]) => panel(
            stills.film(location.shot.start + location.shot.duration / 2, pictureWidth, pictureHeight),
            pictureWidth,
            [{'html': 'b', 'elem': {'text': filmSetNames[set]}}, note(`Scenes: ${location.scenes.join(', ')}`)]
        )))
    ];
}


/**
 * The about page's element model - a picture of the ship, and its design, physics, and mission
 *
 * @param {module:lib/pages.Stills} stills - The stills
 * @param {number} width - The page's width
 * @returns {Object[]}
 */
export function aboutPage(stills, width) {
    const imageWidth = Math.min(width, 960);
    const view = {'yaw': viewerYaw, 'pitch': viewerPitch, 'zoom': 1.15, 'spin': 0, 'time': 1, 'drive': true, 'labels': true};
    return [
        stills.still(viewerScene(view, 2), imageWidth, 400),
        markdownElements(markdownParse(aboutMarkdown()))
    ];
}


/**
 * The about page's Markdown
 *
 * @returns {string[]}
 */
export function aboutMarkdown() {
    const specs = driveSpecs(accelG);
    const {mission} = specs;
    const orbit = orbitParams();
    const trip = roundTrip();
    const suppression = (1 / massFraction).toFixed(0);
    const propellantJoules = specs.propellantTonnes * 1000 * speedOfLight * speedOfLight;
    return [
        `## The ${shipName}`,
        '',
        `The *${shipName}* is a theoretical starship that uses the Higgs boson twice: as the key to the field that gives ` +
            'matter its mass - which it modulates to shed inertia - and as the particle whose decay it exhausts for thrust. ' +
            `It is built in a ${orbitAltitudeKm} km Earth orbit (${(orbit.velocity / 1000).toFixed(2)} km/s, one orbit every ` +
            `${(orbit.period / 60).toFixed(1)} minutes) and is 134 meters from nose to nozzle.`,
        '',
        '| Component | Function |',
        '| --- | --- |',
        "| Command module | The forward habitat for a crew of six, shielded by the ship's water reserves |",
        '| Higgs factory ring | A compact 54-meter electron-positron collider at 240 GeV that produces Higgs bosons by ' +
            'Higgs-strahlung (e⁺e⁻ → ZH) |',
        '| Field modulator spokes | Inject the Higgs bosons into the bubble in phase, sustaining the field depression |',
        "| Mass-suppression bubble | An ellipsoidal region of depressed Higgs vacuum that reduces the ship's inertial " +
            `mass to ${(massFraction * 100).toFixed(1)}% |`,
        '| Radiators | Reject the waste heat of the collider and the decay chamber |',
        '| Higgs decay chamber | Each Higgs boson decays in about 1.6 × 10⁻²² s (H → bb̄, WW*, gg, ττ, γγ); the ' +
            'chamber converts the hadronic products to photons and charged leptons |',
        '| Magnetic nozzle | Superconducting coils and a photon mirror collimate the decay products into the exhaust beam |',
        '',
        '## The Drive',
        '',
        'In the Standard Model, elementary particles acquire their rest mass from their coupling to the Higgs ' +
            "field's vacuum expectation value of about 246 GeV. The design's speculative premise is that a dense, " +
            'coherent population of Higgs bosons - the quanta of that field - can locally depress the vacuum value ' +
            'inside a field bubble, lowering the inertial mass of everything within it. Suppressing the inertial mass ' +
            `by a factor of ${suppression} cuts the thrust, the beam power, and the propellant needed for a given ` +
            'acceleration by the same factor.',
        '',
        "Known physics does not allow this. The Higgs field supplies only about 1% of a proton's mass - the rest is " +
            'the binding energy of the strong force - so the design assumes a hypothetical Higgs-gluon resonance that ' +
            `suppresses both. The *${shipName}* is a thought experiment, not an engineering proposal.`,
        '',
        '| Drive parameter | Value |',
        '| --- | --- |',
        `| Rest mass | ${restMassTonnes} t |`,
        `| Inertial mass inside the bubble | ${specs.effectiveTonnes.toFixed(1)} t |`,
        `| Acceleration | ${accelG} g (Earth-normal gravity for the crew) |`,
        `| Thrust | ${(specs.thrust / 1000).toFixed(1)} kN |`,
        `| Exhaust beam power | ${(specs.power / 1e12).toFixed(2)} TW |`,
        `| Higgs bosons decayed per second | ${formatScientific(specs.higgsRate)} |`,
        `| Propellant mass-energy per leg, with the Higgs drive | ${specs.propellantTonnes.toFixed(1)} t |`,
        `| Propellant mass-energy per leg, without it | ${specs.unsuppressedTonnes.toFixed(0)} t |`,
        '',
        'The propellant figures are for an ideal photon rocket, whose mass ratio is e raised to the total rapidity of the leg.',
        '',
        '## How the Drive Works',
        '',
        '### 1. Making Higgs bosons',
        '',
        'The Higgs factory ring collides electrons and positrons at a combined 240 GeV - just above the 216 GeV ' +
            'needed to make a Z boson (91.2 GeV) and a Higgs boson (125.1 GeV) together. This "Higgs-strahlung" ' +
            'reaction, e⁺e⁻ → ZH, is how proposed Earth-bound Higgs factories plan to make about a million Higgs ' +
            `bosons over their entire runs. The drive needs ${formatScientific(specs.higgsRate)} every second - the ` +
            `output of about ${formatScientific(specs.higgsRate / 1e6)} entire Higgs factory runs, each second - so the ` +
            'ring is the most speculative engineering on the ship.',
        '',
        '### 2. Shedding inertia',
        '',
        "In the Higgs mechanism, an elementary particle's mass is set by its coupling (y) to the Higgs field's " +
            'vacuum expectation value (v ≈ 246 GeV): m = y·v/√2. The W and Z boson masses scale with v too. The ' +
            'field modulator spokes inject the bosons into the bubble in phase, and the design assumes that this ' +
            `coherent excitation lowers v inside the bubble - by a factor of ${suppression}, with a hypothetical ` +
            "resonance that suppresses the strong-force binding energy that makes up most of a proton's mass. Every " +
            `force on the ship then produces ${suppression} times the acceleration: F = (${massFraction} m₀)·a.`,
        '',
        '### 3. Thrust from decay',
        '',
        'A Higgs boson lives about 1.6 × 10⁻²² seconds (its decay width is about 4.1 MeV). Most decay to a bottom ' +
            'quark pair (58%), W bosons (21%), gluons (8%), tau leptons (6%), charm quarks (3%), Z bosons (3%), or ' +
            'photons (0.2%). The decay chamber thermalizes the hadronic products into light and fast charged ' +
            'particles, and the magnetic nozzle and photon mirror direct them aft. An exhaust moving at nearly the ' +
            `speed of light gives the most thrust per joule a rocket can have - F = P/c - so ${(specs.power / 1e12).toFixed(2)} ` +
            `TW of beam power yields ${(specs.thrust / 1000).toFixed(1)} kN of thrust.`,
        '',
        '### 4. Relativistic flight',
        '',
        "At a constant proper acceleration a, the ship's velocity, Lorentz factor, distance, and Earth time " +
            "follow from the time τ on the ship's clocks:",
        '',
        '- v = c·tanh(aτ/c)',
        '- γ = cosh(aτ/c)',
        '- x = (c²/a)·(cosh(aτ/c) - 1)',
        '- t = (c/a)·sinh(aτ/c)',
        '',
        `Accelerating at 1 g to the midpoint and braking at 1 g, each leg takes ${mission.tauTotal.toFixed(2)} years on ` +
            `the ship and ${mission.tTotal.toFixed(2)} years on Earth. The propellant for one leg - ` +
            `${specs.propellantTonnes.toFixed(1)} t, converted entirely to energy by E = mc² - is ` +
            `${formatScientific(propellantJoules)} joules, about ${(propellantJoules / worldEnergyJoules).toFixed(0)} years ` +
            `of all the energy humanity uses today. Without the Higgs drive, it would be ${suppression} times more.`,
        '',
        '## The Mission',
        '',
        `The *${shipName}* accelerates at a constant 1 g to the midpoint of the ${alphaCentauriLy}-light-year voyage, ` +
            `flips, and decelerates at 1 g to arrive at rest. It spends ${surveyMonths} months in orbit of α Centauri Ab ` +
            '- a candidate gas giant in the habitable zone of α Centauri A - and returns the same way.',
        '',
        '| Mission parameter | Value |',
        '| --- | --- |',
        `| Ship time, each way | ${mission.tauTotal.toFixed(2)} years |`,
        `| Earth time, each way | ${mission.tTotal.toFixed(2)} years |`,
        `| Peak velocity | ${mission.betaMax.toFixed(4)} c |`,
        `| Peak Lorentz factor | ${mission.gammaMax.toFixed(3)} |`,
        `| Time in orbit at α Centauri | ${surveyMonths} months |`,
        `| Round trip, Earth time | ${trip.earthYears.toFixed(1)} years |`,
        `| Round trip, crew time | ${trip.crewYears.toFixed(1)} years |`,
        '',
        '## Why It Matters',
        '',
        '- **The first human presence at another star.** Every person who has ever lived has seen only one sun up ' +
            `close. The crew of the *${shipName}* would see two.`,
        `- **Relativity you can shake hands with.** The crew returns ${(trip.earthYears - trip.crewYears).toFixed(1)} ` +
            'years younger than their stay-at-home twins - time dilation measured not with atomic clocks, but in birthdays.',
        '- **Science at the source.** Six months of close study of α Centauri Ab, its moons, and the habitable ' +
            'zones of two Sun-like stars would answer questions that telescopes can only pose.',
        '- **Mastery of mass itself.** A technology that tunes the Higgs field would reshape energy, transport, and ' +
            'materials on Earth long before it carried anyone to the stars.',
        `- **A civilization with a longer horizon.** Messages from the crew take ${alphaCentauriLy} years to arrive. A ` +
            'mission like this asks a society to plan, fund, and wait across decades - and to still be listening when ' +
            'the answer comes home.'
    ];
}
