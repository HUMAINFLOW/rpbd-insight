# Changelog

All notable changes to RPBD INSIGHT. Dates are the dates of the corresponding commits. Versions before 1.0.1 were developed in a private repository and were not published; their history is included in this repository as described in [docs/PUBLIC_HISTORY.md](docs/PUBLIC_HISTORY.md).

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions follow [Semantic Versioning](https://semver.org/).

## [1.0.1] – 2026-12-21

Open-source release preparation. No functional or methodological changes; all reference values are unchanged.

### Changed
- Licence: source code under the MIT License (Copyright (c) 2026 Tomislav Logara); documentation, including the user guide and its PDF versions, under CC BY 4.0. Version 1.0.0 had been distributed without an open-source licence.
- The page “Third-party licenses” is now “Licenses” and also shows the licence of RPBD INSIGHT itself, the documentation licence and a notice that names and logo are not licensed (seven languages).
- User guide: one sentence on the licences in the introduction (seven languages).
- Package metadata (`package.json`), SBOM metadata and the notice in the head of the built files name the MIT licence and the copyright holder.
- `THIRD_PARTY_LICENSES.md`, the SBOM licence overview (`docs/sbom/SBOM_LICENSES.md`, formerly `SBOM_LIZENZEN.md`) and the package READMEs are in English.
- The web package contains `DEPLOYMENT.md` (English) instead of the German hosting notes `docs/HOSTING.md`, which were removed; both packages contain `LICENSE`, `LICENSE-docs` and `TRADEMARKS.md`.
- Test fixture `RGE_Berechnungsbeispiel_korrigiert.xlsx`: an account identifier was removed from the workbook's comment metadata (`xl/persons/person.xml`); cell contents are unchanged.
- The language-mixing test treats the licence name “MIT” as a proper noun.
- The method page cites the method publication with its full title, including the subtitle, and the full journal name, and refers to `docs/method.md` (seven languages).
- The German development records `docs/METHOD.md` and `docs/TESTING.md` were renamed to `docs/METHOD_DE.md` and `docs/TESTING_DE.md`, because their names differed only in case from `docs/method.md` and `docs/testing.md`.
- The Zenodo metadata state that the archive contains the source code and that the offline package is provided separately.

### Added
- `LICENSE`, `LICENSE-docs`, `TRADEMARKS.md`, `CITATION.cff`, `.zenodo.json`, `CONTRIBUTING.md`, `SECURITY.md`, this changelog.
- English documentation: README, method, architecture, privacy, testing, building, deployment, translations, AI-assisted development, public history.
- GitHub Actions workflow (`.github/workflows/ci.yml`); not yet run on GitHub.
- Draft software paper (`paper/paper.md`, `paper/paper.bib`); not submitted.

## [1.0.0] – 2026-12-20

First release (not published).

- Downloads in the user guide: seven user-guide PDFs, the offline package and a SHA-256 checksum list; marker for the online and offline distribution.
- Unmodified Adobe variable fonts (Source Serif 4, Source Sans 3) instead of font subsets.
- Reproducible PDFs and release packages (`npm run release`), hosting check (`npm run serve-check`) and offline package check.

## [1.0.0-rc.1] – 2026-12-20

- Brand and footer on all pages, new start page with a synthetic example computed by the engine, licences page.
- User guide in seven languages, offline in the application and as PDF per language, generated from Markdown sources with a strict parser.
- Audit tools and tests (mutated project files, fixed external link targets, licence texts), SBOM (CycloneDX 1.5).
- Privacy filter `PRIV-FILTER-3` / policy `PRIV-POLICY-1.4` (2026-12-18): the cross-group difference-set check uses the cohort view bound in the release ledger.

## [0.4.1] – 2026-12-16

- Release ledger with checksum (project file format 4), group-wide lock after earlier exposures, cross-group difference-set rule, safe group keys, value-range limit (`PRIV-POLICY-1.3`, `PRIV-FILTER-2`).

## [0.4.0] – 2026-12-16

- Privacy filter, release ledger, project file format 3.
- Protected outputs: communication view, protected interpretation (`RPBD-INSIGHT-PROTECTED-1`), reports (HTML, CSV, XLSX, PNG, print) and a locally generated prompt (`RPBD-PROMPT-1`) without any connection to an AI service.
- Independent Python cross-check of the privacy filter (14 cases).

## [0.3.1] – 2026-12-16

- Rule-based interpretation of analysis and simulation (`RPBD-INSIGHT-RULES-1`, then `RPBD-INSIGHT-RULES-2`) with an independent Python cross-check (31 cases).
- Interface, help and demo texts in seven languages (EN, DE, HR, ES, NL, FR, IT); localised number input.
- Generated rule documentation and glossary.

## [0.3.0] – 2026-12-15

- Scenario simulation (`RPBD-SIM-1`): percentage and absolute adjustments, hypothetical hires, per-person rounding to cents, baseline binding by checksum; simulation interface.

## [0.2.1] – 2026-12-15

- Consistent analysis presentation across chart, table, summary and interval; central project limits; strict project-file parser.

## [0.2.0] – 2026-12-15

- Application layer (demo data, project file, editing, view model) and Preact user interface with SVG charts; offline single-file build.

## [0.1.1] – 2026-12-15

- Corrections and additional safeguards after the first internal review (among others XLSX cell-reference limits and year boundaries).

## [0.1.0] – 2026-12-15

- Research core: exact RPBD engine (`RPBD-ORIGINAL-1`), fixed cohort (`COHORT-1`), experimental quantile indicator, aggregate mode, CSV and XLSX import, golden-master tests against the paper example, independent Python reference implementation.

[1.0.1]: https://github.com/humainflow/rpbd-insight/releases/tag/v1.0.1
[1.0.0]: https://github.com/humainflow/rpbd-insight/releases/tag/v1.0.0
