# RPBD INSIGHT – Testdokumentation (Stand AP01)

## Ausführen

```bash
nvm use            # Node 22 (.nvmrc); geprüft mit Node 22.23.5, npm 10.9.9
npm ci             # exakt die Versionen aus package-lock.json
npm run verify     # Typprüfung + alle Tests mit Abdeckung + Gegenprüfung gegen die Python-Referenz
```

Einzeln:

| Befehl | Inhalt |
|---|---|
| `npm run typecheck` | `tsc` strict für `src/` (ohne DOM- und Node-Typen) und für die Tests |
| `npm test` | Vitest, alle Testdateien |
| `npm run test:coverage` | wie oben, mit Abdeckung (`out/coverage`) |
| `npm run crosscheck` | `tools/export-results.ts` exportiert exakte Ergebnisse, `reference/compare.py` vergleicht sie unabhängig |
| `python3 reference/rpbd_reference.py --json /tmp/x.json` | erzeugt die AP00-Referenz neu (muss byte-identisch mit `reference/expected_values.json` sein) |

**Reproduzierbarkeit:** gepinnte Versionen und Lockfile; Eigenschaftstests mit festem Seed (20261215); deterministischer ZIP-Generator (feste Zeitstempel); keine Uhr und kein Zufall im Produktcode (Architekturtest).

## Testmatrix (Spezifikation → Test)

| Spez./Nachtrag | Prüfung | Datei | Stand |
|---|---|---|---|
| §10.1 TOTAL | Eingabevorlage (Original-XLSX), exakte Brüche | `golden/golden.test.ts` | ✓ |
| §10.1 BASE (N1.3 Nr. 1) | dieselbe Datei, Basis BASE | `golden/golden.test.ts` | ✓ |
| PAPER-1 (N1.3 Nr. 1) | Paper-Tabellen 3–6 exakt und gedruckte Rundung | `golden/golden.test.ts` | ✓ |
| Legacy-Blockformat | korrigierte Excel = Vorlage, exakt | `golden/golden.test.ts` | ✓ |
| Kompatibilität | von LibreOffice 24.2 geschriebene XLSX | `golden/golden.test.ts` | ✓ |
| C01 | feste Kohorte A 2025–27 und 2026–27 | `golden/golden.test.ts` | ✓ |
| C02 | Strukturbruch sichtbar | `unit/engine.test.ts` | ✓ |
| M01–M11 | Kernkennzahl, Lücken, Basis, Quantile, Grenze, Interpretation | `unit/engine.test.ts` (+ Gegenprüfung) | ✓ |
| I01 | doppelter Schlüssel | `unit/import.test.ts` | ✓ |
| I02 | ID als Text, Locale, Mehrdeutigkeit | `unit/values-csv.test.ts`, `unit/import.test.ts` | ✓ |
| I03 | negative/0-Beträge, NaN, Formeln, ungültige Jahre | `unit/import.test.ts`, `security/container.test.ts` | ✓ |
| I04 | atomarer Commit, Konflikte | `unit/import.test.ts` | ✓ |
| I05 (neu) | CSV-Zeilenumbrüche in Anführungszeichen | `unit/values-csv.test.ts`, Property-Rundreise | ✓ |
| §3.4 Aggregatmodus | Konsistenz, Grenzen, Einschränkungen | `unit/cohort-aggregate.test.ts`, Property | ✓ |
| N1.3 Nr. 2 | Zip-Bombe, Manipulation, DTD/XXE, Zelltypen, externe Verweise, Makros, Fuzzing | `security/container.test.ts`, Property | ✓ |
| N1.3 Nr. 3 | exakte Arithmetik, keine Überläufe | `unit/rational.test.ts`, Property | ✓ |
| N1.3 Nr. 6 | RPBD_Q experimentell, ersetzt RPBD nicht | `unit/engine.test.ts` | ✓ |
| §10.2 Eigenschaften | Umordnung, Skalierung, Nichtnegativität, Identität = 0, Quantil-Konsistenz | `property/properties.test.ts` | ✓ |
| §9.2 Leistung | 20.000 Beobachtungen | `unit/performance.test.ts` → `out/perf.json` | ✓ |
| §9.2 Architektur | keine DOM-, Netz-, Speicher-, Uhr- und Zufalls-APIs; Schichten; i18n-Vollständigkeit | `unit/architecture.test.ts` | ✓ |
| S01–S04 | Simulation | – | AP03 (Erwartungswerte liegen in `reference/expected_values.json`) |
| P01–P05, A01–A04 | Privacy-Filter, Prompt | – | AP04 (Regeln in Policy v1) |
| U01–U02 | UI, Offline-Netzwerkprüfung im Browser | – | AP02/AP05 |

## Ergebnisse (15.12.2026)

Siehe `out/verify.log`, `out/test-results.json`, `out/coverage/coverage-summary.json`, `out/perf.json`, `out/crosscheck.md`.
