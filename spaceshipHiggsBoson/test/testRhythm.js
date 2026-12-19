// Licensed under the MIT License
// https://github.com/craigahobbs/craigahobbs.github.io/blob/main/LICENSE

import {rhythmLevel, rhythmNew, rhythmPulse, rhythmSection} from '../lib/rhythm.js';
import {strict as assert} from 'node:assert';
import {parseSongMarkdown} from 'picosong/lib/index.js';
import test from 'node:test';


// A song - two sections of a bar each, at 120 beats per minute (a beat is half a second), the first with drums, quiet,
// and the second without drums, loud
const {song} = parseSongMarkdown(`\
# Song: Test
genre: Pop
bpm: 120
beatsPerBar: 4
stepsPerBeat: 1

## Voices
lead: piano 0.5

## Drums
drums: 0.5

## quiet
chords: C
lead:   C4 . . .
drums:  kick snare kick snare

## loud
chords: C
lead:   C5 E5 G5 C6

## Form
quiet soft
loud
`);


test('rhythmNew', () => {
    const rhythm = rhythmNew(song);
    assert.equal(rhythm.beatSeconds, 0.5);
    assert.equal(rhythm.barSeconds, 2);
    assert.equal(rhythm.duration, 4);
    assert.deepEqual(rhythm.sections, [
        {'name': 'quiet', 'level': 'soft', 'bar': 0, 'bars': 1, 'start': 0, 'duration': 2},
        {'name': 'loud', 'level': null, 'bar': 1, 'bars': 1, 'start': 2, 'duration': 2}
    ]);
    assert.deepEqual(rhythm.hits, {'kick': [0, 1], 'snare': [0.5, 1.5]});

    // Each beat's loudness, of the loudest beat's
    assert.equal(rhythm.levels.length, 8);
    assert.equal(Math.max(...rhythm.levels), 1);
    assert.equal(rhythm.levels[0] > rhythm.levels[1], true);
    assert.equal(rhythm.levels[4] > rhythm.levels[1], true);
});


test('rhythmPulse', () => {
    const rhythm = rhythmNew(song);

    // Before the first hit, at a hit, and fading after it
    assert.equal(rhythmPulse(rhythm, 'snare', 0.25, 0.1), 0);
    assert.equal(rhythmPulse(rhythm, 'snare', 0.5, 0.1), 1);
    assert.equal(rhythmPulse(rhythm, 'snare', 0.6, 0.1), Math.exp(-(0.6 - 0.5) / 0.1));
    assert.equal(rhythmPulse(rhythm, 'snare', 1.5, 0.1), 1);
    assert.equal(rhythmPulse(rhythm, 'kick', 3, 1), Math.exp(-2));

    // A drum without hits never pulses
    assert.equal(rhythmPulse(rhythm, 'crash', 1, 0.1), 0);
});


test('rhythmLevel', () => {
    const rhythm = rhythmNew(song);
    const {levels} = rhythm;

    // At the middle of each beat, its loudness - and eased between
    assert.equal(rhythmLevel(rhythm, 0.25), levels[0]);
    assert.equal(rhythmLevel(rhythm, 2.25), levels[4]);
    const between = rhythmLevel(rhythm, 0.5);
    assert.equal(between, (levels[0] + levels[1]) / 2);

    // Before the first beat's middle, and after the last's, held
    assert.equal(rhythmLevel(rhythm, 0), levels[0]);
    assert.equal(rhythmLevel(rhythm, 10), levels[7]);
});


test('rhythmSection', () => {
    const rhythm = rhythmNew(song);
    assert.equal(rhythmSection(rhythm, -1).name, 'quiet');
    assert.equal(rhythmSection(rhythm, 0).name, 'quiet');
    assert.equal(rhythmSection(rhythm, 1.9).name, 'quiet');
    assert.equal(rhythmSection(rhythm, 2).name, 'loud');
    assert.equal(rhythmSection(rhythm, 10).name, 'loud');
});
