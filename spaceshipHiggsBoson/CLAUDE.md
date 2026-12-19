# CLAUDE.md

Notes for coding agents working in this directory.

## Project overview

Spaceship Higgs-Boson is a browser application - a simulation of a spaceship powered by a Higgs-Boson drive - written
in JavaScript (ES modules, no bundler) and developed using [javascript-build](https://github.com/craigahobbs/javascript-build#readme).
The application specification is `SPEC.md`.

`index.html` is the page: its import map points the packages at `vendor/`, and it plays the Spaceship Higgs-Boson
movie (`lib/spaceship.js`) with the movie player (`lib/app.js`). The player plays any movie: other movies are under
`movies/`, each in its own directory with its own page, and `movies/SKILL.md` teaches how to make one. The modules:

- `lib/app.js` - the movie player - the pages (video, storyboard, cast, viewer, and about), the header, the controls
  and the keyboard, the render loop and the detail level's adaptation, the settings (local storage) and the playback
  state (session storage), and entering VR
- `lib/app.css` - the player's styles, which every movie's page links
- `lib/movie.js` - the movie interface - what a movie gives the player (its reel, score, sets, and pages), and its
  checks
- `lib/spaceship.js` - the Spaceship Higgs-Boson movie - its film and score, its viewer page, and its about page
- `lib/rhythm.js` - a music cue's rhythm - its sections, its drums' hits, and its loudness - so pictures can move with
  the music
- `lib/cinema.js` - the cinematography library - a cinema model (Schema Markdown) of films, scenes, shots, camera
  moves, actor blocking and beats, dialogue (each speaker's voice actor, a line's emotion, and the radio), titles,
  sound effects and sound cues, and music cues, and its executor - frames, the storyboard, the cast, and the 2D overlay (titles, the credits roll,
  letterbox, captions)
- `lib/film.js` - the film of the voyage, in the cinema model - its sets (the approaches to scale, with their far bodies
  drawn nearer and smaller), its cast (the ship's assembly by tugs, and its drive's beats), its scenes, its sound
  effects, its end credits, and its HUD
- `lib/score.js` - the film's score - each scene's music cue, in picosong's Song Markdown
- `lib/player.js` - the film player - its clock, and the dialogue, sound, and music it schedules ahead
- `lib/audio.js` - the audio output - the music, voice, radio, and effects buses, and the layered sound effects and
  their stock library
- `lib/voice.js` and `lib/voiceWorker.js` - the dialogue's voices - PicoVox, synthesized in a module worker
- `lib/music.js` - the music - picosong cues, crossfaded
- `lib/renderer.js` - the WebGL renderer (flat views and VR eyes) - meshes covered by surfaces' textures, and the sky
- `lib/scene.js` - scenes, cameras, and meshes
- `lib/models.js` - the detail levels, the meshes, and the scene objects (the ship and its lights, the tug, Earth, the
  globe of the gas giant and the Moon, the stars)
- `lib/surfaces.js` - the surfaces' textures, made procedurally on first use - the Earth's land, seas, ice, city lights,
  and clouds, the Moon's maria and craters, the gas giant's bands, storm, and rings, the Milky Way, and their fine
  detail
- `lib/math3d.js` - vectors and matrices
- `lib/physics.js` - the mission and drive physics
- `lib/comfort.js` - VR comfort - the viewer's rig follows the director's camera
- `lib/xr.js` - the film in VR (WebXR)
- `lib/pages.js` - the storyboard, cast, and about pages, and their stills
- `lib/elements.js` - element model rendering
- `lib/style.js` - the shared colors and fonts

Each module's unit tests are in `test/test<Module>.js`, and each movie's are in its own `test/` directory
(`movies/<movie>/test/`). The shared mocks are in `test/mocks.js`: WebGL, the 2D
canvas, Web Audio, Worker, WebXR, and a jsdom window with all of them installed, and the stage's layout and
`ResizeObserver`.

## Publishing

The site is this directory, which GitHub Pages serves from the main branch
(https://craigahobbs.github.io/spaceshipHiggsBoson/). The empty `.nojekyll` file keeps GitHub Pages from processing it
with Jekyll. `vendor/` holds the packages the page loads, and it is committed. `make vendor` copies them from
`node_modules` (`make commit` runs it), so the committed packages are the ones `package.json` names.

## Dependencies

The runtime dependencies are the maintainer's own three packages:

- bare-script, for Schema Markdown and Markdown parsing
- picosong, for the score
- picovox, for the voices

Don't add a dependency without the user's agreement. That includes three.js and other 3D libraries: the renderer is
our own.

## Sound

The film's sound has three parts:

- **Dialogue:** said aloud with PicoVox, each line in its voice actor's voice and with its emotion. Lines may overlap.
  A voice heard over the radio (`radio` in the film's voices) plays through a band filter.
- **Effects:** the film's sound cues. A cue names a sound effect - the film's own (the film's `effects`) or a stock one
  (`soundEffects` in `lib/audio.js`) - and may set its duration, volume, and pan.
- **Score:** each scene's music cue, crossfaded at cuts and ducked under the dialogue.

A sound effect is layers, synthesized with Web Audio. Each layer is a source (an oscillator or noise) with a pitch
sweep, an optional filter sweep, an envelope (delay, attack, hold, release), an optional wobble (an LFO on its volume,
pitch, or filter), and an optional repeat (count, interval, jitter, and variation, seeded, so the same each time). A
sustained layer holds, or repeats, for its cue's duration, and resumes mid-way when the film starts or moves. Compose a
new sound from these before adding code: a thud is a low sine drop with filtered noise, a clatter is repeated
bandpassed noise with jitter, and an engine is sustained filtered noise with a wobble.

The video's Mute, volume, and CC controls are independent settings: the sound, its volume, and the dialogue's closed
captions. A browser may not let audio start until the user interacts with the page. So a video that would play with
sound waits (the player's `waiting`, which shows "Click to play") until the audio context is running. The film's sound
is media - the audio output sets the audio session's type to "playback" - so a phone's silent switch doesn't mute it.

## Player controls

The video's heads-up display (the chapter, the telemetry, and the status) and controls are HTML over the canvas: the
timeline (a slider - drag it to scrub, and hover it for the time and the chapter), and the control bar's icon buttons
(their tooltips name their keys), volume, time, and detail menu. They show the player's state each frame
(`App.updateControls`), and the controls fade while the film plays and the user is idle (a tap while they're hidden only
shows them). The
keys follow video players': space or K plays, the arrows and J/L seek, the digits jump, P/N change chapters, the up and
down arrows set the volume, and F is full screen. At the film's end, a "Watch again" button shows over the end card.

The video and viewer pages fill the window, which doesn't scroll (the `stage-page` class on the document element). The
stage's size is the one its CSS layout gives it - the app measures it (a `ResizeObserver`), and never computes it from
the window, because a phone's browser toolbars make the window's size and the layout's differ. A stage shorter than 500
pixels (a phone in landscape) is compact (its `compact` class): the picture fills it, without the letterbox's bars, and
the heads-up display and the controls are over the picture with scrims, and fade together.
Where the browser has no Fullscreen API (an iPhone's), full screen is a "full window" (the stage's `full-window` class,
and Escape leaves it). `manifest.webmanifest` and the Apple web-app meta tags let the site be added to the Home Screen
as a full-screen app.

## VR

The video page offers Enter VR when `navigator.xr` supports immersive-vr. In VR the viewer is in the film's scene,
placed at the director's camera at every cut (1 scene unit = 10 m). Comfort rules, in `lib/comfort.js`:

- The viewer is never turned: the heading changes only at a cut, under a brief blink, and the horizon stays level.
- Between cuts, the viewer's position follows the camera through a critically damped spring.
- A cut or a seek is a teleport under the blink.
- A vignette narrows the view while moving fast.
- Squeezing a grip and pulling moves the viewer. A thumbstick press recenters.

Titles and captions are on a panel ahead. On the flat video, dragging looks around from the camera, and the view eases
back on release.

The renderer's world mirrors GL's handedness (its right is cross(y, forward)), so the view matrices are reflections and
the front faces are clockwise (`gl.frontFace(gl.CW)`).

## Commands

- `make commit` - run the unit tests, lint, the documentation build, and the 100% coverage check, and copy the
  packages into `vendor/`; the gate before committing
- `make test` - run the unit tests (`TEST=<name>` runs the tests whose names match)
- `make lint` - run simple-esm-lint on `lib/` and `test/`
- `make cover` - run the unit tests with the 100% coverage check
- `make run` - serve the site at http://localhost:8000/ (for the user, not for a coding agent - it never returns)
- `make clean` - remove the build directory, `node_modules`, and the downloaded javascript-build files

## javascript-build

Read the javascript-build skill before running tests or lint, or changing the Makefile:
[`../../javascript-build/SKILL.md`](../../javascript-build/SKILL.md) if that file exists, otherwise
[https://raw.githubusercontent.com/craigahobbs/javascript-build/main/SKILL.md](https://raw.githubusercontent.com/craigahobbs/javascript-build/main/SKILL.md).
A Makefile recipe must be portable: never a web browser.

## Responsible Maintenance

This project follows [Responsible Maintenance](https://craigahobbs.github.io/responsible-maintenance/): 100% unit test
coverage, minimal total dependencies, pedantic static analysis, and no unused code. The Responsible Maintenance skill
(https://craigahobbs.github.io/responsible-maintenance/SKILL.md) says how. After a meaningful code change, run the
javascript-build skill's profile-guided optimization loop, and then its simplification loop.

## Conventions

- The unit tests must pass with 100% coverage - `make commit` fails otherwise.
- Each page state has a render test, each named handler has a test, and each control's callback binding is tested.
- Modules take the browser objects they use - the window, the document, the WebGL context, the audio output - as
  arguments, so that the tests can pass mocks.
