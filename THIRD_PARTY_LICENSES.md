# Drittanbieter-Komponenten und Lizenzen

Stand AP05 (1.0.0-rc.1, 20.12.2026). Lizenz des eigenen Codes: **offen** (E-14, `docs/DECISION_E-14_LICENSE.md`). Kostenlose Nutzung bedeutet nicht Open Source.

Vollständige Lizenztexte der ausgelieferten Komponenten: Ordner `licenses/` und – offline – Seite „Third-party licenses“ in der Anwendung. Vollständige Liste aller Pakete mit Lizenzen: `docs/sbom/SBOM_LIZENZEN.md`, maschinenlesbar `docs/sbom/RPBD_INSIGHT_SBOM.cdx.json` (CycloneDX 1.5).

## Ausgeliefert (im Build bzw. in der Offline-Datei enthalten)

| Komponente | Version | Lizenz | Verwendung |
|---|---|---|---|
| preact | 11.3.0 | MIT | Oberfläche (`src/ui`), Copyright 2015-present Jason Miller |
| fflate | 0.8.3 | MIT | `Inflate` beim Lesen von XLSX (`src/import/zip.ts`) und `zipSync` beim Schreiben von XLSX-Exporten (`src/export/table.ts`) |
| Source Serif 4 (Variable, Teilmengen Latin, Latin Extended, Griechisch) über @fontsource-variable/source-serif-4 | 5.3.2 | SIL OFL 1.1 | Überschriften, Formel; als Data-URL eingebettet |
| Source Sans 3 (Variable, Teilmengen Latin, Latin Extended, Griechisch) über @fontsource-variable/source-sans-3 | 5.3.2 | SIL OFL 1.1 | Bedienoberfläche, Zahlen |

Hinweise zu den Schriften: Laut Namenstabelle der Dateien „© 2014 - 2021 Adobe Systems Incorporated (http://www.adobe.com/), with Reserved Font Name ‘Source’“ (Serif 4) bzw. „© 2023 Adobe (http://www.adobe.com/), with Reserved Font Name ‘Source’“ (Sans 3). Die Lizenzdateien der npm-Pakete nennen stattdessen „Google Inc.“; die Dateien in `licenses/` tragen deshalb den Vermerk aus den Schriftdateien (AP05, Befund A05-1). Die Schriftdateien werden unverändert so eingebettet, wie die Pakete sie liefern. Ob Teilmengen unter dem reservierten Namen „Source“ weitergegeben werden dürfen, ist offen (E-18, `docs/AP05_AUDIT.md` §6).

Die Offline-Datei enthält im Kopf einen Kommentar mit diesen Hinweisen.

## Nur Build, Entwicklung und Test (wird nicht ausgeliefert)

| Paket | Version | Lizenz |
|---|---|---|
| vite | 8.4.4 | MIT (verwendet lightningcss, MPL-2.0, nur beim Bauen) |
| typescript | 5.9.3 | Apache-2.0 |
| vitest | 5.1.2 | MIT |
| @vitest/coverage-v8 | 5.1.2 | MIT |
| fast-check | 4.11.0 | MIT |
| tsx | 4.23.15 | MIT |
| @types/node | 22.20.7 | MIT |
| @playwright/test | 1.63.0 | Apache-2.0 |
| axe-core | 4.14.1 | MPL-2.0 (nur in E2E-Tests eingespielt, nie im Build) |

`npm audit` (20.12.2026): 0 Befunde im gesamten Abhängigkeitsbaum (`out/npm-audit.json`). Zeitpunktaufnahme.

## Lizenztext fflate

```
MIT License

Copyright (c) 2026 Arjun Barrett

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.```

## Lizenztext Preact

```
The MIT License (MIT)

Copyright (c) 2015-present Jason Miller

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Schriften

SIL Open Font License 1.1, vollständiger Text mit Copyright-Vermerk in `licenses/source-serif-4-OFL-1.1.txt` und `licenses/source-sans-3-OFL-1.1.txt`.
