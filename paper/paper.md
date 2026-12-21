---
title: 'RPBD INSIGHT: a privacy-preserving, client-side tool for analysing and simulating the development of relative pay bands'
tags:
  - TypeScript
  - compensation
  - pay dispersion
  - pay structure
  - human resource management
  - privacy
authors:
  - name: Tomislav Logara
    orcid: 0009-0003-2595-8012
    affiliation: 1
affiliations:
  - name: HUMAINFLOW Research Lab, Germany
    index: 1
date: 21 December 2026
bibliography: paper.bib
---

<!--
DRAFT – not submitted. Prepared with version 1.0.1. Before submission:
- JOSS eligibility requirements listed in the internal readiness checklist must be met
  (at least six months of public development history, documented research use).
- The sections "State of the field" and "Research impact statement" must be completed by the author.
- Every point marked [AUTHOR] must be checked or completed by the author.
-->

# Summary

Relative Pay Band Development (RPBD) is a measure for monitoring how the spread of pay within a comparison group develops over time [@Logara2026]. For a group $g$ in year $t$ it is defined as the range of pay values divided by their median, $\mathrm{RPBD}(g,t) = (\max - \min)/\mathrm{median}$, and its year-on-year change $\Delta\mathrm{RPBD}$ is read as convergence (negative) or divergence (positive). RPBD INSIGHT is a browser-based, open-source implementation of this method. It reproduces the published example exactly. It also adds operational elements that the paper leaves open, all separately versioned and labelled as extensions:

- a tolerance for classification;
- fixed cohorts;
- an experimental quantile-based control indicator;
- an aggregate mode for data that contain only n, minimum, median and maximum;
- scenario simulation;
- deterministic, rule-based interpretation;
- a privacy filter for results that are shared beyond the analyst.

The tool runs entirely in the browser, makes no network requests after loading and is available as a single offline HTML file. Its interface and user guide are available in seven languages.

# Statement of need

Pay data are among the most sensitive personal data an organisation holds. Researchers and practitioners who want to study how pay structures develop face two obstacles.

The first is computational. RPBD is simple to state but easy to compute inconsistently. Typical problems include:

- rounding intermediate values;
- comparing non-adjacent years;
- treating unknown allowances as zero;
- silently mixing changes in group composition with changes in pay.

Classification at a threshold is sensitive to floating-point artefacts: an exact change of +0.01 computed in binary floating point exceeds a tolerance of 0.01. RPBD INSIGHT therefore represents amounts as integer cents and all ratios as exact fractions on arbitrary-precision integers. Missing values and structural breaks are reported with explicit reason codes instead of being imputed.

The second obstacle is data protection. Spreadsheets and server-based analytics tools invite copying and uploading of individual-level pay data. RPBD INSIGHT keeps all data in browser memory and enforces this technically:

- a strict Content Security Policy that blocks network connections;
- no persistent browser storage except the interface language;
- architecture tests that forbid network, storage, clock and randomness APIs in the computational core.

Results intended for communication pass through a versioned privacy filter. The filter applies minimum group sizes and rounding, and prevents reconstruction of suppressed values across years, scenarios, groups and earlier releases. The filter is a product safeguard, not a formal anonymity guarantee.

The intended users are researchers in compensation and organisational studies and analysts in human resources who want to apply the published method reproducibly. The tool needs no installation and no server. RPBD is a monitoring signal for pay structures. It does not measure gender pay gaps, discrimination or legal compliance, for example under the EU Pay Transparency Directive [@EU2023_970].

# State of the field

<!-- [AUTHOR] To be completed and checked by the author; the following is a starting point. -->

Pay dispersion has been studied extensively in organisational research [@Shaw2014], and ratio-based measures such as percentile ratios are available in general statistical software. RPBD differs in its time-related, data-minimising use as a governance instrument based on minimum, median and maximum only [@Logara2026]. The author is not aware of another software implementation of RPBD [AUTHOR: confirm]. General-purpose statistical environments can compute the measure itself, but they do not address the operational questions that the method leaves open: how to treat missing components, group composition, structural breaks and tolerances. They also do not offer privacy-protected reporting. RPBD INSIGHT does not aim to replace general statistical environments; it provides a validated, documented reference implementation of one method with the safeguards needed to apply it to sensitive data.

# Software design

RPBD INSIGHT is written in strict TypeScript with a Preact user interface. Vite builds two variants from one code base: a static online build and a self-contained offline file. The code is organised in layers whose dependency direction is enforced by tests:

- exact arithmetic;
- domain model and validation;
- analysis engine;
- simulation;
- interpretation;
- privacy filter;
- protected outputs;
- import and export;
- application state;
- user interface.

The user interface never computes results itself. Every displayed value comes from the engine.

The quantile-based control indicator uses Hyndman and Fan's type 7 definition [@HyndmanFan1996] computed exactly. XLSX import uses an own ZIP and XML reader with strict limits instead of a general-purpose spreadsheet library. Formulas, macros and external references in data cells are refused.

Scenario simulation applies hypothetical adjustments to an unchanged base year. Every scenario is bound by a SHA-256 checksum to the data it was computed on.

Interpretation texts are produced by versioned, deterministic rules. Each text has four parts: observation, arithmetic relation, possible explanation and limitation. No language model is involved.

Privacy-protected outputs can only be built from a result type that is created in a single place, the privacy filter. A release ledger stored in the project file records what has been published, so that later releases cannot make earlier suppressed values derivable.

The test suite comprises 577 unit, property-based, architecture, security and regression tests and 109 end-to-end tests in seven languages. It also includes cross-checks against independent Python implementations: 143 engine values and 10 simulation, 31 interpretation and 14 privacy-filter cases. Golden-master tests reproduce the example tables of the method publication and a spreadsheet example by the method author. Release packages are built reproducibly.

# Research impact statement

<!-- [AUTHOR] JOSS requires evidence of research impact or credible near-term significance. As of version 1.0.1 no research use of the software has been documented. This section must be written by the author once such evidence exists (for example studies, theses, teaching or institutional use). Do not submit without it. -->

The software implements a method published in 2026 [@Logara2026] and is intended to make that method usable on sensitive data in research and practice. Documented use of the software in research is not yet available.

# AI usage disclosure

The software, its tests, the Python reference and cross-check implementations, the documentation and the translations were produced almost entirely by an AI coding agent:

- **Tool:** Claude (Anthropic). The model versions are not recorded in the project documentation [AUTHOR: complete].
- **Way of working:** the agent worked from written specifications by the author.
- **Further tools:** according to the author, ChatGPT (OpenAI) was used to draft specifications and to cross-check delivered work packages [AUTHOR: confirm tools and versions].

The author defined the method, the requirements, the scope and privacy constraints, and all design decisions referred to the author. The author provided a reference spreadsheet example and accepted each development stage.

Correctness was verified mainly through automated tests:

- exact reproduction of the published example tables and of the author's spreadsheet example;
- cross-checks against separate Python implementations (also AI-written, but independent in code and language);
- property-based tests of mathematical invariants;
- regression tests for every defect found in cross-checks of delivered work packages.

Whether and to what extent the author reviewed the source code directly is not recorded in the project documentation [AUTHOR: complete]. The Croatian, Spanish, Dutch, French and Italian texts have not been reviewed by native speakers. Details are given in `docs/AI_ASSISTED_DEVELOPMENT.md` in the repository. This paper draft was also written with AI assistance [AUTHOR: confirm and describe own revisions].

# Acknowledgements

<!-- [AUTHOR] Funding: state any financial support, or that there was none. -->

[AUTHOR: funding statement.]

# References
