// Licensed under the MIT License
// https://github.com/craigahobbs/craigahobbs.github.io/blob/main/LICENSE

import {
    addUnique, cinemaBlockingAt, cinemaCameraAt, cinemaCast, cinemaChapterSeconds, cinemaChapterTime, cinemaCuts, cinemaEase,
    cinemaFadeOpacity, cinemaFill, cinemaFrame, cinemaLines, cinemaMusic, cinemaMusicAt, cinemaOverlay, cinemaReel, cinemaSceneIndex,
    cinemaSounds, cinemaStoryboard, cinemaTimeText, cinemaTypes, cinemaVoiceActorName, cinemaWrapText, drawText
} from '../lib/cinema.js';
import {filmCredits, filmModel, filmVariables, reel} from '../lib/film.js';
import {strict as assert} from 'node:assert';
import {mockContext2D} from './mocks.js';
import test from 'node:test';


// Assert that a value equals an expected value - numbers within a tolerance, and arrays and objects member by member
function assertClose(actual, expected) {
    if (typeof expected === 'number') {
        assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} !== ${expected}`);
    } else if (expected !== null && typeof expected === 'object') {
        assert.deepEqual(Object.keys(actual).sort(), Object.keys(expected).sort());
        for (const [key, value] of Object.entries(expected)) {
            assertClose(actual[key], value);
        }
    } else {
        assert.equal(actual, expected);
    }
}


// The variables function of the test films - "{name}" is the frame's time
function timeVariables(frame) {
    return {'name': `t${frame.time}`};
}


// A static shot on the stage set
const stageShot = {'duration': 4, 'framing': 'wide', 'set': 'stage', 'camera': {'move': 'static'}};


// A test film - three scenes of 8, 2, and 1 seconds, on two sets
const testFilm = {
    'title': 'Test Film',
    'voices': {
        'Alice': {'actor': 'amy', 'emotion': 'sad', 'rate': 1.5},
        'Bob': {'actor': 'james', 'radio': true}
    },
    'scenes': [
        {
            'name': 'one',
            'title': 'One',
            'chapterCard': true,
            'shots': [
                {'duration': 4, 'framing': 'wide', 'set': 'stage', 'lighting': 'night', 'fadeIn': 1, 'camera': {'move': 'static'}},
                {
                    'duration': 4, 'framing': 'closeUp', 'set': 'street', 'fadeOut': 2,
                    'camera': {
                        'move': 'track', 'subject': 'hero', 'ease': 'linear', 'offset': [0, 0, -5], 'offsetEnd': [0, 0, -15],
                        'targetOffset': [0, 1, 0]
                    }
                }
            ],
            'cast': [
                {
                    'name': 'hero', 'scale': 2, 'label': 'The Hero',
                    'blocking': {'type': 'path', 'marks': [{'at': 0, 'position': [0, 0, 0]}, {'at': 8, 'position': [8, 0, 0]}]},
                    'beats': [{'at': 1, 'name': 'wave'}, {'at': 5, 'name': 'jump'}]
                },
                {'name': 'extra', 'set': 'stage', 'blocking': {'type': 'mark', 'position': [1, 2, 3]}},
                {'name': 'dog', 'set': 'street', 'blocking': {'type': 'mark'}, 'beats': [{'at': 6, 'name': 'bark'}]}
            ],
            'dialogue': [
                {'at': 0.5, 'duration': 2, 'speaker': 'Alice', 'text': 'Hello, {name}.'},
                {'at': 1.5, 'duration': 3, 'speaker': 'Bob', 'emotion': 'angry', 'text': 'Look out, {name}!'},
                {'at': 6, 'duration': 1, 'speaker': 'Carol', 'text': 'Who?'}
            ],
            'titles': [
                {'at': 0, 'duration': 2, 'style': 'main', 'text': 'Test {name}'},
                {'at': 1, 'duration': 2, 'style': 'subtitle', 'text': 'Held', 'hold': true}
            ],
            'sounds': [{'at': 0, 'sound': 'bang'}, {'at': 4, 'sound': 'thud', 'duration': 2, 'volume': 0.5, 'pan': -1}],
            'music': [{'at': 2, 'cue': 'theme'}, {'at': 5, 'cue': 'chase'}]
        },
        {
            'name': 'two',
            'title': 'Two',
            'shots': [
                {
                    'duration': 2, 'framing': 'insert', 'set': 'stage',
                    'camera': {
                        'move': 'dolly', 'ease': 'easeOut', 'lens': 2, 'eye': [0, 0, 0], 'eyeEnd': [4, 0, 0], 'target': [0, 0, 10],
                        'targetEnd': [0, 4, 10]
                    }
                }
            ]
        },
        {
            'name': 'three',
            'title': 'Three',
            'chapterCard': false,
            'shots': [
                {
                    'duration': 1, 'framing': 'medium', 'set': 'stage', 'fadeIn': 1, 'fadeOut': 1,
                    'camera': {'move': 'orbit', 'subject': 'hero', 'ease': 'easeIn', 'radius': 2, 'height': 1, 'angle': 0, 'angleEnd': 180}
                }
            ],
            'cast': [{'name': 'hero', 'blocking': {'type': 'mark', 'position': [5, 0, 0]}}],
            'dialogue': [{'at': 0, 'duration': 1, 'speaker': 'Bob', 'text': 'Done.'}]
        }
    ]
};
const testReel = cinemaReel(testFilm);


// A film without voices, titles, cast, sounds, or music
const plainReel = cinemaReel({
    'title': 'Plain',
    'scenes': [
        {
            'name': 'plain', 'title': 'Plain', 'shots': [stageShot],
            'dialogue': [{'at': 1, 'duration': 2, 'speaker': 'Dan', 'text': 'Hi {name}'}]
        }
    ]
});


// A mock 2D context that also records the global alpha and fill style of each fillRect and fillText call
function alphaContext() {
    const ctx = mockContext2D();
    ctx.alphas = [];
    for (const name of ['fillRect', 'fillText']) {
        const method = ctx[name];
        ctx[name] = (...args) => {
            ctx.alphas.push([name, ctx.globalAlpha, ctx.fillStyle]);
            method(...args);
        };
    }
    return ctx;
}


// The overlay options of the overlay tests
const overlayOptions = {'fontFamily': 'Font', 'textColor': '#eeeeee', 'accentColor': '#7fd8ff', 'dimColor': '#999999'};


test('cinemaTypes', () => {
    assert.deepEqual(Object.keys(cinemaTypes).sort(), [
        'CinemaActor', 'CinemaBeat', 'CinemaBlocking', 'CinemaBlockingType', 'CinemaCamera', 'CinemaEase', 'CinemaEffect',
        'CinemaEffectFilter', 'CinemaEffectFilterType', 'CinemaEffectLayer', 'CinemaEffectRepeat', 'CinemaEffectSource',
        'CinemaEffectWobble', 'CinemaEffectWobbleTarget', 'CinemaEmotion', 'CinemaFilm', 'CinemaFraming', 'CinemaLine', 'CinemaMark',
        'CinemaMove', 'CinemaMusic', 'CinemaScene', 'CinemaShot', 'CinemaSound', 'CinemaTitle', 'CinemaTitleStyle', 'CinemaVector',
        'CinemaVoice', 'CinemaVoiceActor'
    ]);
    assert.deepEqual(
        cinemaTypes.CinemaEffectSource.enum.values.map((value) => value.name), ['sine', 'square', 'sawtooth', 'triangle', 'noise']
    );
    assert.deepEqual(cinemaTypes.CinemaEffectFilterType.enum.values.map((value) => value.name), ['lowpass', 'highpass', 'bandpass']);
    assert.deepEqual(cinemaTypes.CinemaEffectWobbleTarget.enum.values.map((value) => value.name), ['volume', 'pitch', 'filter']);
    assert.deepEqual(cinemaTypes.CinemaMove.enum.values.map((value) => value.name), ['static', 'dolly', 'orbit', 'track']);
    assert.deepEqual(cinemaTypes.CinemaEase.enum.values.map((value) => value.name), ['linear', 'easeIn', 'easeOut', 'easeInOut']);
    assert.deepEqual(
        cinemaTypes.CinemaTitleStyle.enum.values.map((value) => value.name), ['main', 'subtitle', 'credit', 'roll', 'time', 'lowerThird']
    );
    assert.deepEqual(cinemaTypes.CinemaVector.typedef.attr, {'lenEq': 3});
});


test('cinemaReel', () => {
    // The film's reel - its validated model (a copy) and its timeline
    assert.notEqual(reel.film, filmModel);
    assert.deepEqual(reel.film, filmModel);
    assert.equal(reel.duration, 380);
    assert.deepEqual(reel.scenes, [
        {'start': 0, 'duration': 16, 'shotStarts': [0]},
        {'start': 16, 'duration': 38, 'shotStarts': [16, 24, 33, 39, 47]},
        {'start': 54, 'duration': 22, 'shotStarts': [54, 61, 66, 71]},
        {'start': 76, 'duration': 44, 'shotStarts': [76, 83, 93, 98, 106]},
        {'start': 120, 'duration': 40, 'shotStarts': [120, 134, 148]},
        {'start': 160, 'duration': 16, 'shotStarts': [160, 168]},
        {'start': 176, 'duration': 40, 'shotStarts': [176, 186, 196, 206]},
        {'start': 216, 'duration': 52, 'shotStarts': [216, 223, 233, 238, 247, 257]},
        {'start': 268, 'duration': 56, 'shotStarts': [268, 284, 296, 310]},
        {'start': 324, 'duration': 24, 'shotStarts': [324, 332, 340]},
        {'start': 348, 'duration': 32, 'shotStarts': [348]}
    ]);

    // The test film's reel
    assert.equal(testReel.duration, 11);
    assert.deepEqual(testReel.scenes, [
        {'start': 0, 'duration': 8, 'shotStarts': [0, 4]},
        {'start': 8, 'duration': 2, 'shotStarts': [8]},
        {'start': 10, 'duration': 1, 'shotStarts': [10]}
    ]);
});


test('cinemaReel, validated values', () => {
    // The timeline is laid out from the validated model, whose number strings are numbers
    const film = {'title': 'Strings', 'scenes': [{'name': 'a', 'title': 'A', 'shots': [{...stageShot, 'duration': '1.5'}, stageShot]}]};
    const stringsReel = cinemaReel(film);
    assert.equal(film.scenes[0].shots[0].duration, '1.5');
    assert.equal(stringsReel.film.scenes[0].shots[0].duration, 1.5);
    assert.equal(stringsReel.duration, 5.5);
    assert.deepEqual(stringsReel.scenes, [{'start': 0, 'duration': 5.5, 'shotStarts': [0, 1.5]}]);
});


test('cinemaReel, errors', () => {
    const scene = {'name': 'a', 'title': 'A', 'shots': [stageShot]};
    const errors = [
        [{'title': 'T', 'scenes': []}, 'Invalid value [] (type "array") for member "scenes", expected type "array" [len > 0]'],
        [{'scenes': [scene]}, 'Required member "title" missing'],
        [{'title': 'T', 'scenes': [scene], 'extra': 1}, 'Unknown member "extra"'],
        [{'title': 'T', 'scenes': [{'name': 'a', 'title': 'A'}]}, 'Required member "scenes.0.shots" missing'],
        [
            {'title': 'T', 'scenes': [{...scene, 'shots': [{...stageShot, 'duration': 0}]}]},
            'Invalid value 0 (type "number") for member "scenes.0.shots.0.duration", expected type "float" [> 0]'
        ],
        [
            {'title': 'T', 'scenes': [{...scene, 'shots': [{...stageShot, 'framing': 'bogus'}]}]},
            'Invalid value "bogus" (type "string") for member "scenes.0.shots.0.framing", expected type "CinemaFraming"'
        ],
        [
            {'title': 'T', 'scenes': [{...scene, 'shots': [{...stageShot, 'camera': {'move': 'zoom'}}]}]},
            'Invalid value "zoom" (type "string") for member "scenes.0.shots.0.camera.move", expected type "CinemaMove"'
        ],
        [
            {'title': 'T', 'scenes': [{...scene, 'shots': [{...stageShot, 'camera': {'move': 'static', 'eye': [1, 2]}}]}]},
            'Invalid value [1,2] (type "array") for member "scenes.0.shots.0.camera.eye", expected type "CinemaVector" [len == 3]'
        ],
        [
            {
                'title': 'T',
                'scenes': [{...scene, 'cast': [{'name': 'z', 'blocking': {'type': 'path', 'marks': [{'at': 0, 'position': [0, 0, 0]}]}}]}]
            },
            'Invalid value [{"at":0,"position":[0,0,0]}] (type "array") for member "scenes.0.cast.0.blocking.marks", ' +
                'expected type "array" [len > 1]'
        ],
        [
            {'title': 'T', 'scenes': [{...scene, 'dialogue': [{'at': -1, 'duration': 1, 'speaker': 'x', 'text': 'y'}]}]},
            'Invalid value -1 (type "number") for member "scenes.0.dialogue.0.at", expected type "float" [>= 0]'
        ],
        [
            {'title': 'T', 'scenes': [{...scene, 'dialogue': [{'at': 0, 'duration': 1, 'speaker': 'x', 'text': 'y', 'emotion': 'bored'}]}]},
            'Invalid value "bored" (type "string") for member "scenes.0.dialogue.0.emotion", expected type "CinemaEmotion"'
        ],
        [
            {'title': 'T', 'scenes': [{...scene, 'titles': [{'at': 0, 'duration': 1, 'style': 'big', 'text': 'y'}]}]},
            'Invalid value "big" (type "string") for member "scenes.0.titles.0.style", expected type "CinemaTitleStyle"'
        ],
        [
            {'title': 'T', 'scenes': [scene], 'voices': {'X': {'actor': 'bob'}}},
            'Invalid value "bob" (type "string") for member "voices.X.actor", expected type "CinemaVoiceActor"'
        ],
        [
            {'title': 'T', 'scenes': [scene], 'voices': {'X': {'actor': 'male', 'rate': 3}}},
            'Invalid value 3 (type "number") for member "voices.X.rate", expected type "float" [<= 2]'
        ],
        [
            {'title': 'T', 'scenes': [{...scene, 'sounds': [{'at': 0, 'sound': 'x', 'pan': 2}]}]},
            'Invalid value 2 (type "number") for member "scenes.0.sounds.0.pan", expected type "float" [<= 1]'
        ],
        [
            {'title': 'T', 'scenes': [scene], 'effects': {'x': {'layers': []}}},
            'Invalid value [] (type "array") for member "effects.x.layers", expected type "array" [len > 0]'
        ],
        [
            {'title': 'T', 'scenes': [scene], 'effects': {'x': {'layers': [{'source': 'hum', 'volume': 1, 'release': 1}]}}},
            'Invalid value "hum" (type "string") for member "effects.x.layers.0.source", expected type "CinemaEffectSource"'
        ],
        [
            {
                'title': 'T', 'scenes': [scene],
                'effects': {'x': {'layers': [{'source': 'sine', 'volume': 1, 'release': 1, 'repeat': {'count': 0, 'interval': 1}}]}}
            },
            'Invalid value 0 (type "number") for member "effects.x.layers.0.repeat.count", expected type "int" [>= 1]'
        ]
    ];
    for (const [film, message] of errors) {
        assert.throws(() => cinemaReel(film), {'name': 'SchemaValidationError', message});
    }
});


test('cinemaSceneIndex', () => {
    assert.deepEqual(
        [-1, 0, 15.99, 16, 53.99, 54, 76, 120, 160, 176, 216, 268, 323.99, 324, 348, 358, 500].map((time) => cinemaSceneIndex(reel, time)),
        [0, 0, 0, 1, 1, 2, 3, 4, 5, 6, 7, 8, 8, 9, 10, 10, 10]
    );
});


test('cinemaCuts', () => {
    assert.deepEqual(cinemaCuts(reel), [
        16, 24, 33, 39, 47, 54, 61, 66, 71, 76, 83, 93, 98, 106, 120, 134, 148, 160, 168, 176, 186, 196, 206, 216, 223, 233, 238,
        247, 257, 268, 284, 296, 310, 324, 332, 340, 348
    ]);
    assert.deepEqual(cinemaCuts(testReel), [4, 8, 10]);
    assert.deepEqual(cinemaCuts(plainReel), []);
});


test('cinemaChapterTime', () => {
    // Previous goes to the start of the scene
    assert.equal(cinemaChapterTime(reel, 100, -1), 76);
    assert.equal(cinemaChapterTime(reel, 78, -1), 76);

    // Near the start of a scene, previous goes to the previous scene - but not before the first
    assert.equal(cinemaChapterTime(reel, 77, -1), 54);
    assert.equal(cinemaChapterTime(reel, 76, -1), 54);
    assert.equal(cinemaChapterTime(reel, 1, -1), 0);

    // Next goes to the next scene, or to the end
    assert.equal(cinemaChapterTime(reel, 0, 1), 16);
    assert.equal(cinemaChapterTime(reel, 100, 1), 120);
    assert.equal(cinemaChapterTime(reel, 230, 1), 268);
    assert.equal(cinemaChapterTime(reel, 360, 1), 380);
});


test('cinemaTimeText', () => {
    assert.equal(cinemaTimeText(0), '0:00');
    assert.equal(cinemaTimeText(9.99), '0:09');
    assert.equal(cinemaTimeText(59.5), '0:59');
    assert.equal(cinemaTimeText(60), '1:00');
    assert.equal(cinemaTimeText(125), '2:05');
    assert.equal(cinemaTimeText(reel.duration), '6:20');
});


test('cinemaVoiceActorName', () => {
    assert.equal(cinemaVoiceActorName('male'), 'John');
    assert.equal(cinemaVoiceActorName('female'), 'Mary');
    assert.equal(cinemaVoiceActorName('robert'), 'Robert');
});


test('cinemaVoiceActorName, default voice', () => {
    assert.equal(cinemaVoiceActorName(null), 'John');
});


test('cinemaLines', () => {
    // The test film's lines - each in its speaker's voice (if the film casts it), with the line's emotion, the voice's
    // emotion, or neutral, over the radio or not, and filled at the line's time
    assert.deepEqual(cinemaLines(testReel, -1, testReel.duration, timeVariables), [
        {
            'time': 0.5, 'duration': 2, 'speaker': 'Alice', 'text': 'Hello, t0.5.', 'actor': 'amy', 'emotion': 'sad', 'rate': 1.5,
            'radio': false
        },
        {
            'time': 1.5, 'duration': 3, 'speaker': 'Bob', 'text': 'Look out, t1.5!', 'actor': 'james', 'emotion': 'angry', 'rate': 1,
            'radio': true
        },
        {'time': 6, 'duration': 1, 'speaker': 'Carol', 'text': 'Who?', 'actor': null, 'emotion': 'neutral', 'rate': 1, 'radio': false},
        {'time': 10, 'duration': 1, 'speaker': 'Bob', 'text': 'Done.', 'actor': 'james', 'emotion': 'neutral', 'rate': 1, 'radio': true}
    ]);

    // The lines that begin after the first time, up to and including the second
    assert.deepEqual(cinemaLines(testReel, 0.5, 1.5, null).map((line) => line.time), [1.5]);
    assert.deepEqual(cinemaLines(testReel, 0, 0.5, null).map((line) => line.time), [0.5]);
    assert.deepEqual(cinemaLines(testReel, 1.5, 5.99, null), []);

    // The overlapping lines are both said
    assert.deepEqual(cinemaLines(testReel, 0, 2, null).map((line) => line.speaker), ['Alice', 'Bob']);

    // Without a variables function, placeholders aren't filled
    assert.equal(cinemaLines(testReel, 0, 1, null)[0].text, 'Hello, {name}.');

    // A film without voices
    assert.deepEqual(cinemaLines(plainReel, 0, 4, timeVariables), [
        {'time': 1, 'duration': 2, 'speaker': 'Dan', 'text': 'Hi t1', 'actor': null, 'emotion': 'neutral', 'rate': 1, 'radio': false}
    ]);
});


test('cinemaLines, the film', () => {
    // The film casts every speaker's voice, and its variables fill every placeholder
    const lines = cinemaLines(reel, -1, reel.duration, filmVariables);
    assert.equal(lines.length, 87);
    assert.deepEqual(lines.filter((line) => line.actor === null), []);
    assert.deepEqual(lines.filter((line) => line.text.includes('{')), []);
    assert.deepEqual(lines[0], {
        'time': 3, 'duration': 5, 'speaker': 'Narrator', 'text': 'Every human who has ever lived has lived under one sun.',
        'actor': 'male', 'emotion': 'neutral', 'rate': 1, 'radio': false
    });

    // Ignition - the line's emotion, over the radio
    assert.deepEqual(cinemaLines(reel, 75.99, 76, null), [
        {
            'time': 76, 'duration': 3.5, 'speaker': 'Launch', 'text': 'Ignition! Scalar Dawn is underway.', 'actor': 'michael',
            'emotion': 'exclaim', 'rate': 1, 'radio': true
        }
    ]);

    // A placeholder is filled from the frame at the line's time
    const [velocityLine] = cinemaLines(reel, 84, 85, (frame) => ({'velocity': frame.sceneTime}));
    assert.equal(velocityLine.text, 'Velocity 8.5 c and climbing.');
});


test('cinemaSounds', () => {
    // The test film's sound cues - each its sound, and its duration (null for the sound's own), volume, and place
    assert.deepEqual(cinemaSounds(testReel, -1, 4), [
        {'time': 0, 'sound': 'bang', 'duration': null, 'volume': 1, 'pan': 0},
        {'time': 4, 'sound': 'thud', 'duration': 2, 'volume': 0.5, 'pan': -1}
    ]);
    assert.deepEqual(cinemaSounds(testReel, 0, 3.99), []);
    assert.deepEqual(cinemaSounds(plainReel, -1, 4), []);

    // The film's sound cues - the countdown's last beeps
    assert.equal(cinemaSounds(reel, -1, reel.duration).length, 83);
    assert.deepEqual(cinemaSounds(reel, 70.5, 75.99).map((sound) => [sound.time, sound.sound]), [
        [71, 'blip'], [72, 'blip'], [73, 'blip'], [74, 'blip'], [75, 'blip']
    ]);
});


test('cinemaMusic', () => {
    assert.deepEqual(cinemaMusic(reel, -1, reel.duration), [
        {'time': 0, 'cue': 'title'}, {'time': 16, 'cue': 'construction'}, {'time': 54, 'cue': 'countdown'},
        {'time': 76, 'cue': 'outbound'}, {'time': 120, 'cue': 'arrival'}, {'time': 160, 'cue': 'alpha'}, {'time': 176, 'cue': 'survey'},
        {'time': 216, 'cue': 'homeward'}, {'time': 268, 'cue': 'earthrise'}, {'time': 324, 'cue': 'home'}, {'time': 348, 'cue': 'end'}
    ]);
    assert.deepEqual(cinemaMusic(reel, 16, 76), [{'time': 54, 'cue': 'countdown'}, {'time': 76, 'cue': 'outbound'}]);
    assert.deepEqual(cinemaMusic(testReel, 0, 11), [{'time': 2, 'cue': 'theme'}, {'time': 5, 'cue': 'chase'}]);
    assert.deepEqual(cinemaMusic(plainReel, -1, 4), []);
});


test('cinemaMusicAt', () => {
    assert.deepEqual(cinemaMusicAt(reel, 0), {'time': 0, 'cue': 'title'});
    assert.deepEqual(cinemaMusicAt(reel, 70), {'time': 54, 'cue': 'countdown'});
    assert.deepEqual(cinemaMusicAt(reel, 358), {'time': 348, 'cue': 'end'});
    assert.equal(cinemaMusicAt(testReel, 1.99), null);
    assert.deepEqual(cinemaMusicAt(testReel, 2), {'time': 2, 'cue': 'theme'});
    assert.deepEqual(cinemaMusicAt(testReel, 4.99), {'time': 2, 'cue': 'theme'});
    assert.deepEqual(cinemaMusicAt(testReel, 11), {'time': 5, 'cue': 'chase'});
    assert.equal(cinemaMusicAt(plainReel, 4), null);
});


test('cinemaFrame', () => {
    // The first shot, on the stage - the fade in, the chapter card fading in, the main title, and the first line
    assertClose(cinemaFrame(testReel, 0.5, timeVariables), {
        'time': 0.5,
        'sceneIndex': 0,
        'scene': 'one',
        'sceneTitle': 'One',
        'sceneTime': 0.5,
        'sceneDuration': 8,
        'shotIndex': 0,
        'shotTime': 0.5,
        'framing': 'wide',
        'set': 'stage',
        'lighting': 'night',
        'camera': {'eye': [0, 0, -10], 'target': [0, 0, 0], 'lens': 1},
        'actors': {
            'hero': {'position': [0.5, 0, 0], 'facing': [1, 0, 0], 'acceleration': [0, 0, 0], 'beats': {}, 'scale': 2, 'label': 'The Hero'},
            'extra': {'position': [1, 2, 3], 'facing': [1, 0, 0], 'acceleration': [0, 0, 0], 'beats': {}, 'scale': 1, 'label': null}
        },
        'fade': 0.5,
        'titles': [
            {'style': 'chapter', 'chapter': 1, 'text': 'One', 'opacity': 0.625, 'progress': 0.5 / 3.5},
            {'style': 'main', 'text': 'Test t0.5', 'opacity': 1, 'progress': 0.25}
        ],
        'dialogue': {'speaker': 'Alice', 'text': 'Hello, t0.5.'}
    });

    // The hero's first beat, the main title's end, the held subtitle, and the overlapping lines - the later line shows
    assertClose(cinemaFrame(testReel, 2, timeVariables), {
        'time': 2,
        'sceneIndex': 0,
        'scene': 'one',
        'sceneTitle': 'One',
        'sceneTime': 2,
        'sceneDuration': 8,
        'shotIndex': 0,
        'shotTime': 2,
        'framing': 'wide',
        'set': 'stage',
        'lighting': 'night',
        'camera': {'eye': [0, 0, -10], 'target': [0, 0, 0], 'lens': 1},
        'actors': {
            'hero': {'position': [2, 0, 0], 'facing': [1, 0, 0], 'acceleration': [0, 0, 0],
                'beats': {'wave': 1}, 'scale': 2, 'label': 'The Hero'},
            'extra': {'position': [1, 2, 3], 'facing': [1, 0, 0], 'acceleration': [0, 0, 0], 'beats': {}, 'scale': 1, 'label': null}
        },
        'fade': 0,
        'titles': [
            {'style': 'chapter', 'chapter': 1, 'text': 'One', 'opacity': 1, 'progress': 2 / 3.5},
            {'style': 'subtitle', 'text': 'Held', 'opacity': 1, 'progress': 0.5}
        ],
        'dialogue': {'speaker': 'Bob', 'text': 'Look out, t2!'}
    });

    // The second shot, on the street - the tracking camera follows the hero, and the dog is on the street set
    assertClose(cinemaFrame(testReel, 5, timeVariables), {
        'time': 5,
        'sceneIndex': 0,
        'scene': 'one',
        'sceneTitle': 'One',
        'sceneTime': 5,
        'sceneDuration': 8,
        'shotIndex': 1,
        'shotTime': 1,
        'framing': 'closeUp',
        'set': 'street',
        'lighting': null,
        'camera': {'eye': [5, 0, -7.5], 'target': [5, 1, 0], 'lens': 1},
        'actors': {
            'hero': {'position': [5, 0, 0], 'facing': [1, 0, 0], 'acceleration': [0, 0, 0],
                'beats': {'wave': 4, 'jump': 0}, 'scale': 2, 'label': 'The Hero'},
            'dog': {'position': [0, 0, 0], 'facing': [1, 0, 0], 'acceleration': [0, 0, 0], 'beats': {}, 'scale': 1, 'label': null}
        },
        'fade': 0,
        'titles': [{'style': 'subtitle', 'text': 'Held', 'opacity': 1, 'progress': 1}],
        'dialogue': null
    });

    // The second scene - a dolly with a lens, and the chapter card fading in
    assertClose(cinemaFrame(testReel, 9, null), {
        'time': 9,
        'sceneIndex': 1,
        'scene': 'two',
        'sceneTitle': 'Two',
        'sceneTime': 1,
        'sceneDuration': 2,
        'shotIndex': 0,
        'shotTime': 1,
        'framing': 'insert',
        'set': 'stage',
        'lighting': null,
        'camera': {'eye': [3, 0, 0], 'target': [0, 3, 10], 'lens': 2},
        'actors': {},
        'fade': 0,
        'titles': [{'style': 'chapter', 'chapter': 2, 'text': 'Two', 'opacity': 1, 'progress': 1 / 3.5}],
        'dialogue': null
    });

    // The third scene - no chapter card, an orbit around the hero, and fading in and out
    const angle = 0.0625 * Math.PI;
    assertClose(cinemaFrame(testReel, 10.25, null), {
        'time': 10.25,
        'sceneIndex': 2,
        'scene': 'three',
        'sceneTitle': 'Three',
        'sceneTime': 0.25,
        'sceneDuration': 1,
        'shotIndex': 0,
        'shotTime': 0.25,
        'framing': 'medium',
        'set': 'stage',
        'lighting': null,
        'camera': {'eye': [5 + 2 * Math.cos(angle), 1, -2 * Math.sin(angle)], 'target': [5, 0, 0], 'lens': 1},
        'actors': {'hero': {'position': [5, 0, 0], 'facing': [1, 0, 0], 'acceleration': [0, 0, 0], 'beats': {}, 'scale': 1, 'label': null}},
        'fade': 0.75,
        'titles': [],
        'dialogue': {'speaker': 'Bob', 'text': 'Done.'}
    });
});


test('cinemaFrame, times', () => {
    // The time is clamped to the film
    assert.deepEqual(cinemaFrame(testReel, -5, null), cinemaFrame(testReel, 0, null));
    assert.deepEqual(cinemaFrame(testReel, 99, null), cinemaFrame(testReel, 11, null));
    assert.equal(cinemaFrame(testReel, -5, null).time, 0);
    assert.equal(cinemaFrame(testReel, 99, null).time, 11);

    // Each shot begins at its start time
    assert.deepEqual(
        [3.99, 4, 7.99, 8, 10].map((time) => {
            const frame = cinemaFrame(testReel, time, null);
            return [frame.sceneIndex, frame.shotIndex];
        }),
        [[0, 0], [0, 1], [0, 1], [1, 0], [2, 0]]
    );

    // The chapter card is shown for its first seconds
    assert.equal(cinemaChapterSeconds, 3.5);
    assert.deepEqual(cinemaFrame(testReel, 3.49, null).titles.map((title) => title.style), ['chapter', 'subtitle']);
    assert.deepEqual(cinemaFrame(testReel, 3.5, null).titles.map((title) => title.style), ['subtitle']);
    assert.deepEqual(
        cinemaFrame(testReel, 8, null).titles, [{'style': 'chapter', 'chapter': 2, 'text': 'Two', 'opacity': 0, 'progress': 0}]
    );

    // Titles and lines begin at their times and end after their durations
    assert.deepEqual(cinemaFrame(testReel, 0.99, null).titles.map((title) => title.style), ['chapter', 'main']);
    assert.equal(cinemaFrame(testReel, 0.49, null).dialogue, null);
    assert.equal(cinemaFrame(testReel, 6, null).dialogue.speaker, 'Carol');
    assert.equal(cinemaFrame(testReel, 7, null).dialogue, null);
});


test('cinemaFrame, fades', () => {
    assert.deepEqual(
        [0, 0.25, 0.5, 1, 3, 4, 5, 6, 7, 7.5, 8].map((time) => cinemaFrame(testReel, time, null).fade),
        [1, 0.75, 0.5, 0, 0, 0, 0, 0, 0.5, 0.75, 0]
    );

    // A shot that fades in and out - the darker fade wins
    assert.deepEqual(
        [10, 10.25, 10.5, 10.75, 11].map((time) => cinemaFrame(testReel, time, null).fade),
        [1, 0.75, 0.5, 0.75, 1]
    );
});


test('cinemaFrame, the film', () => {
    // The title - fading in, without a chapter card
    assertClose(cinemaFrame(reel, 0, filmVariables), {
        'time': 0,
        'sceneIndex': 0,
        'scene': 'title',
        'sceneTitle': 'Title',
        'sceneTime': 0,
        'sceneDuration': 16,
        'shotIndex': 0,
        'shotTime': 0,
        'framing': 'establishing',
        'set': 'earthClose',
        'lighting': 'sunrise',
        'camera': {'eye': [-44, 2, 30], 'target': [12, -10, 0], 'lens': 1},
        'actors': {},
        'fade': 1,
        'titles': [],
        'dialogue': null
    });

    // Construction - the ship assembling on the close set (not the wide one), during the first shot's dolly
    assertClose(cinemaFrame(reel, 19, filmVariables), {
        'time': 19,
        'sceneIndex': 1,
        'scene': 'construction',
        'sceneTitle': 'Construction',
        'sceneTime': 3,
        'sceneDuration': 38,
        'shotIndex': 0,
        'shotTime': 3,
        'framing': 'medium',
        'set': 'earthClose',
        'lighting': 'day',
        'camera': {'eye': [5.05078125, 6.3671875, 22.41796875], 'target': [-0.3671875, -0.68359375, 0], 'lens': 1},
        'actors': {'ship': {'position': [0, 0, 0], 'facing': [1, 0, 0], 'acceleration': [0, 0, 0],
            'beats': {'assemble': 3}, 'scale': 1, 'label': null}},
        'fade': 0,
        'titles': [{'style': 'chapter', 'chapter': 2, 'text': 'Construction', 'opacity': 0.625, 'progress': 3 / 3.5}],
        'dialogue': {'speaker': 'Narrator', 'text': "Humanity's first starship takes shape in Earth orbit."}
    });

    // Construction's chapter card, fading in with the shot
    const chapterFrame = cinemaFrame(reel, 16.25, filmVariables);
    assertClose(chapterFrame.fade, 0.5);
    assertClose(
        chapterFrame.titles, [{'style': 'chapter', 'chapter': 2, 'text': 'Construction', 'opacity': 0.3125, 'progress': 0.25 / 3.5}]
    );

    // The wide Earth set - the enlarged ship in orbit
    const wideFrame = cinemaFrame(reel, 34, filmVariables);
    assert.equal(wideFrame.set, 'earthWide');
    assert.deepEqual(Object.keys(wideFrame.actors), ['ship']);
    assert.equal(wideFrame.actors.ship.scale, 0.1);
    assert.equal(wideFrame.actors.ship.label, 'ISV Scalar Dawn (enlarged)');

    // Home - fading out
    assertClose(cinemaFrame(reel, 347.25, filmVariables).fade, 0.5);

    // The end - the end credits roll, as the camera orbits below the stars of the Milky Way's center
    const endAngle = (4 - 28 * 3 / 32) * Math.PI / 180;
    assertClose(cinemaFrame(reel, 351, filmVariables), {
        'time': 351,
        'sceneIndex': 10,
        'scene': 'end',
        'sceneTitle': 'The End',
        'sceneTime': 3,
        'sceneDuration': 32,
        'shotIndex': 0,
        'shotTime': 3,
        'framing': 'wide',
        'set': 'end',
        'lighting': null,
        'camera': {'eye': [10 * Math.cos(endAngle), -3, -10 * Math.sin(endAngle)], 'target': [0, 0, 0], 'lens': 1},
        'actors': {},
        'fade': 0,
        'titles': [{'style': 'roll', 'text': filmCredits(), 'opacity': 1, 'progress': 2.5 / 23.5}],
        'dialogue': null
    });

    // The end titles hold to the film's last frame, which doesn't fade out
    const endTitles = (opacity, progress) => [
        {'style': 'main', 'text': 'Spaceship Higgs-Boson', opacity, progress},
        {'style': 'subtitle', 'text': 'The End', opacity, progress},
        {'style': 'credit', 'text': 'The voyage of the ISV Scalar Dawn - a theoretical mission', opacity, progress}
    ];
    assertClose(cinemaFrame(reel, 379, filmVariables).titles, endTitles(1, 7 / 8));
    const lastFrame = cinemaFrame(reel, 380, filmVariables);
    assertClose(lastFrame.titles, endTitles(1, 1));
    assert.equal(lastFrame.fade, 0);

    // Every frame - the fade and the titles' opacities are 0 to 1, and the variables fill every placeholder
    for (let time = 0; time <= reel.duration; time += 0.5) {
        const frame = cinemaFrame(reel, time, filmVariables);
        assert.ok(frame.fade >= 0 && frame.fade <= 1, `${time}`);
        assert.deepEqual(frame.titles.filter((title) => title.opacity < 0 || title.opacity > 1), [], `${time}`);
        assert.ok(frame.dialogue === null || !frame.dialogue.text.includes('{'), `${time}`);
    }
});


test('cinemaCast', () => {
    // The film's cast and speaking roles, in order of first appearance
    assert.deepEqual(cinemaCast(reel), {
        'actors': [
            {
                'name': 'ship',
                'scenes': ['Construction', 'Countdown', 'Outbound', 'Arrival', 'α Centauri', 'The Survey', 'Homeward', 'Earthrise', 'Home'],
                'beats': [
                    'assemble', 'power', 'bubble', 'ignite', 'cutoff', 'turnover', 'fluctuate', 'reignite', 'shutdown', 'about', 'misfire'
                ]
            }
        ],
        'voices': [
            {'speaker': 'Narrator', 'actor': 'male', 'lines': 8, 'scenes': ['Title', 'Construction', 'Home']},
            {'speaker': 'Tug', 'actor': 'michael', 'lines': 2, 'scenes': ['Construction']},
            {'speaker': 'Engineer', 'actor': 'robert', 'lines': 3, 'scenes': ['Construction']},
            {
                'speaker': 'Commander', 'actor': 'helen', 'lines': 16,
                'scenes': ['Construction', 'Countdown', 'Outbound', 'Arrival', 'α Centauri', 'The Survey', 'Homeward', 'Earthrise', 'Home']
            },
            {'speaker': 'Flight', 'actor': 'james', 'lines': 6, 'scenes': ['Countdown', 'Outbound', 'Homeward']},
            {'speaker': 'Collider', 'actor': 'kate', 'lines': 3, 'scenes': ['Countdown', 'Homeward']},
            {'speaker': 'FIDO', 'actor': 'david', 'lines': 8, 'scenes': ['Countdown', 'Outbound', 'Homeward', 'Earthrise']},
            {'speaker': 'Field', 'actor': 'thomas', 'lines': 5, 'scenes': ['Countdown', 'Outbound', 'Earthrise']},
            {'speaker': 'Surgeon', 'actor': 'grace', 'lines': 3, 'scenes': ['Countdown', 'Outbound', 'Homeward']},
            {'speaker': 'Launch', 'actor': 'michael', 'lines': 6, 'scenes': ['Countdown', 'Outbound']},
            {'speaker': 'CAPCOM', 'actor': 'sarah', 'lines': 7, 'scenes': ['Outbound', 'α Centauri', 'Homeward', 'Earthrise', 'Home']},
            {
                'speaker': 'Pilot', 'actor': 'female', 'lines': 15,
                'scenes': ['Outbound', 'Arrival', 'α Centauri', 'The Survey', 'Homeward', 'Earthrise']
            },
            {'speaker': 'Science', 'actor': 'amy', 'lines': 5, 'scenes': ['Arrival', 'The Survey', 'Earthrise']}
        ]
    });

    // The test film - an uncast voice
    assert.deepEqual(cinemaCast(testReel), {
        'actors': [
            {'name': 'hero', 'scenes': ['One', 'Three'], 'beats': ['wave', 'jump']},
            {'name': 'extra', 'scenes': ['One'], 'beats': []},
            {'name': 'dog', 'scenes': ['One'], 'beats': ['bark']}
        ],
        'voices': [
            {'speaker': 'Alice', 'actor': 'amy', 'lines': 1, 'scenes': ['One']},
            {'speaker': 'Bob', 'actor': 'james', 'lines': 2, 'scenes': ['One', 'Three']},
            {'speaker': 'Carol', 'actor': null, 'lines': 1, 'scenes': ['One']}
        ]
    });

    // A film without voices or cast
    assert.deepEqual(cinemaCast(plainReel), {
        'actors': [],
        'voices': [{'speaker': 'Dan', 'actor': null, 'lines': 1, 'scenes': ['Plain']}]
    });
});


test('addUnique', () => {
    const values = ['a'];
    addUnique(values, 'b');
    addUnique(values, 'a');
    addUnique(values, 'b');
    addUnique(values, 'c');
    assert.deepEqual(values, ['a', 'b', 'c']);
});


test('cinemaStoryboard', () => {
    assert.deepEqual(cinemaStoryboard(testReel, timeVariables), [
        {
            'index': 0,
            'name': 'one',
            'title': 'One',
            'start': 0,
            'duration': 8,
            'shots': [
                {
                    'index': 0,
                    'start': 0,
                    'duration': 4,
                    'framing': 'wide',
                    'set': 'stage',
                    'lighting': 'night',
                    'move': 'static',
                    'ease': 'easeInOut',
                    'lens': 1,
                    'fadeIn': 1,
                    'fadeOut': null,
                    'dialogue': [
                        {'speaker': 'Alice', 'text': 'Hello, t0.5.', 'emotion': null},
                        {'speaker': 'Bob', 'text': 'Look out, t1.5!', 'emotion': 'angry'}
                    ],
                    'sounds': ['bang'],
                    'music': ['theme'],
                    'beats': [{'actor': 'hero', 'beat': 'wave'}]
                },
                {
                    'index': 1,
                    'start': 4,
                    'duration': 4,
                    'framing': 'closeUp',
                    'set': 'street',
                    'lighting': null,
                    'move': 'track',
                    'ease': 'linear',
                    'lens': 1,
                    'fadeIn': null,
                    'fadeOut': 2,
                    'dialogue': [
                        {'speaker': 'Bob', 'text': 'Look out, t4!', 'emotion': 'angry'},
                        {'speaker': 'Carol', 'text': 'Who?', 'emotion': null}
                    ],
                    'sounds': ['thud'],
                    'music': ['chase'],
                    'beats': [{'actor': 'hero', 'beat': 'jump'}, {'actor': 'dog', 'beat': 'bark'}]
                }
            ]
        },
        {
            'index': 1,
            'name': 'two',
            'title': 'Two',
            'start': 8,
            'duration': 2,
            'shots': [
                {
                    'index': 0,
                    'start': 8,
                    'duration': 2,
                    'framing': 'insert',
                    'set': 'stage',
                    'lighting': null,
                    'move': 'dolly',
                    'ease': 'easeOut',
                    'lens': 2,
                    'fadeIn': null,
                    'fadeOut': null,
                    'dialogue': [],
                    'sounds': [],
                    'music': [],
                    'beats': []
                }
            ]
        },
        {
            'index': 2,
            'name': 'three',
            'title': 'Three',
            'start': 10,
            'duration': 1,
            'shots': [
                {
                    'index': 0,
                    'start': 10,
                    'duration': 1,
                    'framing': 'medium',
                    'set': 'stage',
                    'lighting': null,
                    'move': 'orbit',
                    'ease': 'easeIn',
                    'lens': 1,
                    'fadeIn': 1,
                    'fadeOut': 1,
                    'dialogue': [{'speaker': 'Bob', 'text': 'Done.', 'emotion': null}],
                    'sounds': [],
                    'music': [],
                    'beats': []
                }
            ]
        }
    ]);
});


test('cinemaStoryboard, the film', () => {
    const storyboard = cinemaStoryboard(reel, (frame) => ({'velocity': frame.sceneTime, 'gamma': 2, 'delay': 3}));
    assert.deepEqual(
        storyboard.map((scene) => [scene.name, scene.start, scene.duration, scene.shots.length]),
        [
            ['title', 0, 16, 1], ['construction', 16, 38, 5], ['countdown', 54, 22, 4], ['outbound', 76, 44, 5],
            ['arrival', 120, 40, 3], ['alpha', 160, 16, 2], ['survey', 176, 40, 4], ['homeward', 216, 52, 6], ['earthrise', 268, 56, 4],
            ['home', 324, 24, 3], ['end', 348, 32, 1]
        ]
    );

    // The survey - a month in orbit each shot, faded in from the last, with its time card and its report
    const survey = storyboard.find((scene) => scene.name === 'survey');
    assert.deepEqual(survey.shots.map((shot) => [shot.set, shot.lighting, shot.fadeIn, shot.fadeOut]), [
        ['alphaWide', 'month2', 1, 0.8],
        ['alphaClose', 'month4', 1, 0.8],
        ['alphaClose', 'month5', 1, 0.8],
        ['alphaWide', 'month6', 1, null]
    ]);
    assert.deepEqual(survey.shots.map((shot) => shot.dialogue.map((line) => line.text)), [
        ['Month two. Probes are down on three moons.'],
        ['Month four. The first spectra are headed home.'],
        ['Two shadows on everything.'],
        ['Survey complete. Coming home.']
    ]);

    // Outbound - its lines span its shots, and are filled at their first moment in each shot
    const [, , , outbound] = storyboard;
    assert.deepEqual(outbound.shots.map((shot) => [shot.start, shot.duration, shot.framing, shot.fadeIn]), [
        [76, 7, 'overTheShoulder', null],
        [83, 10, 'wide', 0.5],
        [93, 5, 'insert', null],
        [98, 8, 'medium', null],
        [106, 14, 'overTheShoulder', 0.5]
    ]);
    assert.deepEqual(outbound.shots.map((shot) => shot.dialogue.map((line) => line.speaker)), [
        ['Launch', 'CAPCOM'],
        ['CAPCOM', 'FIDO', 'Surgeon', 'Flight'],
        ['Flight', 'Pilot', 'Commander'],
        ['Field', 'Commander', 'Field', 'Pilot'],
        ['Flight', 'CAPCOM', 'FIDO']
    ]);
    assert.deepEqual(outbound.shots[0].dialogue, [
        {'speaker': 'Launch', 'text': 'Ignition! Scalar Dawn is underway.', 'emotion': 'exclaim'},
        {'speaker': 'CAPCOM', 'text': 'Bubble stable. Mass at 0.1 percent.', 'emotion': null}
    ]);
    assert.deepEqual(outbound.shots[1].dialogue[1], {'speaker': 'FIDO', 'text': 'Velocity 8.5 c and climbing.', 'emotion': null});
    assert.deepEqual(outbound.shots[4].dialogue[1], {'speaker': 'CAPCOM', 'text': 'Signal delay now 3 years.', 'emotion': null});

    // Its sound cues, music cues, and beats - the drive fires, cuts off, and relights after the flip
    assert.deepEqual(outbound.shots.map((shot) => [shot.sounds, shot.music, shot.beats.map((beat) => beat.beat)]), [
        [['ignition', 'drive', 'field'], ['outbound'], ['ignite']],
        [[], [], []],
        [['cutoff'], [], ['cutoff']],
        [
            ['thruster', 'thruster', 'thruster', 'thruster', 'ignition', 'drive', 'fluctuate', 'alarm', 'creak'], [],
            ['turnover', 'fluctuate', 'reignite']
        ],
        [[], [], []]
    ]);

    // Construction - the beats of the cast on each shot's set, during the shot
    const [, construction] = storyboard;
    assert.deepEqual(construction.shots.map((shot) => [shot.set, shot.lighting, shot.beats]), [
        ['earthClose', 'day', [{'actor': 'ship', 'beat': 'assemble'}]],
        ['earthClose', 'day', []],
        ['earthWide', null, []],
        ['earthClose', 'day', []],
        ['earthClose', 'sunrise', [{'actor': 'ship', 'beat': 'power'}]]
    ]);
    assert.deepEqual(construction.shots.map((shot) => shot.sounds), [
        ['thruster', 'dock', 'thruster'],
        ['dock', 'crackle', 'thruster', 'dock', 'crackle', 'thruster', 'dock', 'crackle', 'servo'],
        ['thruster', 'dock', 'crackle'],
        ['thruster', 'dock', 'crackle', 'thruster', 'dock', 'crackle'],
        ['powerUp', 'hum', 'ringSpin']
    ]);
});


test('cinemaBlockingAt', () => {
    // A mark - the defaults are the origin and +x
    assert.deepEqual(cinemaBlockingAt({'type': 'mark'}, 5), {'position': [0, 0, 0], 'facing': [1, 0, 0]});
    assert.deepEqual(
        cinemaBlockingAt({'type': 'mark', 'position': [1, 2, 3], 'facing': [0, 0, 1]}, 5),
        {'position': [1, 2, 3], 'facing': [0, 0, 1]}
    );
});


test('cinemaBlockingAt, path', () => {
    const blocking = {
        'type': 'path',
        'marks': [{'at': 1, 'position': [0, 0, 0]}, {'at': 3, 'position': [2, 0, 0]}, {'at': 5, 'position': [2, 4, 0]}]
    };
    assert.deepEqual(
        [0, 1, 2, 3, 4, 5, 9].map((time) => cinemaBlockingAt(blocking, time)),
        [
            {'position': [0, 0, 0], 'facing': [1, 0, 0]},
            {'position': [0, 0, 0], 'facing': [1, 0, 0]},
            {'position': [1, 0, 0], 'facing': [1, 0, 0]},
            {'position': [2, 0, 0], 'facing': [0, 1, 0]},
            {'position': [2, 2, 0], 'facing': [0, 1, 0]},
            {'position': [2, 4, 0], 'facing': [0, 1, 0]},
            {'position': [2, 4, 0], 'facing': [0, 1, 0]}
        ]
    );

    // Marks at the same time - the actor is at the later mark
    const jump = {'type': 'path', 'marks': [{'at': 2, 'position': [0, 0, 0]}, {'at': 2, 'position': [0, 0, 5]}]};
    assert.deepEqual(cinemaBlockingAt(jump, 0), {'position': [0, 0, 5], 'facing': [0, 0, 1]});
    assert.deepEqual(cinemaBlockingAt(jump, 3), {'position': [0, 0, 5], 'facing': [0, 0, 1]});

    // A path with a facing - the actor faces it, whichever way it travels
    const lowered = {'type': 'path', 'facing': [1, 0, 0], 'marks': [{'at': 0, 'position': [0, 4, 0]}, {'at': 4, 'position': [0, 0, 0]}]};
    assert.deepEqual(cinemaBlockingAt(lowered, 1), {'position': [0, 3, 0], 'facing': [1, 0, 0]});
});


test('cinemaBlockingAt, smooth path', () => {
    // A hold, a corner, and a straight - the curve passes through its marks
    const blocking = {
        'type': 'path', 'smooth': true,
        'marks': [
            {'at': 0, 'position': [0, 0, 0]}, {'at': 10, 'position': [0.1, 0, 0]}, {'at': 12, 'position': [4.1, 0, 0]},
            {'at': 14, 'position': [4.1, 4, 0]}, {'at': 16, 'position': [4.1, 8, 0]}
        ]
    };
    assertClose(cinemaBlockingAt(blocking, 0), {'position': [0, 0, 0], 'facing': [1, 0, 0]});
    assertClose(cinemaBlockingAt(blocking, 12).position, [4.1, 0, 0]);
    assertClose(cinemaBlockingAt(blocking, 16), {'position': [4.1, 8, 0], 'facing': [0, 1, 0]});
    assertClose(cinemaBlockingAt(blocking, 20), {'position': [4.1, 8, 0], 'facing': [0, 1, 0]});

    // The hold eases out - it doesn't overshoot its mark backward
    const holding = [1, 5, 9.5].map((time) => cinemaBlockingAt(blocking, time).position[0]);
    assert(holding.every((holdX) => holdX >= 0 && holdX <= 0.1));

    // No corner - the facing turns smoothly through the corner's mark, between its spans' directions
    const [cornerX, cornerY] = cinemaBlockingAt(blocking, 12).facing;
    assert(cornerX > 0.5 && cornerY > 0.5);
    const before = cinemaBlockingAt(blocking, 11.99).facing;
    const after = cinemaBlockingAt(blocking, 12.01).facing;
    assert(Math.abs(before[0] - after[0]) < 0.05 && Math.abs(before[1] - after[1]) < 0.05);

    // A smooth path with a facing, and marks at the same time
    const lowered = {
        'type': 'path', 'smooth': true, 'facing': [0, 0, 1],
        'marks': [{'at': 0, 'position': [0, 4, 0]}, {'at': 0, 'position': [0, 2, 0]}, {'at': 4, 'position': [0, 0, 0]}]
    };
    assertClose(cinemaBlockingAt(lowered, 0), {'position': [0, 2, 0], 'facing': [0, 0, 1]});
    assertClose(cinemaBlockingAt(lowered, 4), {'position': [0, 0, 0], 'facing': [0, 0, 1]});

    // A weave - the path doubles back at its peak, so it eases through it, without surging ahead or overshooting it
    const weave = {
        'type': 'path', 'smooth': true,
        'marks': [{'at': 0, 'position': [0, 0, 0]}, {'at': 4, 'position': [0.1, 0, 4]}, {'at': 8, 'position': [0.2, 0, 0]}]
    };
    const peak = [3.5, 4, 4.5].map((time) => cinemaBlockingAt(weave, time).position);
    assert(peak.every(([peakX, , peakZ]) => peakX >= 0 && peakX <= 0.2 && peakZ <= 4));

    // A hover - the path holds still at a point off the origin, so it has no way to face, and it faces the default way,
    // steadily, not the way its curve's rounding error points
    const hover = {
        'type': 'path', 'smooth': true,
        'marks': [{'at': 0, 'position': [0.3, 30, 0.7]}, {'at': 42, 'position': [0.3, 30, 0.7]}, {'at': 50, 'position': [0.3, 30, 0.7]}]
    };
    for (const time of [0.5, 5, 10, 13, 41, 47]) {
        assert.deepEqual(cinemaBlockingAt(hover, time), {'position': [0.3, 30, 0.7], 'facing': [1, 0, 0]});
    }
});


test('cinemaFrame, accelerations', () => {
    // On an orbit, toward its center - and none at rest
    const [scene] = testFilm.scenes;
    const cast = [
        {'name': 'moon', 'blocking': {'type': 'orbit', 'radius': 10, 'period': 20}},
        {'name': 'rock', 'blocking': {'type': 'mark', 'position': [1, 2, 3]}}
    ];
    const {moon, rock} = cinemaFrame(cinemaReel({...testFilm, 'scenes': [{...scene, cast}]}), 2, timeVariables).actors;
    const turnRate = 2 * Math.PI / 20;
    moon.acceleration.forEach((value, axis) => assert(Math.abs(value + turnRate ** 2 * moon.position[axis]) < 1e-3));
    assert.deepEqual(rock.acceleration, [0, 0, 0]);
});


test('cinemaBlockingAt, orbit', () => {
    // The defaults - a unit orbit of the origin, once a minute, counterclockwise from +x seen from above
    assertClose(cinemaBlockingAt({'type': 'orbit'}, 0), {'position': [1, 0, 0], 'facing': [0, 0, -1]});
    assertClose(cinemaBlockingAt({'type': 'orbit'}, 15), {'position': [0, 0, -1], 'facing': [-1, 0, 0]});
    assertClose(cinemaBlockingAt({'type': 'orbit'}, 30), {'position': [-1, 0, 0], 'facing': [0, 0, 1]});

    // An inclined orbit, with a phase, about a center
    const blocking = {'type': 'orbit', 'center': [1, 2, 3], 'radius': 2, 'period': 4, 'phase': 90, 'inclination': 90};
    const half = Math.SQRT1_2;
    assertClose(cinemaBlockingAt(blocking, 0), {'position': [1, 4, 3], 'facing': [-1, 0, 0]});
    assertClose(cinemaBlockingAt(blocking, 0.5), {'position': [1 - 2 * half, 2 + 2 * half, 3], 'facing': [-half, -half, 0]});
});


test('cinemaCameraAt', () => {
    const actors = {'hero': {'position': [1, 2, 3]}};

    // Static - the defaults, and a setup (the end positions don't move it)
    assert.deepEqual(cinemaCameraAt({'move': 'static'}, actors, 0.5), {'eye': [0, 0, -10], 'target': [0, 0, 0], 'lens': 1});
    assert.deepEqual(
        cinemaCameraAt(
            {'move': 'static', 'eye': [1, 2, 3], 'target': [4, 5, 6], 'eyeEnd': [9, 9, 9], 'targetEnd': [9, 9, 9], 'lens': 2}, actors, 1
        ),
        {'eye': [1, 2, 3], 'target': [4, 5, 6], 'lens': 2}
    );

    // Dolly - linear, the default ease-in-out, and without end positions
    const dolly = {'move': 'dolly', 'eye': [0, 0, 0], 'eyeEnd': [16, 0, 0], 'target': [0, 0, 0], 'targetEnd': [0, 16, 0]};
    assert.deepEqual(cinemaCameraAt({...dolly, 'ease': 'linear'}, actors, 0.25), {'eye': [4, 0, 0], 'target': [0, 4, 0], 'lens': 1});
    assert.deepEqual(cinemaCameraAt(dolly, actors, 0.25), {'eye': [2.5, 0, 0], 'target': [0, 2.5, 0], 'lens': 1});
    assert.deepEqual(cinemaCameraAt(dolly, actors, 1), {'eye': [16, 0, 0], 'target': [0, 16, 0], 'lens': 1});
    assert.deepEqual(cinemaCameraAt({'move': 'dolly', 'eye': [1, 1, 1]}, actors, 0.5), {'eye': [1, 1, 1], 'target': [0, 0, 0], 'lens': 1});
});


test('cinemaCameraAt, orbit', () => {
    const actors = {'hero': {'position': [1, 2, 3]}};

    // The defaults - radius 10 around the origin, at angle 0
    assertClose(cinemaCameraAt({'move': 'orbit'}, actors, 0.5), {'eye': [10, 0, 0], 'target': [0, 0, 0], 'lens': 1});

    // Around a subject (the center is ignored), from 0 to 180 degrees
    const orbit = {
        'move': 'orbit', 'subject': 'hero', 'center': [100, 100, 100], 'ease': 'linear', 'radius': 2, 'height': 3, 'angle': 0,
        'angleEnd': 180, 'targetOffset': [0, 1, 0]
    };
    assertClose(cinemaCameraAt(orbit, actors, 0), {'eye': [3, 5, 3], 'target': [1, 3, 3], 'lens': 1});
    assertClose(cinemaCameraAt(orbit, actors, 0.5), {'eye': [1, 5, 1], 'target': [1, 3, 3], 'lens': 1});
    assertClose(cinemaCameraAt(orbit, actors, 1), {'eye': [-1, 5, 3], 'target': [1, 3, 3], 'lens': 1});

    // A subject that isn't on the set - the orbit's center, and no move without an end angle
    assertClose(
        cinemaCameraAt({'move': 'orbit', 'subject': 'nobody', 'center': [5, 0, 0], 'angle': 90}, actors, 0.5),
        {'eye': [5, 0, -10], 'target': [5, 0, 0], 'lens': 1}
    );
});


test('cinemaCameraAt, track', () => {
    const actors = {'hero': {'position': [1, 2, 3]}};

    // The defaults - 10 behind the origin
    assert.deepEqual(cinemaCameraAt({'move': 'track'}, actors, 0.5), {'eye': [0, 0, -10], 'target': [0, 0, 0], 'lens': 1});

    // Tracking a subject, pulling back
    const track = {
        'move': 'track', 'subject': 'hero', 'ease': 'easeOut', 'lens': 1.5, 'offset': [0, 0, -4], 'offsetEnd': [0, 0, -8],
        'targetOffset': [0, 1, 0]
    };
    assert.deepEqual(cinemaCameraAt(track, actors, 0.5), {'eye': [1, 2, -4], 'target': [1, 3, 3], 'lens': 1.5});

    // Without an end offset, the camera holds its offset
    assert.deepEqual(
        cinemaCameraAt({'move': 'track', 'subject': 'hero', 'offset': [0, 0, -4]}, actors, 0.5),
        {'eye': [1, 2, -1], 'target': [1, 2, 3], 'lens': 1}
    );
});


test('cinemaEase', () => {
    assert.deepEqual(
        ['linear', 'easeIn', 'easeOut', 'easeInOut'].map((curve) => [0, 0.25, 0.5, 0.75, 1].map((progress) => cinemaEase(curve, progress))),
        [
            [0, 0.25, 0.5, 0.75, 1],
            [0, 0.0625, 0.25, 0.5625, 1],
            [0, 0.4375, 0.75, 0.9375, 1],
            [0, 0.15625, 0.5, 0.84375, 1]
        ]
    );
});


test('cinemaFadeOpacity', () => {
    // A 2-second title fades in and out over a half second
    assert.deepEqual(
        [-1, 0, 0.25, 0.5, 1, 1.5, 1.75, 2, 3].map((time) => cinemaFadeOpacity(time, 2, false)),
        [0, 0, 0.5, 1, 1, 1, 0.5, 0, 0]
    );

    // A held title only fades in
    assert.deepEqual([-1, 0, 0.25, 0.5, 1.75, 2, 3].map((time) => cinemaFadeOpacity(time, 2, true)), [0, 0, 0.5, 1, 1, 1, 1]);

    // A long title fades over 0.8 seconds
    assert.deepEqual([0.4, 5, 9.6].map((time) => cinemaFadeOpacity(time, 10, false)).map((opacity) => opacity.toFixed(6)), [
        '0.500000', '1.000000', '0.500000'
    ]);
});


test('cinemaFill', () => {
    const frame = cinemaFrame(testReel, 1, null);
    const frames = [];
    const variablesFn = (variablesFrame) => {
        frames.push(variablesFrame);
        return {'x': 1, 'y': 'two'};
    };

    // Each placeholder is filled from the variables, each time it appears - unknown placeholders are left as-is
    assert.equal(cinemaFill('a {x} b {x} {y} {z}', frame, variablesFn), 'a 1 b 1 two {z}');
    assert.equal(frames.length, 1);
    assert.equal(frames[0], frame);

    // Text without placeholders isn't filled
    assert.equal(cinemaFill('no placeholders', frame, variablesFn), 'no placeholders');
    assert.equal(frames.length, 1);

    // Without a variables function, nothing is filled
    assert.equal(cinemaFill('a {x}', frame, null), 'a {x}');
});


test('cinemaOverlay', () => {
    // A wide frame - the fade, the letterbox, every title style, and a closed caption
    const ctx = alphaContext();
    const frame = {
        'fade': 0.5,
        'titles': [
            {'style': 'chapter', 'chapter': 2, 'text': 'Construction', 'opacity': 0.25},
            {'style': 'main', 'text': 'Spaceship', 'opacity': 1},
            {'style': 'subtitle', 'text': 'The Voyage', 'opacity': 0.75},
            {'style': 'credit', 'text': 'A mission', 'opacity': 0.5},
            {'style': 'time', 'text': 'Month 2', 'opacity': 1}
        ],
        'dialogue': {'speaker': 'Flight', 'text': 'Go for ignition.'}
    };
    cinemaOverlay(ctx, frame, 800, 450, {...overlayOptions, 'letterboxTop': 44, 'letterboxBottom': 40});
    assertClose(ctx.calls, [
        ['fillRect', 0, 0, 800, 450],
        ['fillRect', 0, 0, 800, 44],
        ['fillRect', 0, 410, 800, 40],
        ['fillText', 'CHAPTER 2', 400, 100],
        ['fillText', 'Construction', 400, 140],
        ['fillText', 'SPACESHIP', 400, 171],
        ['fillText', 'THE VOYAGE', 400, 209],
        ['fillText', 'A mission', 400, 237],
        ['fillText', 'MONTH 2', 32, 84],
        ['fillRect', 208.6, 364, 382.8, 32],
        ['fillText', '>> FLIGHT: GO FOR IGNITION.', 400, 388],
        ['beginPath'],
        ['roundRect', 18, 364, 30, 20, 3],
        ['stroke'],
        ['fillText', 'CC', 33, 378.5]
    ]);
    assert.deepEqual(ctx.fills, [
        ['CHAPTER 2', '#7fd8ff', 'bold 13px Font', 'center'],
        ['Construction', '#eeeeee', 'bold 36px Font', 'center'],
        ['SPACESHIP', '#eeeeee', 'bold 48px Font', 'center'],
        ['THE VOYAGE', '#7fd8ff', 'bold 18px Font', 'center'],
        ['A mission', '#999999', '14px Font', 'center'],
        ['MONTH 2', '#7fd8ff', 'bold 18px Font', 'start'],
        ['>> FLIGHT: GO FOR IGNITION.', '#ffffff', '22px Menlo, Consolas, monospace', 'center'],
        ['CC', '#eeeeee', 'bold 11px Font', 'center']
    ]);
    assert.deepEqual(ctx.alphas, [
        ['fillRect', 0.5, '#000000'],
        ['fillRect', 1, '#000000'],
        ['fillRect', 1, '#000000'],
        ['fillText', 0.25, '#7fd8ff'],
        ['fillText', 0.25, '#eeeeee'],
        ['fillText', 1, '#eeeeee'],
        ['fillText', 0.75, '#7fd8ff'],
        ['fillText', 0.5, '#999999'],
        ['fillText', 1, '#7fd8ff'],
        ['fillRect', 1, 'rgba(0,0,0,0.85)'],
        ['fillText', 1, '#ffffff'],
        ['fillText', 1, '#eeeeee']
    ]);
    assert.equal(ctx.globalAlpha, 1);
    assert.equal(ctx.strokeStyle, '#eeeeee');
    assert.equal(ctx.lineWidth, 1.5);
});


test('cinemaOverlay, narrow', () => {
    // A narrow frame without a letterbox, with the fade off - smaller titles, and a closed caption of balanced lines
    const ctx = alphaContext();
    const frame = {
        'fade': 1,
        'titles': [
            {'style': 'chapter', 'chapter': 3, 'text': 'Outbound', 'opacity': 1},
            {'style': 'main', 'text': 'Title', 'opacity': 1},
            {'style': 'subtitle', 'text': 'Sub', 'opacity': 1},
            {'style': 'credit', 'text': 'Credit', 'opacity': 1},
            {'style': 'time', 'text': 'Month 6', 'opacity': 1}
        ],
        'dialogue': {'speaker': 'CAPCOM', 'text': 'Signal delay now 4.4 years.'}
    };
    cinemaOverlay(ctx, frame, 360, 300, {...overlayOptions, 'fade': false});
    assertClose(ctx.calls, [
        ['fillText', 'CHAPTER 3', 180, 56],
        ['fillText', 'Outbound', 180, 96],
        ['fillText', 'TITLE', 180, 114],
        ['fillText', 'SUB', 180, 152],
        ['fillText', 'Credit', 180, 180],
        ['fillText', 'MONTH 6', 16, 28],
        ['fillRect', 52.5, 232, 255, 27],
        ['fillText', '>> CAPCOM: SIGNAL DELAY', 180, 251],
        ['fillRect', 98.4, 259, 163.2, 27],
        ['fillText', 'NOW 4.4 YEARS.', 180, 278],
        ['beginPath'],
        ['roundRect', 18, 232, 30, 20, 3],
        ['stroke'],
        ['fillText', 'CC', 33, 246.5]
    ]);
    assert.deepEqual(ctx.fills, [
        ['CHAPTER 3', '#7fd8ff', 'bold 13px Font', 'center'],
        ['Outbound', '#eeeeee', 'bold 26px Font', 'center'],
        ['TITLE', '#eeeeee', 'bold 24px Font', 'center'],
        ['SUB', '#7fd8ff', 'bold 14px Font', 'center'],
        ['Credit', '#999999', '10px Font', 'center'],
        ['MONTH 6', '#7fd8ff', 'bold 13px Font', 'start'],
        ['>> CAPCOM: SIGNAL DELAY', '#ffffff', '17px Menlo, Consolas, monospace', 'center'],
        ['NOW 4.4 YEARS.', '#ffffff', '17px Menlo, Consolas, monospace', 'center'],
        ['CC', '#eeeeee', 'bold 11px Font', 'center']
    ]);
    assert.equal(ctx.globalAlpha, 1);
});


test('cinemaOverlay, roll', () => {
    // A wide frame's end credits, halfway up the picture - each heading, and each role and name - clipped to the picture
    // between the letterbox bars
    const ctx = alphaContext();
    const roll = {'style': 'roll', 'text': 'Cast\nHero | Alice\n\nVillain | Bob', 'opacity': 0.5, 'progress': 0.5};
    const frame = {'fade': 0, 'titles': [roll], 'dialogue': null};
    const options = {...overlayOptions, 'letterboxTop': 44, 'letterboxBottom': 40};
    cinemaOverlay(ctx, frame, 800, 450, options);

    // The roll rises from the bottom bar (410) until its last line is a line above the top bar (44) - 546 pixels of 36
    // pixel lines - so halfway, its top is at 137
    assertClose(ctx.calls, [
        ['fillRect', 0, 0, 800, 44],
        ['fillRect', 0, 410, 800, 40],
        ['save'],
        ['beginPath'],
        ['rect', 0, 44, 800, 366],
        ['clip'],
        ['fillText', 'CAST', 400, 173],
        ['fillText', 'Hero', 382, 209],
        ['fillText', 'Alice', 418, 209],
        ['fillText', 'Villain', 382, 281],
        ['fillText', 'Bob', 418, 281],
        ['restore']
    ]);
    assert.deepEqual(ctx.fills, [
        ['CAST', '#7fd8ff', 'bold 18px Font', 'center'],
        ['Hero', '#999999', '18px Font', 'end'],
        ['Alice', '#eeeeee', 'bold 18px Font', 'start'],
        ['Villain', '#999999', '18px Font', 'end'],
        ['Bob', '#eeeeee', 'bold 18px Font', 'start']
    ]);
    assert.deepEqual(new Set(ctx.alphas.filter(([name]) => name === 'fillText').map(([, alpha]) => alpha)), new Set([0.5]));
    assert.equal(ctx.globalAlpha, 1);

    // Lines above the picture and below it aren't drawn
    const ctxEnd = alphaContext();
    cinemaOverlay(ctxEnd, {...frame, 'titles': [{...roll, 'progress': 0.9}]}, 800, 450, options);
    assertClose(ctxEnd.calls.filter(([name]) => name === 'fillText'), [['fillText', 'Villain', 382, 62.6], ['fillText', 'Bob', 418, 62.6]]);
    const ctxStart = alphaContext();
    cinemaOverlay(ctxStart, {...frame, 'titles': [{...roll, 'progress': 0}]}, 800, 450, options);
    assert.deepEqual(ctxStart.fills, []);
    const ctxDone = alphaContext();
    cinemaOverlay(ctxDone, {...frame, 'titles': [{...roll, 'progress': 1}]}, 800, 450, options);
    assert.deepEqual(ctxDone.fills, []);
});


test('cinemaOverlay, roll narrow', () => {
    // A narrow frame's end credits, without a letterbox - smaller lines, and the last line partly below the picture
    const ctx = alphaContext();
    const roll = {'style': 'roll', 'text': 'Cast\nHero | Alice\n\nVillain | Bob', 'opacity': 1, 'progress': 0.25};
    cinemaOverlay(ctx, {'fade': 0, 'titles': [roll], 'dialogue': null}, 360, 300, overlayOptions);
    assertClose(ctx.calls, [
        ['save'],
        ['beginPath'],
        ['rect', 0, 0, 360, 300],
        ['clip'],
        ['fillText', 'CAST', 180, 218.5],
        ['fillText', 'Hero', 167, 244.5],
        ['fillText', 'Alice', 193, 244.5],
        ['fillText', 'Villain', 167, 296.5],
        ['fillText', 'Bob', 193, 296.5],
        ['restore']
    ]);
    assert.deepEqual(ctx.fills.map(([text, , font]) => [text, font]), [
        ['CAST', 'bold 13px Font'],
        ['Hero', '13px Font'],
        ['Alice', 'bold 13px Font'],
        ['Villain', '13px Font'],
        ['Bob', 'bold 13px Font']
    ]);
});


test('cinemaOverlay, empty', () => {
    // No fade, titles, or caption - only the letterbox
    const ctx = alphaContext();
    const frame = {'fade': 0, 'titles': [], 'dialogue': null};
    cinemaOverlay(ctx, frame, 800, 450, {...overlayOptions, 'letterboxTop': 44, 'letterboxBottom': 40});
    assert.deepEqual(ctx.calls, [['fillRect', 0, 0, 800, 44], ['fillRect', 0, 410, 800, 40]]);
    assert.deepEqual(ctx.fills, []);
    assert.equal(ctx.fillStyle, '#000000');
});


test('cinemaOverlay, without bars', () => {
    // The heads-up display and the controls are over the picture - the bars aren't drawn, but the titles and the
    // caption keep clear of them, and the main title is higher
    const ctx = alphaContext();
    const frame = {
        'fade': 0,
        'titles': [
            {'style': 'chapter', 'chapter': 2, 'text': 'Construction', 'opacity': 1},
            {'style': 'main', 'text': 'Spaceship', 'opacity': 1}
        ],
        'dialogue': {'speaker': 'Flight', 'text': 'Go.'}
    };
    cinemaOverlay(ctx, frame, 800, 300, {...overlayOptions, 'letterboxTop': 44, 'letterboxBottom': 70, 'bars': false, 'titleY': 0.3});
    assert.deepEqual(ctx.calls.filter((call) => call[0] === 'fillText').map((call) => call.slice(1)), [
        ['CHAPTER 2', 400, 100], ['Construction', 400, 140], ['SPACESHIP', 400, 90], ['>> FLIGHT: GO.', 400, 208], ['CC', 33, 198.5]
    ]);
    assertClose(ctx.calls.filter((call) => call[0] === 'fillRect'), [['fillRect', 294.4, 184, 211.2, 32]]);
});


test('cinemaOverlay, lower third', () => {
    // A wide frame's lower third - its name, and its lines beneath it, above the bottom bar, beside a rule
    const ctx = alphaContext();
    const frame = {'fade': 0, 'titles': [{'style': 'lowerThird', 'text': 'Song\nArtist\nAlbum', 'opacity': 0.5}], 'dialogue': null};
    cinemaOverlay(ctx, frame, 800, 450, {...overlayOptions, 'letterboxTop': 44, 'letterboxBottom': 40});
    assert.deepEqual(ctx.calls, [
        ['fillRect', 0, 0, 800, 44],
        ['fillRect', 0, 410, 800, 40],
        ['fillRect', 40, 300, 3, 80],
        ['fillText', 'Song', 54, 324],
        ['fillText', 'Artist', 54, 347],
        ['fillText', 'Album', 54, 370]
    ]);
    assert.deepEqual(ctx.fills, [
        ['Song', '#eeeeee', 'bold 24px Font', 'start'],
        ['Artist', '#999999', '15px Font', 'start'],
        ['Album', '#999999', '15px Font', 'start']
    ]);
    assert.deepEqual(ctx.alphas.slice(2), [
        ['fillRect', 0.5, '#7fd8ff'], ['fillText', 0.5, '#eeeeee'], ['fillText', 0.5, '#999999'], ['fillText', 0.5, '#999999']
    ]);
    assert.equal(ctx.globalAlpha, 1);
});


test('cinemaOverlay, lower third narrow', () => {
    // A narrow frame's lower third, without a letterbox - smaller, and nearer the edges
    const ctx = alphaContext();
    const frame = {'fade': 0, 'titles': [{'style': 'lowerThird', 'text': 'Song\nAlbum', 'opacity': 1}], 'dialogue': null};
    cinemaOverlay(ctx, frame, 360, 300, overlayOptions);
    assert.deepEqual(ctx.calls, [['fillRect', 18, 237, 3, 47], ['fillText', 'Song', 32, 254], ['fillText', 'Album', 32, 274]]);
    assert.deepEqual(ctx.fills, [['Song', '#eeeeee', 'bold 17px Font', 'start'], ['Album', '#999999', '12px Font', 'start']]);
});


test('cinemaOverlay, the film', () => {
    // Construction's first moment - fading in, with its chapter card and its first line
    const ctx = mockContext2D();
    cinemaOverlay(ctx, cinemaFrame(reel, 16.75, filmVariables), 1000, 562, {...overlayOptions, 'letterboxTop': 44, 'letterboxBottom': 44});
    assert.deepEqual(ctx.fills.map(([text]) => text), [
        'CHAPTER 2', 'Construction', ">> NARRATOR: HUMANITY'S FIRST STARSHIP TAKES SHAPE IN EARTH ORBIT.", 'CC'
    ]);
});


test('drawText', () => {
    const ctx = mockContext2D();
    drawText(ctx, 'Bold', 10, 20, {'font': 'Font', 'size': 12, 'fill': '#ff0000', 'bold': true, 'align': 'end'});
    drawText(ctx, 'Plain', 30, 40, {'font': 'Other', 'size': 9.5, 'fill': '#00ff00', 'bold': false, 'align': 'start'});
    assert.deepEqual(ctx.calls, [['fillText', 'Bold', 10, 20], ['fillText', 'Plain', 30, 40]]);
    assert.deepEqual(ctx.fills, [['Bold', '#ff0000', 'bold 12px Font', 'end'], ['Plain', '#00ff00', '9.5px Other', 'start']]);
});


test('cinemaWrapText', () => {
    // Short text is one line
    assert.deepEqual(cinemaWrapText('hello world', 20), ['hello world']);
    assert.deepEqual(cinemaWrapText('', 10), ['']);

    // Long text is wrapped to balanced lines
    assert.deepEqual(cinemaWrapText('>> CAPCOM: SIGNAL DELAY NOW 4.4 YEARS.', 29), ['>> CAPCOM: SIGNAL DELAY', 'NOW 4.4 YEARS.']);

    // If balancing would take more lines, the lines aren't balanced
    const [wordA, wordB, wordC] = ['a', 'b', 'c'].map((letter) => letter.repeat(14));
    assert.deepEqual(cinemaWrapText(`${wordA} ${wordB} ${wordC}`, 30), [`${wordA} ${wordB}`, wordC]);

    // A word longer than a line is a line of its own - if balancing would take fewer lines, the lines aren't balanced
    assert.deepEqual(cinemaWrapText('abcdefghij kl', 4), ['abcdefghij', 'kl']);
    assert.deepEqual(cinemaWrapText('abcdefghij', 4), ['abcdefghij']);
});
