# ADR-0005 – Interpretationsschicht, vollständiger Guide und sieben Sprachen (AP03.1)

**Status:** angenommen (AP03.1, Version 0.3.1) · **Bezug:** Nachtrag N6, ADR-0004

## 1. Kontext

AP03.1 verlangt einen regelbasierten, deterministischen und lokal ausführbaren Interpretationsservice für Analyse und Simulation, den vollständigen RPBD Guide und sieben vollständige Sprachen. Die spätere Kommunikationsansicht (AP04) darf nur auf freigegebenen Ergebnissen aufsetzen; unterdrückte Kennzahlen dürfen auch über Texte nicht offengelegt werden.

## 2. Entscheidung: eigene Schicht `src/insight`

- **Schichtgrenze:** `insight` hängt nur von `math` ab (Architekturtest). Es kennt weder Engine noch Oberfläche noch Sprachen. Die Anwendungsschicht übersetzt Ergebnisse in ein neutrales Faktenmodell (`src/app/insightFacts.ts`); die Oberfläche formatiert und übersetzt die Aussagen.
- **Faktenmodell:** Jede Kennzahl ist `ok`, `na` (mit Codes) oder `suppressed`. Regeln deklarieren, welche Fakten sie lesen (`requires`) und welche Strukturangaben sie zusätzlich als Beleg nennen (`cites`). Eine Regel feuert nur, wenn alle gelesenen Fakten `ok` sind. Unterdrückte Werte erreichen deshalb keine Regel, keinen Parameter und keinen Beleg; ein Eigenschaftstest mit 300 zufälligen Fällen prüft das.
- **Kommunikationsansicht:** `interpret` lehnt die Sicht `communication` ab, sobald absolute Beträge im Faktenmodell stehen (`InsightPolicyError`). Damit ist die Grenze für AP04 technisch gezogen, ohne den Privacy-Filter vorwegzunehmen.
- **Ausgabe:** Aussagen sind Daten (Regelkennung, Teil, Ebene, typisierte Parameter, Belege, Guide-Thema), keine Texte. Damit sind sie sprachunabhängig prüfbar und in Python unabhängig nachrechenbar.
- **Versionierung:** `INSIGHT_RULES_VERSION = RPBD-INSIGHT-RULES-1`. Die Dokumentation `docs/INSIGHT_RULES.md` wird aus dem Regelwerk erzeugt; ein Test hält sie aktuell.

**Verworfen:**

- Texte direkt in den Regeln: nicht übersetzbar und nicht unabhängig prüfbar.
- Interpretation in der Oberfläche: Logik und Darstellung wären vermischt; kein Test ohne DOM.
- Freitextgenerierung oder KI: widerspricht „deterministisch, lokal, keine KI“.

## 3. Entscheidung: Guide-Rechenbeispiele aus der Engine

Die Platzhalter der Beispieltexte werden zur Laufzeit mit Werten aus `src/app/guideExamples.ts` gefüllt, die dieselben Funktionen berechnen wie Analyse, Simulation und Interpretation. Begründung: In sieben Sprachen mit eigenen Zahlenformaten könnten von Hand eingetragene Zahlen auseinanderlaufen. Tests vergleichen die berechneten Werte mit unabhängig von Hand gerechneten Brüchen und prüfen je Sprache die Platzhalter. Das Interpretationsbeispiel im Guide läuft durch das Regelwerk; feuern andere Regeln als beschrieben, schlägt es fehl.

## 4. Entscheidung: Kataloge und Prüfungen

- **Quellen:** DE/EN aus `tools/i18n_source.py`; HR, ES, NL, FR und IT aus `tools/i18n/*.tsv` (Schlüssel, Tabulator, Text). Der Generator bricht bei fehlenden oder überzähligen Schlüsseln, leeren Texten und abweichenden Platzhaltern ab. Französisch erhält geschützte Leerzeichen vor `: ; ? !` und in `« »` automatisch.
- **Laufzeit:** Alle Kataloge sind in die Offline-Datei eingebettet (keine Nachladeanfragen, CSP unverändert). Die Datei wächst auf rund 0,9 MiB.
- **Prüfungen:** Schlüssel und Platzhalter, Sprachmischung (Funktionswörter fremder Sprachen, unverändert übernommene englische Sätze, eigene Funktionswörter in längeren Texten; mit Gegenprobe), Glossarbegriffe an festgelegten Stellen, Prozentpunkt-Kürzel je Formatprofil, E2E je Sprache.
- **Typografie:** Endet ein eingesetzter Wert mit einem Punkt (z. B. „p. b.“) und folgt ein Satzpunkt, entfällt der doppelte Punkt.

## 5. Entscheidung: Sprachauswahl

Sieben Schaltflächen passen nicht in die Kopfzeile mobiler Ansichten. Die Auswahl ist eine native Auswahlliste mit den Sprachnamen in der jeweiligen Sprache (`lang`-Attribut je Option, zugänglicher Name „Sprache“ in der aktuellen Sprache). In den Einstellungen bleibt der Segmentschalter. Englisch ist beim Erstaufruf Standard; gespeichert wird nur die ausdrückliche Wahl (`ui/prefs.ts`).

## 6. Entscheidung: Importlocale

Das Zahlenformat einer Importdatei bleibt unabhängig von der Oberflächensprache und auf die beiden eindeutig definierten Formate Deutsch und Englisch beschränkt. Nur der Vorschlag folgt dem Dezimalzeichen der Oberflächensprache; bestätigt werden muss er weiterhin ausdrücklich. Spaltenüberschriften werden auf Deutsch oder Englisch erkannt; das steht in jeder Sprache im Guide und in der Meldung `HEADER_NOT_FOUND`.

## 7. Konsequenzen

- Neue Regeln, Schwellen oder Textbedeutungen erfordern eine neue Regelwerksversion, die Erweiterung der synthetischen Fälle und der Python-Prüfung.
- Neue UI-Texte erfordern Einträge in allen sieben Quellen; der Generator und die Tests erzwingen das.
- Die Übersetzungen sind maschinell geprüft, aber nicht fachsprachlich abgenommen. Vor einer Veröffentlichung ist eine Prüfung durch Muttersprachler nötig (offener Punkt im Bericht).
- AP04 kann die Interpretation in der Kommunikationsansicht nur mit freigegebenen, relativen Kennzahlen aufrufen.
