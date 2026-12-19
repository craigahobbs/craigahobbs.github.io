---
name: spaceship-higgs-boson-movies
description: >
  Make a movie - a film, a music video, an animated short - that plays in the Spaceship Higgs-Boson movie player, or
  change one. Use when asked to make, script, shoot, score, or fix a movie under spaceshipHiggsBoson/movies/, or to
  add a set, a shot, a scene, a song, a voice, or a sound effect to one. Covers the movie interface, the cinema model
  (scenes, shots, cameras, blocking, dialogue, titles, sound, music), syncing pictures to the music, building sets
  with the player's WebGL scene primitives, tests, and checking the pictures.
---

# Making a movie for the Spaceship Higgs-Boson player

The movie player (called spaceshipHiggsBoson, for now) plays a **movie**: a module that exports a movie object. The
player gives every movie:

- the **video** page: the picture, the letterbox, titles, captions, the heads-up display (the chapter, the telemetry,
  the status), and video controls (scrubbing, chapters, keys, volume, closed captions, full screen, and VR);
- the **storyboard** page (every shot, with a still) and the **cast** page (portraits, voices, and locations);
- an optional **about** page and an optional **viewer** page (a subject in 3D);
- **sound**: dialogue said aloud by PicoVox voices, synthesized sound effects, and a picosong score, all crossfaded and
  ducked, scheduled ahead of the picture;
- **detail levels** (Low, Medium, High, Ultra), adapted to the frame rate.

A movie supplies the film (in the cinema model), the score (picosong's Song Markdown), and the **sets** (a function
that returns each frame's 3D scene). Everything you need is in the player's `lib/`. Read these before you start:

- `lib/movie.js` - the Movie interface and `movieErrors`
- `lib/cinema.js` - the cinema model's schema (`cinemaTypes`, documented field by field) and its executor
- `lib/scene.js` - scenes and the mesh primitives
- `lib/rhythm.js` - a music cue's rhythm, so the pictures can move with the music
- `movies/cornbread/` - a complete music video: read it as the worked example
- `lib/spaceship.js` and `lib/film.js` - the Spaceship Higgs-Boson film: a narrative movie with dialogue, a viewer
  page, and an about page

The player's own rules are in `CLAUDE.md`: no new dependencies (the renderer is our own - no three.js), 100% unit
test coverage, simple-esm-lint, and no unused code. `make commit` is the gate.


## A movie's directory

Each movie has its own directory, `movies/<name>/`:

| File | What it is |
| --- | --- |
| `index.html` | The movie's page - it plays the movie with the player |
| `movie.js` | The film model, its reel, and the movie object (billing, roles, credits, telemetry, about) |
| `sets.js` | The scene function and the sets |
| `models.js` | The meshes, the surfaces (textures), and the glows' gradients |
| `score.js` | The score - each music cue's Song Markdown, and the parsed songs |
| `test/test*.js` | The unit tests - the Makefile runs and covers `movies/*/test/*.js` |
| `icon.svg`, `icon-48.png`, `icon-180.png`, `icon-512.png`, `manifest.webmanifest` | The site icon, the link preview, and the Home Screen app |

Split or merge the modules as the movie needs; these are the Cornbread movie's. The movie's URL is
`https://craigahobbs.github.io/spaceshipHiggsBoson/movies/<name>/`. `make run` serves it locally (for the user - it
never returns).

The page - change only its title, description, colors, and preview tags:

```html
<!DOCTYPE html>
<html lang="en">
    <head>
        <title>My Movie</title>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <script type="importmap">
            {
                "imports": {
                    "bare-script/": "../../vendor/bare-script/",
                    "picosong/": "../../vendor/picosong/",
                    "picovox/": "../../vendor/picovox/"
                }
            }
        </script>
        <link rel="stylesheet" href="../../lib/app.css">
    </head>
    <body>
        <script type="module">
            import {App} from '../../lib/app.js';
            import {movie} from './movie.js';
            new App(window, movie).main();
        </script>
    </body>
</html>
```

Copy the icon, manifest, Apple web-app, and Open Graph tags from `movies/cornbread/index.html`.


## The movie object

```javascript
export const movie = {
    'name': 'cornbread',               // the playback state's session storage key - unique among the movies
    reel,                              // cinemaReel(film) - the film's title is the page's
    score,                             // picosong song models, by music cue name
    'sceneFn': cornbreadScene,         // sceneFn(frame, level) - the 3D scene of a frame
    'setNames': cornbreadSetNames,     // each set's name, by set
    billing,                           // each actor's {name, role, portraitFn}
    roles,                             // each speaker's role
    'variablesFn': cornbreadVariables, // the "{name}" placeholders' values, or null
    'telemetryFn': cornbreadTelemetry, // the heads-up display's telemetry text, or null
    'aboutFn': cornbreadAbout,         // aboutFn(stills, width) - the about page's element model, or null
    'viewer': null                     // the viewer page, or null - see lib/spaceship.js
};
```

`movieErrors(movie)` (in `lib/movie.js`) finds what the player can't play or show:
- a set without a name, or an actor without billing;
- a speaker without a voice or a role;
- an unknown sound effect, or a music cue that isn't in the score;
- a cue that begins after its scene ends;
- a score cue or a film sound effect that isn't used.

A movie's test asserts that it's `[]`.


## The film - the cinema model

The film model is data, validated by `cinemaReel(film)` against the cinema model's schema (`cinemaTypes` in
`lib/cinema.js` - read its comments). In outline:

- **film**: its `title`, its `scenes`, its `voices` (each speaker's voice), and its own sound `effects`
- **scene**: its `name`, its `title` (the chapter's), its `shots` (in order), and its `cast`, `dialogue`, `titles`,
  `sounds`, and `music` - each timed in **scene seconds**. A scene shows a "CHAPTER n" card unless `chapterCard` is false.
- **shot**: its `duration`, its `framing` (establishing, wide, medium, closeUp, overTheShoulder, insert), its `set`,
  an optional `lighting` (the set reads it as `frame.lighting`), its `camera`, and optional `fadeIn` and `fadeOut`
  (seconds, to and from black)
- **camera**: its `move` and `ease` (linear, easeIn, easeOut, easeInOut), over the shot, and its `lens` (1 is normal, 2
  is twice the focal length):
  - `static` - an `eye` and a `target`;
  - `dolly` - from `eye` and `target` to `eyeEnd` and `targetEnd`;
  - `orbit` - about a `subject` actor (or a `center`) at a `radius` and `height`, from `angle` to `angleEnd` (degrees),
    looking at the center plus `targetOffset`;
  - `track` - the `subject` actor plus `offset`, to `offsetEnd` (world axes, not the actor's), looking at the subject
    plus `targetOffset`.
- **cast**: each actor's `name`, its optional `set` (the actor is only on that set's shots), its `blocking`, its
  `scale`, its `label`, and its `beats` (named actions at scene times - `frame.actors[name].beats` holds the time
  since each beat began):
  - `mark` - a `position` and a `facing`;
  - `path` - `marks` (each `at` a time, a `position`) - the actor faces its direction of travel, unless the blocking
    gives a `facing`. A path is straight from mark to mark, with a corner at each one, unless it's `smooth`: then it's
    a curve through its marks that eases into and out of its holds (two marks at one place). Approach a hold along a
    straight final span (its last marks in a line), or the arrival hooks and its facing swings;
  - `orbit` - a `center`, `radius`, `period`, `phase`, and `inclination`.
- **dialogue**: each line's `at`, `duration`, `speaker`, `text`, and `emotion`. The film's `voices` give each speaker a
  voice `actor` (male, female, sarah, helen, amy, kate, grace, james, robert, michael, david, thomas), a default
  `emotion` (neutral, angry, happy, sad, fearful, disgusted, whisper, soft, shouting, dialogue, exclaim), a `rate`,
  and `radio` (a band-filtered radio voice). Lines may overlap.
- **titles**: each one's `at`, `duration`, `style`, `text`, and `hold` (held over the end card):
  - `main`, `subtitle`, and `credit` - centered, for the title and the end card;
  - `time` - a place-and-time card at the top left;
  - `lowerThird` - a name with lines under it, at the bottom left: a song's title, a speaker's name;
  - `roll` - the end credits, rolling: each line is "role | name", or a heading.
- **sounds**: each cue's `at`, `sound` (a film effect or a stock one), `duration` (for a sustained sound), `volume`,
  and `pan`
- **music**: each cue's `at` and `cue` (a score cue's name) - a cue plays until the next one, crossfaded

Titles and dialogue may use `{name}` placeholders, filled by `variablesFn(frame)`. The end credits are usually a
`{credits}` placeholder whose text is built from `cinemaCast(reel)` (see `cornbreadCredits`).

Each frame (`cinemaFrame(reel, time, variablesFn)`) has:
- the scene and the shot, and their times;
- `set`, `lighting`, `camera` ({eye, target, lens}), and `actors` (each one's position, facing, acceleration, scale,
  label, and beats) - bank a craft into its turns from its acceleration: its sideways part, level, tips its top toward
  the turn's inside (see `bankLean` in `movies/cornbread/formations.js`);
- `fade`, `titles`, and `dialogue`.

Your scene function draws the frame from it.

**A frame is a pure function of its time.** The player seeks, scrubs, and renders storyboard stills at any time, in
any order. Never keep state between frames, and never use `Math.random()` or the clock: use seeded random numbers
(`randomNew(seed)` in `movies/cornbread/models.js`) made once, and derive every motion from the frame's times.


## The score

The score is picosong Song Markdown, one song per music cue (see picosong's documentation for the format; a song's
length in seconds is its bars × beatsPerBar × 60 / bpm). Validate each cue in a test: `parseSongMarkdown` gives no
errors and `songPlayability(song)` is empty. Parse them for the movie without validation (the tests validate them).

To copy existing songs (an album), copy their Song Markdown in, verbatim, and credit them.

**Fit the film to the music.** For a music video, start each scene's cue at 0, and cut the shots on the cue's bars.
`barShots(cue, ringOut, plan)` in `movies/cornbread/movie.js` turns shots with `bars` into shots with `duration`s, and
lets a camera be a function of the shot's start and end times.

**Breathe between the songs.** A song ends on a chord that rings for a few seconds after its last bar. If the next
scene (and its cue) starts at that last bar, the next song cuts the ring off - the change is abrupt. So hold each
scene on for a few seconds after its cue's last bar (`barShots`'s `ringOut`; Cornbread's is 3 seconds), while the chord
rings out and the picture fades out over the last bar and the ring. An actor that's moving at the scene's end needs a
mark past the ring-out, or it stops dead in it; a formation or a camera that continues into the next scene must pick up
where the ring-out leaves it. The last scene needs no ring-out: at the film's end the clock stops, and its music rings
on. Plan the shots from the
song's form - its sections: an intro, verses, choruses, a solo, a bridge, the ending. Cut more often in the loud,
fast sections and hold long shots in the quiet ones.

`lib/rhythm.js` gives a cue's rhythm, so the pictures can move with the music:
- `rhythmNew(song)` - its beat and bar lengths, its form's `sections` (each one's name, level, start, and
  duration), each drum's hit times (`hits.kick`, `hits.snare`, `hits.hihat`, `hits.crash`, ...), and each beat's
  loudness;
- `rhythmPulse(rhythm, drum, time, decay)` - 1 at a hit, fading - a flash on the snare, a burst on the crash;
- `rhythmLevel(rhythm, time)` - the music's loudness, 0 to 1, eased - glows that swell with the chorus;
- `rhythmSection(rhythm, time)` - the section playing - change the set's mood in the breakdown.

If each scene's name is its cue's name and its cue starts at 0, `rhythms[frame.scene]` and `frame.sceneTime` are all a
set needs.

For a narrative film, score it like a film: a cue per scene or per mood, crossfaded at the cuts, and quiet under the
dialogue (the player ducks the music under the dialogue).


## The sets

`sceneFn(frame, level)` returns a scene (`lib/scene.js`) for the frame's camera, at the detail level
(`qualityLevels[level]` in `lib/models.js` - its `segments`, `sphereBands`, `sphereSegments`, `earthBands`,
`earthSegments`, `stars`, `specular`, `glow`, and `particles`). Dispatch on `frame.set`, dress the set, and place the
cast from `frame.actors`.

```javascript
const scene = sceneNew(frame.camera, lightDirection); // one directional light
sceneAddStarfield(scene, quality, 0);                 // the stars, and the Milky Way sky
sceneSetSky(scene, surface, opacity);                 // or a sky of your own (an equirectangular surface)
sceneAddMesh(scene, mesh, matrix3x3, position, surface = null);
sceneAddGlow(scene, center, radius, gradient, offset, opacity = 1);  // a camera-facing glow disc
sceneAddPath(scene, points, {color, width, dash, dashOffset, open, soft, offset});  // a polyline, width in pixels
sceneAddSun(scene, direction, scale, glow, core, label);
sceneAddPoint(scene, direction, radius, color);       // a light at infinity
sceneAddLabel(scene, point, text);
```

**Meshes** are arrays of faces, built with the primitives in `lib/scene.js`:
- `meshFace(mesh, points, inner, props, normals, uvs)` - wound away from its inner point;
- `meshBox`, `meshFrustum` and `meshDisk` (along the x axis), `meshAnnulus` (in the x-z plane), `meshTorus` (about the
  x axis), `meshSphere`, and `meshStrut` (a cylinder between two points);
- `meshPlace(mesh, part, matrix, offset)` - place a part.

`meshProps(color, ambient, alpha, doubleSided, specular)` gives a face's material (`ambient: 1` glows, unlit; add
`shininess` for a glossy face). Model each actor in its own coordinates, its front +x and its up +y, and place it with
`matScale(facingMatrix(actor.facing), actor.scale)`.

**Build each mesh once per detail level, and reuse it.** The renderer caches each mesh's GPU buffers by the mesh's
identity, so a mesh made each frame is uploaded each frame. Cache the detail levels' meshes in a `Map` (see
`cornbreadMeshes`). Move, turn, and scale meshes with their matrix and position, never by rebuilding them.

**Surfaces** are textures: `{color, lights, detail}`, with `color` a texture image `{width, height, pixels}` (RGBA
bytes). A sphere's (and the sky's) image is equirectangular - `sphereImage(width, height, colorFn)` in
`movies/cornbread/models.js`. Surfaces repeat, so a large floor can tile a small image (the Cornbread movie's neon
grid). Make each surface once, on first use (textures are cached by image identity). `lib/surfaces.js` has `noise`,
`fractalNoise`, `smoothstep`, and `colorRamp` for procedural textures.

**Glows** use a gradient: a renderer gradient's name, or your own stops (`[[offset, [r, g, b], opacity], ...]`). Keep
your stops in module constants - their textures are cached by the array's identity.

**Paths** are lines of a constant pixel width:
- A segment with an end behind the camera isn't drawn, so give a path near the camera short segments.
- Each segment is drawn on its own, so a soft (blurred) path on a tight curve shows wedges at its joints. Draw curves
  crisp (not soft), and use glows for soft light.

**The world**: y is up, and the renderer mirrors GL's handedness - **looking toward -z, +x is on the screen's
left**. The near plane is 0.5 and the far plane 20000; scale the world to fit. Fake great distances: draw a far planet
nearer and smaller.

**Keep frames cheap.** A scene function should take well under a millisecond: dress only what the camera can see
(the berries near the camera, not all of them), and precompute everything that doesn't change with time (scattered
props, curves, strands) at module load.


## Sound effects

A sound cue names a stock effect (`soundEffects` in `lib/audio.js`: beep, blip, click, chime, quindar, static, alarm,
heartbeat, thud, clank, clatter, shatter, explosion, whoosh, hiss, wind, hum, rumble, servo, creak, powerUp,
powerDown, crackle, rain, thunder) or one of the film's `effects`. An effect is layers, each:
- a `source` (sine, square, sawtooth, triangle, or noise) with a `frequency` sweep;
- an optional `filter` sweep;
- an envelope (`delay`, `attack`, `hold`, `release`);
- an optional `wobble` (an LFO on the volume, pitch, or filter);
- an optional `repeat` (count, interval, jitter, and vary);
- `sustain` - it holds for the cue's duration.

Compose before you code: a thud is a low sine drop with filtered noise, a clatter is repeated bandpassed noise with
jitter, an engine or a tractor beam is sustained filtered noise and a wobbling tone.

In a music video, keep the effects few and under the music: the lead-in and the lead-out are their place.


## Dialogue

Time each line to its spoken length. PicoVox runs in Node, so measure it:

```javascript
import {stream} from 'picovox/lib/index.js';
let samples = 0;
for await (const chunk of stream(text, {'voice': 'james', 'style': 'exclaim', 'rate': 1.05, 'sampleRate': 22050})) {
    samples += chunk.length;
}
console.log(samples / 22050);
```

Give each line a little more than that. Spell words the way they should be said (write "cut off", not "cutoff").


## The pages

- **billing**: each actor's screen `name`, `role`, and `portraitFn` - make portraits stills of the film itself: the
  frame at a time, through another camera (`filmStill` in `movies/cornbread/movie.js`).
- **setNames**: a location's name for each set.
- **roles**: a role for each speaker.
- **telemetryFn**: a short line for the heads-up display - a narrative film's numbers, or a music video's genre, tempo,
  and section.
- **aboutFn**: a still (`stills.still(scene, width, height)`) and Markdown (`markdownElements(markdownParse(text))`
  from `bare-script/lib/include.js`). The still's focal length is its shorter side times the lens, so give a wide still a
  longer lens.
- **viewer**: a subject to turn and zoom in 3D, with its own heads-up display - see `lib/spaceship.js`.


## Tests

Each module's tests are in `movies/<name>/test/test<Module>.js`. `make commit` runs them, with lint, the
documentation build, and the 100% coverage check. Test what matters:
- the score's cues are valid and playable;
- `movieErrors(movie)` is `[]`;
- each scene is as long as its cue, and each shot is cut on a bar;
- every set renders at every detail level, at times all through the film, with only finite numbers, and the
  scene's camera is the frame's;
- each set's music-driven and beat-driven behavior (the pulse at a hit, a section's effect, a beat's action);
- each portrait, the credits, the telemetry, and the about page (a mock window: `windowNew()` from `test/mocks.js`, and
  `new Stills(window, movie)`).

Every branch must be covered. Code a test can't reach is unused - remove it.


## Checking the pictures

Unit tests can't see. Render the film and look at it, in headless Chrome with a static server (`python3 -m
http.server`, on a port of your own, stopped when done). Keep the scratch files in `build/check/`:

- A **contact sheet** - a page that imports the movie, renders frames at a list of times with `Renderer` and
  `flatView` into a grid of canvases, and labels each with its time, scene, and shot. Screenshot it with
  `--headless=new --use-angle=swiftshader --enable-unsafe-swiftshader --virtual-time-budget=60000 --screenshot`.
- The **player** itself - set `sessionStorage['<movie name>-video']` to `{"time": t, "playing": false}` from a page on
  the same origin, then open the movie's page, to see the heads-up display, the titles, and the controls at a time.

Look at every shot. Check the subject is in frame, the camera isn't inside anything, and glows don't wash out the
picture. Check that paths aren't beaded, that titles read over the picture, and that each cut lands on the music.

Check motion with numbers too - a still can't show a jerk. Sample the moving things at 20 to 60 frames a second and
check their speed and acceleration (a test can bound them: see `movies/cornbread/test/testFormations.js`), and their
turn rate - a facing that spins (radians a second in the tens) is a bug, often a direction taken from two points that
are the same but for rounding error. Check their distance from the camera's eye - something passing within a couple of
its radii of the eye fills the frame, or flies through the lens - and from each other, and from the hero craft's hull
(test against its mesh's points, in its coordinates): a group's members shouldn't fly through each other, or through
the hero.


## Craft

- **Lead in and lead out.** Open on a title over an establishing shot, and set up the story (a radio call, a time
  card). Close with the credits roll and a held end card (the main title, a subtitle, and a credit, with `hold`).
- **Shoot coverage.** Mix establishing, wide, medium, close-up, and insert shots. Start a sequence wide and move in.
  Give each shot one idea.
- **Move with purpose.** Track a moving subject, orbit to reveal, dolly to arrive. Use `linear` easing for constant
  motion and `easeInOut` for arrivals.
- **Cut on the music.** Cut on bars, and on phrases (every 4 or 8 bars) in the slow sections. Cut on a beat's action
  too: a landing, a launch, a crash.
- **Keep continuity.** A cut is a teleport for the VR viewer, so keep motion continuous within a shot. Let a scene's
  last shot lead into the next scene's first.
- **Light it.** A strong key from one side, a colored sky, and glows for the practical lights - engines, candles,
  beacons.
- **Use beats for actions.** Give a beat a name ("park", "launch", "cheer"), and let the set ease the action in from
  the time since the beat.
- **Keep it moving.** Even a static shot can drift: a slow dolly of a few units over the shot (see `drift` in
  `movies/cornbread/movie.js`) keeps the picture alive. Let the subject move with the music - a sway over two bars,
  a bob on the downbeat, glows that pulse with the drums.
- **Choreograph a group.** A group that flies together (the cornbread's saucers) is a timeline of formations, each a
  pattern of places relative to an actor (a V behind its leader, a corkscrew in the flagship's wake), or on a path about
  an anchor - the flagship, or a point in the world (an orbit around a landmark, crossing rings, a rose, a figure
  eight) - keyed at bars (see `movies/cornbread/formations.js`). Blend from one to the next over a bar or two with a
  smootherstep (`6t^5 - 15t^4 + 10t^3`), so the speed and the acceleration change smoothly, and stagger the members'
  blends a little, so they peel off one after another. A blend's straight way from one pattern to the next often cuts
  through the hero craft, another member, or the scenery: swoop each member over or under as it blends, each to its
  own height (a key's `swoop`). Choose a blend's swoops with a search - simulate the blend, and adjust one member's
  height at a time until it's clear - and test every frame of every scene for collisions (see `collisions` in
  `movies/cornbread/test/testFormations.js`: members against each other, the hero's posed mesh, the scenery's box,
  and the camera). Two members that swap their vertical order while they're close side by side can't be cleared by
  swooping: lead into a stacked pattern (a ladder) from a spread one (a V), so that they arrive in order. Keep each
  member's facing steady across patterns (the leader's way, or the hero's) and blend it, so that none turns about in
  a blend. Change the formation every 4 to 8 bars, and range wide - ahead of the
  subject, behind, and around the scenery - but keep it clear of the shots' cameras.


## Checklist

1. Plan the film: its scenes, each one's music, its sets, and its cast.
2. Write the score (or copy it in), and test it.
3. Write the film model - its shots cut to the music - and its reel.
4. Build the models and the sets, with each mesh made once per detail level.
5. Fill in the movie object, its page, its icon, and its manifest.
6. Write the tests, and run `make commit` until it passes.
7. Render contact sheets and the player, look at every shot, and fix what you see.
8. Run the profile-guided optimization and simplification loops (see the javascript-build skill).
