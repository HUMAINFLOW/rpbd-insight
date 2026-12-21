# Testing

## Running the tests

```bash
npm ci
npm run verify                    # all checks below except the end-to-end tests
npx playwright install chromium   # once
npm run e2e                       # end-to-end tests (requires npm run build; verify includes it)
PW_CHANNEL=chrome npm run e2e     # the same tests with an installed Google Chrome
```

`npm run verify` runs, in this order:

| Step | Command | Content |
|---|---|---|
| type checks | `npm run typecheck` | `tsc` strict for the core (no DOM or Node types), the UI (DOM types) and the tests |
| unit tests | `npm run test:coverage` | Vitest, all test files, with coverage (`out/coverage`) |
| cross-checks | `npm run crosscheck` | exact engine results compared with independent Python implementations (see below) |
| generated files | `tsx tools/gen-docs.ts --check`, `tsx tools/make-templates.ts --check`, `tsx tools/sbom.ts --check` | generated documentation, templates and SBOM are up to date |
| build | `npm run build` | online and offline builds |

## Test suites

| Folder | Content |
|---|---|
| `tests/golden/` | golden-master tests: the paper example (tables 3–6), a spreadsheet example of the method author (BASE and TOTAL), the legacy input template, files written by LibreOffice 24.2, fixed cohorts; generated templates import identically |
| `tests/unit/` | engine, rational arithmetic, import (CSV, XLSX), values and locales, cohort and aggregate mode, i18n (seven languages, CLDR number formats, language-mixing detector with counter-check), architecture rules, generated documentation, performance (20,000 observations) |
| `tests/property/` | property-based tests with fast-check (fixed seed): invariance under reordering and scaling, non-negativity, RPBD_Q ≤ RPBD, admissible aggregate means, CSV round trips |
| `tests/security/` | ZIP bombs, manipulated archives, DTD/XXE, cell types, external references, macros, fuzzing; 400 corrupted project files; fixed external link targets |
| `tests/regression/` | one test file per corrected finding of the development reviews, each reproducing the original defect |
| `tests/simulate/` | scenario rules, rounding (2,000 property cases against the exact product), immutability, baseline binding |
| `tests/insight/` | interpretation rules, gate, determinism; 31 synthetic cases shared with the Python cross-check |
| `tests/privacy/` | privacy filter rules one by one, reconstruction protection (300 random projects with up to three releases, independent breadth-first search over all published edges), 14 synthetic cases shared with the Python cross-check |
| `tests/protected/` | protected outputs contain no identifiers, amounts, free text, n, reasons or suppressed values, also not hidden (sentinel values); formula-injection protection; prompt catalogue |
| `tests/app/`, `tests/guide/` | demo data (fixed hash), project file round trips and strict parsing, editor, view model takes engine values unchanged, user-guide examples equal engine results in every language |
| `e2e/` | Playwright against the offline file via `file://`: core workflows, seven languages, 390/820/1440 px layouts, accessibility checks with axe-core (WCAG 2.1 A/AA), keyboard use, no network requests, Web Storage only for the language, licences, downloads, byte-equality of embedded fonts, UI performance |

## Independent cross-checks

`npm run crosscheck` exports exact results from the TypeScript engine and compares them with independent implementations in Python (standard library, exact fractions):

| Comparison | Reference | Cases |
|---|---|---|
| engine | `reference/rpbd_reference.py`, `reference/expected_values.json` (written before the TypeScript engine) | 143 values |
| simulation | `tools/compare-simulation.py` | 10 values (S01–S03) |
| interpretation | `tools/compare-insight.py`, `tests/fixtures/insight_cases.json` | 31 cases: expected = Python = TypeScript |
| privacy filter | `tools/compare-privacy.py`, `tests/fixtures/privacy_cases.json` | 14 cases: expected = Python = TypeScript |

`python3 reference/rpbd_reference.py --json <file>` regenerates the reference values; the output must be byte-identical with `reference/expected_values.json`.

## Hosting and package checks

- `npm run serve-check`: serves `release/site/` over HTTP with the headers from `deploy/headers.json` and checks headers, requests, console and CSP errors, framing and the nine downloads against their checksums (`out/serve-check.txt`).
- `npx tsx tools/offline-check.ts`: unpacks the offline package and checks its contents and behaviour via `file://` (`out/offline-check.txt`).

## Results for version 1.0.1

Recorded on Linux with Node.js 22.23.5, npm 10.9.9, Playwright 1.63 / Chromium 158:

| Check | Result |
|---|---|
| unit tests | 577 of 577 passed |
| coverage (statements / branches / functions / lines) | see `out/coverage/coverage-summary.json` after a run; values for 1.0.1 are listed in the release notes |
| cross-checks | 143 / 10 / 31 / 14 without deviation |
| end-to-end tests | 109 of 109 passed with Chromium and with Google Chrome for Testing 158 |
| serve-check, offline-check | passed |
| `npm audit` | 0 findings at the time of the check |

## Not tested

- Firefox, Safari and Edge (the browsers could not be installed in the build environment), real mobile devices and screen readers.
- Excel, Google Sheets and Numbers (files written by LibreOffice 24.2 are tested).
- Native-speaker review of the Croatian, Spanish, Dutch, French and Italian texts.
- Use with real pay data in an organisation.

## Traceability

[TESTING_DE.md](TESTING_DE.md) (German) contains the full traceability matrix from the internal requirement documents to the tests as recorded during development. Its references to specification sections and addenda (“Spez. §…”, “N1”–“N10”) and to findings (“F-01”–“F-21a”) point to development documents that are not part of this repository; the test files themselves are.
