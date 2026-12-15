# RPBD INSIGHT – Analytics und Simulate (AP03, Version 0.3.0)

Lokales Analysewerkzeug für die Methode *Relative Pay Band Development* (Logara 2026, doi:10.58257/IJPREMS50931), HUMAINFLOW Research Lab. Diese Version enthält:

- die geprüfte Engine aus AP01/AP01.1
- die **vertrauliche Analystenoberfläche** auf Englisch (Standard) und Deutsch: Start, Übersicht, Daten, Analyse, Simulation, Methode, Einstellungen
- **RPBD SIMULATE** (AP03): hypothetische Szenarien auf einem unveränderten Ist-Jahr, Gegenüberstellung von Ist und Szenario, Speichern in der Projektdatei
- die Grundarchitektur für sieben Sprachen und die kontextsensitive Hilfe (Pilotthemen)

Nicht enthalten:

- RPBD Guide vollständig, regelbasierter Interpretationsservice, Sprachen HR/ES/NL/FR/IT (AP03.1)
- geschützte Kommunikationsansicht, Berichte und Prompt-Export (AP04)
- jede Veröffentlichung und jede KI-Anbindung

Alle Demodaten sind synthetisch.

## Vorschau ohne Installation

`dist-offline/RPBD_INSIGHT.html` (im Prüfpaket auch als `RPBD_INSIGHT_AP03_Vorschau.html`) per Doppelklick im Browser öffnen:

- eine einzige Datei, ohne Server und ohne Internet
- Netzwerkzugriffe sind per Content-Security-Policy ausgeschlossen
- geprüft mit Chromium; Firefox, Safari und Edge sind in AP05 nachzuweisen

## Bauen und prüfen

```bash
npm ci
npm run verify       # Typprüfung, Unit-Tests mit Abdeckung, Gegenprüfung (Python), Build (dist/, dist-offline/)
npx playwright install chromium   # einmalig, falls kein Chromium für Playwright vorhanden ist
npm run e2e          # 54 E2E-Tests gegen die gebaute Offline-Datei (Chromium)
```

Voraussetzungen: Node 22 (`.nvmrc`), Python ≥ 3.9 (nur Standardbibliothek) für die Gegenprüfung.

## Aufbau

| Pfad | Inhalt |
|---|---|
| `src/math/` | exakte rationale Arithmetik (BigInt) |
| `src/domain/` | Datenmodell, Methodenversionen, reason codes, Importcodes, zentrale Projektgrenzen (`limits.ts`) und Projektvalidierung (`validate.ts`) |
| `src/engine/` | RPBD, Δ, Intervall-Δ, Klassifikation, feste Kohorte, Quantilindikator (experimentell), Aggregatmodus |
| `src/simulate/` | Simulationsschicht RPBD-SIM-1: Szenarioregeln, Neueinstellungen, Vergleich über die Engine, FTE-Modellsumme, Baseline-Prüfsumme |
| `src/import/` | CSV (RFC 4180), ZIP-/XML-/XLSX-Datenleser, Zellinterpretation, Validierung, Vorschau und atomarer Commit |
| `src/app/` | Arbeitsbereich (nur RAM), Demodaten (E-09), Projektdatei (Version 2) mit striktem JSON-Parser, Entwurfsbearbeitung, Importbestätigung, Szenarien, Einstellungen, Viewmodel |
| `src/ui/` | Preact-Oberfläche, eigene SVG-Diagramme, exakte lokalisierte Formatierung, Hilfe (Themenregister) |
| `src/privacy/` | Typgrenze `PrivacySafeResult` (Filter folgt in AP04) |
| `src/i18n/` | Sprachregister (7 Sprachen, Formatprofile), DE/EN-Texte (UI-Texte erzeugt aus `tools/i18n_source.py`) |
| `tests/` | Golden-Master, Unit-, Sicherheits-, Eigenschafts-, Architektur-, Leistungs- und Regressionstests; Anwendungsschicht |
| `e2e/` | Playwright-Tests: Kernabläufe, Netzwerk und Speicher, Responsivität, Barrierefreiheit (axe-core), Leistung |
| `reference/` | unabhängige Python-Referenz (AP00) und Vergleichsskript |
| `tools/` | Offline-Build, Ergebnis-Export, Gegenprüfung der Simulation, Reproduktionsskripte (F-01–F-09) |
| `licenses/` | Lizenztexte der ausgelieferten Drittkomponenten |
| `docs/` | Nachträge N1–N5, Berichte AP01/AP01.1/AP02/AP02.1/AP03, METHOD, TESTING, ADR-0001–0004, Privacy-Policy v1.1 |
