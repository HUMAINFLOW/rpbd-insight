# Documentation index

## User documentation

| Document | Content |
|---|---|
| `guide/USER_GUIDE.<lang>.md` | user guide in seven languages (source of the in-app guide and of the PDFs) |
| [DEPLOYMENT.md](DEPLOYMENT.md) | hosting the static web package; offline use |
| [GLOSSARY.md](GLOSSARY.md) | glossary in seven languages (generated) |

## Method and design

| Document | Content |
|---|---|
| [method.md](method.md) | published method and its operationalisation in RPBD INSIGHT |
| [architecture.md](architecture.md) | module structure, design rules, generated files |
| [privacy.md](privacy.md) | privacy and security architecture |
| [INSIGHT_RULES.md](INSIGHT_RULES.md) | interpretation rules `RPBD-INSIGHT-RULES-2` (generated; German) |
| [PROTECTED_RULES.md](PROTECTED_RULES.md) | protected interpretation rules `RPBD-INSIGHT-PROTECTED-1` (generated; German) |

## Development

| Document | Content |
|---|---|
| [building.md](building.md) | requirements, build, reproducibility, CI |
| [testing.md](testing.md) | test suites, cross-checks, results |
| [translations.md](translations.md) | languages and translation status |
| [AI_ASSISTED_DEVELOPMENT.md](AI_ASSISTED_DEVELOPMENT.md) | use of AI tools and human validation |
| [PUBLIC_HISTORY.md](PUBLIC_HISTORY.md) | how the public repository history was prepared |
| `sbom/` | software bill of materials (CycloneDX 1.5) and licence overview (generated) |

## German-language development records

These documents were written in German during development and are kept as records. They reflect the state at the time they were written; where they differ from the English documents above or from the code, the code and the English documents are authoritative.

| Document | Content |
|---|---|
| `ADR-0001` … `ADR-0006` | architecture decision records |
| `DATA_PRIVACY_POLICY_v1.md` … `DATA_PRIVACY_POLICY_v1_4.md` | privacy policy versions; v1.4 (`PRIV-POLICY-1.4`) is the current rule set of the privacy filter |
| [METHOD_DE.md](METHOD_DE.md) | earlier German method description |
| [TESTING_DE.md](TESTING_DE.md) | traceability matrix from requirements to tests |

Identifiers that appear in these records, in code comments and in commit messages refer to internal development documents that are **not** part of this repository:

- “AP01” … “AP05” are work packages;
- “N1” … “N11” and “Spez.” are specification documents and their addenda;
- “E-01” … “E-20” are decisions;
- “F-01” … “F-21a” are review findings.

The test files that cover these items are part of the repository.
