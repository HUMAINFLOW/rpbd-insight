# RPBD INSIGHT 1.0.0 – Public Research Release

Kostenlos zugängliches Forschungsinstrument des HUMAINFLOW Research Lab. Funktional eingefroren (N10). Der eigene Quellcode ist nicht unter einer Open-Source-Lizenz veröffentlicht; alle Rechte vorbehalten (E-14). Veröffentlichung erst nach abschließender Freigabe und Prüfung der Hostingumgebung.

Lokales Analysewerkzeug für die Methode *Relative Pay Band Development* (Logara 2026, doi:10.58257/IJPREMS50931), HUMAINFLOW Research Lab. Diese Version enthält:

- die geprüfte Engine aus AP01/AP01.1
- die **vertrauliche Analystenoberfläche** in sieben Sprachen (Englisch als Standard, Deutsch, Hrvatski, Español, Nederlands, Français, Italiano): Start, Übersicht, Daten, Analyse, Simulation, Methode, Einstellungen
- **RPBD SIMULATE** (AP03): hypothetische Szenarien auf einem unveränderten Ist-Jahr, Speichern in der Projektdatei
- **RPBD GUIDE** (AP03.1, AP04): 32 Hilfethemen mit kontextbezogenen Hilfeschaltflächen, Rechenbeispielen aus der Engine und einem Verzeichnis auf der Methodenseite
- **RPBD INSIGHT** (AP03.1, F-13/F-14 in AP04): regelbasierte, deterministische und lokale Interpretation der Ergebnisse in Analyse und Simulation (Regelwerk RPBD-INSIGHT-RULES-2, `docs/INSIGHT_RULES.md`)
- **Freigabe** (AP04, F-21a in AP05): zentraler Privacy-Filter PRIV-FILTER-3 nach Policy v1.4 (`docs/DATA_PRIVACY_POLICY_v1_4.md`) mit geprüftem Freigabeprotokoll in der Projektdatei (Format 4, Prüfsumme; AP04.1)
- **Kommunikationsansicht** (AP04): nur freigegebene, gerundete Werte, neutrale Gruppencodes, eigene Interpretation (RPBD-INSIGHT-PROTECTED-1, `docs/PROTECTED_RULES.md`); sichtbar getrennt von der vertraulichen Analystenansicht – keine Rollen- oder Zugriffsgrenze
- **RPBD REPORTS** (AP04): geschützter Bericht mit lokaler Vorschau als Druck-HTML, PDF über den Browserdruck, PNG, CSV und XLSX; getrennt davon vertraulicher Analystenbericht und Rohdatenexport (nur nach Opt-in)
- **AI Advisor Stufe 1** (AP04): KI-Prompt lokal erzeugen, vollständig anzeigen, nur auf Klick kopieren – ohne Verbindung zu einem KI-Dienst
- ein mehrsprachiges Fachglossar (`docs/GLOSSARY.md`)
- **1.0.0:** Downloads im Benutzerhandbuch (PDF in sieben Sprachen, Offline-Paket mit Prüfsummen), unveränderte Adobe-Originalschriften (E-18), reproduzierbare Release-Pakete (`npm run release`)
- **AP05:** neue Startseite (Problem zuerst, synthetisches Beispiel aus der Engine), Footer auf allen Seiten mit Impressum, Datenschutz, Benutzerhandbuch, Methodik und Lizenzen; Marke „HUMAINFLOW Research Lab“ mit Verweis; **Benutzerhandbuch** in sieben Sprachen in der App und als PDF; Seite „Third-party licenses“; Korrektur F-21a (PRIV-FILTER-3, Policy v1.4)

Nicht enthalten:

- Live-KI-Anbindung, BYOAI und jede Speicherung von Schlüsseln (AP04b)
- jede Veröffentlichung (Freigabe nur durch den Projektverantwortlichen; Checkliste `docs/RELEASE_SIGNOFF_CHECKLIST.md`, Hosting `docs/HOSTING.md`)

Alle Demodaten sind synthetisch. Die Übersetzungen HR, ES, NL, FR und IT sind vollständig und automatisch geprüft; eine fachsprachliche Prüfung durch Muttersprachler steht vor einer Veröffentlichung aus.

## Vorschau ohne Installation

`dist-offline/RPBD_INSIGHT.html` (im Release als `RPBD_INSIGHT_1.0.0.html` und im Offline-Paket) per Doppelklick im Browser öffnen:

- eine einzige Datei, ohne Server und ohne Internet
- Netzwerkzugriffe sind per Content-Security-Policy ausgeschlossen
- geprüft mit Chromium und Google Chrome for Testing 158; Firefox, Safari und Edge sind nicht geprüft (Release Notes)

## Bauen und prüfen

```bash
npm ci
npm run verify       # Typprüfung, Unit-Tests mit Abdeckung, Gegenprüfungen (Python), Doku-Gleichstand, Build
npx playwright install chromium   # einmalig, falls kein Chromium für Playwright vorhanden ist
npm run e2e          # 109 E2E-Tests gegen die gebaute Offline-Datei (Chromium; PW_CHANNEL=chrome für Google Chrome)
npm run build:guide  # Benutzerhandbuch als PDF je Sprache nach dist-guide/ (nach npm run build; reproduzierbar)
npm run release      # Release-Pakete nach release/ (site/, Web- und Offline-ZIP, SHA256SUMS; reproduzierbar)
npm run serve-check  # release/site/ (sonst dist/) lokal über HTTP mit deploy/headers.json prüfen, inkl. Downloads
npx tsx tools/offline-check.ts    # Offline-Paket entpacken und über file:// prüfen
npx tsx tools/make-templates.ts   # synthetische Eingabevorlagen nach templates/
npx tsx tools/sbom.ts             # SBOM (CycloneDX 1.5) und Lizenzübersicht nach docs/sbom/
npm run docs         # erzeugt docs/INSIGHT_RULES.md, docs/PROTECTED_RULES.md, docs/GLOSSARY.md, src/ui/licenseTexts.ts und src/ui/guideContent.ts (Handbuch aus docs/guide/)
python3 tools/i18n_source.py   # erzeugt die Sprachkataloge (DE/EN aus der Quelle, HR/ES/NL/FR/IT aus tools/i18n/*.tsv, tools/i18n_ap04*.py und tools/i18n_ap05.py) mit Prüfung
```

Voraussetzungen: Node 22 (`.nvmrc`), Python ≥ 3.9 (nur Standardbibliothek) für Gegenprüfungen und Kataloggenerator.

## Aufbau

| Pfad | Inhalt |
|---|---|
| `src/math/` | exakte rationale Arithmetik (BigInt) |
| `src/math/sha256.ts`, `src/math/dict.ts` | SHA-256 für Fingerabdrücke, Freigabekennungen und Protokollprüfsumme; Wörterbücher ohne Prototyp für Gruppenschlüssel (F-18) |
| `src/domain/` | Datenmodell, Methodenversionen, reason codes, Importcodes, Projekt- und Protokollgrenzen (`limits.ts`), Projektvalidierung |
| `src/engine/` | RPBD, Δ, Intervall-Δ, Klassifikation, feste Kohorte, Quantilindikator (experimentell), Aggregatmodus |
| `src/simulate/` | Simulationsschicht RPBD-SIM-1, Kennungen im zulässigen Format (`ids.ts`, F-12) |
| `src/insight/` | Interpretationsschicht RPBD-INSIGHT-RULES-2: Faktenmodell, Regeln, Gate, Privacy-Grenze (hängt nur von `math` ab) |
| `src/import/` | CSV, ZIP-/XML-/XLSX-Datenleser, Zellinterpretation, Validierung, Vorschau und atomarer Commit |
| `src/app/` | Arbeitsbereich (nur RAM), Demodaten in sieben Sprachen, Projektdatei (Version 4; 1 bis 3 lesbar), Freigabe (`release.ts`, `privacyInput.ts`), vertraulicher Analystenbericht (`analystReport.ts`), Szenarien, lokalisierte Zahleneingabe (`numberInput.ts`), Faktenadapter für die Interpretation (`insightFacts.ts`), Guide-Rechenbeispiele (`guideExamples.ts`) |
| `src/ui/` | Preact-Oberfläche, eigene SVG-Diagramme, exakte lokalisierte Formatierung, Guide (`help/topics.ts`), Interpretationsfläche (`components/InsightPanel.tsx`), Berichte (`screens/Reports.tsx`), AI Advisor (`screens/Advisor.tsx`), geschützte Ansicht (`protected/`) |
| `src/privacy/` | Privacy-Filter PRIV-FILTER-3 (`filter.ts`, einziger Erzeuger von `PrivacySafeResult`), Freigabeprotokoll mit strenger Prüfung (`ledger.ts`), Ableitungsgraph (`graph.ts`), Typen |
| `src/export/` | Dokumentmodell (`doc.ts`), SVG (`svg.ts`), Druck-HTML (`html.ts`), CSV/XLSX mit Schutz gegen Formelinjektion (`table.ts`) |
| `src/protected/` | geschützte Interpretation, Diagramme, Bericht und KI-Prompt – nur aus `PrivacySafeResult` (Architekturtest) |
| `src/i18n/` | Sprachregister und Formatprofile, Kataloge für sieben Sprachen (UI und Codes), Prompt-Kataloge DE/EN, Glossar |
| `tests/` | Golden-Master, Unit-, Sicherheits-, Eigenschafts-, Architektur-, Leistungs-, Regressions-, Interpretations-, Guide-, Privacy- und Ausgabetests |
| `e2e/` | Playwright-Tests: Kernabläufe, Netzwerk und Speicher, Responsivität, Barrierefreiheit (axe-core), sieben Sprachen, Leistung |
| `reference/` | unabhängige Python-Referenz (AP00) und Vergleichsskript (unverändert) |
| `tools/` | Offline-Build, Handbuch-PDF, Hosting-Prüfung, Vorlagen, SBOM, Ergebnis-Export, Gegenprüfungen (Simulation, Interpretation, Privacy-Filter), Kataloggenerator, Doku-Generator mit Handbuch-Parser, Reproduktionsskripte (F-01–F-21a) |
| `licenses/` | Lizenztexte der ausgelieferten Drittkomponenten |
| `docs/` | Nachträge N1–N9, Berichte AP01–AP05, Due-Diligence-Spezifikation v1.0, METHOD, TESTING, INSIGHT_RULES, PROTECTED_RULES, GLOSSARY, ADR-0001–0006, Privacy-Policy v1.4, Hosting, Audit, Release Notes, Freigabe-Checkliste, Vorlagen für Entscheidungen und Datenschutz-Ergänzung |
| `docs/guide/` | Benutzerhandbuch, Quelle je Sprache (Markdown-Teilmenge) |
| `docs/sbom/` | SBOM (CycloneDX 1.5) und Lizenzübersicht |
| `templates/` | synthetische Eingabevorlagen (XLSX, CSV, Aggregat-Sammelblatt) |
| `deploy/` | empfohlene HTTP-Kopfzeilen (`headers.json`) |
