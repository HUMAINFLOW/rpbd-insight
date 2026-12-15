# RPBD INSIGHT – Research Core und Analytics (AP02.1, Version 0.2.1)

Lokales Analysewerkzeug für die Methode *Relative Pay Band Development* (Logara 2026, doi:10.58257/IJPREMS50931), HUMAINFLOW Research Lab. Diese Version enthält:

- die geprüfte Engine aus AP01/AP01.1
- die **vertrauliche Analystenoberfläche** auf Deutsch und Englisch: Start, Übersicht, Daten, Analyse, Methode, Einstellungen

Nicht enthalten:

- Simulation (AP03)
- geschützte Kommunikationsansicht, Berichte und Prompt-Export (AP04)
- jede Veröffentlichung und jede KI-Anbindung

Alle Demodaten sind synthetisch.

## Vorschau ohne Installation

`dist-offline/RPBD_INSIGHT.html` (im Prüfpaket auch als `RPBD_INSIGHT_AP02_1_Vorschau.html`) per Doppelklick im Browser öffnen:

- eine einzige Datei, ohne Server und ohne Internet
- Netzwerkzugriffe sind per Content-Security-Policy ausgeschlossen
- geprüft mit Chromium; Firefox, Safari und Edge sind in AP05 nachzuweisen

## Bauen und prüfen

```bash
npm ci
npm run verify       # Typprüfung, Unit-Tests mit Abdeckung, Gegenprüfung (Python), Build (dist/, dist-offline/)
npx playwright install chromium   # einmalig, falls kein Chromium für Playwright vorhanden ist
npm run e2e          # 42 E2E-Tests gegen die gebaute Offline-Datei (Chromium)
```

Voraussetzungen: Node 22 (`.nvmrc`), Python ≥ 3.9 (nur Standardbibliothek) für die Gegenprüfung.

## Aufbau

| Pfad | Inhalt |
|---|---|
| `src/math/` | exakte rationale Arithmetik (BigInt) |
| `src/domain/` | Datenmodell, Methodenversionen, reason codes, Importcodes, zentrale Projektgrenzen (`limits.ts`) und Projektvalidierung (`validate.ts`) |
| `src/engine/` | RPBD, Δ, Intervall-Δ, Klassifikation, feste Kohorte, Quantilindikator (experimentell), Aggregatmodus |
| `src/import/` | CSV (RFC 4180), ZIP-/XML-/XLSX-Datenleser, Zellinterpretation, Validierung, Vorschau und atomarer Commit |
| `src/app/` | Arbeitsbereich (nur RAM), Demodaten (E-09), Projektdatei mit striktem JSON-Parser, Entwurfsbearbeitung, Importbestätigung, Einstellungen, Viewmodel |
| `src/ui/` | Preact-Oberfläche, eigene SVG-Diagramme, exakte lokalisierte Formatierung |
| `src/privacy/` | Typgrenze `PrivacySafeResult` (Filter folgt in AP04) |
| `src/i18n/` | DE/EN-Texte (UI-Texte erzeugt aus `tools/i18n_source.py`) |
| `tests/` | Golden-Master, Unit-, Sicherheits-, Eigenschafts-, Architektur-, Leistungs- und Regressionstests; Anwendungsschicht |
| `e2e/` | Playwright-Tests: Kernabläufe, Netzwerk und Speicher, Responsivität, Barrierefreiheit (axe-core), Leistung |
| `reference/` | unabhängige Python-Referenz (AP00) und Vergleichsskript |
| `tools/` | Offline-Build, Ergebnis-Export, Reproduktionsskripte (F-01–F-08) |
| `licenses/` | Lizenztexte der ausgelieferten Drittkomponenten |
| `docs/` | Nachträge N1–N4, Berichte AP01/AP01.1/AP02/AP02.1, METHOD, TESTING, ADR-0001–0003, Privacy-Policy v1.1 |
