# Drittanbieter-Komponenten und Lizenzen

Stand AP02 (15.12.2026). Lizenz des eigenen Codes: offen (E-14, Entscheidung vor AP05).
Vollständige Lizenztexte der ausgelieferten Komponenten: Ordner `licenses/`.

## Ausgeliefert (im Build bzw. in der Offline-Datei enthalten)

| Komponente | Version | Lizenz | Verwendung |
|---|---|---|---|
| preact | 11.3.0 | MIT | Oberfläche (`src/ui`), Copyright 2015-present Jason Miller |
| fflate | 0.8.3 | MIT | ausschließlich `Inflate` (rohes DEFLATE) in `src/import/zip.ts` |
| Source Serif 4 (Variable, Teilmengen Latin + Griechisch) über @fontsource-variable/source-serif-4 5.3.2 | 5.3.2 | SIL OFL 1.1 | Überschriften, Formel, Methodentext; als Data-URL eingebettet |
| Source Sans 3 (Variable, Teilmengen Latin + Griechisch) über @fontsource-variable/source-sans-3 5.3.2 | 5.3.2 | SIL OFL 1.1 | Bedienoberfläche, Zahlen |

Hinweise zu den Schriften: Entwickelt von Adobe (Reserved Font Name „Source“). Die Lizenzdateien der npm-Pakete nennen „Google Inc.“ als Bereitsteller der Teilmengen. Die Dateien werden unverändert so eingebettet, wie das Paket sie liefert. Ob Teilmengen unter dem reservierten Namen weitergegeben werden dürfen, ist vor AP05 im Rahmen von E-14 zu bestätigen (offener Punkt im AP02-Bericht).

Die Offline-Datei enthält im Kopf einen Kommentar mit diesen Hinweisen.

## Nur Build, Entwicklung und Test (wird nicht ausgeliefert)

| Paket | Version | Lizenz |
|---|---|---|
| vite | 8.4.4 | MIT |
| typescript | 5.9.3 | Apache-2.0 |
| vitest | 5.1.2 | MIT |
| @vitest/coverage-v8 | 5.1.2 | MIT |
| fast-check | 4.11.0 | MIT |
| tsx | 4.23.15 | MIT |
| @types/node | 22.20.7 | MIT |
| @playwright/test | 1.63.0 | Apache-2.0 |
| axe-core | 4.14.1 | MPL-2.0 (nur in E2E-Tests eingespielt, nie im Build) |

`npm audit` (15.12.2026): 0 Befunde im gesamten Abhängigkeitsbaum.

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

SIL Open Font License 1.1, vollständiger Text in `licenses/source-serif-4-OFL-1.1.txt` und `licenses/source-sans-3-OFL-1.1.txt`.
