// Licensed under the MIT License
// https://github.com/craigahobbs/craigahobbs.github.io/blob/main/LICENSE

/**
 * The Cornbread movie's score - the four songs of Plunk Originals' album "Cornbread: An Outer Space Odyssey", each its
 * scene's music cue, and the lead-in's and the lead-out's cues. The songs are copied, as they are, from the album
 * (plunk's static/data/originals/cornbread-an-outer-space-odyssey.md).
 *
 * @module movies/cornbread/score
 */

import {parseSongMarkdown} from 'picosong/lib/index.js';


/** The album's title */
export const albumTitle = 'Cornbread: An Outer Space Odyssey';


/** The album's artist */
export const albumArtist = 'Plunk Originals';


/**
 * The score's cues' Song Markdown, by cue name - the lead-in ("incoming"), the album's songs, in order, and the
 * lead-out ("fanfare")
 *
 * @type {Object}
 */
export const scoreMarkdown = {
    'incoming': `\
# Song: Incoming Transmission
genre: Synthwave
bpm: 108
beatsPerBar: 4
stepsPerBeat: 2

The lead-in - the stars, and a signal coming in from the Space Patrol flagship. A synth pad drifts in A minor, a
plucked arpeggio blinks like a beacon, a pulse of bass comes in with the message, and the synth lead sounds the
four-note Space Patrol fanfare as the transmission ends - on the A minor that the first track begins on.

## Voices
pad:  synthPad 0.45
arp:  synthPluck 0.35
bass: synthBass 0.5
lead: synthLead 0.7

## Drums
drums: 0.5

## stars
chords:  Am | Am | F | F | C | C | G | G
pad @C3: chord - - -  - - - -
arp @A3: chord1 . . .  chord3 . . .
       | chord2 . . .  . . . .

## signal
chords:   Am | F | C | G | Am | F
pad @C3:  chord - - -  - - - -
arp @A3:  chord1 chord2 chord3 chord2  chord1 chord2 chord3 octave
bass @E1: root . . .  root . . .
drums:    kick . . .  . . . .

## fanfare
chords:   Am | Am
pad @C3:  chord - - -  - - - -
bass @E1: root - - -  - - - -
lead:     E5 - A5 B5  C6 - - -
        | -  - -  -   -  - - .
drums:    kick+crash . . .  . . . .
        | .          . . .  . . . .

## Form
stars   soft
signal  medium
fanfare medium
`,

    'transmission': `\
# Song: Transmission from Space Patrol
genre: Synthwave
bpm: 108
beatsPerBar: 4
stepsPerBeat: 4

The opener - a crackling broadcast from the Space Patrol flagship, summoning every hungry crew in
the galaxy to the feast. A neon synthwave cruise in A minor at 108 beats per minute: pulsing synth
bass, a glassy plucked arpeggio and a wide pad set the album's sound, and a bright synth lead plays
the tune. The chorus climbs to the four-note Space Patrol fanfare that returns at the end of the
album. An overdriven guitar solo takes the ship to warp, a drumless breakdown drifts past the
cranberry nebula, and two last choruses land the signal on a held A minor.

## Voices
bass:   synthBass 0.65
pad:    synthPad 0.4
arp:    synthPluck 0.45
lead:   synthLead 0.85
guitar: overdriveGuitar 0.75

## Drums
drums:  0.8

## intro
chords:     Am | F | C | G | Am | F | C | G
arp @A3:    chord1 chord2 chord3 chord2  chord1 chord2 chord3 octave  chord1 chord2 chord3 chord2  chord1 chord2 chord3 chord2
pad @C3:    chord - - -  - - - -  - - - -  - - - -
bass @E1:   root . root .  root . octave .  root . root .  root . octave .
drums:      kick . hihat .  .     . hihat .  kick . hihat .  .     .     hihat .
drums.last: kick . hihat .  snare . hihat .  kick . snare .  snare snare snare snare

## verse
chords:      Am | Am | F | F | C | C | G | G
arp @A3:     chord1 chord2 chord3 chord2  chord1 chord2 chord3 octave  chord1 chord2 chord3 chord2  chord1 chord2 chord3 chord2
pad @C3:     chord - - -  - - - -  - - - -  - - - -
bass @E1:    root . root .  root . octave .  root . root .  root . octave .
lead:        A4 - - -  C5 - - -  E5 - - -  D5 - C5 -
           | C5 - - -  -  - - -  .  . . .  .  . .  .
           | A4 - - -  C5 - - -  F5 - - -  E5 - C5 -
           | C5 - - -  -  - - -  .  . . .  .  . .  .
           | G4 - - -  C5 - - -  E5 - - -  D5 - C5 -
           | E5 - - -  -  - - -  .  . . .  D5 - E5 -
           | D5 - - -  B4 - - -  G4 - - -  A4 - B4 -
           | D5 - - -  -  - - -  .  . . .  .  . .  .
drums:       kick       . hihat .  snare . hihat .  kick . hihat .  snare . hihat .
drums.first: kick+crash . hihat .  snare . hihat .  kick . hihat .  snare . hihat .
drums.last:  kick       . hihat .  snare . hihat .  kick . snare .  snare . snare snare

## chorus
chords:      F | G | Am | Am | F | G | C | E
arp @A3:     chord1 chord2 chord3 chord2  chord1 chord2 chord3 octave  chord1 chord2 chord3 chord2  chord1 chord2 chord3 chord2
pad @C3:     chord - - -  - - - -  - - - -  - - - -
bass @E1:    root . root .  root . octave .  root . root .  root . octave .
lead:        A4 - - -  C5 - -  -  F5 - - -  E5  - F5 -
           | G5 - - -  -  - -  -  D5 - - -  B4  - D5 -
           | E5 - - -  A5 - B5 -  C6 - - -  -   - -  -
           | A5 - - -  -  - -  -  E5 - - -  .   . .  .
           | A5 - - -  G5 - F5 -  C5 - - -  F5  - G5 -
           | B5 - - -  -  - -  -  D5 - - -  G5  - -  -
           | C6 - - -  -  - B5 -  G5 - - -  E5  - -  -
           | E5 - - -  -  - -  -  B4 - - -  G#4 - -  -
guitar @E2:  root+fifth - - -  - - - -  - - - -  - - - -
drums:       kick       . hihat .  snare . hihat .  kick  .     hihat  .       snare  .      openHihat .
           | kick       . hihat .  snare . hihat .  kick  .     hihat  kick    snare  .      openHihat .
drums.first: kick+crash . hihat .  snare . hihat .  kick  .     hihat  .       snare  .      openHihat .
drums.last:  kick       . hihat .  snare . hihat .  snare snare midTom midTom  lowTom lowTom snare     snare

## solo
chords:      Am | Am | F | F
           | C  | C  | G | G
           | Am | Am | F | F
           | C  | C  | G | G
arp @A3:     chord1 chord2 chord3 chord2  chord1 chord2 chord3 octave  chord1 chord2 chord3 chord2  chord1 chord2 chord3 chord2
pad @C3:     chord - - -  - - - -  - - - -  - - - -
bass @E1:    root . root .  root . octave .  root . root .  root . octave .
guitar:      E5 -  -  -  -  - A5 -  -  -  C6 -  B5 - A5 -
           | E5 -  -  -  .  . .  .  E5 G5 A5 -  C6 - -  -
           | C6 -  -  -  -  - A5 -  F5 -  -  -  A5 - -  -
           | C6 -  D6 -  C6 - A5 -  F5 G5 A5 -  .  . .  .
           | E5 -  -  -  G5 - -  -  C6 -  -  -  -  - D6 -
           | E6 -  -  -  D6 - C6 -  G5 -  -  -  E5 - -  -
           | D5 -  -  -  G5 - -  -  B5 -  -  -  -  - A5 -
           | G5 A5 B5 -  D6 - -  -  -  -  -  -  .  . .  .
           | A5 -  -  -  -  - -  -  .  .  .  .  E5 - G5 -
           | A5 -  C6 -  E6 - -  -  C6 -  -  -  A5 - -  -
           | F5 -  -  -  A5 - C6 -  F5 -  -  -  .  . .  .
           | A5 G5 F5 -  -  - -  -  C5 -  -  -  .  . .  .
           | G5 -  -  -  -  - E5 -  G5 -  -  -  C6 - -  -
           | E6 -  D6 -  C6 - -  -  G5 -  -  -  E5 - G5 -
           | D6 -  -  -  B5 - -  -  G5 -  -  -  D6 - -  -
           | D6 -  -  -  -  - -  -  -  -  -  -  .  . .  .
drums:       kick       . openHihat .  snare . openHihat .  kick  .     openHihat .      snare  .      openHihat .
drums.first: kick+crash . openHihat .  snare . openHihat .  kick  .     openHihat .      snare  .      openHihat .
drums.last:  kick       . hihat     .  snare . hihat     .  snare snare snare     snare  lowTom lowTom lowTom    lowTom

## breakdown
chords:  F | F | Am | Am | F | F | G | G
arp @A3: chord1 chord2 chord3 chord2  chord1 chord2 chord3 octave  chord1 chord2 chord3 chord2  chord1 chord2 chord3 chord2
pad @C3: chord - - -  - - - -  - - - -  - - - -
lead:    A4 - - -  - - - -  C5 - - -  - - - -
       | F5 - - -  - - - -  -  - - -  . . . .
       | E5 - - -  - - - -  A5 - - -  - - - -
       | C6 - - -  - - - -  -  - - -  . . . .
       | A5 - - -  - - - -  F5 - - -  - - - -
       | C5 - - -  - - - -  -  - - -  . . . .
       | D5 - - -  - - - -  G5 - - -  - - - -
       | B4 - - -  - - - -  -  - - -  - - . .

## ending
chords:  Am | Am
lead:    A4 - - -  - - - -  - - - -  - - - -
       | -  - - -  - - - -  - - - -  - - - -
pad @C3: chord - - -  - - - -  - - - -  - - - -
       | -     - - -  - - - -  - - - -  - - - -
bass:    A1 - - -  - - - -  - - - -  - - - -
       | -  - - -  - - - -  - - - -  - - - .
guitar:  A2+E3+A3 - - -  - - - -  - - - -  - - - -
       | -        - - -  - - - -  - - - -  - - - -
drums:   kick+crash . . .  . . . .  . . . .  . . . .
       | .          . . .  . . . .  . . . .  . . . .

## Form
intro     soft
verse     medium rest pad
chorus    loud   rest guitar
verse     medium
chorus    loud
intro     medium
solo      loud
breakdown soft
chorus    loud
chorus    loud
ending    medium
`,

    'cranberry': `\
# Song: Cranberry Jam Nebula
genre: Psychedelic Rock
bpm: 76
beatsPerBar: 4
stepsPerBeat: 3

The slow, swaying second track - the crew drifts through a sticky crimson nebula on the way to the
feast. Psychedelic rock in D minor with a Dorian lift, in a lazy 12/8 at 76 beats per minute: a
buzzing sitar plays a two-bar riff and the tune, a drawbar organ holds the chords, and a clean
guitar ripples arpeggios. The chorus brightens into F and C and hangs on an A major that pulls back
home. Midway, a sixteen-bar fuzz-guitar jam floats over the D minor to G vamp, the sitar riff
returns with the whole band, and it all settles on a long D minor chord.

## Voices
sitar:      sitar 0.85
organ:      organ 0.45
bass:       bass 0.6
guitar:     electricGuitar 0.4
fuzzGuitar: overdriveGuitar 0.8

## Drums
drums:      0.7

## intro
chords:     Dm | G | Dm | G | Dm | G | Dm | G
organ @C4:  chord - -  - - -  - - -  - - -
bass @E1:   root - -  . . fifth  root - -  octave . fifth
sitar:      D4 - F4  A4 - G4  F4 - E4  D4 - -
          | G4 - B4  D5 - C5  B4 - A4  G4 - -
drums:      kick . hihat  . . hihat  snare . hihat  .     .      hihat
drums.last: kick . hihat  . . hihat  snare . snare  snare midTom lowTom

## verse
chords:      Dm | G | Dm | G | Bb | C | Dm | Dm
organ @C4:   chord - -  - - -  - - -  - - -
bass @E1:    root - -  . . fifth  root - -  octave . fifth
guitar @D3:  chord1 chord2 chord3  octave chord3 chord2  chord1 chord2 chord3  octave chord3 chord2
sitar:       A4 - -  -   - G4  F4 - -   D4 - -
           | B4 - -  -   - A4  G4 - -   .  . .
           | A4 - -  C5  - -   D5 - -   A4 - -
           | B4 - -  -   - -   .  . A4  G4 - -
           | F4 - -  Bb4 - -   D5 - -   C5 - Bb4
           | C5 - -  -   - -   E5 - -   G4 - -
           | D5 - -  -   - C5  A4 - -   F4 - E4
           | D4 - -  -   - -   .  . .   .  . .
drums:       kick       . hihat  . . hihat  snare . hihat  .      kick   hihat
drums.first: kick+crash . hihat  . . hihat  snare . hihat  .      kick   hihat
drums.last:  kick       . hihat  . . hihat  snare . snare  midTom midTom lowTom

## chorus
chords:      F | C | G | Dm | F | C | A | A
organ @C4:   chord - -  - - -  - - -  - - -
bass @E1:    root - -  . . fifth  root - -  octave . fifth
guitar @D3:  chord1 chord2 chord3  octave chord3 chord2  chord1 chord2 chord3  octave chord3 chord2
sitar:       C5 - -  F5 - -   A5  - -  G5 - F5
           | E5 - -  -  - -   G5  - -  E5 - C5
           | D5 - -  -  - B4  G4  - -  B4 - D5
           | F5 - -  -  - -   .   . .  A4 - -
           | C5 - -  F5 - -   A5  - -  C6 - A5
           | G5 - -  -  - -   E5  - -  C5 - E5
           | E5 - -  -  - -   C#5 - -  A4 - -
           | E5 - -  -  - -   -   - -  .  . .
drums:       kick       . ride  . .    ride  snare .     ride   kick   .      ride
           | kick       . ride  . kick ride  snare .     ride   .      .      ride+tambourine
drums.first: kick+crash . ride  . .    ride  snare .     ride   kick   .      ride
drums.last:  kick       . ride  . .    ride  snare snare snare  lowTom lowTom lowTom

## jam
chords:      Dm | G | Dm | G
           | Dm | G | Dm | G
           | Dm | G | Dm | G
           | Dm | G | Dm | G
organ @C4:   chord - -  - - -  - - -  - - -
bass @E1:    root - -  . . fifth  root - -  octave . fifth
guitar @D3:  chord1 chord2 chord3  octave chord3 chord2  chord1 chord2 chord3  octave chord3 chord2
sitar:       D4 - F4  A4 - G4  F4 - E4  D4 - -
           | G4 - B4  D5 - C5  B4 - A4  G4 - -
fuzzGuitar:  D5 -  -   -  -  F5  A5 - -  G5 F5 D5
           | B4 -  -   D5 -  -   G5 - -  -  -  .
           | A5 -  -   -  -  -   F5 - -  E5 D5 C5
           | D5 -  -   B4 -  -   G4 - -  .  .  .
           | A4 -  C5  D5 -  -   F5 - -  A5 -  -
           | B5 -  -   -  -  A5  G5 - -  D5 -  -
           | F5 -  -   E5 -  -   D5 - -  .  .  A4
           | B4 -  D5  G5 -  -   -  - -  .  .  .
           | D6 -  -   -  -  C6  A5 - -  F5 -  D5
           | G5 -  A5  B5 -  -   D6 - -  B5 -  G5
           | A5 -  -   C6 -  A5  F5 - -  D5 -  -
           | D5 -  -   G5 -  -   B5 - -  -  -  -
           | D6 C6 A5  D6 C6 A5  F5 - -  A5 -  -
           | B5 A5 G5  B5 A5 G5  D5 - -  G5 -  -
           | A5 -  -   -  -  -   D6 - -  -  -  -
           | D6 -  -   -  -  -   -  - -  .  .  .
drums:       kick       . ride   .     . ride   snare  . ride    kick   .      ride
           | kick       . ride   kick  . ride   snare  . ride    .      kick   ride
drums.first: kick+crash . ride   .     . ride   snare  . ride    kick   .      ride
drums.last:  snare      . snare  snare . snare  midTom . midTom  lowTom lowTom lowTom

## ending
chords:     Dm | Dm
sitar:      D4 - -  - - -  - - -  - - -
          | -  - -  - - -  - - -  - - -
organ @C4:  chord - -  - - -  - - -  - - -
          | -     - -  - - -  - - -  - - -
bass:       D2 - -  - - -  - - -  - - -
          | -  - -  - - -  - - -  - - .
guitar @D3: chord - -  - - -  - - -  - - -
          | -     - -  - - -  - - -  - - -
drums:      kick+crash . .  . . .  . . .  . . .
          | .          . .  . . .  . . .  . . .

## Form
intro  soft   rest drums
verse  medium rest guitar
chorus loud
verse  medium
chorus loud
jam    loud   rest sitar
intro  medium
chorus loud
ending soft
`,

    'gravy': `\
# Song: Gravy Guzzler Overdrive
genre: Hard Rock
bpm: 126
beatsPerBar: 4
stepsPerBeat: 2

The peak of the album - a greasy, full-throttle hard rock stomp for the crew that never passes on
seconds. E minor at 126 beats per minute: a chugging two-bar guitar riff with a nasty flat fifth,
doubled by the bass, under a singing overdriven lead guitar. The chorus opens out into C, D and G
and spikes on a B major turnaround; an organ takes the tune for a moodier A minor bridge, then the
lead guitar tears through a sixteen-bar solo before the riff and a double chorus slam it home on a
ringing E.

## Voices
rhythm:     overdriveGuitar 0.6
leadGuitar: overdriveGuitar 0.85
organ:      organ 0.4
bass:       bass 0.65

## Drums
drums:      0.85

## intro
chords:      Em | Em | Em | Em | Em | Em | Em | Em
rhythm:      E2+B2 -  E2+B2 -  .      E2+B2  G2+D3 A2+E3
           | E2+B2 -  E2+B2 -  Bb2+F3 -      A2+E3 -
bass:        E1 -  E1 -  .   E1  G1 A1
           | E1 -  E1 -  Bb1 -   A1 -
drums:       kick       hihat  snare hihat  kick  kick   snare         hihat
           | kick       hihat  snare hihat  kick  hihat  snare         kick
drums.first: kick+crash hihat  snare hihat  kick  kick   snare         hihat
drums.last:  kick       hihat  snare hihat  snare snare  highTom+snare midTom+snare

## verse
chords:      Em | Em | G | A | Em | Em | C | D
rhythm @E2:  root+fifth root+fifth  . root+fifth  root+fifth root+fifth  . root+fifth
bass @E1:    root root  root root  root root  root root
organ @C4:   chord -  - -  - -  - -
leadGuitar:  E4 -  G4 -   B4 -  A4  G4
           | E4 -  -  -   .  .  D4  E4
           | G4 -  B4 -   D5 -  B4  G4
           | A4 -  -  -   E4 -  .   .
           | B4 -  -  G4  B4 -  E5  -
           | E5 -  D5 B4  G4 -  .   .
           | G4 -  C5 -   E5 -  D5  C5
           | D5 -  -  -   A4 -  F#4 -
drums:       kick       hihat  snare hihat  kick  kick   snare  hihat
drums.first: kick+crash hihat  snare hihat  kick  kick   snare  hihat
drums.last:  kick       hihat  snare hihat  snare snare  lowTom lowTom

## chorus
chords:      C | D | G | Em | C | D | B | B
rhythm @E3:  chord -  chord -  chord chord  - chord
bass @E1:    root root  root root  octave octave  root root
organ @C4:   chord -  - -  - -  - -
leadGuitar:  E5  -  -  -  G5  -  E5  -
           | F#5 -  -  -  A5  -  F#5 -
           | G5  -  -  -  B5  -  A5  G5
           | E5  -  -  -  -   -  .   .
           | E5  -  G5 -  C6  -  B5  A5
           | A5  -  -  -  F#5 -  D5  -
           | D#5 -  -  -  F#5 -  B5  -
           | F#5 -  -  -  -   -  .   .
drums:       kick       openHihat  snare openHihat  kick  kick     snare  openHihat
drums.first: kick+crash openHihat  snare openHihat  kick  kick     snare  openHihat
drums.last:  kick       openHihat  snare openHihat  snare highTom  midTom lowTom

## bridge
chords:     Am | Am | C | C | Am | Am | B | B
rhythm @E3: chord -  - -  - -  - -
bass @E1:   root -  - -  fifth -  - -
organ:      A4  -  - -  C5 -  E5  -
          | E5  -  - -  C5 -  B4  A4
          | G4  -  - -  C5 -  E5  -
          | G5  -  - -  -  -  .   .
          | A5  -  - -  E5 -  C5  -
          | A4  -  - -  C5 -  E5  D5
          | D#5 -  - -  B4 -  F#4 -
          | B4  -  - -  -  -  .   .
drums:      kick ride  snare ride  kick  ride   snare ride
drums.last: kick ride  snare ride  snare snare  snare snare

## solo
chords:      Em | Em | G | A
           | Em | Em | C | D
           | Em | Em | G | A
           | Em | Em | C | D
rhythm @E2:  root+fifth root+fifth  . root+fifth  root+fifth root+fifth  . root+fifth
bass @E1:    root root  root root  root root  root root
organ @C4:   chord -  - -  chord -  - -
leadGuitar:  B4  -    E5 -   G5  -  E5 D5
           | E5  G5   A5 B5  -   -  .  .
           | D6  -    B5 -   G5  -  D5 -
           | E5  -    A5 -   C#6 -  A5 -
           | B5  -    A5 G5  E5  -  G5 -
           | B5  D6   E6 -   B5  -  .  .
           | C6  -    B5 A5  G5  -  E5 -
           | D5  F#5  A5 -   D6  -  -  .
           | E6  -    -  -   -   -  .  .
           | B5  -    G5 -   E5  -  G5 B5
           | D6  -    -  B5  G5  -  B5 D6
           | C#6 -    -  -   A5  -  E5 -
           | G5  F#5  E5 -   B5  -  -  -
           | E5  -    G5 -   B5  -  E6 -
           | E6  -    -  -   C6  -  G5 -
           | F#5 -    A5 -   D6  -  -  -
drums:       kick       openHihat  snare openHihat  kick    kick       snare  openHihat
           | kick       openHihat  snare openHihat  kick    openHihat  snare  kick
drums.first: kick+crash openHihat  snare openHihat  kick    kick       snare  openHihat
drums.last:  snare      snare      snare snare      highTom midTom     lowTom lowTom

## ending
chords:     Em | Em
rhythm:     E2+B2+E3 -  - -  - -  - -
          | -        -  - -  - -  - -
leadGuitar: E5 -  - -  - -  - -
          | -  -  - -  - -  - -
bass:       E1 -  - -  - -  - -
          | -  -  - -  - -  - .
organ @C4:  chord -  - -  - -  - -
          | -     -  - -  - -  - -
drums:      kick+crash .  . .  . .  .          .
          | .          .  . .  . .  kick+crash .

## Form
intro  medium
verse  medium rest organ
chorus loud
intro  loud
verse  medium
chorus loud
bridge medium
solo   loud
intro  loud
chorus loud
chorus loud
ending
`,

    'cornbread': `\
# Song: Cornbread at the Dinner Table
genre: Soft Rock
bpm: 80
beatsPerBar: 4
stepsPerBeat: 2

The closer - the steaming golden loaf is finally set on the table, and the whole galaxy stands up to
cheer. A big-hearted soft rock anthem in G major at 80 beats per minute: piano chords and a wordless
choir under a singing overdriven guitar tune. It opens with the synth lead alone over the piano; the
bridge brings back the Space Patrol fanfare from the opening track, now in E minor, and after a
soaring guitar solo, two last choruses with every voice resolve the whole odyssey on a long G major
chord.

## Voices
piano: piano 0.5
choir: choir 0.4
bass:  bass 0.6
lead:  overdriveGuitar 0.85
synth: synthLead 0.7

## Drums
drums: 0.75

## intro
chords:    G | D/F# | Em | C | G | D | C | D
piano @G3: chord -  chord -  chord -  chord -
choir @D3: chord -  - -  - -  - -
synth:     D5  -  - -  -  -  .  .
         | A4  -  - -  -  -  .  .
         | B4  -  - -  E5 -  -  -
         | G5  -  - -  E5 -  .  .
         | D5  -  - -  B4 -  .  .
         | A4  -  - -  D5 -  .  .
         | C5  -  - -  E5 -  G5 -
         | F#5 -  - -  -  -  .  .

## verse
chords:     G | D/F# | Em | C | G | D | C | D
piano @G3:  chord -  chord -  chord -  chord -
choir @D3:  chord -  - -  - -  - -
bass @A1:   bass -  - .  fifth -  bass .
lead:       B4  -  -  D5  -   -  B4 A4
          | A4  -  -  -   F#4 -  .  .
          | G4  -  -  B4  -   -  E5 D5
          | E5  -  -  -   C5  -  .  .
          | B4  -  -  D5  -   -  G5 F#5
          | F#5 -  -  -   D5  -  .  .
          | E5  -  -  G5  -   -  E5 D5
          | D5  -  C5 -   A4  -  .  .
drums:      kick hihat  snare hihat  kick  kick   snare  hihat
drums.last: kick hihat  snare hihat  snare snare  midTom lowTom

## chorus
chords:      C | G | D | Em | C | G | D | D
piano @G3:   chord -  chord -  chord -  chord -
choir @D3:   chord -  - -  - -  - -
bass @A1:    bass -  - bass  fifth -  octave -
synth @G4:   chord -  - -  - -  - -
lead:        E5 -  G5 -  C6  -  -  -
           | B5 -  -  -  G5  -  D5 -
           | A5 -  -  -  F#5 -  A5 -
           | G5 -  -  -  -   -  .  .
           | E5 -  G5 -  C6  -  D6 -
           | D6 -  -  -  B5  -  G5 -
           | A5 -  -  -  F#5 -  E5 D5
           | D5 -  -  -  -   -  .  .
drums:       kick       openHihat  snare openHihat  kick  kick     snare  openHihat
drums.first: kick+crash openHihat  snare openHihat  kick  kick     snare  openHihat
drums.last:  kick       openHihat  snare openHihat  snare highTom  midTom lowTom

## bridge
chords:     Em | C | G | D | Em | C | Am | D
piano @G3:  chord -  chord -  chord -  chord -
choir @D3:  chord -  - -  - -  - -
bass @A1:   bass -  - .  fifth -  bass .
synth:      B4 -  E5 F#5  G5  -  -  -
          | E5 -  -  -    C5  -  .  .
          | D5 -  G5 A5   B5  -  -  -
          | A5 -  -  -    F#5 -  .  .
          | B4 -  E5 F#5  G5  -  B5 -
          | C6 -  -  -    G5  -  E5 -
          | A5 -  -  -    E5  -  C5 -
          | D5 -  -  -    F#5 -  A5 -
drums:      kick ride  snare ride  kick  ride   snare ride
drums.last: kick ride  snare ride  snare snare  snare snare

## solo
chords:      G | D/F# | Em | C | G | D | C | D
piano @G3:   chord -  chord -  chord -  chord -
choir @D3:   chord -  - -  - -  - -
bass @A1:    bass -  - .  fifth -  bass .
lead:        D5  -  G5 -   B5 -  A5  G5
           | F#5 -  -  -   A5 -  D6  -
           | E6  -  -  D6  B5 -  G5  -
           | C6  -  -  -   G5 -  E5  -
           | B5  -  D6 -   G5 -  B5  D6
           | D6  -  -  -   A5 -  F#5 -
           | E5  -  G5 -   C6 -  E6  -
           | D6  -  -  -   -  -  .   .
drums:       kick       openHihat  snare openHihat  kick    kick    snare  openHihat
drums.first: kick+crash openHihat  snare openHihat  kick    kick    snare  openHihat
drums.last:  snare      snare      snare snare      highTom midTom  lowTom lowTom

## ending
chords:    G | G
lead:      G5 -  - -  - -  - -
         | -  -  - -  - -  - -
piano @G3: chord -  - -  - -  - -
         | .     .  . .  . .  . .
choir @D3: chord -  - -  - -  - -
         | -     -  - -  - -  - -
bass:      G1 -  - -  - -  - -
         | -  -  - -  - -  - .
synth @G4: chord -  - -  - -  - -
         | -     -  - -  - -  - -
drums:     kick+crash .  . .  . .  . .
         | .          .  . .  . .  . .

## Form
intro  soft   rest choir
verse  medium rest choir
chorus loud   rest synth
verse  medium
chorus loud   rest synth
bridge medium
solo   loud
chorus loud
chorus loud
ending
`,

    'fanfare': `\
# Song: Space Patrol Fanfare
genre: Soft Rock
bpm: 80
beatsPerBar: 4
stepsPerBeat: 2

The lead-out - the end credits. The feast is over, and the fanfare sounds once more, slow and warm in G major, on the
synth lead over piano and choir, climbs a last time, and comes to rest on a long G major chord.

## Voices
piano: piano 0.45
choir: choir 0.35
bass:  bass 0.5
synth: synthLead 0.6

## Drums
drums: 0.4

## reprise
chords:    G | D/F# | Em | C | G | D | C | D
piano @G3: chord -  chord -  chord -  chord -
choir @D3: chord -  - -  - -  - -
bass @A1:  bass -  - .  fifth -  bass .
synth:     D5 -  G5 A5  B5  -  -  -
         | A5 -  -  -   F#5 -  .  .
         | G5 -  B5 C6  D6  -  -  -
         | E5 -  -  -   C5  -  .  .
         | D5 -  G5 A5  B5  -  D6 -
         | A5 -  -  -   F#5 -  D5 -
         | E5 -  -  -   G5  -  C5 -
         | D5 -  -  -   F#5 -  A5 -
drums:     kick ride  . ride  kick ride  . ride

## home
chords:    C | D | Em | C | G | D | G | G
piano @G3: chord -  - -  chord -  - -
choir @D3: chord -  - -  - -  - -
bass @A1:  bass -  - -  fifth -  - -
synth:     E5  -  -  -   G5 -  -  -
         | F#5 -  -  -   A5 -  -  -
         | G5  -  -  -   B5 -  -  -
         | C6  -  -  -   E5 -  -  -
         | D5  -  G5 A5  B5 -  -  -
         | A5  -  -  -   F#5 - -  -
         | G5  -  -  -   -  -  -  -
         | -   -  -  -   -  -  -  .
drums:      ride       . . .  ride . . .
drums.last: kick+crash . . .  .    . . .

## Form
reprise medium
home    soft
`
};


/**
 * The score's cues' song models, by cue name - the cues are valid (the unit tests validate them), so they're parsed
 * without validation
 *
 * @type {Object}
 */
export const score = Object.fromEntries(
    Object.entries(scoreMarkdown).map(([name, markdown]) => [name, parseSongMarkdown(markdown, {'validate': false}).song])
);
