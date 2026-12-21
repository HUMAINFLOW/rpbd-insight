# Languages and translations

RPBD INSIGHT is available in seven languages: English (default on first start), German, Croatian, Spanish, Dutch, French and Italian. The language affects only texts and number formats, never results.

## Status

| Language | Origin | Review |
|---|---|---|
| English, German | source texts, written with AI assistance during development | no separate language review documented |
| Croatian, Spanish, Dutch, French, Italian | translated with AI assistance (see [AI_ASSISTED_DEVELOPMENT.md](AI_ASSISTED_DEVELOPMENT.md)) | **no native-speaker or subject-matter review** |

Corrections by native speakers are welcome (see [CONTRIBUTING.md](../CONTRIBUTING.md)).

## Where the texts are

| Content | Source | Generated file |
|---|---|---|
| interface, help, reason codes, demo texts | `tools/i18n_source.py` and the translation tables in `tools/i18n_*.py` (one tuple per key and language) | `src/i18n/ui.<lang>.json`, `src/i18n/codes.<lang>.json` |
| user guide | `docs/guide/USER_GUIDE.<lang>.md` (strict Markdown subset, identical structure in every language) | `src/ui/guideContent.ts`, PDFs via `npm run build:guide` |
| glossary | `src/i18n/glossary.ts` | `docs/GLOSSARY.md` |

After changing a translation run `python3 tools/i18n_source.py` and `npm run docs`, then `npm run verify`.

## Automated checks

- Same keys in all catalogues, no empty texts, identical placeholders (`{…}`).
- Every key used in the code exists; no unused keys; no missing-key markers on any screen in the end-to-end tests (all seven languages).
- Language-mixing detector: function words of English or German in other languages and untranslated sentences are reported; a counter-check proves that the detector finds inserted foreign sentences.
- User guide: identical section IDs and table shapes in all languages; the numbers of the worked example equal the engine result in each language's number format.
- Number, percentage and currency formats per language are checked against the browser's CLDR data (`Intl`).
- Layout at 390 px width without overflow, and accessibility checks with axe-core, in all seven languages.

## Fixed terminology

| EN | DE | HR | ES | NL | FR | IT |
|---|---|---|---|---|---|---|
| range | Spannweite | raspon | rango | bereik | étendue | campo di variazione |
| median | Median | medijan | mediana | mediaan | médiane | mediana |
| comparison group | Vergleichsgruppe | usporedna skupina | grupo de comparación | vergelijkingsgroep | groupe de comparaison | gruppo di confronto |
| release (privacy) | Freigabe | objava | publicación | vrijgave | publication | pubblicazione |
| percentage point | Prozentpunkt (Pp) | postotni bod (p. b.) | punto porcentual (p. p.) | procentpunt (pp) | point de pourcentage (pt) | punto percentuale (p.p.) |
| allowances | Zulagen | dodaci | complementos | toeslagen | primes | indennità |
| user guide | Benutzerhandbuch | korisnički priručnik | guía del usuario | gebruikershandleiding | guide d’utilisation | guida per l’utente |

The complete glossary is in [GLOSSARY.md](GLOSSARY.md).
