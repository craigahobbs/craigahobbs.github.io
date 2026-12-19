// Licensed under the MIT License
// https://github.com/craigahobbs/craigahobbs.github.io/blob/main/LICENSE

/**
 * The Cornbread movie - a music video for Plunk Originals' album "Cornbread: An Outer Space Odyssey". A lead-in (the
 * Space Patrol's call to the feast), a scene for each of the album's four songs, and a lead-out (the end credits). Each
 * scene's shots are cut on its music cue's bars. Between the songs there's a breath: a scene holds on after its cue's
 * last bar while the cue's last chord rings out and its picture fades, and the next song begins after it.
 *
 * @module movies/cornbread/movie
 */

import {albumArtist, albumTitle, score} from './score.js';
import {cinemaCameraAt, cinemaCast, cinemaFrame, cinemaReel, cinemaVoiceActorName} from '../../lib/cinema.js';
import {cornbreadScene, cornbreadSetNames, gravyBoatPlace, rhythms} from './sets.js';
import {markdownElements, markdownParse} from 'bare-script/lib/include.js';
import {vecAdd, vecLerp} from '../../lib/math3d.js';
import {rhythmSection} from '../../lib/rhythm.js';


/**
 * A scene's shots, cut on its music cue's bars - each shot's "bars" is its length, in bars, and its camera may be a
 * function of its start and end times (scene seconds). The last shot holds on after the cue's last bar, while its last
 * chord rings out.
 *
 * @param {string} cue - The scene's music cue
 * @param {number} ringOut - The seconds the last shot holds on after the cue's last bar
 * @param {Object[]} plan - The shots, each with its length in "bars"
 * @returns {Object[]} The shots, in the cinema model
 */
export function barShots(cue, ringOut, plan) {
    const {barSeconds} = rhythms[cue];
    let start = 0;
    return plan.map(({bars, camera, ...shot}, ixShot) => {
        const duration = bars * barSeconds + (ixShot === plan.length - 1 ? ringOut : 0);
        const shotCamera = typeof camera === 'function' ? camera(start, start + duration) : camera;
        start += duration;
        return {duration, ...shot, 'camera': shotCamera};
    });
}


/**
 * The seconds a song's scene holds on after its last bar, while its last chord rings out - a breath between the songs
 *
 * @type {number}
 */
export const ringOutSeconds = 3;


/**
 * The album's songs' music cues, in the album's order
 *
 * @type {string[]}
 */
export const albumCues = ['transmission', 'cranberry', 'gravy', 'cornbread'];


// A song's lower third - its title, the artist, and its track on the album
function lowerThird(cue, track) {
    return {'at': 1.5, 'duration': 7, 'style': 'lowerThird', 'text': `${score[cue].title}\n${albumArtist}\n${albumTitle} · Track ${track}`};
}


// The racers' orbit over the gravy planet's rings - its period, and the flagship's and the cadets' phases (degrees)
const racePeriod = 60;
const racePhase = -66;
const cadetsPhase = -72;


// A chase camera on a racer - orbiting it as it laps, at a constant angle from its heading (-90 behind, 0 outside, 90
// ahead)
function chase(subject, angle, radius, height) {
    const phase = subject === 'flagship' ? racePhase : cadetsPhase;
    return (start, end) => ({
        'move': 'orbit', 'ease': 'linear', subject, radius, height,
        'angle': phase + 360 * start / racePeriod + angle, 'angleEnd': phase + 360 * end / racePeriod + angle
    });
}


// A path's marks, weaving - from one mark to another, straight, but for its weaves on the way, each from a "bar" of the
// scene's music over so many "bars": out to one "side" (+z) and up ("rise"), back through the middle, out to the other
// side and down, and back
function weavingMarks(sceneName, markFrom, markTo, weaves) {
    const {barSeconds} = rhythms[sceneName];
    const along = (at) => vecLerp(markFrom.position, markTo.position, (at - markFrom.at) / (markTo.at - markFrom.at));
    const marks = [markFrom];
    for (const {bar, bars, side, rise} of weaves) {
        for (const [quarter, peak] of [0, 1, 0, -1, 0].entries()) {
            const at = (bar + quarter * bars / 4) * barSeconds;
            marks.push({at, 'position': vecAdd(along(at), [0, rise * peak, side * peak])});
        }
    }
    marks.push(markTo);
    return marks;
}


// The flagship's path through the nebula - two long weaves - and the cadets', following it
const cranberryMarks = weavingMarks('cranberry', {'at': 0, 'position': [-60, 0, 0]}, {'at': 236.7, 'position': [649, 0, 0]}, [
    {'bar': 8, 'bars': 12, 'side': 16, 'rise': 4},
    {'bar': 56, 'bars': 16, 'side': -14, 'rise': 3}
]);
const cranberryCadetsMarks = [
    {'at': 0, 'position': [-66, -1, 0]},
    ...cranberryMarks.map(({at, position}) => ({'at': at + 2, 'position': vecAdd(position, [0, -1, 0])}))
];


// A drift - a slow dolly from a still camera's eye and target, by offsets, so that no shot stands still
function drift(eye, target, eyeOffset, targetOffset = [0, 0, 0]) {
    return {'move': 'dolly', 'ease': 'linear', eye, target, 'eyeEnd': vecAdd(eye, eyeOffset), 'targetEnd': vecAdd(target, targetOffset)};
}


// The camera beneath the gravy's stream, as the racers fly through it
const streamCamera = drift([95, 28, -245], [0, 18, -300], [-10, -4, 8], [0, 4, 0]);


// The radio's lines' voice
const radioVoice = {'actor': 'james', 'rate': 1.05, 'radio': true};


/**
 * The film - in the cinema model
 *
 * @type {Object}
 */
export const film = {
    'title': 'Cornbread',
    'voices': {'Space Patrol': radioVoice},
    'effects': {
        // The tractor beam - a soft, high shimmer: the song's dominant (D), in octaves, swelling slowly, and a sparkle of air
        'tractorBeam': {
            'layers': [
                {
                    'source': 'sine', 'frequency': 587.33, 'volume': 0.05, 'attack': 2.5, 'release': 2, 'sustain': true,
                    'wobble': {'target': 'volume', 'rate': 0.3, 'depth': 0.25}
                },
                {
                    'source': 'triangle', 'frequency': 1174.66, 'volume': 0.025, 'attack': 3, 'release': 2, 'sustain': true,
                    'wobble': {'target': 'volume', 'rate': 0.22, 'depth': 0.4}
                },
                {
                    'source': 'noise', 'filter': {'type': 'bandpass', 'frequency': 5000, 'resonance': 1.2}, 'volume': 0.03, 'attack': 2,
                    'release': 2, 'sustain': true, 'wobble': {'target': 'filter', 'rate': 0.15, 'depth': 0.2}
                }
            ]
        }
    },
    'scenes': [
        {
            'name': 'incoming',
            'title': 'Incoming Transmission',
            'chapterCard': false,
            'shots': barShots('incoming', ringOutSeconds, [
                {
                    'bars': 5, 'framing': 'establishing', 'set': 'deepSpace', 'fadeIn': 3,
                    'camera': drift([-20, 8, 40], [-400, -20, -260], [0, 6, 14])
                },
                {
                    'bars': 3, 'framing': 'medium', 'set': 'deepSpace',
                    'camera': {
                        'move': 'track', 'subject': 'flagship', 'offset': [8, 3, 16], 'offsetEnd': [5, 2.5, 13], 'targetOffset': [0, 1, 0]
                    }
                },
                {
                    'bars': 3, 'framing': 'closeUp', 'set': 'deepSpace',
                    'camera': {
                        'move': 'track', 'subject': 'flagship', 'offset': [3, 5.5, 5],
                        'offsetEnd': [1, 5, 6], 'targetOffset': [-0.6, 2.2, 0]
                    }
                },
                {
                    'bars': 3, 'framing': 'wide', 'set': 'deepSpace',
                    'camera': {'move': 'orbit', 'subject': 'flagship', 'radius': 34, 'height': 8, 'angle': 250, 'angleEnd': 300}
                },
                {
                    'bars': 2, 'framing': 'medium', 'set': 'deepSpace', 'fadeOut': 4,
                    'camera': {'move': 'track', 'ease': 'easeIn', 'subject': 'flagship', 'offset': [-12, 3, 6], 'offsetEnd': [-40, 8, 16]}
                }
            ]),
            'cast': [
                {
                    'name': 'flagship',
                    'blocking': {
                        'type': 'path', 'smooth': true,
                        'marks': [
                            {'at': 0, 'position': [-700, 30, -250]},
                            {'at': 11.1, 'position': [-60, 4, -20]},
                            {'at': 31.1, 'position': [40, 0, 10]},
                            {'at': 35.6, 'position': [1400, 60, 300]},
                            {'at': 38.6, 'position': [2400, 104, 513]}
                        ]
                    }
                }
            ],
            'titles': [
                {'at': 0.8, 'duration': 3.8, 'style': 'subtitle', 'text': `${albumArtist} presents`},
                {'at': 4.8, 'duration': 6.2, 'style': 'main', 'text': 'Cornbread'},
                {'at': 4.8, 'duration': 6.2, 'style': 'subtitle', 'text': 'An Outer Space Odyssey'},
                {'at': 11.2, 'duration': 6, 'style': 'time', 'text': 'Incoming transmission'}
            ],
            'dialogue': [
                {
                    'at': 11.8, 'duration': 3.5, 'speaker': 'Space Patrol', 'emotion': 'exclaim',
                    'text': 'Happy holidays, my gravy-guzzling space cadets!'
                },
                {
                    'at': 15.6, 'duration': 6.5, 'speaker': 'Space Patrol', 'emotion': 'happy',
                    'text': "It's time to gather the most mouth-watering dishes in the galaxy, and pile the cranberry jam into your " +
                        'cornucopia!'
                },
                {
                    'at': 22.3, 'duration': 6.5, 'speaker': 'Space Patrol', 'emotion': 'happy',
                    'text': 'So loosen your space-belts, pull up a chair, and dig in to piping hot cornbread, right at the dinner table!'
                },
                {'at': 29, 'duration': 1.9, 'speaker': 'Space Patrol', 'text': 'Space Patrol, out.'}
            ],
            'sounds': [
                {'at': 11, 'sound': 'static', 'duration': 0.8, 'volume': 0.5},
                {'at': 11.6, 'sound': 'quindar', 'volume': 0.6},
                {'at': 30.9, 'sound': 'quindar', 'volume': 0.6},
                {'at': 31.2, 'sound': 'whoosh', 'volume': 0.7}
            ],
            'music': [{'at': 0, 'cue': 'incoming'}]
        },
        {
            'name': 'transmission',
            'title': 'Transmission from Space Patrol',
            'chapterCard': false,
            'shots': barShots('transmission', ringOutSeconds, [
                // Intro
                {
                    'bars': 4, 'framing': 'establishing', 'set': 'synthwave', 'fadeIn': 1.2,
                    'camera': drift([-30, 3, 6], [300, 40, 0], [10, 3, -3])
                },
                {
                    'bars': 4, 'framing': 'wide', 'set': 'synthwave',
                    'camera': {'move': 'orbit', 'subject': 'flagship', 'radius': 24, 'height': 2, 'angle': 205, 'angleEnd': 165}
                },

                // Verse
                {
                    'bars': 4, 'framing': 'medium', 'set': 'synthwave',
                    'camera': {
                        'move': 'track', 'subject': 'flagship', 'offset': [10, 2, 14], 'offsetEnd': [7, 2.5, 15],
                        'targetOffset': [-3, 0, 0]
                    }
                },
                {
                    'bars': 4, 'framing': 'wide', 'set': 'synthwave',
                    'camera': drift([-75, 22, 45], [-5, 7, 0], [14, -4, 12])
                },

                // Chorus
                {
                    'bars': 2, 'framing': 'closeUp', 'set': 'synthwave',
                    'camera': {
                        'move': 'track', 'subject': 'flagship', 'offset': [3.2, 1.6, 3.6],
                        'offsetEnd': [2.2, 1.9, 3.8], 'targetOffset': [1.5, 0.4, 0]
                    }
                },
                {
                    'bars': 2, 'framing': 'medium', 'set': 'synthwave',
                    'camera': {
                        'move': 'track', 'subject': 'flagship', 'offset': [28, 2, 5], 'offsetEnd': [22, 4, 8], 'targetOffset': [-8, -1, 0]
                    }
                },
                {
                    'bars': 4, 'framing': 'wide', 'set': 'synthwave',
                    'camera': {'move': 'orbit', 'subject': 'flagship', 'radius': 40, 'height': 8, 'angle': 100, 'angleEnd': 20}
                },

                // Verse
                {
                    'bars': 4, 'framing': 'insert', 'set': 'synthwave',
                    'camera': {
                        'move': 'track', 'subject': 'flagship', 'offset': [-1, 6.5, 4.5],
                        'offsetEnd': [1, 6, 5], 'targetOffset': [-0.6, 2.2, 0]
                    }
                },
                {
                    'bars': 4, 'framing': 'wide', 'set': 'synthwave',
                    'camera': drift([-6, 75, 22], [-4, 0, 0], [0, -15, -8])
                },

                // Chorus
                {
                    'bars': 4, 'framing': 'medium', 'set': 'synthwave',
                    'camera': {
                        'move': 'track', 'subject': 'flagship', 'offset': [-16, 4, 10], 'offsetEnd': [-18, 5, -10],
                        'targetOffset': [6, 0, 0]
                    }
                },
                {
                    'bars': 4, 'framing': 'closeUp', 'set': 'synthwave',
                    'camera': {
                        'move': 'track', 'subject': 'cadets', 'offset': [-6, 2, 9], 'offsetEnd': [-8, 2.5, 7], 'targetOffset': [-9, -1, 4]
                    }
                },

                // Intro
                {
                    'bars': 8, 'framing': 'establishing', 'set': 'synthwave',
                    'camera': {
                        'move': 'dolly', 'eye': [-140, 18, -70], 'eyeEnd': [-90, 12, 50], 'target': [600, 80, 0], 'targetEnd': [600, 60, 0]
                    }
                },

                // Solo - at warp
                {
                    'bars': 4, 'framing': 'medium', 'set': 'synthwave',
                    'camera': {'move': 'track', 'subject': 'flagship', 'offset': [-14, 3, 6], 'offsetEnd': [-10, 2, 4]}
                },
                {
                    'bars': 4, 'framing': 'closeUp', 'set': 'synthwave',
                    'camera': {
                        'move': 'track', 'subject': 'flagship', 'offset': [-9.5, 0.5, 3.5], 'offsetEnd': [-9, 0.8, -3.5],
                        'targetOffset': [-5.5, -0.3, 0]
                    }
                },
                {
                    'bars': 4, 'framing': 'wide', 'set': 'synthwave',
                    'camera': {'move': 'orbit', 'subject': 'flagship', 'radius': 24, 'height': 4, 'angle': 30, 'angleEnd': -60}
                },
                {
                    'bars': 4, 'framing': 'medium', 'set': 'synthwave',
                    'camera': {
                        'move': 'track', 'subject': 'flagship', 'offset': [18, 2, 5], 'offsetEnd': [22, 4, -5], 'targetOffset': [-6, 0, 0]
                    }
                },

                // Breakdown - rising, to see the nebula ahead
                {
                    'bars': 8, 'framing': 'wide', 'set': 'synthwave',
                    'camera': {
                        'move': 'dolly', 'eye': [-20, 10, 30], 'eyeEnd': [-60, 110, 70], 'target': [0, 8, 0], 'targetEnd': [500, 120, 0]
                    }
                },

                // Chorus
                {
                    'bars': 4, 'framing': 'medium', 'set': 'synthwave',
                    'camera': {'move': 'track', 'subject': 'flagship', 'offset': [10, 3, 12], 'offsetEnd': [8, 3, 13]}
                },
                {
                    'bars': 4, 'framing': 'closeUp', 'set': 'synthwave',
                    'camera': {
                        'move': 'track', 'subject': 'flagship', 'offset': [2.6, 1.6, -3.8],
                        'offsetEnd': [1.8, 2, -3.6], 'targetOffset': [1.5, 0.4, 0]
                    }
                },

                // Chorus - and away, into the sun
                {
                    'bars': 4, 'framing': 'wide', 'set': 'synthwave',
                    'camera': {'move': 'orbit', 'subject': 'flagship', 'radius': 34, 'height': 6, 'angle': -20, 'angleEnd': -90}
                },
                {
                    'bars': 4, 'framing': 'establishing', 'set': 'synthwave',
                    'camera': drift([-40, 6, 4], [300, 30, 0], [-12, 6, 6])
                },

                // Ending
                {
                    'bars': 2, 'framing': 'establishing', 'set': 'synthwave', 'fadeOut': 5,
                    'camera': drift([-40, 6, 4], [600, 40, 0], [-8, 10, 0], [0, 160, 0])
                }
            ]),
            'cast': [
                {
                    'name': 'flagship',
                    'blocking': {
                        'type': 'path', 'smooth': true, 'facing': [1, 0, 0],
                        'marks': [
                            {'at': 0, 'position': [-70, 16, 0]},
                            ...weavingMarks('transmission', {'at': 8.9, 'position': [0, 9, 0]}, {'at': 190, 'position': [4, 9, 0]}, [
                                {'bar': 16, 'bars': 8, 'side': 9, 'rise': 2.5},
                                {'bar': 48, 'bars': 8, 'side': -10, 'rise': 3},
                                {'bar': 72, 'bars': 8, 'side': 9, 'rise': -2.5}
                            ]),
                            {'at': 200, 'position': [400, 30, 0]},
                            {'at': 203, 'position': [520, 36, 0]}
                        ]
                    }
                },
                {
                    'name': 'cadets',
                    'blocking': {
                        'type': 'path', 'smooth': true,
                        'marks': [
                            {'at': 0, 'position': [-300, 12, 2]},
                            {'at': 17.8, 'position': [-90, 10, 1]},
                            {'at': 26, 'position': [-6, 7.5, 0]},
                            {'at': 190, 'position': [-2, 7.5, 0]},
                            {'at': 200, 'position': [380, 28, 0]},
                            {'at': 203, 'position': [496, 34, 0]}
                        ]
                    }
                }
            ],
            'titles': [lowerThird('transmission', 1)],
            'music': [{'at': 0, 'cue': 'transmission'}]
        },
        {
            'name': 'cranberry',
            'title': 'Cranberry Jam Nebula',
            'chapterCard': false,
            'shots': barShots('cranberry', ringOutSeconds, [
                // Intro
                {
                    'bars': 4, 'framing': 'establishing', 'set': 'nebula', 'fadeIn': 3,
                    'camera': drift([-30, 14, 80], [30, 0, 0], [12, -4, -18])
                },
                {
                    'bars': 4, 'framing': 'wide', 'set': 'nebula',
                    'camera': {'move': 'orbit', 'subject': 'flagship', 'radius': 30, 'height': 8, 'angle': 130, 'angleEnd': 90}
                },

                // Verse
                {
                    'bars': 4, 'framing': 'medium', 'set': 'nebula',
                    'camera': {'move': 'track', 'subject': 'flagship', 'offset': [10, 3, 14], 'offsetEnd': [6, 4, 12]}
                },
                {
                    'bars': 4, 'framing': 'closeUp', 'set': 'nebula',
                    'camera': {
                        'move': 'track', 'subject': 'flagship', 'offset': [3.4, 1.6, 4],
                        'offsetEnd': [2.4, 2, 4.2], 'targetOffset': [1.5, 0.4, 0]
                    }
                },

                // Chorus
                {
                    'bars': 4, 'framing': 'wide', 'set': 'nebula',
                    'camera': {
                        'move': 'track', 'subject': 'cadets', 'offset': [-22, 9, -18], 'offsetEnd': [-12, 7, -24],
                        'targetOffset': [-6, 0, 0]
                    }
                },
                {
                    'bars': 4, 'framing': 'establishing', 'set': 'nebula',
                    'camera': drift([110, 45, 120], [160, 0, 0], [20, 8, 10], [30, 0, 0])
                },

                // Verse
                {
                    'bars': 4, 'framing': 'medium', 'set': 'nebula',
                    'camera': {'move': 'track', 'subject': 'flagship', 'offset': [-12, 2, -10], 'offsetEnd': [-14, 3, 8]}
                },
                {
                    'bars': 4, 'framing': 'insert', 'set': 'nebula',
                    'camera': {
                        'move': 'track', 'subject': 'cadets', 'offset': [-6, 5, 9], 'offsetEnd': [-9, 5, 8], 'targetOffset': [-9, -1, 0]
                    }
                },

                // Chorus
                {
                    'bars': 4, 'framing': 'wide', 'set': 'nebula',
                    'camera': {'move': 'orbit', 'subject': 'flagship', 'radius': 34, 'height': -6, 'angle': 260, 'angleEnd': 330}
                },
                {
                    'bars': 4, 'framing': 'medium', 'set': 'nebula',
                    'camera': {'move': 'track', 'subject': 'flagship', 'offset': [14, 6, 0], 'offsetEnd': [12, 3, -10]}
                },

                // Jam - the rings of cranberries
                {
                    'bars': 4, 'framing': 'wide', 'set': 'nebula',
                    'camera': {'move': 'orbit', 'subject': 'flagship', 'radius': 44, 'height': 12, 'angle': 0, 'angleEnd': 90}
                },
                {
                    'bars': 4, 'framing': 'closeUp', 'set': 'nebula',
                    'camera': {
                        'move': 'track', 'subject': 'flagship', 'offset': [6, 2, 7], 'offsetEnd': [-6, 2, 7], 'targetOffset': [0, 0.5, 0]
                    }
                },
                {
                    'bars': 4, 'framing': 'establishing', 'set': 'nebula',
                    'camera': {'move': 'orbit', 'subject': 'flagship', 'radius': 75, 'height': 25, 'angle': 90, 'angleEnd': 200}
                },
                {
                    'bars': 4, 'framing': 'medium', 'set': 'nebula',
                    'camera': {'move': 'orbit', 'subject': 'flagship', 'radius': 22, 'height': -4, 'angle': 200, 'angleEnd': 340}
                },

                // Intro
                {
                    'bars': 4, 'framing': 'wide', 'set': 'nebula',
                    'camera': {'move': 'track', 'subject': 'flagship', 'offset': [-30, 10, 20], 'offsetEnd': [-20, 6, 26]}
                },
                {
                    'bars': 4, 'framing': 'medium', 'set': 'nebula',
                    'camera': {
                        'move': 'track', 'subject': 'cadets', 'offset': [8, 2, 10], 'offsetEnd': [4, 3, 11], 'targetOffset': [-8, -1, 0]
                    }
                },

                // Chorus
                {
                    'bars': 4, 'framing': 'wide', 'set': 'nebula',
                    'camera': {'move': 'orbit', 'subject': 'flagship', 'radius': 30, 'height': 6, 'angle': 40, 'angleEnd': 100}
                },
                {
                    'bars': 4, 'framing': 'closeUp', 'set': 'nebula',
                    'camera': {
                        'move': 'track', 'subject': 'flagship', 'offset': [3, 1.4, -3.8], 'offsetEnd': [2.2, 1.8, -4],
                        'targetOffset': [1.5, 0.4, 0]
                    }
                },

                // Ending
                {
                    'bars': 2, 'framing': 'wide', 'set': 'nebula', 'fadeOut': 5.5,
                    'camera': {'move': 'track', 'subject': 'flagship', 'offset': [10, 5, 20], 'offsetEnd': [30, 15, 60]}
                }
            ]),
            'cast': [
                {
                    'name': 'flagship',
                    'blocking': {'type': 'path', 'smooth': true, 'marks': cranberryMarks}
                },
                {
                    'name': 'cadets',
                    'blocking': {'type': 'path', 'smooth': true, 'marks': cranberryCadetsMarks}
                }
            ],
            'titles': [lowerThird('cranberry', 2)],
            'music': [{'at': 0, 'cue': 'cranberry'}]
        },
        {
            'name': 'gravy',
            'title': 'Gravy Guzzler Overdrive',
            'chapterCard': false,
            'shots': barShots('gravy', ringOutSeconds, [
                // Intro
                {
                    'bars': 4, 'framing': 'establishing', 'set': 'gravy', 'fadeIn': 1.5,
                    'camera': drift([760, 300, 620], [0, -20, 0], [-110, -40, -90])
                },
                {
                    'bars': 4, 'framing': 'medium', 'set': 'gravy',
                    'camera': {
                        'move': 'dolly', 'eye': [70, 140, -250], 'eyeEnd': [45, 125, -270], 'target': [0, 105, -385],
                        'targetEnd': [0, 100, -390]
                    }
                },

                // Verse - the racers fly through the gravy
                {'bars': 4, 'framing': 'medium', 'set': 'gravy', 'camera': chase('flagship', -90, 14, 3)},
                {'bars': 4, 'framing': 'wide', 'set': 'gravy', 'camera': streamCamera},

                // Chorus
                {'bars': 2, 'framing': 'closeUp', 'set': 'gravy', 'camera': chase('flagship', 40, 5.5, 1.6)},
                {'bars': 2, 'framing': 'medium', 'set': 'gravy', 'camera': chase('flagship', 0, 12, 1)},
                {'bars': 2, 'framing': 'medium', 'set': 'gravy', 'camera': chase('flagship', 90, 18, 2.5)},
                {'bars': 2, 'framing': 'wide', 'set': 'gravy', 'camera': chase('flagship', -130, 50, 28)},

                // Intro
                {
                    'bars': 4, 'framing': 'establishing', 'set': 'gravy',
                    'camera': drift([-620, 160, 380], [0, 0, 0], [70, -20, -90])
                },
                {
                    'bars': 4, 'framing': 'insert', 'set': 'gravy',
                    'camera': drift([40, 25, -270], [0, 5, -312], [-8, 3, 4])
                },

                // Verse
                {'bars': 4, 'framing': 'medium', 'set': 'gravy', 'camera': chase('flagship', -70, 18, 7)},
                {'bars': 4, 'framing': 'medium', 'set': 'gravy', 'camera': chase('flagship', -100, 10, -3)},

                // Chorus - through the gravy again
                {'bars': 2, 'framing': 'medium', 'set': 'gravy', 'camera': chase('flagship', 100, 14, 2)},
                {'bars': 2, 'framing': 'closeUp', 'set': 'gravy', 'camera': chase('cadets', 0, 12, 2)},
                {'bars': 2, 'framing': 'wide', 'set': 'gravy', 'camera': streamCamera},
                {'bars': 2, 'framing': 'wide', 'set': 'gravy', 'camera': chase('flagship', -130, 60, 35)},

                // Bridge - the gravy boat
                {
                    'bars': 8, 'framing': 'wide', 'set': 'gravy',
                    'camera': {'move': 'orbit', 'subject': 'gravyBoat', 'radius': 110, 'height': 30, 'angle': 200, 'angleEnd': 250}
                },

                // Solo
                {'bars': 4, 'framing': 'medium', 'set': 'gravy', 'camera': chase('flagship', -90, 9, 1.5)},
                {'bars': 4, 'framing': 'medium', 'set': 'gravy', 'camera': chase('flagship', 0, 10, 0.5)},
                {'bars': 4, 'framing': 'medium', 'set': 'gravy', 'camera': chase('flagship', 90, 14, 2)},
                {'bars': 4, 'framing': 'wide', 'set': 'gravy', 'camera': chase('flagship', -100, 40, 30)},

                // Intro - and through the gravy a last time
                {
                    'bars': 4, 'framing': 'establishing', 'set': 'gravy',
                    'camera': drift([520, 90, -520], [0, 0, 0], [-60, 20, 50])
                },
                {'bars': 4, 'framing': 'wide', 'set': 'gravy', 'camera': streamCamera},

                // Chorus
                {'bars': 2, 'framing': 'medium', 'set': 'gravy', 'camera': chase('flagship', -90, 12, 2)},
                {'bars': 2, 'framing': 'closeUp', 'set': 'gravy', 'camera': chase('cadets', 30, 9, 1.5)},
                {'bars': 2, 'framing': 'medium', 'set': 'gravy', 'camera': chase('flagship', 60, 12, 3)},
                {'bars': 2, 'framing': 'closeUp', 'set': 'gravy', 'camera': chase('flagship', -40, 6, 1)},

                // Chorus
                {'bars': 4, 'framing': 'medium', 'set': 'gravy', 'camera': chase('flagship', -90, 16, 4)},
                {'bars': 4, 'framing': 'wide', 'set': 'gravy', 'camera': chase('flagship', -150, 80, 40)},

                // Ending
                {
                    'bars': 2, 'framing': 'establishing', 'set': 'gravy', 'fadeOut': 4.5,
                    'camera': drift([760, 300, 620], [0, -20, 0], [150, 80, 130])
                }
            ]),
            'cast': [
                {
                    'name': 'flagship',
                    'blocking': {'type': 'orbit', 'center': [0, 6, 0], 'radius': 300, 'period': racePeriod, 'phase': racePhase}
                },
                {
                    'name': 'cadets',
                    'blocking': {'type': 'orbit', 'center': [0, 6, 0], 'radius': 300, 'period': racePeriod, 'phase': cadetsPhase}
                },
                {
                    'name': 'gravyBoat', 'scale': gravyBoatPlace.scale,
                    'blocking': {'type': 'mark', 'position': gravyBoatPlace.position, 'facing': gravyBoatPlace.facing}
                }
            ],
            'titles': [lowerThird('gravy', 3)],
            'music': [{'at': 0, 'cue': 'gravy'}]
        },
        {
            'name': 'cornbread',
            'title': 'Cornbread at the Dinner Table',
            'chapterCard': false,
            'shots': barShots('cornbread', ringOutSeconds, [
                // Intro - the cornbread lowered on the tractor beam
                {
                    'bars': 4, 'framing': 'establishing', 'set': 'feast', 'fadeIn': 2,
                    'camera': {'move': 'dolly', 'eye': [7, 11, 38], 'eyeEnd': [5, 9, 32], 'target': [-5, 8, -20], 'targetEnd': [-4, 7, -20]}
                },
                {
                    'bars': 4, 'framing': 'medium', 'set': 'feast',
                    'camera': {
                        'move': 'track', 'subject': 'loaf', 'offset': [7, 1, 11], 'offsetEnd': [6, 0, 10], 'targetOffset': [0, 0.5, 0]
                    }
                },

                // Verse - the cadets arrive, and the cornbread lands
                {
                    'bars': 4, 'framing': 'wide', 'set': 'feast',
                    'camera': drift([-34, 14, 34], [12, 8, 0], [6, -2, -6])
                },
                {
                    'bars': 4, 'framing': 'medium', 'set': 'feast',
                    'camera': {
                        'move': 'track', 'subject': 'loaf', 'offset': [4.5, 3, 7.5], 'offsetEnd': [3.5, 2.6, 6.5],
                        'targetOffset': [0, 0.6, 0]
                    }
                },

                // Chorus
                {
                    'bars': 4, 'framing': 'closeUp', 'set': 'feast',
                    'camera': {'move': 'dolly', 'eye': [3.3, 2.4, 4.6], 'eyeEnd': [2.6, 2.2, 4.2], 'target': [0, 0.8, 0]}
                },
                {
                    'bars': 4, 'framing': 'wide', 'set': 'feast',
                    'camera': {'move': 'orbit', 'radius': 30, 'height': 12, 'angle': 60, 'angleEnd': 100, 'targetOffset': [0, 2, 0]}
                },

                // Verse - the table's dishes
                {
                    'bars': 4, 'framing': 'insert', 'set': 'feast',
                    'camera': {'move': 'dolly', 'eye': [5, 2.2, 2], 'eyeEnd': [5.6, 2, 1.4], 'target': [8.5, 1, -1.8]}
                },
                {
                    'bars': 4, 'framing': 'insert', 'set': 'feast',
                    'camera': {
                        'move': 'dolly', 'eye': [1.5, 2.6, 4.5], 'eyeEnd': [-2, 2.6, 4.5], 'target': [2.5, 0.6, -0.6],
                        'targetEnd': [-2.5, 0.4, 0.4]
                    }
                },

                // Chorus
                {
                    'bars': 4, 'framing': 'medium', 'set': 'feast',
                    'camera': drift([-17, 6, 15], [0, 1, 0], [-4, 1, 5])
                },
                {
                    'bars': 4, 'framing': 'wide', 'set': 'feast',
                    'camera': {'move': 'orbit', 'radius': 42, 'height': 18, 'angle': 120, 'angleEnd': 160, 'targetOffset': [0, 2, 0]}
                },

                // Bridge - the fanfare, and the flyover
                {
                    'bars': 4, 'framing': 'wide', 'set': 'feast',
                    'camera': {'move': 'track', 'subject': 'flagship', 'offset': [20, 6, 30], 'offsetEnd': [30, 10, 22]}
                },
                {
                    'bars': 4, 'framing': 'establishing', 'set': 'feast',
                    'camera': {'move': 'track', 'subject': 'flagship', 'offset': [-40, 6, 70], 'offsetEnd': [-20, 8, 80]}
                },

                // Solo
                {
                    'bars': 8, 'framing': 'wide', 'set': 'feast',
                    'camera': {'move': 'orbit', 'radius': 26, 'height': 7, 'angle': -10, 'angleEnd': 150, 'targetOffset': [0, 1.5, 0]}
                },

                // Chorus - the cheering
                {
                    'bars': 4, 'framing': 'medium', 'set': 'feast',
                    'camera': drift([10, 4.5, 13], [0, 1.2, 0], [3, 0.5, -2])
                },
                {
                    'bars': 4, 'framing': 'closeUp', 'set': 'feast',
                    'camera': {'move': 'dolly', 'eye': [-7.6, 2.6, 3.2], 'eyeEnd': [-8.4, 2.4, 2.6], 'target': [-10.5, 1.6, 0]}
                },

                // Chorus - the fireworks, and pulling back
                {
                    'bars': 4, 'framing': 'wide', 'set': 'feast',
                    'camera': {'move': 'orbit', 'radius': 34, 'height': 10, 'angle': 245, 'angleEnd': 295, 'targetOffset': [0, 6, 0]}
                },
                {
                    'bars': 4, 'framing': 'establishing', 'set': 'feast',
                    'camera': {
                        'move': 'dolly', 'eye': [5, 9, 34], 'eyeEnd': [10, 16, 68], 'target': [-5, 6, -20], 'targetEnd': [-6, 4, -20]
                    }
                },

                // Ending
                {
                    'bars': 2, 'framing': 'establishing', 'set': 'feast',
                    'camera': {'move': 'dolly', 'ease': 'linear', 'eye': [10, 16, 68], 'eyeEnd': [12, 18, 80], 'target': [-6, 4, -20]}
                }
            ]),
            'cast': [
                {'name': 'table', 'blocking': {'type': 'mark'}},
                {
                    'name': 'loaf',
                    'blocking': {
                        'type': 'path', 'smooth': true, 'facing': [1, 0, 0],
                        'marks': [
                            {'at': 0, 'position': [0, 26.4, 0]},
                            {'at': 12, 'position': [0, 26.4, 0]},
                            {'at': 40, 'position': [0, 0.02, 0]}
                        ]
                    }
                },
                {
                    'name': 'flagship',
                    'blocking': {
                        'type': 'path', 'smooth': true,
                        'marks': [
                            {'at': 0, 'position': [0, 30, 0]},
                            {'at': 42, 'position': [0.2, 30, 0]},
                            {'at': 47, 'position': [7, 30.3, 0]},
                            {'at': 53, 'position': [14, 30.8, -4]},
                            {'at': 60, 'position': [15, 31.4, -13]},
                            {'at': 67, 'position': [8, 32, -20]},
                            {'at': 74, 'position': [-4, 32.4, -21]},
                            {'at': 81, 'position': [-14, 32.4, -15]},
                            {'at': 90, 'position': [-17, 31.8, -6]},
                            {'at': 98, 'position': [-14, 31, 0]},
                            {'at': 106, 'position': [-7, 30.4, 0]},
                            {'at': 114, 'position': [0, 30, 0]},
                            {'at': 120, 'position': [0.5, 30, 0]},
                            {'at': 121.5, 'position': [6, 30, 0]},
                            {'at': 122.5, 'position': [12, 30, 0]},
                            {'at': 126, 'position': [160, 70, -80]},
                            {'at': 132, 'position': [300, 90, -200]},
                            {'at': 138, 'position': [40, 50, -300]},
                            {'at': 142.5, 'position': [-60, 34, -40]},
                            {'at': 143.75, 'position': [-48.3, 32, -11.7]},
                            {'at': 145, 'position': [-20, 30.5, 0]},
                            {'at': 146, 'position': [-6, 30.1, 0]},
                            {'at': 147, 'position': [0, 30, 0]},
                            {'at': 149, 'position': [0.5, 30, 0]},
                            {'at': 153, 'position': [6, 30.2, 0]},
                            {'at': 159, 'position': [13, 30.6, 5]},
                            {'at': 166, 'position': [14, 31.2, 14]},
                            {'at': 173, 'position': [6, 31.8, 20]},
                            {'at': 180, 'position': [-6, 32.2, 20]},
                            {'at': 187, 'position': [-15, 32, 13]},
                            {'at': 197, 'position': [-17, 31.4, 3]},
                            {'at': 204, 'position': [-12, 30.8, 0]},
                            {'at': 211, 'position': [-5, 30.3, 0]},
                            {'at': 217, 'position': [0, 30, 0]},
                            {'at': 222, 'position': [0.3, 30, 0]}
                        ]
                    },
                    'beats': [{'at': 40.5, 'name': 'beam'}]
                },
                {
                    'name': 'cadets',
                    'blocking': {
                        'type': 'path', 'smooth': true,
                        'marks': [
                            {'at': 0, 'position': [-260, 30, -60]},
                            {'at': 22, 'position': [-70, 13, -24]},
                            {'at': 27, 'position': [-34, 9.5, -14]},
                            {'at': 29, 'position': [-20, 9, -14]},
                            {'at': 30.8, 'position': [-6, 9, -14]},
                            {'at': 32, 'position': [8, 9, -14]},
                            {'at': 120, 'position': [8.5, 9, -14]},
                            {'at': 121.5, 'position': [14, 9, -14]},
                            {'at': 122.5, 'position': [20, 9, -14]},
                            {'at': 123.4, 'position': [30, 10.5, -16]},
                            {'at': 126.6, 'position': [150, 60, -70]},
                            {'at': 132.6, 'position': [290, 85, -190]},
                            {'at': 138.6, 'position': [30, 45, -290]},
                            {'at': 143.1, 'position': [-52, 26, -40]},
                            {'at': 144.35, 'position': [-40.3, 14, -16]},
                            {'at': 145.6, 'position': [-12, 9.5, -14]},
                            {'at': 146.6, 'position': [2, 9.1, -14]},
                            {'at': 147.6, 'position': [8, 9, -14]},
                            {'at': 149.6, 'position': [8.5, 9, -14]}
                        ]
                    },
                    'beats': [{'at': 168, 'name': 'cheer'}]
                }
            ],
            'titles': [lowerThird('cornbread', 4)],
            'dialogue': [
                {'at': 12.2, 'duration': 2.4, 'speaker': 'Space Patrol', 'emotion': 'exclaim', 'text': 'All hail the golden loaf!'}
            ],
            'sounds': [
                {'at': 1, 'sound': 'tractorBeam', 'duration': 39.5, 'volume': 0.4},
                {'at': 11.9, 'sound': 'quindar', 'volume': 0.6},
                {'at': 14.7, 'sound': 'quindar', 'volume': 0.6}
            ],
            'music': [{'at': 0, 'cue': 'cornbread'}]
        },
        {
            'name': 'fanfare',
            'title': 'The End',
            'chapterCard': false,
            'shots': barShots('fanfare', 0, [
                {
                    'bars': 16, 'framing': 'establishing', 'set': 'feast',
                    'camera': {
                        'move': 'dolly', 'eye': [12, 18, 80], 'eyeEnd': [60, 140, 420], 'target': [-6, 4, -20],
                        'targetEnd': [110, 60, -400]
                    }
                }
            ]),
            'cast': [
                {'name': 'table', 'blocking': {'type': 'mark'}},
                {'name': 'loaf', 'blocking': {'type': 'mark', 'position': [0, 0.02, 0]}},
                {'name': 'flagship', 'blocking': {'type': 'mark', 'position': [0.3, 30, 0]}, 'beats': [{'at': 0, 'name': 'beam'}]},
                {
                    'name': 'cadets', 'blocking': {'type': 'mark', 'position': [8.5, 9, -14]},
                    'beats': [{'at': 0, 'name': 'cheer'}]
                }
            ],
            'titles': [
                {'at': 6, 'duration': 29, 'style': 'roll', 'text': '{credits}'},
                {'at': 35, 'duration': 13, 'style': 'main', 'text': 'Cornbread', 'hold': true},
                {'at': 35, 'duration': 13, 'style': 'subtitle', 'text': 'An Outer Space Odyssey', 'hold': true},
                {'at': 35, 'duration': 13, 'style': 'credit', 'text': albumArtist, 'hold': true}
            ],
            'dialogue': [
                {'at': 1.5, 'duration': 2.9, 'speaker': 'Space Patrol', 'text': 'This is Space Patrol, signing off.'},
                {'at': 4.6, 'duration': 2.4, 'speaker': 'Space Patrol', 'emotion': 'exclaim', 'text': 'Happy holidays, cadets!'}
            ],
            'sounds': [
                {'at': 1, 'sound': 'quindar', 'volume': 0.5},
                {'at': 7.2, 'sound': 'quindar', 'volume': 0.5}
            ],
            'music': [{'at': 0, 'cue': 'fanfare'}]
        }
    ]
};


/**
 * The film's reel
 *
 * @type {module:lib/cinema~Reel}
 */
export const reel = cinemaReel(film);


/**
 * A still of the film - its scene at a time, through a camera
 *
 * @param {string} sceneName - The scene's name
 * @param {number} sceneTime - The scene time, in seconds
 * @param {Object} camera - The camera, in the cinema model
 * @returns {module:lib/scene~Scene}
 */
export function filmStill(sceneName, sceneTime, camera) {
    const {start} = reel.scenes[film.scenes.findIndex((scene) => scene.name === sceneName)];
    const frame = cinemaFrame(reel, start + sceneTime, cornbreadVariables);
    return cornbreadScene({...frame, 'camera': cinemaCameraAt(camera, frame.actors, 0)}, 2);
}


/**
 * The film's billing - its actors' screen names, roles, and portraits (stills of the film)
 *
 * @type {Object}
 */
export const billing = {
    'flagship': {
        'name': 'Space Patrol One', 'role': "The Space Patrol's flagship",
        'portraitFn': () => filmStill(
            'transmission', 24, {'move': 'track', 'subject': 'flagship', 'offset': [7, 3, 11], 'targetOffset': [0, 0.5, 0]}
        )
    },
    'cadets': {
        'name': 'The Space Cadets', 'role': 'Six hungry crews',
        'portraitFn': () => filmStill(
            'transmission', 40, {'move': 'track', 'subject': 'cadets', 'offset': [-6, 3, 14], 'targetOffset': [-9, -1, 0]}
        )
    },
    'gravyBoat': {
        'name': 'The Gravy Boat', 'role': 'As itself - bottomless',
        'portraitFn': () => filmStill('gravy', 10, {'move': 'static', 'eye': [150, 135, -420], 'target': [0, 95, -385]})
    },
    'table': {
        'name': 'The Dinner Table', 'role': 'Set for six',
        'portraitFn': () => filmStill('cornbread', 60, {'move': 'static', 'eye': [8, 10, 30], 'target': [0, 1, 0]})
    },
    'loaf': {
        'name': 'The Cornbread', 'role': 'As itself - piping hot',
        'portraitFn': () => filmStill('cornbread', 60, {'move': 'static', 'eye': [3.3, 2.4, 4.6], 'target': [0, 0.8, 0]})
    }
};


/**
 * The film's speaking roles
 *
 * @type {Object}
 */
export const roles = {
    'Space Patrol': 'The Space Patrol, by radio'
};


/**
 * The film's end credits - its cast, its voice, the album's songs, and the tools that made it
 *
 * @returns {string}
 */
export function cornbreadCredits() {
    const cast = cinemaCast(reel);
    return [
        'Starring',
        ...cast.actors.map((actor) => `${billing[actor.name].role} | ${billing[actor.name].name}`),
        '',
        'Voice',
        ...cast.voices.map((voice) => `${voice.speaker} | ${cinemaVoiceActorName(voice.actor)}`),
        '',
        'Music',
        `${albumTitle} | ${albumArtist}`,
        ...albumCues.map((cue, ixCue) => `${ixCue + 1}. ${score[cue].title} | ${score[cue].genre}`),
        '',
        'Made with',
        'Voices | PicoVox',
        'Score | picosong',
        'Pictures | WebGL',
        '',
        '',
        `${reel.film.title} - ${albumTitle}`
    ].join('\n');
}


// The end credits
const credits = cornbreadCredits();


/**
 * The film's variables - the end credits
 *
 * @returns {Object}
 */
export function cornbreadVariables() {
    return {credits};
}


/**
 * The heads-up display's telemetry - the music's genre, its tempo, and the song's section
 *
 * @param {module:lib/cinema~Frame} frame - The frame
 * @returns {string}
 */
export function cornbreadTelemetry(frame) {
    const song = score[frame.scene];
    const section = rhythmSection(rhythms[frame.scene], frame.sceneTime).name;
    return `${song.genre} · ${song.bpm} bpm · ${section[0].toUpperCase()}${section.slice(1)}`;
}


/**
 * The about page - a still of the feast, and the album's story
 *
 * @param {module:lib/pages.Stills} stills - The stills
 * @param {number} width - The page's width
 * @returns {Object} The element model
 */
export function cornbreadAbout(stills, width) {
    const imageWidth = Math.min(width, 960);
    const camera = {'move': 'static', 'eye': [7, 12, 44], 'target': [12, 8, -2], 'lens': 1.5};
    return [
        stills.still(filmStill('cornbread', 190, camera), imageWidth, 400),
        markdownElements(markdownParse(cornbreadAboutMarkdown()))
    ];
}


/**
 * The about page's Markdown
 *
 * @returns {string}
 */
export function cornbreadAboutMarkdown() {
    const trackRows = albumCues.map((cue, ixCue) => {
        const song = score[cue];
        const {duration} = rhythms[cue];
        const time = `${Math.floor(duration / 60)}:${String(Math.round(duration % 60)).padStart(2, '0')}`;
        return `| ${ixCue + 1} | ${song.title} | ${song.genre} | ${song.bpm} | ${time} |`;
    });
    return [
        `## ${albumTitle}`,
        '',
        `A music video for ${albumArtist}' holiday album. The Space Patrol calls every hungry crew in the galaxy to ` +
            'the feast, and its flagship and six cadets cruise the neon grid, drift through the Cranberry Jam Nebula, race ' +
            'laps of the gravy planet, and land the cornbread, piping hot, right at the dinner table.',
        '',
        '| Track | Song | Genre | BPM | Length |',
        '| --- | --- | --- | --- | --- |',
        ...trackRows,
        '',
        'Every picture moves with the music: the shots are cut on the songs\' bars, the grid scrolls with the tempo, the ' +
            "broadcast's rings ring out on the beat, the glows swell with the choruses, and the fireworks burst on the " +
            'cymbals. The songs are played live, in the browser, by picosong; the Space Patrol\'s voice is PicoVox\'s; and ' +
            'the pictures are drawn with WebGL.'
    ].join('\n');
}


/**
 * The Cornbread movie
 *
 * @type {module:lib/movie~Movie}
 */
export const movie = {
    'name': 'cornbread',
    reel,
    score,
    'sceneFn': cornbreadScene,
    'setNames': cornbreadSetNames,
    billing,
    roles,
    'variablesFn': cornbreadVariables,
    'telemetryFn': cornbreadTelemetry,
    'aboutFn': cornbreadAbout,
    'viewer': null
};
