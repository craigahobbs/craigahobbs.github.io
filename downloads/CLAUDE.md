# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Overview

The "Package Downloads" dashboard for craigahobbs.github.io: a client-rendered
[MarkdownUp](https://github.com/craigahobbs/markdown-up) application showing PyPI and npm download stats for
the author's packages. It is a static site served by GitHub Pages; there is no server-side code.

## Commands

The Makefile downloads `Makefile.tool` and `pylintrc` from
[python-build](https://github.com/craigahobbs/python-build) on first run (copied from `../../python-build` if
that checkout exists) and creates a venv in `build/env` with `bare-script`, `coverage`, and `pylint`.

- `make test` — BareScript tests (`test/runTests.bare`) and Python tests (`test/test_downloads.py`); both
  require 100% coverage. `make test TEST=testName` runs one BareScript test.
- `make lint` — pylint and BareScript static analysis of the app and tests
- `make commit` — run before committing (test + lint)
- `make data` — run `downloads.py` to refresh `downloads.json` (hits the pypistats.org and npm APIs)
- `make clean` / `make superclean` — remove `build/` and the downloaded python-build files

The parent repo's Makefile (`../Makefile`) runs `commit`/`clean` across the subprojects (`color-ramp`,
`downloads`, `fruit-fly-trap`, `life`, `money`).

## python-build

This is a [python-build](https://github.com/craigahobbs/python-build#readme) `Makefile.tool` project. Read
the python-build skill before running tests, lint, or changing the Makefile:
[`../../python-build/SKILL.md`](../../python-build/SKILL.md) if that file exists, otherwise
[https://raw.githubusercontent.com/craigahobbs/python-build/main/SKILL.md](https://raw.githubusercontent.com/craigahobbs/python-build/main/SKILL.md).

## Responsible Maintenance

This project follows [Responsible Maintenance](https://craigahobbs.github.io/responsible-maintenance/): 100%
unit test coverage, minimal total dependencies, pedantic static analysis, and no unused code. The Responsible
Maintenance skill (https://craigahobbs.github.io/responsible-maintenance/SKILL.md) says how. After a
meaningful code change, run a profile-guided optimization loop and then a simplification loop — the
`bare-script` skill's "Optimizing and simplifying BareScript" section defines those loops for
`downloads.bare`, and the python-build skill defines them for `downloads.py`.

## Architecture

Data pipeline and front end are decoupled through a single JSON file:

- `downloads.py` — the data updater. `PACKAGES` lists the tracked packages (name + `Python`/`JavaScript`
  language). It fetches daily download counts (pypistats `without_mirrors` category for Python, npm
  range API for the trailing year for JavaScript), merges them into the existing `downloads.json` (fresh
  rows replace existing rows for the same date; today's partial day is excluded; rows older than
  `--years` (default 5) Jan 1 are pruned), and writes it sorted by Date/Language/Package.
- `downloads.json` — the dataset: a flat array of `{Package, Language, Date, Downloads}` rows (~2 MB;
  don't read it whole). It is updated nightly by `../.github/workflows/nightly-downloads.yml`, which runs
  `downloads.py` and commits as "downloads - update data" — that is what most git history consists of.
- `index.html` → loads MarkdownUp with `downloads.md`, whose `markdown-script` block includes
  `downloads.bare` and calls `downloadsMain`.
- `downloads.bare` — the BareScript app. URL arguments (`downloadsArguments`, via `args.bare`) select the
  view: the index page, or a per-package dashboard when `name` and `language` are set. The index page
  has a log-scale line chart of every package's trailing `days` average (`downloadsChart`), optionally
  filtered by `language` and by `rank` - the `top` or `bottom` half of the packages by their latest
  trailing `days` average - above a table of monthly averages over trailing `days` (the filters apply
  only to the chart). The `days` argument (default 90) is the window for every average on both views.
  All views share `downloadsDataLoad` (fetches all of `downloads.json` and adds a `Unique` label that
  disambiguates packages published under the same name in both languages with ` (py)`/` (js)`). It also
  removes each package's rows before its first non-zero downloads (npm reports zeros for the year before a
  package is published), and marks a package whose downloads start after its language's first date (when
  that language's data collection began) as *new* by setting a `Start` date field on its rows.

Trailing averages use the window (maxDate - days, maxDate] — exactly `days` days — and are computed from
all loaded data *before* the `years` filter (`downloadsDataYears`), so averages don't depend on `years` and
the daily chart's average line starts at the first displayed date. The daily trailing averages (the
dashboard's daily chart and the index page's chart) are computed per package by
`downloadsDataTrailingAverage`. A new package's averages (monthly and daily) use only its available data -
the divisor is the number of days from `Start` through the window's end, capped at `days`
(`downloadsDataTrailingDays`) - so its daily average starts at its first row rather than after a full window.
The BareScript tests pin these boundaries with a small fixture in
`test/testDownloads.bare`; keep them passing when touching date math.

To add a tracked package, add it to `PACKAGES` in `downloads.py`; the front end picks it up from the data.
Use the `bare-script` skill when editing `downloads.bare`.
