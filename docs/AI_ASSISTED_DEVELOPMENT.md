# AI-assisted development and human validation

This document states how AI tools were used to develop RPBD INSIGHT and how the results were checked. It is limited to what is documented in the project records. Points that the author still has to confirm are marked **[to be confirmed by the author]**.

## Summary

RPBD INSIGHT was implemented almost entirely by an AI coding agent working from written specifications of the author. The author defined the method, the requirements and the acceptance decisions; correctness was checked mainly through automated tests against human-originated reference results, independent reference implementations and cross-checks of delivered work packages. The project documentation contains no record of whether or to what extent the author read or reviewed the source code directly; this document therefore makes no statement about it **[to be completed by the author]**.

The application itself contains no AI component and makes no connection to any AI service.

## Tools

| Tool | Provider | Use | Version |
|---|---|---|---|
| Claude, used as an autonomous coding agent in a sandboxed development environment | Anthropic | implementation of source code, tests, build and release scripts, the Python reference and cross-check implementations, documentation, translations, development reports | the model versions are not recorded in the project documentation and are therefore not stated **[to be completed by the author]** |
| ChatGPT | OpenAI | according to the author: drafting of specifications and cross-checking (review) of delivered work packages | **[to be confirmed by the author]** |

All commits in the repository history were made by the coding agent under the identity “RPBD INSIGHT Entwicklungsagent” (`dev-agent@rpbd-insight.invalid`). This identity marks AI-generated commits; it is not a person.

## Division of work

**Author (human):**

- the RPBD method and its publication (Logara, 2026);
- the requirements: one written brief per work package (AP01 to AP05, release 1.0.0, release 1.0.1), including scope limits, privacy rules and acceptance criteria;
- decisions on open questions raised by the agent (recorded as numbered decisions during development), for example on demo data, import confirmation, licence, fonts, search-engine indexing and hosting;
- a spreadsheet example of the method (`tests/fixtures/RGE_Berechnungsbeispiel_korrigiert.xlsx`) used as a golden-master test;
- review findings from cross-checks of delivered work packages (findings F-01 to F-21a), which the agent then reproduced and fixed;
- acceptance of each work package; version 1.0.0-rc.1 (work package AP05) was accepted after an independent cross-check **[nature and scope of this cross-check to be confirmed by the author]**.

**Coding agent (AI):**

- architecture proposals (recorded in `docs/ADR-*.md`), implementation and tests;
- the independent Python reference implementation (`reference/`), written before the TypeScript engine, and the Python cross-checks for simulation, interpretation and privacy filter;
- all user-interface texts and the user guide in seven languages;
- reproduction scripts and regression tests for every review finding;
- development reports for each work package (not part of the public repository).

## How correctness was verified

1. **Human-originated reference results.** The engine reproduces the example tables of the method publication exactly (`tests/golden/`, fixture `PAPER-1.csv`) and the author's spreadsheet example for both pay bases.
2. **Independent implementations.** Engine, simulation, interpretation and privacy filter are compared with separate Python implementations on 143, 10, 31 and 14 cases (`npm run crosscheck`). These implementations were also written by the AI agent; they are independent in code and language, not in authorship.
3. **Property-based tests** check mathematical invariants (for example RPBD_Q ≤ RPBD, admissible aggregate means, rounding against exact products, no reconstruction of protected values in 300 random projects).
4. **Architecture tests** enforce the privacy design in code (no network, storage, clock or randomness in the core; a single creator of privacy-safe results).
5. **End-to-end tests** in Chromium and Google Chrome cover the workflows in seven languages, accessibility checks and the absence of network requests.
6. **Cross-checks of delivered work packages:** the author passed on findings from cross-checks (according to the author, made with ChatGPT); each finding was reproduced and fixed with a regression test (`tests/regression/`).

Test results for each version are listed in [testing.md](testing.md).

## Limitations

- Direct human review of the source code is not recorded in the project documentation (see Summary).
- The Python reference implementations share their AI author with the TypeScript code; systematic misunderstandings of a specification could affect both. The golden-master tests against the publication and the author's spreadsheet are the human-originated checks.
- The Croatian, Spanish, Dutch, French and Italian texts were not reviewed by native speakers.
- The method extensions (fixed cohort, quantile indicator, aggregate checks, simulation, interpretation rules, privacy policy) were designed in this AI-assisted process and have not been validated empirically.

## Disclosure in publications

The draft software paper (`paper/paper.md`) contains an AI usage disclosure based on this document.
