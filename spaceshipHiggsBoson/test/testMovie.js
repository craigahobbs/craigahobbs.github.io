// Licensed under the MIT License
// https://github.com/craigahobbs/craigahobbs.github.io/blob/main/LICENSE

import {strict as assert} from 'node:assert';
import {cinemaReel} from '../lib/cinema.js';
import {movieErrors} from '../lib/movie.js';
import test from 'node:test';


// A shot on a set
function shot(set) {
    return {'duration': 4, set, 'framing': 'wide', 'camera': {'move': 'static'}};
}


// A movie of a film model, with a score, set names, billing, and roles (the checks don't draw it - it has no scene or
// portrait functions)
function movieNew(film) {
    return {
        'name': 'test',
        'reel': cinemaReel(film),
        'score': {'theme': {}},
        'sceneFn': null,
        'setNames': {'stage': 'The stage'},
        'billing': {'hero': {'name': 'Hero', 'role': 'The hero', 'portraitFn': null}},
        'roles': {'Narrator': 'The narrator'},
        'variablesFn': null,
        'telemetryFn': null,
        'aboutFn': null,
        'viewer': null
    };
}


test('movieErrors', () => {
    // A good movie
    const movie = movieNew({
        'title': 'Good',
        'voices': {'Narrator': {'actor': 'male'}},
        'effects': {'boom': {'layers': [{'source': 'noise', 'volume': 1, 'release': 1}]}},
        'scenes': [{
            'name': 'one',
            'title': 'One',
            'shots': [shot('stage'), shot('stage')],
            'cast': [{'name': 'hero', 'blocking': {'type': 'mark'}}],
            'dialogue': [{'at': 0, 'duration': 2, 'speaker': 'Narrator', 'text': 'Once upon a time'}],
            'titles': [{'at': 1, 'duration': 3, 'style': 'main', 'text': 'Good'}],
            'sounds': [{'at': 0, 'sound': 'boom'}, {'at': 7, 'sound': 'thud'}],
            'music': [{'at': 0, 'cue': 'theme'}]
        }]
    });
    assert.deepEqual(movieErrors(movie), []);
});


test('movieErrors, plain', () => {
    // A film without voices, effects, cast, or cues - and a score without cues
    const movie = {...movieNew({'title': 'Plain', 'scenes': [{'name': 'one', 'title': 'One', 'shots': [shot('stage')]}]}), 'score': {}};
    assert.deepEqual(movieErrors(movie), []);
});


test('movieErrors, errors', () => {
    const movie = movieNew({
        'title': 'Bad',
        'voices': {'Narrator': {'actor': 'male'}},
        'effects': {
            'boom': {'layers': [{'source': 'noise', 'volume': 1, 'release': 1}]},
            'fizz': {'layers': [{'source': 'noise', 'volume': 1, 'release': 1}]}
        },
        'scenes': [
            {
                'name': 'one',
                'title': 'One',
                'shots': [shot('stage'), shot('nowhere'), shot('nowhere')],
                'cast': [{'name': 'hero', 'blocking': {'type': 'mark'}}, {'name': 'extra', 'blocking': {'type': 'mark'}}],
                'dialogue': [
                    {'at': 0, 'duration': 1, 'speaker': 'Narrator', 'text': 'Hello'},
                    {'at': 1, 'duration': 1, 'speaker': 'Ghost', 'text': 'Boo'},
                    {'at': 2, 'duration': 1, 'speaker': 'Ghost', 'text': 'Boo again'},
                    {'at': 12, 'duration': 1, 'speaker': 'Narrator', 'text': 'Too late'}
                ],
                'titles': [{'at': 30, 'duration': 1, 'style': 'main', 'text': 'Late'}],
                'sounds': [{'at': 0, 'sound': 'boom'}, {'at': 1, 'sound': 'kazoo'}, {'at': 20, 'sound': 'thud'}],
                'music': [{'at': 2, 'cue': 'missing'}, {'at': 13, 'cue': 'missing'}]
            },
            {'name': 'two', 'title': 'Two', 'shots': [shot('nowhere')]}
        ]
    });
    assert.deepEqual(movieErrors(movie), [
        'Scene "one": the set "nowhere" has no name',
        'Scene "one": the actor "extra" has no billing',
        'Scene "one": the speaker "Ghost" has no voice',
        'Scene "one": the speaker "Ghost" has no role',
        'Scene "one": the sound effect "kazoo" is unknown',
        'Scene "one": the music cue "missing" isn\'t in the score',
        'Scene "one": the line at 12 s begins after the scene ends (12 s)',
        'Scene "one": the title at 30 s begins after the scene ends (12 s)',
        'Scene "one": the sound cue at 20 s begins after the scene ends (12 s)',
        'Scene "one": the music cue at 13 s begins after the scene ends (12 s)',
        'Scene "two": the set "nowhere" has no name',
        'The score\'s cue "theme" isn\'t used',
        'The film\'s sound effect "fizz" isn\'t used'
    ]);
});
