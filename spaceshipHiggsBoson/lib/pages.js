// Licensed under the MIT License
// https://github.com/craigahobbs/craigahobbs.github.io/blob/main/LICENSE

/**
 * The movie's document pages - the storyboard (the film, shot by shot) and the cast (the film's actors, voices, and
 * locations) - and the stills that they show (and the movie's about page shows)
 *
 * @module lib/pages
 */

import {Renderer, drawLabels, flatView} from './renderer.js';
import {
    addUnique, cinemaCast, cinemaFrame, cinemaOverlay, cinemaStoryboard, cinemaTimeText, cinemaVoiceActorName
} from './cinema.js';
import {markdownElements, markdownEscape, markdownParse} from 'bare-script/lib/include.js';
import {overlayStyle} from './style.js';


// The stills' detail level
const stillLevel = 1;


/**
 * The pages' stills - pictures of a movie's scenes, drawn by one WebGL renderer on a canvas of its own and copied to
 * canvases
 */
export class Stills {
    /**
     * Create the stills' renderer
     *
     * @param {Window} window - The window
     * @param {module:lib/movie~Movie} movie - The movie
     */
    constructor(window, movie) {
        this.window = window;
        this.movie = movie;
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
        const {reel, sceneFn, variablesFn} = this.movie;
        const frame = {...cinemaFrame(reel, time, variablesFn), 'fade': 0, 'dialogue': null};
        return this.still(sceneFn(frame, stillLevel), width, height, (ctx) => cinemaOverlay(ctx, frame, width, height, overlayStyle));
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
 * @param {module:lib/movie~Movie} movie - The movie
 * @param {module:lib/pages.Stills} stills - The stills
 * @param {number} width - The page's width
 * @param {function} onPlay - The function that plays the film from a time, onPlay(time)
 * @returns {Object[]}
 */
export function storyboardPage(movie, stills, width, onPlay) {
    const {reel} = movie;
    const storyboard = cinemaStoryboard(reel, movie.variablesFn);
    const shotCount = storyboard.reduce((total, scene) => total + scene.shots.length, 0);
    const stillWidth = Math.min(panelWidth, width);
    const stillHeight = Math.round(stillWidth * 9 / 16);
    return [
        {'html': 'p', 'elem': {'text': `The film, shot by shot - ${shotCount} shots in ${storyboard.length} scenes, ` +
            `${cinemaTimeText(reel.duration)}. Click a still to play the film from its shot.`}},
        storyboard.map((scene) => [
            heading(`${scene.index + 1}. ${scene.title} (${cinemaTimeText(scene.start)})`),
            panelRow(scene.shots.map((shot) => {
                const shotSeconds = Number(shot.duration.toFixed(1));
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
                            'text': `Shot ${scene.index + 1}.${shot.index + 1} · ${cinemaTimeText(shot.start)} · ${shotSeconds} s`
                        }},
                        note(`${storyboardFramings[shot.framing]} · ${movie.setNames[shot.set]}${lighting}`),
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
 * @param {module:lib/movie~Movie} movie - The movie
 * @param {module:lib/pages.Stills} stills - The stills
 * @param {number} width - The page's width
 * @returns {Object[]}
 */
export function castPage(movie, stills, width) {
    const {reel} = movie;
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
        ...cast.voices.map((voice) => `| ${markdownEscape(voice.speaker)} | ${markdownEscape(movie.roles[voice.speaker])} | ` +
            `${markdownEscape(cinemaVoiceActorName(voice.actor))} | ${voice.lines} | ${markdownEscape(voice.scenes.join(', '))} |`)
    ];
    return [
        {'html': 'p', 'elem': {'text': `The cast of ${reel.film.title}, in order of appearance.`}},
        heading('Starring'),
        panelRow(cast.actors.map((actor) => {
            const billing = movie.billing[actor.name];
            return panel(stills.still(billing.portraitFn(), pictureWidth, pictureHeight), pictureWidth, [
                {'html': 'b', 'elem': {'text': billing.name}},
                note(billing.role),
                note(`Scenes: ${actor.scenes.join(', ')}`),
                ...(actor.beats.length > 0 ? [note(`Beats: ${actor.beats.join(', ')}`)] : [])
            ]);
        })),
        heading('Voices'),
        markdownElements(markdownParse(voicesMarkdown)),
        heading('Locations'),
        panelRow([...locations.entries()].map(([set, location]) => panel(
            stills.film(location.shot.start + location.shot.duration / 2, pictureWidth, pictureHeight),
            pictureWidth,
            [{'html': 'b', 'elem': {'text': movie.setNames[set]}}, note(`Scenes: ${location.scenes.join(', ')}`)]
        )))
    ];
}
