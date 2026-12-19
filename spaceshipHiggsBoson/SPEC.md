# Spaceship Higgs-Boson

A simulation of a spaceship powered by a Higgs-Boson drive

## Specification

Create a novel theoretical spacecraft design that uses the Higgs Boson as part of its propulsion. Create a 3D rendering
of such a spacecraft in orbit of Earth, and launching for Alpha Centauri.

The application's pages:

- **Video** - a film of the ship's round trip to Alpha Centauri, rendered live in 3D on a canvas. Its dialogue is said
  aloud (PicoVox) - Mission Control's and the tug's voices over the radio - with optional closed captions, and it has
  a score (picosong), sound effects, and end credits, like a real movie. Its controls are a video player's: a timeline
  to scrub, with chapter marks and a tip of the time and chapter; play, chapter, mute, volume, captions, detail, VR,
  and full screen controls that show their state; the time; and the usual keys. They fade while the film plays. On a
  phone, the page fits the screen without scrolling, and full screen fills the browser's window where the browser has
  no full screen (an iPhone) - and the site adds to the Home Screen as a full-screen app. On a short screen (a phone in
  landscape), the picture fills the screen, and the heads-up display and the controls are over it and fade away
  together - a tap shows them. Its sound plays on a phone in
  silent mode, as a video's does. The film's sound effects - the drive, the
  bubble's hum, the thrusters, the docking - are synthesized from a general sound-effect model that a film can use
  for any context (explosions, clatter, machines, weather). The ship is detailed, and tugs assemble it in orbit. Its
  turnovers are suspenseful - the drive cuts off, the ship flips on its thrusters, and its bubble falters - and coming
  home, the drive fails to relight, twice, and its ring dims until it catches. Its arrivals are drawn out, a good time
  to look around - the drive shuts down, the ship turns about, and its destination grows from a point of light to a
  globe that fills the sky, to scale. The months in orbit at Alpha Centauri are a montage - a shot each month, from a
  new place, with a time card, as the suns move through the sky and the moons along their orbits. Coming home, the
  Moon grows ahead, the ship passes behind it and low over it, and the Earth rises over its edge, with a score to
  match. The end credits roll, and the film ends on its title, "The End", and a button to watch it again. Its
  planets are textured - continents, seas, ice, clouds, city lights, the Moon's maria and craters, and a gas giant's
  bands, storm, and rings - under the Milky Way. Drag the film to look around from the director's camera. With a VR
  headset, enter VR to watch it from inside the scene, at the director's camera, comfortably (no turning, level
  horizon, blinks at cuts, a vignette when moving fast).
- **Storyboard** - the film, shot by shot - a still of each shot, its camera, action, dialogue, sounds, and music
- **Cast** - the film's actors, voices, and locations
- **Viewer** - the ship in 3D, with its components labeled and its drive's specifications
- **About** - the ship's design, the physics of its drive, and its mission

The movie player plays any movie, and other movies are under `movies/`, each in its own directory, with its own page.
`movies/SKILL.md` is a skill that teaches an AI how to make a movie the player plays. The first is
`movies/cornbread/` - a music video for the Plunk Originals album "Cornbread", with a lead-in and a lead-out: the Space
Patrol's flagship broadcasts to the cadets, their saucers join it and fly in formations that change with the music
(around the flagship, and around and back from the scenery - never through each other, the flagship, or the table),
and they bring home the cornbread for the feast. The
flagship is detailed, with the cornbread loaf's emblem on its tail fin and wings, and it sways gently with the music,
like a waltz. Between the songs there's a breath: each song's last chord rings out as its picture fades, and then the
next song begins.

When a movie starts or moves to a time mid-way through a music cue (a reload, or a seek), its music starts within a
moment - the player renders the cue from the start of its form's section that the time is in, not from the cue's start.

The 3D renderer adjusts its detail to the machine's measured performance - it tries each higher detail level while
frames are fast, and it drops a level only when frames stay slow (not for a one-time hitch). The status shows the
frame rate at every detail setting.

## Implementation

- Read `CLAUDE.md` and the javascript-build skill.
- The application is JavaScript ES modules in `lib/`, run by `index.html` with an import map that points the packages
  at `vendor/`. A movie under `movies/` shares the player's modules, packages, Makefile, and coverage check. The runtime dependencies are bare-script, picosong, and picovox - add no others.
- Write unit tests in `test/` with 100% coverage - a render test per page state, a test for each named handler, and a
  callback-binding test for each control.
- Run `make commit` and fix every test failure and lint warning until it passes.
- Do not run `make run` - it starts a web server that never returns. The user runs it.
