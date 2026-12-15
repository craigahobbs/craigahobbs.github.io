# CLAUDE.md

Notes for coding agents working in this directory.

## Project overview

Color Ramp, a tool for creating and editing color gradients, is a
[BareScript](https://craigahobbs.github.io/bare-script/) frontend application that runs in
[MarkdownUp](https://craigahobbs.github.io/markdown-up/). It is part of the craigahobbs.github.io GitHub Pages site -
`index.html` loads MarkdownUp, which fetches `colorRamp.md`, which includes `colorRamp.bare` and calls its main
function, `colorRampMain()`.

`colorRamp.bare` is the whole application:

- **Arguments** - `colorRampArguments` (via `args.bare`) are the URL hash arguments (`#var.vHex=true`, ...). `action`,
  `model`, and `url` are explicit, so links drop them.
- **State** - the color ramp, `{name, colors}` with `{r, g, b}` colors, is stored in local storage
  (`colorRampLoad`/`colorRampSave`) and validated on load with the `ColorRamp` schema (`colorRampTypes` - a non-empty
  name, two or more colors, integer channels 0-255). A missing or invalid ramp loads as `colorRampCreateDefault()`.
- **Loading a ramp** (`url`) - `colorRampMain` fetches and validates the ramp, saves it, and sets the window location
  to drop the argument. A ramp that fails to load prints an error instead. With `model`, it prints the `ColorRamp`
  schema documentation (the README's "File Format" link).
- **Main page** - `colorRampRender` prints the title and the "Color Ramp Library" link, then renders the display and
  the editor. `colorRampMain` also sets it as the window resize handler.
- **Display** - `colorRampRenderDisplay` draws the ramp one pixel column at a time, interpolating linearly between
  neighboring colors and batching same-color runs into single rectangles. `colorRampHexBytes` is the precomputed
  table of two-digit hex strings.
- **Editor** - `colorRampRenderEditor` renders the menu and the color table. Add, Update, Reset, and each row's Delete
  (rendered only when there are more than two colors) are buttons bound to `colorRampAddColor`, `colorRampUpdate`,
  `colorRampReset`, and `colorRampDeleteColor`, which save and re-render. Hex/Dec and Title are plain links. Update
  reads every R/G/B input (`colorRampParseValue`, decimal or hex) and clamps to 0-255. Title (`action`) shows the
  name editor, and `colorRampUpdateName` sets the window location to drop the argument. Download is a
  `windowURLObject` link named by `colorRampFilename`.

`ramps/` is the color ramp library, one JSON file per ramp. `README.md` is the library's index - the application
links to it (`index.html#url=README.md`), and it links each ramp by its published URL
(`.../color-ramp/index.html#var.vURL='ramps/<file>.json'`). To add a ramp, add its file and its README link. The unit
tests do not read `ramps/` or `README.md`, so check a new ramp against the schema yourself.

## Authoring BareScript code

Before writing, modifying, or reviewing BareScript code, read the bare-script skill. It is the reference for the
language, the built-in and include libraries, the MarkdownUp application pattern, and the unit-test and mocking pattern.

## Commands

The Makefile includes [python-build](https://github.com/craigahobbs/python-build#readme)'s `Makefile.tool`, downloaded
on first use (copied from `../../python-build` if that checkout exists), which builds a Python virtual environment in
`build/` with the `bare` CLI and MarkdownUp.

- `make commit` - run the unit tests and lint; the gate before committing
- `make test` - run the unit tests (`TEST=<name>` runs one test)
- `make lint` - lint every script standalone
- `make run` - view the application in a browser (for the user, not for a coding agent - it starts a server that
  never returns)
- `make clean` - remove the build directory and the downloaded python-build `Makefile.tool`

The parent directory's Makefile runs `commit` and `clean` for this project, too.

## python-build

This is a [python-build](https://github.com/craigahobbs/python-build#readme) `Makefile.tool` project. Read the
python-build skill before running tests, lint, or changing the Makefile:
[`../../python-build/SKILL.md`](../../python-build/SKILL.md) if that file exists, otherwise
[https://raw.githubusercontent.com/craigahobbs/python-build/main/SKILL.md](https://raw.githubusercontent.com/craigahobbs/python-build/main/SKILL.md).

## Responsible Maintenance

This project follows [Responsible Maintenance](https://craigahobbs.github.io/responsible-maintenance/): 100% unit test
coverage, minimal total dependencies, pedantic static analysis, and no unused code. The Responsible Maintenance skill
(https://craigahobbs.github.io/responsible-maintenance/SKILL.md) says how. After a meaningful code change, run a
profile-guided optimization loop and then a simplification loop - the bare-script skill's "Optimizing and simplifying
BareScript" section defines those loops.

## Tests

The unit tests and their helpers are in `test/testColorRamp.bare`. `test/runTests.bare` is the runner
(`test/runTests.md` runs it in the browser).

- Tests that render call `testColorRampMockRender()` after `unittestMockAll()`. It mocks (without recording)
  `windowWidth` (23), `documentFontSize` (1), and `windowURLObject` (`'blob:mock'`) - a 20x100 drawing with a
  19-column ramp.
- Tests that touch local storage call `localStorageClear()` right after `unittestMockAll()` and assert the recorded
  `['localStorageClear', []]` entry - otherwise a ramp that one test saves leaks into later tests.
- To test with a stored ramp, set the `testColorRampStorage` global to its JSON and mock `localStorageGet` with
  `testColorRampStorageGet`, then set the global back to `null`.
- `testColorRampRender` asserts the default ramp's whole render log, built with the expected element model helpers
  (`testColorRampMenuElements`, `testColorRampTableElements`, `testColorRampSvgElements`, ...). Handler tests assert
  what the handler did, then the re-render as `testColorRampRenderCalls(args, ramp)`.
- Functions compare equal in a render log, so the render tests do not prove which handler a button calls. The binding
  tests do - `testColorRampVerifyClick` and `testColorRampVerifyClickN` find a button's callback in the render log,
  call it, and compare its call log with the expected handler's (`testColorRampSameEffect`).
- Tests that set URL argument globals (`systemGlobalSet('vModel', true)`) set them back to `null` at the end.

## Conventions

- The unit tests must pass with 100% coverage - `make test` fails otherwise.
- `make test` runs in debug mode. Every `failed with error` line in its output must be preceded by a `NOTICE:` line
  from the test that expects it (`testColorRampLoadInvalidJSON` and `testColorRampLoadInvalidSchema` log one).
- Each page state has a render test asserting the full mock call log, each handler has a test, and each button
  callback has a binding test.
- Never rely on data row order or object key order.
