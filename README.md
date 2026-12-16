# RPBD INSIGHT – Analytics, Simulate, Guide und Insight (AP03.1, Version 0.3.1)

Lokales Analysewerkzeug für die Methode *Relative Pay Band Development* (Logara 2026, doi:10.58257/IJPREMS50931), HUMAINFLOW Research Lab. Diese Version enthält:

- die geprüfte Engine aus AP01/AP01.1
- die **vertrauliche Analystenoberfläche** in sieben Sprachen (Englisch als Standard, Deutsch, Hrvatski, Español, Nederlands, Français, Italiano): Start, Übersicht, Daten, Analyse, Simulation, Methode, Einstellungen
- **RPBD SIMULATE** (AP03): hypothetische Szenarien auf einem unveränderten Ist-Jahr, Speichern in der Projektdatei
- **RPBD GUIDE** (AP03.1): 28 Hilfethemen mit kontextbezogenen Hilfeschaltflächen, Rechenbeispielen aus der Engine und einem Verzeichnis auf der Methodenseite
- **RPBD INSIGHT** (AP03.1): regelbasierte, deterministische und lokale Interpretation der Ergebnisse in Analyse und Simulation (Regelwerk RPBD-INSIGHT-RULES-1, `docs/INSIGHT_RULES.md`)
- ein mehrsprachiges Fachglossar (`docs/GLOSSARY.md`)

Nicht enthalten:

- geschützte Kommunikationsansicht, Berichte und Prompt-Export (AP04)
- jede Veröffentlichung und jede KI-Anbindung

Alle Demodaten sind synthetisch. Die Übersetzungen HR, ES, NL, FR und IT sind vollständig und automatisch geprüft; eine fachsprachliche Prüfung durch Muttersprachler steht vor einer Veröffentlichung aus.

## Vorschau ohne Installation

`dist-offline/RPBD_INSIGHT.html` (im Prüfpaket als `RPBD_INSIGHT_AP03_1_Vorschau.html`) per Doppelklick im Browser öffnen:

- eine einzige Datei, ohne Server und ohne Internet
- Netzwerkzugriffe sind per Content-Security-Policy ausgeschlossen
- geprüft mit Chromium; Firefox, Safari und Edge sind in AP05 nachzuweisen

## Bauen und prüfen

```bash
npm ci
npm run verify       # Typprüfung, Unit-Tests mit Abdeckung, Gegenprüfungen (Python), Doku-Gleichstand, Build
npx playwright install chromium   # einmalig, falls kein Chromium für Playwright vorhanden ist
npm run e2e          # 69 E2E-Tests gegen die gebaute Offline-Datei (Chromium)
npm run docs         # erzeugt docs/INSIGHT_RULES.md und docs/GLOSSARY.md aus den Quellen
python3 tools/i18n_source.py   # erzeugt die Sprachkataloge (DE/EN aus der Quelle, HR/ES/NL/FR/IT aus tools/i18n/*.tsv) mit Prüfung
```

Voraussetzungen: Node 22 (`.nvmrc`), Python ≥ 3.9 (nur Standardbibliothek) für Gegenprüfungen und Kataloggenerator.

## Aufbau

| Pfad | Inhalt |
|---|---|
| `src/math/` | exakte rationale Arithmetik (BigInt) |
| `src/domain/` | Datenmodell, Methodenversionen, reason codes, Importcodes, Projektgrenzen und Projektvalidierung |
| `src/engine/` | RPBD, Δ, Intervall-Δ, Klassifikation, feste Kohorte, Quantilindikator (experimentell), Aggregatmodus |
| `src/simulate/` | Simulationsschicht RPBD-SIM-1, Kennungen im zulässigen Format (`ids.ts`, F-12) |
| `src/insight/` | Interpretationsschicht RPBD-INSIGHT-RULES-2: Faktenmodell, Regeln, Gate, Privacy-Grenze (hängt nur von `math` ab) |
| `src/import/` | CSV, ZIP-/XML-/XLSX-Datenleser, Zellinterpretation, Validierung, Vorschau und atomarer Commit |
| `src/app/` | Arbeitsbereich (nur RAM), Demodaten in sieben Sprachen, Projektdatei (Version 2), Szenarien, lokalisierte Zahleneingabe (`numberInput.ts`), Faktenadapter für die Interpretation (`insightFacts.ts`), Guide-Rechenbeispiele (`guideExamples.ts`) |
| `src/ui/` | Preact-Oberfläche, eigene SVG-Diagramme, exakte lokalisierte Formatierung, Guide (`help/topics.ts`), Interpretationsfläche (`components/InsightPanel.tsx`) |
| `src/privacy/` | Typgrenze `PrivacySafeResult` (Filter folgt in AP04) |
| `src/i18n/` | Sprachregister und Formatprofile, Kataloge für sieben Sprachen (UI und Codes), Glossar |
| `tests/` | Golden-Master, Unit-, Sicherheits-, Eigenschafts-, Architektur-, Leistungs-, Regressions-, Interpretations- und Guide-Tests |
| `e2e/` | Playwright-Tests: Kernabläufe, Netzwerk und Speicher, Responsivität, Barrierefreiheit (axe-core), sieben Sprachen, Leistung |
| `reference/` | unabhängige Python-Referenz (AP00) und Vergleichsskript (unverändert) |
| `tools/` | Offline-Build, Ergebnis-Export, Gegenprüfungen (Simulation, Interpretation), Kataloggenerator, Doku-Generator, Reproduktionsskripte (F-01–F-12) |
| `licenses/` | Lizenztexte der ausgelieferten Drittkomponenten |
| `docs/` | Nachträge N1–N6, Berichte AP01–AP03.1, METHOD, TESTING, INSIGHT_RULES, GLOSSARY, ADR-0001–0005, Privacy-Policy v1.1 |
