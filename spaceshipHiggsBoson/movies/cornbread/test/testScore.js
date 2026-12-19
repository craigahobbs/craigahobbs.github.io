// Licensed under the MIT License
// https://github.com/craigahobbs/craigahobbs.github.io/blob/main/LICENSE

import {albumArtist, albumTitle, score, scoreMarkdown} from '../score.js';
import {parseSongMarkdown, songPlayability} from 'picosong/lib/index.js';
import {strict as assert} from 'node:assert';
import test from 'node:test';


test('scoreMarkdown', () => {
    // Each cue is a valid song, and playable
    assert.deepEqual(Object.keys(scoreMarkdown), ['incoming', 'transmission', 'cranberry', 'gravy', 'cornbread', 'fanfare']);
    for (const markdown of Object.values(scoreMarkdown)) {
        const {song, errors} = parseSongMarkdown(markdown);
        assert.deepEqual(errors, []);
        assert.deepEqual(songPlayability(song), []);
    }
});


test('score', () => {
    assert.equal(albumTitle, 'Cornbread: An Outer Space Odyssey');
    assert.equal(albumArtist, 'Plunk Originals');
    assert.deepEqual(Object.entries(score).map(([name, song]) => [name, song.title, song.genre, song.bpm]), [
        ['incoming', 'Incoming Transmission', 'Synthwave', 108],
        ['transmission', 'Transmission from Space Patrol', 'Synthwave', 108],
        ['cranberry', 'Cranberry Jam Nebula', 'Psychedelic Rock', 76],
        ['gravy', 'Gravy Guzzler Overdrive', 'Hard Rock', 126],
        ['cornbread', 'Cornbread at the Dinner Table', 'Soft Rock', 80],
        ['fanfare', 'Space Patrol Fanfare', 'Soft Rock', 80]
    ]);
});
