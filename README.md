# RPBD INSIGHT

[![DOI](https://zenodo.org/badge/DOI/10.5281/zenodo.25487774.svg)](https://doi.org/10.5281/zenodo.25487774)

RPBD INSIGHT is a browser-based research tool for analysing how the spread of pay within comparable groups of employees develops over time. It implements the method *Relative Pay Band Development* (RPBD) published by Logara (2026) and adds clearly labelled extensions for fixed cohorts, scenario simulation, rule-based interpretation and privacy-protected reporting. All calculations run locally in the browser; the application makes no network requests after it has loaded.

RPBD INSIGHT is a free research instrument of HUMAINFLOW Research Lab.

- Project website: https://rpbd.humainflow.com/
- Institution: https://www.humainflow.com/
- Method publication: Logara, T. (2026). Relative Pay Band Development as a Governance Instrument for Analyzing Compensation Equity Dynamics – A Privacy-Preserving Indicator for Structural Monitoring Over Time. *International Journal of Progressive Research in Engineering Management and Science (IJPREMS)*, 6(1), 126–138. https://doi.org/10.58257/IJPREMS50931
- Source repository: https://github.com/HUMAINFLOW/rpbd-insight
- Scientific software archive: https://doi.org/10.5281/zenodo.25487774

## What the software does

For a comparison group *g* and a year *t*, the published method defines

```
RPBD(g, t)  = (max − min) / median      of the pay values in the group
ΔRPBD(g, t) = RPBD(g, t) − RPBD(g, t−1)
```

A negative change is read as convergence, a positive change as divergence. RPBD is a monitoring and early-warning signal for pay structures. It is not a measure of fairness, discrimination, the gender pay gap or legal compliance.

RPBD INSIGHT turns this definition into a reproducible analysis workflow:

| Area | Content | Version identifier |
|---|---|---|
| Core method | RPBD, year-on-year Δ, interval Δ and average per year, classification with a tolerance ε (ε = 0 reproduces the paper) | `RPBD-ORIGINAL-1` |
| Fixed cohort | the same people in every year of an interval, with coverage against the dynamic group | `COHORT-1` |
| Control indicator (experimental) | (P90 − P10) / median, only for n ≥ 10 | `RPBD-Q10-Q90-EXP-1` |
| Aggregate mode | analysis from n, min, max, median (and optionally mean) per group and year, with exact consistency checks | `RPBD-AGGREGATE-1` |
| Simulation | hypothetical percentage or absolute adjustments and hypothetical hires on an unchanged base year | `RPBD-SIM-1` |
| Interpretation | deterministic, rule-based text in four parts (observation, arithmetic relation, possible explanation, limitation) | `RPBD-INSIGHT-RULES-2` |
| Protected outputs | rounded values released through a central privacy filter with reconstruction protection and a release ledger | `PRIV-POLICY-1.4`, `PRIV-FILTER-3`, `RPBD-INSIGHT-PROTECTED-1` |
| Prompt generator | a locally generated text prompt containing only released values; it is copied by the user and never sent by the application | `RPBD-PROMPT-1` |

All amounts are handled as integer cents and all ratios as exact fractions (BigInt); floating point is used only for display and chart geometry. Classification therefore never depends on rounding artefacts.

The user interface is available in English, German, Croatian, Spanish, Dutch, French and Italian, and includes a user guide in all seven languages (also as PDF). The method extensions are product proposals and are not empirically validated; see [docs/method.md](docs/method.md).

## Privacy model

- Project and analysis data stay in the browser's memory and are not stored in cookies, localStorage, IndexedDB or a Service Worker. Web Storage is used only for the language preference.
- A strict Content Security Policy (`connect-src 'none'`) blocks network requests after loading. The application contains no telemetry, analytics, CDN resources or connections to AI services.
- Project files are saved and opened only on explicit user action.
- Outputs intended for communication are produced only from the result of the privacy filter. The filter is a product safeguard. It is not a guarantee of anonymity and not a legal assessment.

Details: [docs/privacy.md](docs/privacy.md).

## Using the application

- **Offline:** download `RPBD_INSIGHT_<version>_offline.zip` from the [GitHub Releases page](https://github.com/HUMAINFLOW/rpbd-insight/releases) or the project website, unpack it and open `RPBD_INSIGHT.html` in a current browser. No installation and no internet connection are needed.
- **Online:** use the hosted application at https://rpbd.humainflow.com/. The static web package can also be self-hosted; see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).
- **Input data:** synthetic input templates are in [templates/](templates/). The application also contains a synthetic demo data set.

Tested browsers: Chromium and Google Chrome for Testing 158 on Linux. Firefox, Safari, Edge, real mobile devices, screen readers, Excel, Google Sheets and Numbers have not been tested.

## Building from source

Requirements: Node.js 22 (see `.nvmrc`), npm, Python 3.9 or later (standard library only).

```bash
npm ci
npm run verify                 # type checks, unit tests with coverage, Python cross-checks, generated-file checks, build
npx playwright install chromium
npm run e2e                    # end-to-end tests against the built offline file
npm run build:guide            # user guide PDFs (after npm run build)
npm run release                # deterministic release packages in release/
```

The full build and test procedure, including how to check reproducibility, is described in [docs/building.md](docs/building.md) and [docs/testing.md](docs/testing.md).

## Repository layout

| Path | Content |
|---|---|
| `src/math/` | exact rational arithmetic, SHA-256 |
| `src/domain/` | data model, method versions, reason codes, limits, project validation |
| `src/engine/` | RPBD, Δ, classification, fixed cohort, quantile indicator, aggregate mode |
| `src/simulate/` | scenario simulation |
| `src/insight/` | rule-based interpretation of analyst results |
| `src/privacy/` | privacy filter, release ledger, derivation graph |
| `src/protected/` | protected interpretation, charts, report and prompt (input: filter result only) |
| `src/import/` | CSV and XLSX readers, validation, preview and atomic commit |
| `src/export/` | document model, SVG, print HTML, CSV and XLSX writers |
| `src/app/`, `src/ui/` | application state and Preact user interface |
| `src/i18n/` | language catalogues for seven languages, glossary |
| `tests/`, `e2e/` | Vitest unit, property, architecture, security and regression tests; Playwright end-to-end tests |
| `reference/` | independent Python reference implementation and expected values |
| `tools/` | build, release, cross-check, documentation and catalogue generators |
| `docs/` | method, architecture, privacy, testing, deployment and translation documentation; user guide sources; SBOM |
| `paper/` | draft of a software paper (not submitted) |

## Documentation

- [docs/method.md](docs/method.md) – published method and its operationalisation
- [docs/architecture.md](docs/architecture.md) – module structure and design rules
- [docs/privacy.md](docs/privacy.md) – privacy and security architecture
- [docs/testing.md](docs/testing.md) – test strategy and how to run the tests
- [docs/building.md](docs/building.md) – reproducible build
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) – hosting the static web package
- [docs/translations.md](docs/translations.md) – languages and translation status
- [docs/AI_ASSISTED_DEVELOPMENT.md](docs/AI_ASSISTED_DEVELOPMENT.md) – use of AI tools and human validation
- [docs/PUBLIC_HISTORY.md](docs/PUBLIC_HISTORY.md) – how the public history was prepared
- [docs/README.md](docs/README.md) – index of all documents, including generated rule documentation and German-language design records

## Status

Version 1.0.1 was publicly released as open-source software on 21 December 2026. It contains no functional or methodological changes compared with 1.0.0. The software was developed in December 2026 within a short period; the repository history reflects that.

- Web application: https://rpbd.humainflow.com/
- Source repository: https://github.com/HUMAINFLOW/rpbd-insight
- Scientific software archive: https://doi.org/10.5281/zenodo.25487774

A future submission to the Journal of Open Source Software (JOSS) is planned. No research use of the software itself has been documented yet.

Known limitations: browsers other than Chromium/Chrome, assistive technologies and spreadsheet applications other than LibreOffice 24.2 have not been tested; the Croatian, Spanish, Dutch, French and Italian translations were produced with AI assistance and have not been reviewed by native speakers.

## Contributing and support

Questions, bug reports and suggestions are welcome as issues in the repository. See [CONTRIBUTING.md](CONTRIBUTING.md). Security issues: see [SECURITY.md](SECURITY.md).

## How to cite

If you use RPBD INSIGHT in research, please cite the method publication and the software. Citation metadata are in [CITATION.cff](CITATION.cff).

> Logara, T. (2026). *RPBD INSIGHT* (Version 1.0.1) [Computer software]. Zenodo. https://doi.org/10.5281/zenodo.25487774

## Licence

- Source code, build scripts, tests, reference implementation, synthetic data and templates: [MIT License](LICENSE), Copyright (c) 2026 Tomislav Logara.
- Documentation, including the user guide and its PDF versions: [CC BY 4.0](LICENSE-docs).
- Third-party components keep their own licences: [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md), SBOM in [docs/sbom/](docs/sbom/).
- The names HUMAINFLOW, HUMAINFLOW Research Lab and RPBD INSIGHT and the logo are not licensed: [TRADEMARKS.md](TRADEMARKS.md).

## Author

Tomislav Logara, HUMAINFLOW Research Lab, Germany. ORCID: [0009-0003-2595-8012](https://orcid.org/0009-0003-2595-8012)

The software was developed with substantial assistance from AI tools under the author's direction and review. See [docs/AI_ASSISTED_DEVELOPMENT.md](docs/AI_ASSISTED_DEVELOPMENT.md).
