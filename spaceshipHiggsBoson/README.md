# Spaceship Higgs-Boson

[![Responsible Maintenance](https://craigahobbs.github.io/responsible-maintenance/badge.svg)](https://craigahobbs.github.io/responsible-maintenance/)

**[Spaceship Higgs-Boson](https://craigahobbs.github.io/spaceshipHiggsBoson/)** is a simulation of a spaceship
powered by a Higgs-Boson drive - a film of the ISV Scalar Dawn's round trip to Alpha Centauri, rendered live in 3D,
with its voiced dialogue, its sound effects, and its score, a 3D ship viewer, and the physics of its drive and its
mission.

- **Video** - the film, on a canvas: drag it to look around from the director's camera. With a VR headset, enter VR
  and watch it from inside - you're where the director's camera is, and you look where you like.
- **Storyboard** - the film, shot by shot - click a still to play the film from its shot
- **Cast** - the film's actors, voices, and locations
- **Viewer** - the ship in 3D, with its components labeled
- **About** - the ship's design, the physics of its drive, and its mission

The dialogue is spoken by [PicoVox](https://github.com/craigahobbs/picovox#readme), and the score is played by
[picosong](https://github.com/craigahobbs/picosong#readme) - both synthesized in the browser.

The movie player plays other movies too:

- **[Cornbread](https://craigahobbs.github.io/spaceshipHiggsBoson/movies/cornbread/)** - a music video for the Plunk
  Originals album "Cornbread"

To make a movie for the player, see the [movie skill](movies/SKILL.md).


## Development

Spaceship Higgs-Boson is developed using [javascript-build](https://github.com/craigahobbs/javascript-build#readme).

~~~
make commit
~~~

runs the unit tests, lint, the documentation build, and the 100% code coverage check, and copies the packages that the
page loads into `vendor/`. `make run` serves the site locally.
