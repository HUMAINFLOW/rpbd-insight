# ADR-0001: Architektur, Zahlendarstellung und Abhängigkeiten

**Status:** angenommen als Arbeitsgrundlage (Nachtrag N1, 15.12.2026) · **Ergänzt/geändert durch:** ADR-0002 (eigener XML-Scanner statt DOMParser; ZIP-Leser) · **Entscheidungen:** E-01 A (Preact), E-02 A (eigenes SVG), E-03 A (fflate)
**Kontext-Dokumente:** Spezifikation v1 §4, §7, §9; AP00-Bericht §2

## Kontext

Der Legacy-Prototyp (eine HTML-Datei, Plotly, ExcelJS) rechnet die Normalfälle korrekt. Er vermischt aber Berechnung, Darstellung und Import, rechnet mit Gleitkomma, rät Zahlformate und hat keine Privacy-Schicht (AP00 §1.4, §3.1). Die Spezifikation verlangt eine reine, getestete Engine, lokale Verarbeitung ohne stilles Netzwerk, eine zentrale Disclosure-Funktion sowie einen Offline- und einen Online-Build.

## Entscheidung (vorgeschlagen)

1. **Sprache und Build:** TypeScript (strict), Vite, statisches Artefakt, Lockfile. UI nach E-01 (Empfehlung Preact).
2. **Schichten:** `domain` → `engine` → `privacy` → `reports`/`advisor`/`ui`. Die Engine ist frei von DOM, Netz, Uhr, Texten und Zufall. Ein Architekturtest (Import-Regeln) verhindert, dass `reports` oder `advisor` Typen aus `engine` mit Rohdaten importieren.
3. **Zahlen:**
   - Beträge sind ganze Cent (`number`, sicher bis 9·10¹⁵ Cent).
   - Der Median wird als ganzzahlige halbe Cent gespeichert (`2·Median`).
   - Die RPBD ist der Bruch `num = 2·(Max − Min)`, `den = 2·Median`.
   - Gleichheit, Vorzeichen und Vergleich mit ε rechnen exakt mit BigInt-Kreuzmultiplikation. ε wird als Bruch gespeichert, z. B. 1/100.
   - Gleitkomma entsteht erst in der Formatierung.
   - Quantile (Typ 7) liefern rationale Ergebnisse (`h = (n−1)·p` mit rationalem p).
4. **Ergebnisobjekte:** `AnalysisResult` (versioniert, mit reason codes) und `PrivacySafeResult` (Branded Type, nur vom Privacy-Filter erzeugbar). Diagramme, Berichte, Präsentation und Prompt der Kommunikationssicht nehmen nur `PrivacySafeResult` an.
5. **Import:** eigener RFC-4180-CSV-Parser. XLSX über `fflate` (unzip mit Größenprüfung je Eintrag) und `DOMParser` (sharedStrings, inlineStr, Zahlen). Zellen mit `<f>`, Fehlerwerten oder Datumsformat in Betragsspalten werden zurückgewiesen. Ablauf: Vorschau, dann atomarer Commit.
6. **Export:** CSV mit Neutralisierung führender `= + - @ \t \r` (Formula Injection) und minimales XLSX über fflate. Rohdatenexport nur auf ausdrückliches Opt-in.
7. **Sicherheit:** CSP als Meta-Tag mit `default-src 'none'; script-src 'self' 'sha256-…'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'none'; base-uri 'none'; form-action 'none'`. Keine externen Fonts, CDNs oder Telemetrie. Kein `innerHTML` mit Daten.
8. **Zustand:** nur im RAM. Projektdatei nur bei explizitem Speichern, mit Warnhinweis. localStorage nur für UI-Präferenzen.
9. **Diagramme:** nach E-02 (Empfehlung: eigenes SVG). PNG-Export rendert aus derselben, bereits gefilterten Datenquelle.
10. **Tests:** Vitest und fast-check für Engine und Import, Playwright (Chromium, Firefox) für E2E. Ein Netzwerk-Null-Test blockiert und zählt jede Nicht-`file:`-Anfrage. `reference/expected_values.json` ist der Golden Master.

## Alternativen

- **Legacy weiterentwickeln:** verworfen, weil 14 Abweichungen, keine Schichtentrennung und eine nachträgliche Privacy-Schicht fehleranfällig wäre.
- **Gleitkomma mit Toleranz 1e-12 statt rationaler Arithmetik:** einfacher, aber die Grenzlogik hinge an einer willkürlichen Toleranz. Für die Anzeige genügt Gleitkomma, für die Klassifikation nicht.
- **ExcelJS bzw. SheetJS:** ExcelJS stagniert und hat Audit-Befunde. Die aktuelle SheetJS CE gibt es nicht über die npm-Registry, die npm-Version 0.18.5 ist veraltet. Ein eigener Leser ist klein und erzwingt „nur Daten“.

## Konsequenzen

- Mehr eigener Code im Import (geschätzt 400–600 Zeilen) gegenüber zwei bis drei kleinen Abhängigkeiten.
- Die exakte Arithmetik macht die Spez.-Tests M09 und die Eigenschaftstests deterministisch.
- Netzwerkzugriff ist per CSP technisch ausgeschlossen. Ein späteres BYOAI verlangt eine bewusste, versionierte Lockerung (eigenes Gate AP04b).
