// Licensed under the MIT License
// https://github.com/craigahobbs/craigahobbs.github.io/blob/main/LICENSE

import {cinemaMusic, cinemaSceneIndex} from '../lib/cinema.js';
import {parseSongMarkdown, songPlayability, songSeconds} from 'picosong/lib/index.js';
import {score, scoreMarkdown} from '../lib/score.js';
import {strict as assert} from 'node:assert';
import {reel} from '../lib/film.js';
import test from 'node:test';


// The film's music cues, in film order
const filmCues = cinemaMusic(reel, -1, reel.duration);


test('scoreMarkdown', () => {
    // Each cue is valid Song Markdown, and the score is its song model (parsed without validation)
    assert.deepEqual(Object.keys(scoreMarkdown).sort(), Object.keys(score).sort());
    for (const [name, markdown] of Object.entries(scoreMarkdown)) {
        const {song, album, errors} = parseSongMarkdown(markdown);
        assert.deepEqual(errors, [], name);
        assert.equal(album, null, name);
        assert.deepEqual(score[name], song, name);
    }
});


test('score, cues', () => {
    // The film plays every cue of the score, once each, at the start of a scene
    assert.deepEqual(
        filmCues.map((cue) => cue.cue),
        ['title', 'construction', 'countdown', 'outbound', 'arrival', 'alpha', 'survey', 'homeward', 'earthrise', 'home', 'end']
    );
    assert.deepEqual(filmCues.map((cue) => cue.cue).sort(), Object.keys(score).sort());
    for (const cue of filmCues) {
        assert.equal(cue.time, reel.scenes[cinemaSceneIndex(reel, cue.time)].start, cue.cue);
    }
});


test('score, cue lengths', () => {
    // Each cue is as long as its scene
    assert.deepEqual(
        filmCues.map((cue) => [cue.cue, songSeconds(score[cue.cue])]),
        filmCues.map((cue) => [cue.cue, reel.scenes[cinemaSceneIndex(reel, cue.time)].duration])
    );
    assert.deepEqual(
        filmCues.map((cue) => songSeconds(score[cue.cue])),
        [16, 38, 22, 44, 40, 16, 40, 52, 56, 24, 32]
    );
});


test('score, playability', () => {
    // A player could play each cue's parts as they're written
    for (const [name, song] of Object.entries(score)) {
        assert.deepEqual(songPlayability(song), [], name);
    }
});
