# Public repository history

RPBD INSIGHT was developed from 15 to 21 December 2026 in a private repository. The public repository contains that real development history, with internal project documents removed. This document describes how the public history was derived, so that the derivation can be checked. The original internal history is kept unchanged by the author.

## What was done

1. A fresh clone of the internal repository was taken at tag `v1.0.1`. Only the branch `main` and the tags `v1.0.0` and `v1.0.1` were kept.
2. With `git filter-repo`, the following paths were removed from **every** commit:

   | Path | Content |
   |---|---|
   | `docs/AP*` | work-package reports and audit (internal) |
   | `docs/SPEC_NACHTRAG_N*` | specification addenda N1–N10 (internal requirement documents) |
   | `docs/RPBD_INSIGHT_Produktspezifikation_Due_Diligence*` | internal consolidated product specification |
   | `docs/DECISION_*` | internal decision memo |
   | `docs/RELEASE_*` | German release notes, release report, sign-off checklist (internal) |
   | `docs/PRIVACY_SUPPLEMENT_PROPOSAL.md` | internal proposal for legal texts of the operator |
   | `docs/I18N_REVIEW_AP05.md` | internal translation review (summarised in `docs/translations.md`) |
   | `docs/intern/` | internal documents of version 1.0.1 |
   | `__pycache__/`, `*.pyc` | Python bytecode that had been committed by mistake in early commits; it contained absolute paths of the development machine |

3. In every commit, the test fixture `tests/fixtures/RGE_Berechnungsbeispiel_korrigiert.xlsx` was replaced by the cleaned version from version 1.0.1. In that version, an account identifier was removed from the comment metadata of the workbook (`xl/persons/person.xml`). All other parts of the file, including all cell contents, are unchanged. Internal Git object ID of the original file: `c3c72c84ce8f97e3b1ef583bfdf8a9c20cf37dee`.
4. Commits that contained no remaining change after steps 2 and 3 were dropped. All other commits keep their author, committer, dates and message. Commit IDs differ from the internal ones because the content changed.

The exact commands are in `make_public.sh`, which is delivered with the repository package (not part of the repository).

## Numbers (up to tag `v1.0.1`)

| | Commits |
|---|---|
| internal history | 74 |
| public history | 61 |
| dropped (only internal documents, or only the fixture cleaning) | 13 |

The dropped commits contained only work-package reports, the internal specification, the release reports and internal 1.0.1 documents. They also include the internal commit that introduced the cleaned fixture, which became empty because step 3 applies the cleaned file to all commits.

## Checks of the public history

All file versions in all commits (also inside ZIP and XLSX files), and all commit messages and identities, were scanned for:

- e-mail addresses;
- absolute file paths;
- access tokens, API keys and private keys;
- credential assignments;
- internal organisation names.

Remaining matches were reviewed and accepted:

- generic temporary paths in an example command (`/tmp/x.json` in `docs/TESTING.md`, renamed to `docs/TESTING_DE.md` in version 1.0.1);
- a temporary file in the CI workflow (`/tmp/SHA256SUMS.first.txt`).

The author name appears intentionally:

- copyright notices and citation metadata;
- document properties of the author's spreadsheet example;
- comments in that spreadsheet.

## Things to know when reading the history

- **Identity.** All commits were made by an AI coding agent under the identity “RPBD INSIGHT Entwicklungsagent” (`dev-agent@rpbd-insight.invalid`); see [AI_ASSISTED_DEVELOPMENT.md](AI_ASSISTED_DEVELOPMENT.md).
- **Language.** Commit messages are in German and unchanged. They may mention documents that are not part of this repository (identifiers “AP”, “N”, “E-”, “F-”; see [README.md](README.md)).
- **Licence in earlier commits.** Commits before version 1.0.1 contain no licence file. Version 1.0.0 states that the source code was not published under an open-source licence (`"license": "UNLICENSED"`), which was the decision at that time. With the publication of this repository, the copyright holder makes the earlier commits released here available under the same terms as version 1.0.1, to the extent that the copyright holder holds the corresponding rights: MIT License for code (`LICENSE`) and CC BY 4.0 for documentation (`LICENSE-docs`). Third-party components keep their own licences (`THIRD_PARTY_LICENSES.md`); names and logo are not licensed (`TRADEMARKS.md`).
- **File names differing only in case.** In two commits of version 1.0.1 (“1.0.1: öffentliche Dokumentation …” and “1.0.1: Dokumentation der öffentlichen Historie …”), `docs/METHOD.md` and `docs/method.md`, as well as `docs/TESTING.md` and `docs/testing.md`, existed side by side. On file systems that ignore case (the default on Windows and macOS), checking out exactly these two commits causes a path collision. The German files were renamed to `docs/METHOD_DE.md` and `docs/TESTING_DE.md` in the following commit; the tag `v1.0.1` and all later commits are not affected. The history was not rewritten for this.
- **Fixture in earlier commits.** Because of step 3, checking out an earlier commit gives the cleaned fixture, not the file that was originally used. The golden-master results do not depend on the removed metadata.
- **Tag `v1.0.0`.** It points to the last public commit of version 1.0.0. Version 1.0.0 was not published. The German operator notes `docs/HOSTING.md`, which the 1.0.0 web package contains, remain in the history so that this tag can still be built; they were removed in version 1.0.1 and replaced by `docs/DEPLOYMENT.md`.
- **No invented activity.** No commits, dates, releases, issues or contributors were added to make the history look longer or more active.
