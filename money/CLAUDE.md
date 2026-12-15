# CLAUDE.md

Notes for coding agents working in this directory.

## Project overview

Money, a cash account simulation, is a [BareScript](https://craigahobbs.github.io/bare-script/) frontend application
that runs in [MarkdownUp](https://craigahobbs.github.io/markdown-up/). It is part of the craigahobbs.github.io GitHub
Pages site - `index.html` loads MarkdownUp, which fetches `money.md`, which includes `money.bare` and calls its main
function, `moneyMain()`.

`money.bare` is the whole application:

- **Pages** - `moneyMain(url)` runs `pagerMain` (`pager.bare`) with three pages: About (this directory's published
  `README.md`), Report (the start page, `moneyPageReport`), and Schema (`moneyPageSchema` - the `Money` schema
  documentation).
- **Arguments** - `moneyArguments` are the URL hash arguments: `page`, `url` (`#var.vURL='other.json'`, default
  `money.json`), and `model`, which is explicit, so links drop it. A `url` passed to `moneyMain` overrides the
  argument.
- **Report** - `moneyPageReport` fetches the model text, removes its `//` comment lines, and parses and validates it
  with the `Money` schema (`moneyTypes`). A model that fails to load prints an error. With `model`, the page shows the
  original model text (comments included) instead of the report. Otherwise `moneyReport` renders a line chart of each
  account's balance (`dataLineChart`) and the table of rows (`dataTable`).
- **Simulation** - `moneyData` returns the report's rows: the initial row of account start balances, then one row per
  transaction occurrence from `beginDate` through `endDate`. A `repeat` steps the date by its `period` (year, month,
  week, or day) times `multiple` until the repeat's `endDate`; a `destination` account gets the negated amount; a
  `disabled` transaction is skipped. The rows are sorted by `Date`, then each row's account columns are resolved to
  running balances.

`money.json` is the example model, loaded by default. It has `//` comment lines, so it is deliberately not strict
JSON - don't "fix" it. The README tells users to copy `index.html`, `money.md`, and `money.bare` and to add their own
`money.json`, so the application must stay those three files, and the README's links (`#var.vPage='Schema'`,
`#var.vModel=true`, `#var=`) must keep working.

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

The unit tests and their helpers are in `test/testMoney.bare`. `test/runTests.bare` is the runner
(`test/runTests.md` runs it in the browser).

- Tests use plain `unittestMockAll()`. The model is a `systemFetch` mock
  (`{'systemFetch': {'money.json': testMoneyModelText}}`), and `testMoneyModelText` has a `//` comment line to
  exercise the comment removal.
- `testMoneyModel()` is the test model as `moneyPageReport` parses it, and `testMoneyData()` is its literal
  `moneyData` result - don't compute expected rows with the app's functions.
- `testMoneyReportCalls()` builds the report's expected `elementModelRender` calls with the include library's
  `dataLineChartElements` and `dataTableElements`, and `testMoneyNavCalls(page)` is the pager's line of page links,
  which starts the call log of every `moneyMain` test.
- The `moneyData` tests call it directly with `datetimeNew` dates - each repeat period, a repeat end date, a start
  before `beginDate`, and the skipped (disabled or out-of-range) transactions.
- Tests that set URL argument globals (`systemGlobalSet('vPage', 'Schema')`) set them back to `null` at the end.

## Conventions

- The unit tests must pass with 100% coverage - `make test` fails otherwise.
- `make test` runs in debug mode. Every `failed with error` line in its output must be preceded by a `NOTICE:` line
  from the test that expects it (no test logs one today - the invalid-model test asserts the `schema.bare` debug
  log in its mock call log).
- Each page state has a render test asserting the mock call log. There are no callbacks - every control is a plain
  link, asserted by the render log. A new callback needs a binding test.
- Never rely on data row order or object key order.
