# Contributing to RPBD INSIGHT

Thank you for your interest in RPBD INSIGHT. The project is maintained by its author, Tomislav Logara (HUMAINFLOW Research Lab), as a free research instrument. Contributions are reviewed as time permits; there is no guaranteed response time.

## Ways to contribute

- **Questions and bug reports:** open an issue in the repository. Please include the version (shown in the application footer and on the method page), the browser and operating system, the steps to reproduce and, if possible, a **synthetic** data set that shows the problem.
- **Translations:** the Croatian, Spanish, Dutch, French and Italian texts were produced with AI assistance and have not been reviewed by native speakers. Corrections are particularly welcome; see [docs/translations.md](docs/translations.md).
- **Code and documentation:** open an issue first for anything beyond a small fix, so that the change can be discussed before you invest time.

Never attach real pay data, personal data or project files containing them to an issue or pull request.

## Scope

RPBD INSIGHT implements a published method. Changes to the method or its operationalisation (formulas, thresholds, classification, privacy rules) need a methodological justification and a new method or policy version identifier. Proposals of this kind are welcome as issues.

The following are out of scope by design: network connections after loading, telemetry, server-side processing, storage of data in the browser, and connections to AI services.

## Development

Requirements and commands: [docs/building.md](docs/building.md) and [docs/testing.md](docs/testing.md).

```bash
npm ci
npm run verify
npx playwright install chromium && npm run e2e
```

Before opening a pull request:

1. `npm run verify` and `npm run e2e` pass.
2. New behaviour is covered by tests; a corrected defect gets a regression test that fails without the fix.
3. Results that the engine computes are not recomputed in the user interface.
4. User-visible texts exist in all seven languages (`tools/i18n_ap05.py`, then `python3 tools/i18n_source.py`); the user guide keeps the same structure in all languages (`docs/guide/`).
5. Generated files are regenerated (`npm run docs`, `npx tsx tools/sbom.ts`, `npx tsx tools/make-templates.ts`) rather than edited by hand.
6. Test data are synthetic.

Code comments and some design records are written in German, because the project was developed in German; new contributions may use English.

## Licence of contributions

By contributing, you agree that your contribution is licensed under the MIT License (code) or CC BY 4.0 (documentation), as described in [README.md](README.md#licence).

## Conduct

Please be respectful and constructive. Discrimination, harassment and personal attacks are not tolerated. The maintainer may remove contributions or block participants who do not follow this.

## Use of AI tools

This project was developed with substantial AI assistance (see [docs/AI_ASSISTED_DEVELOPMENT.md](docs/AI_ASSISTED_DEVELOPMENT.md)). If you use AI tools for a contribution, please say so in the pull request and make sure you have reviewed and tested the result yourself.
