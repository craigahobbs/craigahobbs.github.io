// Licensed under the MIT License
// https://github.com/craigahobbs/craigahobbs.github.io/blob/main/LICENSE

/**
 * The film's score - a music cue for each scene, in Song Markdown, as long as its scene. The cues share a theme - the
 * "Scalar Dawn" motif, a rising fifth and a falling step in D minor - stated by the horn at dawn and at ignition, in
 * F major as the ship brakes toward a new star and on the voyage home, and resolved to D major at the end. The
 * voyages' turnovers share a suspense figure - the drive falls silent, and a pulse and a ticking clock build under
 * the flip until the drive relights. The arrivals share their opening - the drive's last burn ends over a low cello -
 * and both swell as the destination fills the sky, coming to rest on the dominant of the next scene's key.
 *
 * @module lib/score
 */

import {parseSongMarkdown} from 'picosong/lib/index.js';


/**
 * The score's cues' Song Markdown, by cue name
 *
 * @type {Object}
 */
export const scoreMarkdown = {
    'title': `\
# Song: Scalar Dawn
genre: Cinematic
bpm: 60
beatsPerBar: 4
stepsPerBeat: 2

The sun rises over the curve of the Earth - the horn states the theme over held strings, a harp, and a soft choir,
and comes to rest unresolved.

## Voices
strings: strings 0.4
horn: frenchHorn 0.85
harp: harp 0.45
choir: choir 0.3
timpani: timpani 0.55

## dawn
chords: Dm | Bb | F | C
strings @D3: chord -  - -  - -  - -
horn: D4 -  - A4  - -  G4 F4
    | F4 -  D4 -  - -  . .
    | C4 -  F4 -  A4 -  C5 -
    | C5 -  - -  - -  - .
harp @D3: chord1 chord2  chord3 octave  chord3 chord2  chord1 .
choir @D4: chord -  - -  - -  - -
timpani @C2: root .  . .  . .  . .
timpani.last: root .  . .  root .  root root

## Form
dawn soft
`,

    'construction': `\
# Song: Assembly in Orbit
genre: Cinematic
bpm: 120
beatsPerBar: 4
stepsPerBeat: 2

The ship's modules fly in and dock - a string ostinato drives under the horn's theme, the toms mark the dockings,
the theme climbs in G minor as the last modules arrive, and the brass punches as the ship powers up, ending on the
dominant.

## Voices
strings: strings 0.45
horn: frenchHorn 0.8
brass: brass 0.5
timpani: timpani 0.6

## Drums
drums: 0.6

## assembly
chords: Dm | Dm | Bb | Bb | F | F | C | C
strings @D3: root root  fifth root  octave root  fifth root
horn: D4 -  - -  A4 -  - -
    | G4 -  F4 -  E4 -  D4 -
    | F4 -  - -  D4 -  - -
    | Bb3 -  - -  - -  . .
    | C4 -  - -  F4 -  - -
    | A4 -  G4 -  F4 -  A4 -
    | C5 -  - -  - -  - -
    | G4 -  - -  - -  . .
timpani @C2: root .  . .  . .  . .
drums: lowTom .  . .  lowTom .  . lowTom
drums.last: lowTom .  midTom .  highTom midTom  lowTom lowTom

## build
chords: Gm | Gm | Bb | Bb | C | C
strings @D3: root root  fifth root  octave root  fifth root
horn: G4 -  - -  D5 -  - -
    | C5 -  Bb4 -  A4 -  G4 -
    | Bb4 -  - -  F4 -  - -
    | D5 -  - -  - -  . .
    | E5 -  - -  C5 -  - -
    | G4 -  - -  - -  . .
timpani @C2: root .  . .  . .  . .
drums: lowTom .  . .  lowTom .  . lowTom
drums.last: lowTom .  midTom .  highTom midTom  lowTom lowTom

## secured
chords: Gm | Bb | C | A
strings @D3: root root  fifth root  octave root  fifth root
horn: G4 -  - -  Bb4 -  - -
    | D5 -  - -  C5 -  Bb4 -
    | C5 -  - -  - -  - .
    | C#5 -  - -  E5 -  - .
brass @C3: chord -  - -  . .  chord .
timpani @C2: root .  . .  root .  . .
drums: lowTom .  lowTom .  lowTom .  lowTom .

## hold
chords: A
strings @D3: chord -  - -  - -  - -
brass @C3: chord -  - -  - -  - .
timpani @C2: root root  root root  root root  root root

## Form
assembly medium
build medium
secured loud
hold loud
`,

    'countdown': `\
# Song: Final Poll
genre: Cinematic
bpm: 120
beatsPerBar: 4
stepsPerBeat: 2

The controllers poll for ignition - a heartbeat pulse in the low strings under a held choir and a ticking clock,
the brass enters as the controllers call go, then a tremolo and a timpani roll build through the final count to
ignition.

## Voices
strings: strings 0.45
choir: choir 0.3
brass: brass 0.55
timpani: timpani 0.6

## Drums
clock: 0.4

## poll
chords: Dm | Bb | Gm | Gm | A
strings @D2: root .  root .  root .  root .
choir @D4: chord -  - -  - -  - -
clock: rim .  rim .  rim .  rim .

## go
chords: Bb | C | A
strings @D2: root root  root root  root root  root root
choir @D4: chord -  - -  - -  - -
brass @C3: . .  . .  chord -  - -
timpani @C2: root .  . .  root .  . .
clock: rim .  rim .  rim .  rim .

## ignition
chords: A | A | A
strings @D3: chord chord  chord chord  chord chord  chord chord
brass @C3: . .  . .  chord -  - -
timpani @C2: root root  root root  root root  root root
clock: rim .  rim .  rim .  rim .

## Form
poll medium
go medium
ignition loud
`,

    'outbound': `\
# Song: Ignition
genre: Cinematic
bpm: 120
beatsPerBar: 4
stepsPerBeat: 2

The drive fires - the theme at full force in the horn over a racing string ostinato, the choir, and the timpani.
At the midpoint the drive cuts out, and the music with it - a low cello holds alone. Under the flip, the strings
pulse on darkening chords over a ticking clock and the timpani's heartbeat, the cello climbing. The drive relights,
and the theme turns to F major - the harp, the choir, and the horn, braking toward a new star.

## Voices
strings: strings 0.45
horn: frenchHorn 0.85
cello: cello 0.75
harp: harp 0.45
choir: choir 0.35
timpani: timpani 0.6

## Drums
drums: 0.6
clock: 0.35

## launch
chords: Dm | Bb | F | C | Dm | Bb | Gm | A | A
strings @D3: root root  fifth root  octave root  fifth root
horn: D4 - - -  A4 - - -
    | G4 - F4 -  D4 - . .
    | F4 - - -  C5 - - -
    | C5 - Bb4 -  A4 - G4 .
    | A4 - - -  D5 - - -
    | F5 - - -  D5 - . .
    | G4 - - -  Bb4 - D5 -
    | E5 - - -  - - - -
    | C#5 - - -  - - . .
choir @D4: chord - - -  - - - -
timpani @C2: root . . .  root . . .
drums: lowTom . . .  lowTom . . lowTom
drums.last: lowTom lowTom midTom midTom  highTom highTom lowTom lowTom

## cutoff
chords: Dm
cello: D2 - - -  - - - -
timpani @C2: root . . .  . . . .

## flip
chords: Dm | Eb | Gm | A
strings @D3: chord chord  chord chord  chord chord  chord chord
cello: D3 - - -  - - - -
     | Eb3 - - -  - - - -
     | G3 - - -  F#3 - G3 -
     | A3 - - -  - - - -
timpani @C2: root . . .  root . . .
timpani.last: root root  root root  root root  root root
clock: woodblock .  woodblock .  woodblock .  woodblock .

## braking
chords: F | C | Dm | Bb | F | C | Bb | C
strings @F3: chord -  - -  chord -  - -
harp @F3: chord1 chord2  chord3 octave  chord3 chord2  chord1 chord2
horn: F4 - - -  C5 - - -
    | Bb4 - A4 -  G4 - . .
    | A4 - - -  D5 - - -
    | F5 - - -  D5 - . .
    | C5 - - -  F5 - - -
    | E5 - D5 -  C5 - . .
    | D5 - - -  F5 - D5 -
    | E5 - - -  - - . .
choir @F3: chord - - -  - - - -
timpani @C2: root . . .  . . . .

## Form
launch loud
cutoff soft
flip medium
braking loud
`,

    'arrival': `\
# Song: Another Sky
genre: Cinematic
bpm: 60
beatsPerBar: 4
stepsPerBeat: 2

The ship arrives at a new star - the braking burn ends over a low cello and held strings, and the celesta's falling
motif and the harp greet Alpha Centauri A and B. The horn takes up the theme in F major as the gas giant grows from a
point of light, and the choir and the timpani swell as its rings fill the sky, coming to rest on the dominant.

## Voices
strings: strings 0.4
horn: frenchHorn 0.85
cello: cello 0.7
celesta: celesta 0.75
harp: harp 0.45
pad: synthPad 0.35
choir: choir 0.35
timpani: timpani 0.55

## shutdown
chords: Dm | Bb
strings @D3: chord -  - -  - -  - -
cello: D3 -  - -  - -  A2 -
     | Bb2 -  - -  - -  - .
timpani @C2: root .  . .  root .  . .

## suns
chords: Fmaj7 | G/F | Fmaj7
pad @F3: chord -  - -  - -  - -
celesta: . .  C6 -  A5 -  E5 -
       | . .  D6 -  B5 -  G5 -
       | . .  E6 -  C6 -  A5 -
harp @F2: root -  - -  fifth -  octave -

## giant
chords: F | C | Dm
strings @F3: chord -  - -  - -  - -
pad @F3: chord -  - -  - -  - -
horn: F4 -  - -  C5 -  - -
    | Bb4 -  A4 -  G4 -  - .
    | A4 -  - -  D5 -  - .
harp @F3: chord1 chord2  chord3 octave  chord3 chord2  chord1 chord2
choir @F3: chord -  - -  - -  - -

## rings
chords: Bb | Csus4 C
strings @F3: chord -  - -  chord -  - -
horn: D5 -  - -  F5 -  - -
    | F5 -  - -  E5 -  - .
choir @F3: chord -  - -  - -  - -
timpani @C2: root .  . .  root .  . .
timpani.last: root root  root root  root root  root root

## Form
shutdown soft
suns soft
giant medium
rings loud
`,

    'alpha': `\
# Song: Two Suns
genre: Ambient
bpm: 60
beatsPerBar: 4
stepsPerBeat: 2

In orbit over a gas giant, under two suns - a pad holds open chords, and a celesta floats a falling motif.

## Voices
pad: synthPad 0.4
celesta: celesta 0.8
harp: harp 0.4

## orbit
chords: Fmaj7 | Fmaj7 | Bbmaj7 | Bbmaj7
pad @F3: chord -  - -  - -  - -
celesta: . .  C6 -  A5 -  E5 -
       | - -  - -  . .  . .
       | . .  D6 -  A5 -  F5 -
       | - -  - -  . .  . .
harp @F2: root -  - -  fifth -  octave -

## Form
orbit soft
`,

    'survey': `\
# Song: Two Shadows
genre: Ambient
bpm: 72
beatsPerBar: 4
stepsPerBeat: 2

The months in orbit - a harp's ostinato turns like the passing days under a pad, and each month adds a voice: the
celesta's falling motif returns, then a choir, then the strings, until the survey is complete, coming to rest on the
dominant of the voyage home.

## Voices
pad: synthPad 0.4
harp: harp 0.45
celesta: celesta 0.75
choir: choir 0.3
strings: strings 0.35

## month2
chords: Fmaj7 | Dm7 | Bbmaj7
pad @F3: chord -  - -  - -  - -
harp @F2: chord1 chord2  chord3 octave  chord3 chord2  chord1 chord2

## month4
chords: Gm7 | C | Fmaj7
pad @F3: chord -  - -  - -  - -
harp @F2: chord1 chord2  chord3 octave  chord3 chord2  chord1 chord2
celesta: . .  D6 -  Bb5 -  F5 -
       | E5 -  - -  . .  . .
       | . .  C6 -  A5 -  E5 -

## month5
chords: Dm9 | Bbmaj7 | Fmaj7
pad @F3: chord -  - -  - -  - -
harp @F2: chord1 chord2  chord3 octave  chord3 chord2  chord1 chord2
celesta: . .  E6 -  C6 -  A5 -
       | D6 -  - -  A5 -  F5 -
       | C6 -  - -  - -  . .
choir @F3: chord -  - -  - -  - -

## month6
chords: Bbmaj7 | Gm7 | C
pad @F3: chord -  - -  - -  - -
harp @F2: chord1 chord2  chord3 octave  chord3 chord2  chord1 chord2
celesta: . .  D6 -  A5 -  F5 -
       | . .  D6 -  Bb5 -  G5 -
       | E5 -  - -  - -  - .
choir @F3: chord -  - -  - -  - -
strings @F3: chord -  - -  chord -  - -

## Form
month2 soft
month4 soft
month5 medium
month6 medium
`,

    'homeward': `\
# Song: The Long Way Home
genre: Cinematic
bpm: 120
beatsPerBar: 4
stepsPerBeat: 2

The ship turns for home - the theme returns in F major, hopeful, over the string ostinato and the choir. At the
midpoint the drive cuts out, and the flip's pulse and ticking clock return. The relight fails - the music stops on
a held, dark chord over the timpani's heartbeat, the cello sinking and the clock ticking slower - and fails again,
the heartbeat quickening, until the drive catches, and the brass and the choir carry the theme home in triumph.

## Voices
strings: strings 0.45
horn: frenchHorn 0.85
brass: brass 0.5
cello: cello 0.75
harp: harp 0.45
choir: choir 0.35
timpani: timpani 0.6

## Drums
drums: 0.55
clock: 0.35

## launch
chords: F | Dm | Bb | C | F | Dm | Gm | C | C
strings @F3: root root  fifth root  octave root  fifth root
horn: F4 - - -  C5 - - -
    | Bb4 - A4 -  F4 - . .
    | D4 - - -  F4 - Bb4 -
    | C5 - - -  G4 - . .
    | A4 - - -  C5 - - -
    | F5 - - -  D5 - . .
    | D5 - - -  Bb4 - G4 -
    | E5 - - -  - - - -
    | G4 - - -  - - . .
choir @F3: chord - - -  - - - -
timpani @C2: root . . .  root . . .
drums: lowTom . . .  lowTom . . lowTom
drums.last: lowTom lowTom midTom midTom  highTom highTom lowTom lowTom

## cutoff
chords: Dm
cello: D2 - - -  - - - -
timpani @C2: root . . .  . . . .

## flip
chords: Dm | Eb | Gm | A
strings @D3: chord chord  chord chord  chord chord  chord chord
cello: D3 - - -  - - - -
     | Eb3 - - -  - - - -
     | G3 - - -  F#3 - G3 -
     | A3 - - -  - - - -
timpani @C2: root . . .  root . . .
clock: woodblock .  woodblock .  woodblock .  woodblock .

## misfire
chords: Bbm | A | Bbm | Gm | Bbm | A
strings @D3: chord - - -  - - - -
cello: Bb2 - - -  - - - -
     | A2 - - -  - - - -
     | Bb2 - - -  Ab2 - - -
     | G2 - - -  - - - -
     | Bb2 - - -  C3 - Db3 -
     | E3 - - -  - - - -
choir @D4: chord - - -  - - - -
timpani @C2: root . . .  root . root .
timpani.last: root root  root root  root root  root root
clock: woodblock . . .  woodblock . . .

## braking
chords: F | C | Dm | Bb | C | C
strings @F3: chord -  - -  chord -  - -
horn: F4 - - -  C5 - - -
    | C5 - Bb4 -  A4 - G4 -
    | A4 - - -  D5 - - -
    | D5 - - -  F5 - - -
    | G4 - - -  C5 - E5 -
    | F5 - - -  E5 - . .
brass @C3: chord - - -  . . chord -
harp @F3: chord1 chord2  chord3 octave  chord3 chord2  chord1 chord2
choir @F3: chord - - -  - - - -
timpani @C2: root . . .  root . . .

## Form
launch loud
cutoff soft
flip medium
misfire medium
braking loud
`,

    'earthrise': `\
# Song: Light of Home
genre: Cinematic
bpm: 60
beatsPerBar: 4
stepsPerBeat: 2

The ship comes home - the drive's last burn ends over a low cello, and the harp turns the ship about. The Earth comes
into view as the celesta and the harp play the theme in F major, and the music hushes to the choir and the strings as
the ship passes behind the Moon. Then the Earth rises over the Moon's edge, and the horn, the brass, the strings, and
the choir carry the theme home, coming to rest on the dominant.

## Voices
strings: strings 0.45
horn: frenchHorn 0.85
brass: brass 0.45
cello: cello 0.7
harp: harp 0.45
celesta: celesta 0.75
choir: choir 0.35
timpani: timpani 0.55

## shutdown
chords: Dm | Bb
strings @D3: chord -  - -  - -  - -
cello: D3 -  - -  - -  A2 -
     | Bb2 -  - -  - -  - .
timpani @C2: root .  . .  root .  . .

## about
chords: Gm | A
strings @D3: chord -  - -  - -  - -
cello: G2 -  - -  Bb2 -  D3 -
     | C#3 -  - -  E3 -  - .
harp @D3: chord1 chord2  chord3 octave  chord3 chord2  chord1 .

## homeLight
chords: F | Dm | Bb
strings @F3: chord -  - -  - -  - -
celesta: F5 -  - -  C6 -  - -
       | A5 -  - -  F5 -  D5 -
       | F5 -  - -  - -  . .
harp @F3: chord1 chord2  chord3 octave  chord3 chord2  chord1 chord2
choir @F3: chord -  - -  - -  - -

## farSide
chords: Gm | Eb
strings @G3: chord -  - -  - -  - -
choir @D4: chord -  - -  - -  - -
timpani @C2: . .  . .  . .  . .
timpani.last: root .  root .  root root  root root

## earthrise
chords: F | C
strings @F3: chord -  - -  chord -  - -
horn: F4 -  - -  C5 -  - -
    | Bb4 -  A4 -  G4 -  - .
brass @C3: chord -  - -  . .  chord -
harp @F3: chord1 chord2  chord3 octave  chord3 chord2  chord1 chord2
choir @F3: chord -  - -  - -  - -
timpani @C2: root .  . .  root .  . .

## home
chords: Dm | Bb | C
strings @F3: chord -  - -  chord -  - -
horn: A4 -  - -  D5 -  - -
    | F5 -  - -  D5 -  - .
    | E5 -  - -  - -  - .
brass @C3: chord -  - -  . .  chord -
choir @F3: chord -  - -  - -  - -
timpani @C2: root .  . .  root .  . .
timpani.last: root root  root root  root root  root root

## Form
shutdown soft
about soft
homeLight medium
farSide soft
earthrise loud
home loud
`,

    'home': `\
# Song: Welcome Home
genre: Cinematic
bpm: 120
beatsPerBar: 4
stepsPerBeat: 2

Home - the theme in F major in the horn, with the brass, the choir, and the timpani, then the harp and the choir
as the crew is welcomed, and quiet held strings as the voyage is told complete.

## Voices
strings: strings 0.45
horn: frenchHorn 0.85
brass: brass 0.5
choir: choir 0.35
harp: harp 0.45
timpani: timpani 0.55

## welcome
chords: F | C | Dm | Bb
strings @F3: chord -  chord -  chord -  chord -
horn: F4 -  - -  C5 -  - -
    | C5 -  Bb4 -  A4 -  G4 -
    | A4 -  - -  F4 -  - -
    | F4 -  - -  - -  . .
brass @C3: chord -  - -  . .  chord .
choir @F3: chord -  - -  - -  - -
timpani @C2: root .  . .  . .  root .

## arrival
chords: Dm | Bb | F | C
strings @F3: chord -  - -  chord -  - -
harp @F3: chord1 chord2  chord3 octave  chord3 chord2  chord1 .
horn: A4 -  - -  F4 -  - -
    | D4 -  - -  F4 -  - -
    | C5 -  - -  A4 -  - -
    | G4 -  - -  - -  . .
choir @F3: chord -  - -  - -  - -

## rest
chords: F | Bb | Gm | F
strings @F3: chord -  - -  - -  - -
horn: A4 -  - -  C5 -  - -
    | D5 -  - -  Bb4 -  - -
    | G4 -  - -  Bb4 -  - -
    | A4 -  - -  - -  - .

## Form
welcome loud
arrival medium
rest soft
`,

    'end': `\
# Song: Another Star
genre: Cinematic
bpm: 120
beatsPerBar: 4
stepsPerBeat: 2

The end - the theme's last statement, resolving at last to D major, as the credits begin to roll, then the theme in
D major over the harp, and the full orchestra's close on a held D major chord under the film's title.

## Voices
strings: strings 0.45
horn: frenchHorn 0.85
harp: harp 0.45
brass: brass 0.5
choir: choir 0.35
timpani: timpani 0.55

## end
chords: Dm | Bb | C | D
strings @D3: chord -  - -  - -  - -
horn: D4 -  - -  A4 -  - -
    | F4 -  - -  D4 -  - -
    | E4 -  - -  G4 -  - -
    | F#4 -  - -  - -  - -
choir @D4: chord -  - -  - -  - -
timpani @C2: root .  . .  . .  . .

## credits
chords: D | Bm | G | A | D | Bm | Em | A
strings @D3: chord -  - -  chord -  - -
harp @D3: chord1 chord2  chord3 octave  chord3 chord2  chord1 .
horn: D4 -  - A4  - -  G4 F#4
    | F#4 -  D4 -  - -  . .
    | D4 -  G4 -  B4 -  D5 -
    | C#5 -  - -  - -  . .
    | A4 -  - D5  - -  C#5 B4
    | B4 -  - -  F#4 -  . .
    | G4 -  B4 -  E5 -  - -
    | E5 -  - -  C#5 -  . .

## finale
chords: G | A | D | D
strings @D3: chord -  - -  - -  - -
horn: B4 -  - -  D5 -  - -
    | C#5 -  - -  E5 -  - -
    | D5 -  - -  - -  - -
    | D5 -  - -  - -  - .
brass @C3: chord -  - -  chord -  - -
choir @D4: chord -  - -  - -  - -
timpani @C2: root .  . .  root .  . .
timpani.last: root root  root root  root .  . .

## Form
end medium
credits soft
finale loud
`
};


/**
 * The score's cues' song models, by cue name - the cues are valid (the unit tests validate them), so they're parsed
 * without validation, which takes tens of milliseconds a song
 *
 * @type {Object}
 */
export const score = Object.fromEntries(
    Object.entries(scoreMarkdown).map(([name, markdown]) => [name, parseSongMarkdown(markdown, {'validate': false}).song])
);
