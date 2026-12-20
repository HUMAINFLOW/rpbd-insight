# RPBD INSIGHT – Testdokumentation (Stand AP04.1)

## Ausführen

```bash
nvm use            # Node 22 (.nvmrc); geprüft mit Node 22.23.5, npm 10.9.9
npm ci             # exakt die Versionen aus package-lock.json
npm run verify     # Typprüfung + alle Unit-Tests mit Abdeckung + Gegenprüfungen + Doku-Gleichstand + Build
npm run e2e        # E2E (Playwright, Chromium) gegen dist-offline/RPBD_INSIGHT.html; vorher ggf. npx playwright install chromium
```

Einzeln:

| Befehl | Inhalt |
|---|---|
| `npm run typecheck` | `tsc` strict: `src/` ohne UI (ohne DOM- und Node-Typen), `src/ui` mit DOM-Typen, Tests |
| `npm run build` | Vite-Build und `tools/build-offline.ts` (Offline-Einzeldatei mit CSP-Hash, Online-Variante) |
| `npm run e2e` | 86 E2E-Tests; Ergebnisse `out/e2e-results.json`, Screenshots `out/screenshots/`, Leistung `out/perf-ui.json` |
| `npm test` | Vitest, alle Testdateien |
| `npm run test:coverage` | wie oben, mit Abdeckung (`out/coverage`) |
| `npm run crosscheck` | `tools/export-results.ts` exportiert exakte Ergebnisse; `reference/compare.py` (143 Vergleiche) und `tools/compare-simulation.py` (S01–S03, 10 Vergleiche) vergleichen sie unabhängig mit der AP00-Referenz; `tools/export-insight.ts` + `tools/compare-insight.py`: 31 synthetische Interpretationsfälle (X21–X31 Regression F-13/F-14 und Grenzfälle), Erwartung = Python = TypeScript; `tools/export-privacy.ts` + `tools/compare-privacy.py`: 14 synthetische Freigabefälle Q01–Q14 (`tests/fixtures/privacy_cases.json`, darunter Spez. P01, P02, P04, Lücken, Brüche, Aggregat, feste Kohorte, Szenarien, Freigabeprotokoll), unabhängige Python-Implementierung des Filters, Erwartung = Python = TypeScript |
| `npm run docs` | erzeugt `docs/INSIGHT_RULES.md`, `docs/PROTECTED_RULES.md` und `docs/GLOSSARY.md`; `tsx tools/gen-docs.ts --check` (Teil von verify) prüft den Gleichstand |
| `python3 tools/i18n_source.py` | erzeugt die Kataloge aller sieben Sprachen und bricht ab bei fehlenden/überzähligen Schlüsseln, leeren Texten oder abweichenden Platzhaltern |
| `node tools/repro-ap03_1.mjs <html> [projekt.json]` | Reproduktion von F-10 und F-11 im Browser (gegen alten und neuen Build lauffähig) |
| `npx tsx tools/repro-f12.ts` | Reproduktion von F-12 |
| `npx tsx tools/repro-f13-f14.ts` | Reproduktion von F-13 und F-14 (gegen alten und neuen Stand lauffähig) |
| `npx tsx tools/repro-ap04_1.ts` | Reproduktion von F-15 bis F-21 (gegen alten und neuen Stand lauffähig) |
| `npx tsx tools/repro-ap01_1.ts` | Reproduktion der Befunde F-01–F-04 (gegen alten und neuen Stand lauffähig) |
| `npx tsx tools/repro-f05.ts` | Reproduktion von F-05 (gegen alten und neuen Stand lauffähig) |
| `npx tsx tools/repro-ap02_1.ts` | Reproduktion von F-06 bis F-08 (gegen alten und neuen Stand lauffähig) |
| `node tools/repro-f09.mjs <html>` | Reproduktion von F-09 im Browser (Playwright; gegen alten und neuen Build lauffähig) |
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
| **N2 F-01** | Meldungslimit unterdrückt keine Fehler; Commit an vollständiger Fehlerzahl; manipulierte Vorschau | `regression/ap01_1.test.ts` | ✓ |
| **N2 F-02** | Merge verletzt globale ID-Eindeutigkeit; alle Projektinvarianten; Engine-Eingang | `regression/ap01_1.test.ts` | ✓ |
| **N2 F-03** | doppelte/widersprüchliche Zell- und Zeilenadressen | `regression/ap01_1.test.ts` | ✓ |
| **N2 F-04** | XFD2, 20.000 × XFD, Zellgrenze (XLSX, gemeinsame Zeichenketten, CSV) | `regression/ap01_1.test.ts` | ✓ |
| **N2.3 Nr. 2** | Jahresgrenzen vor Schleifen (intervalDelta, fixedCohort, Aggregat) | `regression/ap01_1.test.ts` | ✓ |
| §10.2 Eigenschaften | Umordnung, Skalierung, Nichtnegativität, Identität = 0, Quantil-Konsistenz | `property/properties.test.ts` | ✓ |
| §9.2 Leistung | 20.000 Beobachtungen | `unit/performance.test.ts` → `out/perf.json` | ✓ |
| §9.2 Architektur | keine DOM-, Netz-, Speicher-, Uhr- und Zufalls-APIs; Schichten; i18n-Vollständigkeit | `unit/architecture.test.ts` | ✓ |
| **N3 F-05** | `<si/>` belegt genau einen Index; alle `<si>`-Formen; Eigenschaftstest; verschachteltes `<si>`; `rPh` außerhalb `<is>` | `regression/ap02_f05.test.ts`, E2E „F-05 über die Oberfläche“ | ✓ |
| **N4 F-06** | eine Zeilenquelle: Diagramm = Tabelle = Zusammenfassung = Intervall je Kohorte und Kennzahl (Szenario + Eigenschaftstest über 120 Auswahlen); Einjahreszeitraum; Quantil | `regression/ap02_1.test.ts`, `e2e/ap02_1.spec.ts` | ✓ |
| **N4 F-07** | Grenzen über Import, Merge (kumuliert), Erfassung, Projektdatei, Aggregate; Roundtrip an allen Grenzen mit ungünstigsten Zeichen; einzelne Surrogate | `regression/ap02_1.test.ts`, `e2e/ap02_1.spec.ts` | ✓ |
| **N4 F-08** | doppelte Schlüssel auf allen Ebenen, `{"toString":0}` u. a., Tiefenbombe, Syntax, Eigenschaftstests (Mutationen, beliebiges JSON), Parser = JSON.parse; Arbeitsbereich unverändert | `regression/ap02_1.test.ts`, `e2e/ap02_1.spec.ts` | ✓ |
| **N4.5** | Importbestätigung E-07/E-12, Median mit halbem Cent, Startsprache | `regression/ap02_1.test.ts`, `e2e/ap02_1.spec.ts` | ✓ |
| E-09 | Demodaten deterministisch (Hash fixiert), Eigenschaften, synthetisch gekennzeichnet | `app/demo.test.ts` | ✓ |
| N3.4 Nr. 1 | zentrale Validierung bei Projektdatei und manueller Erfassung; strikte Typprüfung; Roundtrip | `app/projectfile.test.ts`, `app/editor.test.ts`, E2E | ✓ |
| §9.2 keine duplizierten Formeln | Viewmodel übernimmt Engine-Werte unverändert | `app/viewmodel.test.ts` | ✓ |
| §5.2 Lokalisierung | DE/EN-Schlüssel und Platzhalter gleich; jeder verwendete Schlüssel vorhanden; keiner ungenutzt; E2E ohne ⟦Schlüssel⟧ | `app/ui.test.ts`, E2E | ✓ |
| §5.1 Kernabläufe | Demodaten, Analyse/Filter, Import XLSX und fehlerhaftes CSV, manuelle Erfassung, Projektdatei, Aggregatmodus, Einstellungen, Sprache | `e2e/flows.spec.ts` | ✓ |
| U01 | DE/EN bei 390, 820 und 1440 px auf 10 Bildschirmen (inkl. Simulation): kein Überlauf, keine fehlenden Texte; Screenshots | `e2e/quality.spec.ts` | ✓ (Chromium) |
| U02, §7.3 | CSP-Prüfung der Datei, Durchsetzung im Browser (fetch/img), null externe Anfragen in allen E2E-Tests, Web Storage nur Sprache | `e2e/quality.spec.ts`, `e2e/helpers.ts` | ✓ |
| Barrierefreiheit | axe-core WCAG 2.1 A/AA auf 10 Bildschirmen (inkl. Simulation mit geöffneter Hilfe); Tastatur (Skip-Link, Fokus, Tabs) | `e2e/quality.spec.ts` | ✓ |
| §9.2 Leistung UI | 20.000 Beobachtungen: Filter < 1 s | `e2e/perf.spec.ts` → `out/perf-ui.json` | ✓ |
| **N5 F-09** | Hover-Index an Datenlage gebunden (Linie, Δ, Band); Szenario der Abnahme; gleiche Länge, andere Jahre; Reihenwechsel; Eigenschaftstest (300 Folgen); Toleranzfeld nach Seitenwechsel (10 Durchläufe) | `regression/ap03_f09.test.ts`, `e2e/ap03.spec.ts` | ✓ |
| §10.2 S01–S03 | prozentual, absolut, Neueinstellung – exakt und gegen die AP00-Referenz | `simulate/simulate.test.ts`, `tools/compare-simulation.py` | ✓ |
| §10.2 S04 | Verwerfen: Baseline, Historie, Quelldaten unverändert (Engine, Arbeitsbereich, E2E) | `simulate/simulate.test.ts`, `regression/ap03.test.ts`, `e2e/ap03.spec.ts` | ✓ |
| N5 Regeln | Regelkombinationen je Gruppe; höchstens eine Anpassung; Neueinstellung nur in gewählten Gruppen; nur Erhöhungen; Grenzen | `simulate/simulate.test.ts` | ✓ |
| N5 Zulagen | unbekannte Zulagen nie 0: TOTAL blockiert/ausgeschlossen, BASE rechnet; Anpassung nur auf Grundgehalt | `simulate/simulate.test.ts`, `e2e/ap03.spec.ts` | ✓ |
| N5 Rundung | Grenzfälle bei ,5 Cent; Eigenschaftstest gegen exaktes Produkt (2.000 Fälle); unveränderte Kleinstbeträge | `simulate/simulate.test.ts` | ✓ |
| N5 Unveränderlichkeit | tief eingefrorene Projekte, Serialisierung vorher = nachher; Eigenschaftstest (200 Szenarien, BASE/TOTAL, beide TOTAL-Regeln) | `simulate/simulate.test.ts`, `regression/ap03.test.ts` | ✓ |
| N5 Baseline-Bindung | Änderung im Baseline-Jahr → veraltet, keine Ergebnisse, Neubeziehen; andere Jahre/Gruppen ohne Wirkung; Entwurf ebenso; SHA-256 gegen NIST und node:crypto | `simulate/simulate.test.ts`, `regression/ap03.test.ts`, `e2e/ap03.spec.ts` | ✓ |
| N5 Projektdatei v2 | Roundtrip; Version 1 lesbar; strenge Prüfung der Szenarien; veraltete Szenarien öffnen; Zustand an allen Grenzen inkl. 20 Szenarien (64 MiB) | `regression/ap03.test.ts`, `e2e/ap03.spec.ts` | ✓ |
| N5 Simulationsablauf | Entwurf → Gegenüberstellung (Werte = Simulationsschicht) → Speichern; Aggregatmodus gesperrt; Hilfe per Tastatur | `e2e/ap03.spec.ts` | ✓ |
| N5.4 Sprache | Englisch beim Erstaufruf (auch bei de-DE); gespeicherte Wahl; sieben Formatprofile = CLDR (Intl); Sprache ohne Einfluss auf Ergebnisse | `unit/i18n.test.ts`, `e2e/ap03.spec.ts` | ✓ |
| N5.4 Band | standardmäßig an, abschaltbar, bei fester Kohorte nicht verfügbar | `e2e/ap03.spec.ts` | ✓ |
| N5 Hilfe | Register vollständig; Pilotinhalte DE/EN; Rechenbeispiele = Engine | `unit/i18n.test.ts`, `e2e/ap03.spec.ts` | ✓ |
| **N6 F-10** | Sprachwechsel: gespeicherte Szenarien, Entwurf, Ist-Daten, Einstellungen bleiben; nur Demo-Beschriftungen wechseln | `regression/ap03_1.test.ts`, `e2e/ap03_1.spec.ts` | ✓ |
| **N6 F-11** | Eingabe = Modell = Ergebnis = gespeichertes Szenario; gültige Werte verlustfrei umformatiert, ungültige bleiben ungültig bis Neueingabe/Übernahme; Eigenschaftstests über sieben Sprachen; E2E über alle sieben Sprachen | `regression/ap03_1.test.ts`, `e2e/ap03_1.spec.ts` | ✓ |
| **N6 F-12** | Kennungen S/H stets im Format, kollisionsfrei (Lückensuche), Eigenschaftstest; Projektdatei mit S9999/H9999 bleibt nach Anlegen speicher- und öffenbar | `regression/ap03_1.test.ts` | ✓ |
| N6 Interpretation | Paper-Beispiel, Gate, Demo, S01–S03, Determinismus, Unterdrückung (300 Fälle), Kommunikationsansicht; 31 synthetische Fälle mit unabhängiger Python-Implementierung | `insight/insight.test.ts`, `insight/cases.test.ts`, `tools/compare-insight.py` | ✓ |
| N7 F-13/F-14 (RPBD-INSIGHT-RULES-2) | Reproduktion über die vollständige Rechenkette (Simulation und Analyse), Grenzfälle (Δ = 0, Δ = ε, R_A = 0, ΔQ = ½ · Δ, gleich große Effekte), Eigenschaftstests (je 500 Fälle), Texte in sieben Sprachen, Hinweis „Abweichende Grundlage“ | `regression/ap04_f13_f14.test.ts`, `insight/cases.test.ts` (X21–X31), `tools/compare-insight.py`, `e2e/ap04.spec.ts` | ✓ |
| N6 Interpretation UI | Zusammenfassung, Vertiefung mit Belegen, Guide-Verweise, Regelwerk-Version; Einjahresfall; Simulation mit Richtung statt Einstufung; keine Interpretation ungültiger Eingaben | `e2e/ap03_1.spec.ts` | ✓ |
| N6 Guide | 28 Themen vollständig in sieben Sprachen; Rechenbeispiele = Engine (Handrechnung); Platzhalter je Sprache; Importbeispiele importierbar; Verzeichnis und Glossar auf der Methodenseite | `guide/examples.test.ts`, `unit/i18n.test.ts`, `e2e/ap03_1.spec.ts` | ✓ |
| N6 Sprachen | Schlüssel, Platzhalter, keine leeren Texte; Sprachmischung (Funktionswörter fremder Sprachen, unübersetzte Sätze) mit Gegenprobe; Glossar an festen Stellen; Prozentpunkt-Kürzel je Profil; Demotexte | `unit/i18n_seven.test.ts` | ✓ |
| N6 Sprachen E2E | je Sprache alle Bereiche ohne fehlende Texte, 390 px ohne Überlauf, `lang`-Attribut, axe auf Analyse und Simulation | `e2e/ap03_1.spec.ts` | ✓ (Chromium) |
| N6 Dokumentation | Regeln und Glossar aus den Quellen erzeugt und aktuell | `unit/docs.test.ts` | ✓ |
| Spez. P01, P02, P04 | n = 9/10; abhängige Werte; 12 → 13 mit einem Zugang | `privacy/filter.test.ts`, `privacy/cases.test.ts` (Q01–Q03), Python | ✓ |
| Spez. P03, P05 | Bericht, PNG, Prompt, HTML, CSV, XLSX: keine IDs, Beträge, Freitexte, n, Gründe oder unterdrückten Werte, auch nicht verborgen (Sentinel-Werte in IDs, Bezeichnungen, Beschreibungen, Zuordnungsgrundlagen) | `protected/protected.test.ts`, `e2e/ap04.spec.ts` (Dateien aus dem Browser, PNG-Chunks) | ✓ |
| Spez. A01 | ohne Schlüssel und Internet: Analyse, Simulation, Bericht und Prompt-Export | gesamte E2E-Suite gegen die Offline-Datei mit CSP; `e2e/ap04.spec.ts` (keine Netzwerkanfrage im Advisor) | ✓ |
| Spez. A02 | Prompt prüfen; manipulierte Bezeichnung | `protected/protected.test.ts` (Bezeichnung mit Anweisungstext und Markup: im Prompt nie, im Bericht nur maskierter Text), `protected/prompt-catalog.test.ts` (Kern wörtlich) | ✓ (Providerantwort: AP04b) |
| Spez. A03, A04 | Live-Adapter, KI-Antworten | – | AP04b (Stufe 1 hat keine Verbindung und verarbeitet keine Antworten) |
| N7 P-01 bis P-12 | jede Regel einzeln, Rundung, Einstufung, Testpaar E-17 | `privacy/filter.test.ts`, `protected/protected.test.ts` | ✓ |
| N7 P-13 bis P-22 | Freigabeprotokoll, Datenänderung, Festlegungen, Szenarien nur Prozentregeln, Codes und Bezeichnungen, Ergebnisinhalt, unbedingte Hinweise, vertrauliche Ausgaben | `privacy/filter.test.ts`, `regression/ap04_projectfile.test.ts`, `protected/*.test.ts`, `e2e/ap04.spec.ts` | ✓ |
| N2.5-1 bis -4 | Eigenschaftstests: 300 zufällige Projekte, bis zu drei Freigaben mit Datenänderungen dazwischen; unabhängige Breitensuche über alle veröffentlichten Kanten (auch früherer Freigaben): kein geschütztes Paar verbunden, keine Δ-Ableitung aus Niveaus, Rundung und Einstufung nur aus gerundeten Werten | `privacy/properties.test.ts` | ✓ |
| N2.5-5 | Testpaar mit abweichender Einstufung: unbedingte Hinweise byteidentisch | `protected/protected.test.ts` | ✓ |
| N7 indirekte Offenlegung | verschiedene Unterdrückungsgründe (n, Zugang, Bruch, nicht berechenbar) → identisches Ergebnisobjekt und identische Aussagen | `protected/protected.test.ts` | ✓ |
| N7 Formelinjektion | `= + - @ Tab CR` in Textzellen neutralisiert, Zahlen bleiben Zahlen; XLSX ohne Formeln und docProps | `protected/protected.test.ts` | ✓ |
| N7 Projektdatei 3 | Rundreise, strenge Prüfung des Protokolls, Grenzen (Worst-Case-Datei), Versionen 1 und 2 lesbar | `regression/ap04_projectfile.test.ts`, `app/projectfile.test.ts`, `regression/ap03.test.ts` | ✓ |
| N7 Architektur | einziger Erzeuger von PrivacySafeResult; `protected` ohne Arbeitsbereich, Projekt, Analyse; vertraulicher Bericht ohne PrivacySafeResult | `unit/architecture.test.ts` | ✓ |
| N7 E2E | Freigabe, Kommunikationsansicht, veraltete Freigabe, Bezeichnungen, Berichte (HTML, CSV, XLSX, PNG, Druckansicht, PDF), Analystenbericht, Rohdaten-Opt-in, AI Advisor, sieben Sprachen bei 390 px mit axe | `e2e/ap04.spec.ts` | ✓ (Chromium) |
| N7 F-13/F-14 | Reproduktion, Regression, Eigenschaftstests, Python-Fälle X21–X31, Hinweis „Abweichende Grundlage“ | `regression/ap04_f13_f14.test.ts`, `e2e/ap04.spec.ts` | ✓ |
| N8 F-15 | Privacy-Objekt Pflicht ab Version 3; fehlende oder inkonsistente Einträge (views, nodes, values, Kennungen, Basis, Jahre, Graph, geschützte Kanten); Prüfsumme; Versionen 1/2 mit Migrationsvermerk; Version 3 lesbar | `regression/ap04_1.test.ts`, `privacy/filter.test.ts`, `regression/ap04_projectfile.test.ts`, E2E `ap04_1.spec.ts` | ✓ |
| N8 F-16 | gruppenweite Sperre nach LEGACY_EXPOSURE (Reproduktionsfall, Szenarien, andere Gruppen unberührt); Eigenschaft in 300 Fällen | `regression/ap04_1.test.ts`, `privacy/properties.test.ts` | ✓ |
| N8.7 F-16a | Sperre unabhängig vom Freigabezeitraum (verkürzt, erstmalig verkürzt), dauerhafter Vermerk über Speichern/Öffnen und entfallenden Grund, Protokollversion 2 lesbar; Eigenschaft für verkürzte Zeiträume | `regression/ap04_1.test.ts`, `privacy/properties.test.ts` | ✓ |
| N8 F-17 | Szenario löschen, Gruppen ersetzen, Gruppe löschen und wieder anlegen: Rundreise, historische Codes, Hinweis beim Ersetzen | `regression/ap04_1.test.ts`, E2E `ap04_1.spec.ts` | ✓ |
| N8 F-18 | Gruppenschlüssel constructor, toString, __proto__, hasOwnProperty, valueOf: Codes, Sichten, Bezeichnungen, Rundreise | `regression/ap04_1.test.ts` | ✓ |
| N8 F-19 | 9 × 0,01 € / 1 × 1.000.000 € freigegeben und rundgereist; Werte über 2⁵³ → VALUE_RANGE; exakte vertrauliche Exporte | `regression/ap04_1.test.ts` | ✓ |
| N8 F-20 | Bestätigung gebunden an Bezeichnungen: Umbenennung, neue Gruppe, Rundreise, Prompt mit Codes | `regression/ap04_1.test.ts`, E2E `ap04_1.spec.ts` | ✓ |
| N8 §8 | Prozentregeln mit Cent-Rundung (unabhängig nachgerechnet), BASE/TOTAL mit unveränderten Zulagen, Basisbindung, mehrere Szenarien, alle Kanäle gleichzeitig | `privacy/ap04_1_extra.test.ts` | ✓ |
| N8.8 F-21 | Stufe 1 mit Schwelle k: Differenz 10 ≥ k freigegeben, Differenz 2 → CROSS_GROUP, identische Personengruppe unter anderer Kennung (ein Stand, über Stände), höchstens eine Seite je Freigabe, Neuzuordnung im selben Jahr und entfernte Gruppe → HISTORY_UNVERIFIABLE, unveränderte Historie frei, gruppenbezogene IDs | `regression/f21.test.ts`, `tools/repro-ap04_1.ts` | ✓ |
| N9 F-21a | gebundene Kohortensicht in der gruppenübergreifenden Prüfung (beide Richtungen), Speichern/Öffnen mit abgewählter Gruppe, Personenmengen unabhängig von der Einstellung, Sperre beider Gruppen | `regression/f21a.test.ts` | ✓ |
| N9 Startseite | Beispiel aus der Engine (Min/Median/Max/Spannweite, RPBD 2/5 → 1/3, Δ −1/15); EN-Leitbotschaft bei deutscher Browsersprache; Reihenfolge Problem → Beispiel → Bereiche → Einstiege → Methode | `app/startExample.test.ts`, E2E `ap05.spec.ts` | ✓ |
| N9 Verweise/Footer | nur feste HTTPS-Ziele ohne Abfrageteil; `noopener noreferrer`, kein Referrer, `window.opener` null; Footer auf allen Seiten; Kopfzeile ohne externen Verweis; Lizenztexte = `licenses/` | `security/ap05_audit.test.ts`, E2E `ap05.spec.ts` | ✓ |
| N9 Handbuch | strenger Parser (HTML/Links/fehlende IDs abgewiesen), gleiche Gliederung, Pflichtthemen, Beispieltabelle = Engine je Sprache; in der App ohne Daten, 19 Abschnitte, Inhaltsverzeichnis mit Fokus, axe, 390 px, Druckansicht ohne Kopf/Footer/Vertraulichkeitsleiste | `unit/guide.test.ts`, E2E `ap05.spec.ts` | ✓ |
| N9 Audit | 400 verstümmelte Projektdateien ohne Ausnahme; Vorlagen und LibreOffice-24.2-Dateien identisch importiert; Tablet-Breiten ohne Überlauf; Hosting mit Kopfzeilen (`tools/serve-check.ts`) | `security/ap05_audit.test.ts`, `golden/templates.test.ts`, E2E `ap05.spec.ts` | ✓ |
| N10 Downloads | sieben PDF-Verweise (Pfad, `download`, neuer Tab als Rückfall), aktuelle Sprache markiert, in der Offline-Datei kein Offline-Paket, im Druck ausgeblendet; Pfade fest und relativ; online alle neun Dateien heruntergeladen und gegen Prüfsummen geprüft; entpacktes Offline-Paket über file:// | `unit/downloads.test.ts`, E2E `ap05.spec.ts`, `tools/serve-check.ts`, `tools/offline-check.ts` | ✓ |
| N10 Schriften (E-18) | eingebettete Schriften byte-gleich mit den Adobe-Paketdateien | E2E `quality.spec.ts` | ✓ |
| N10 Indexierung (E-15) | Offline-Datei `noindex` und als offline gekennzeichnet; Online-Fassung ohne Sperre (`serve-check`) | E2E `ap05.spec.ts` | ✓ |
| N10 Reproduzierbarkeit | PDFs und Release-Pakete bytegleich aus demselben Quellstand | zwei Läufe, `out/RUN_INFO.txt` | ✓ |
| §10.3 Browser | Chromium 158 und Google Chrome for Testing 158 (1.0.0: je 109/109; rc.1: je 106/106); Firefox, Safari, Edge nicht geprüft (Download in der Prüfumgebung blockiert) | `PW_CHANNEL=chrome npm run e2e` | teilweise |

## Ergebnisse (1.0.0)

Siehe `out/verify_r100.log`, `out/e2e_r100_chromium.log`, `out/e2e_r100_chrome.log`, `out/serve-check.txt`, `out/offline-check.txt`, `out/npm-audit-r100.json` und `docs/RELEASE_1.0.0_Abschlussbericht.md`.

## Ergebnisse (AP05)

Siehe `out/verify_ap05.log`, `out/e2e_ap05_chromium.log`, `out/e2e_ap05_chrome.log`, `out/serve-check.txt`, `out/npm-audit.json`, `out/perf-ui.json` und `docs/AP05_AUDIT.md`.

## Ergebnisse (AP04.1)

Siehe `out/verify_ap04.log`, `out/test-results.json`, `out/coverage/coverage-summary.json`, `out/crosscheck.md`, `out/crosscheck_simulation.md`, `out/crosscheck_insight.md`, `out/privacy_results.json`, `out/e2e_ap04_full.log`, `out/e2e-results.json`, `out/screenshots/`, `out/repro_f13_f14_before_7a82ea2.txt`, `out/repro_f13_f14_after.txt` sowie die Protokolle früherer Arbeitspakete. Die Zahlen stehen im Bericht AP04.1. Reproduktionen F-15 bis F-21: `out/repro_ap04_1_before_31a2b77.txt`, `out/repro_ap04_1_after.txt`.
