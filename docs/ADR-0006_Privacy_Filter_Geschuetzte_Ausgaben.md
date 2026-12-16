# ADR-0006 – Zentraler Privacy-Filter, Freigabeprotokoll und geschützte Ausgaben (AP04)

**Status:** umgesetzt in AP04 (Version 0.4.0), zur Abnahme · **Bezug:** Nachtrag N7, Policy v1.2, ADR-0001, ADR-0005

## 1. Kontext

AP04 verlangt:

- einen zentralen Filter, der `PrivacySafeResult` erzeugt
- Schutz über kombinierte Ausgaben, Freigaben und Projektstände
- eine getrennte Kommunikationsansicht mit eigener Interpretation
- Berichte und Exporte ohne versteckte Daten
- einen lokal erzeugten KI-Prompt

Die Vorgaben dazu: keine neuen Abhängigkeiten, keine Netzwerkzugriffe, alles deterministisch.

## 2. Entscheidung: ein Filter, ein Graph, ein Ergebnisobjekt

- **Einziger Erzeuger.** Nur `src/privacy/filter.ts` erzeugt `PrivacySafeResult` (gebrandeter Typ, Architekturtest). Die Schicht `privacy` hängt nur von `domain` und `math` ab.
- **Eingabe ohne Personen.** Die Anwendungsschicht (`src/app/privacyInput.ts`) baut aus Projekt, Analyse und Szenarien eine `PrivacyInput` ohne IDs und Beträge. Sie enthält je Gruppe und Jahr nur n, die exakte RPBD, einen Fingerabdruck, Zu- und Abgänge je Jahrespaar und Strukturbrüche.
- **Ableitungsgraph.** Je Gruppe und Kohortensicht gibt es einen Graphen mit Knoten für Wurzel, Jahre und Szenarien. Niveaus und Δ sind Kanten. Union-Find prüft, ob eine Kante ein geschütztes Paar verbinden würde. Kandidaten werden in fester Reihenfolge geprüft, früher veröffentlichte Kanten stehen vorab im Graphen. Damit gelten Einzel- und Kombinationsschutz (N2.5-1/-2) für alle Ausgaben einer Freigabe und über Freigaben hinweg.
- **Ergebnisobjekt.** Es enthält nur gerundete Werte, Einstufungen aus gerundeten Werten, Codes bzw. bestätigte Bezeichnungen, Zeitraum, Sicht, Brüche, Parameter und Versionen. Nicht enthalten sind n, Gründe und Beträge. Gründe und n stehen nur im vertraulichen `ReleaseReport`.
- **Freigabeprotokoll (E-N7-1)** in der Projektdatei, Format 3:
  - veröffentlichte Werte, geschützte Kanten, Fingerabdrücke, Codes und Festlegungen
  - strenger Parser, harte Grenzen (`LEDGER_LIMITS`)
  - Zurücksetzen nur ausdrücklich

**Verworfen:**

- Filter je Ausgabe: Kombinationen über Ausgaben wären nicht geschützt.
- Schutz nur je Freigabe ohne Protokoll: Differenzangriffe über Projektstände blieben offen (Spez. §7.2).
- Ein Δ aus gezeigten Niveaus in der Oberfläche: widerspricht E-17 und P-12.

## 3. Entscheidung: Ausgaben als Dokumentmodell

- **Dokumentmodell.** Berichte und Kommunikationsansicht sind ein `ReportDoc` aus typisierten Blöcken und Meldungen (`src/export/doc.ts`). Die Lokalisierung erfolgt einmal (`renderDoc`). Daraus entstehen die Oberfläche (`DocView`), druckbares HTML (`docToHtml`), CSV und XLSX (`tableCells`). Alle Formate zeigen deshalb denselben Inhalt.
- **Diagramme.** Diagramme sind `SvgNode`-Bäume mit festen Attributnamen und Escaping. Die Oberfläche rendert sie über Preact. PNG entsteht lokal über Canvas.
- **Exporte ohne versteckte Daten.**
  - HTML: CSP `default-src 'none'`; keine Skripte, Kommentare, `data-`-Attribute oder Ressourcen.
  - XLSX: minimal mit fflate (bereits Abhängigkeit); Inline-Text, keine Formeln, kein docProps.
  - CSV/XLSX: Textzellen, die mit `= + - @ Tab CR` beginnen, werden neutralisiert.
- **Getrennte Schichten.**
  - `protected` (Interpretation, Bericht, Diagramme, Prompt) darf nur `privacy`, `export` und `math` importieren.
  - `ui/protected/*` importiert weder Arbeitsbereich noch Projekt noch Analyse (Architekturtest).
  - Der vertrauliche Analystenbericht (`src/app/analystReport.ts`) nutzt `PrivacySafeResult` nie.

## 4. Entscheidung: Prompt-Export Stufe 1

- Der Prompt wird nur aus `PrivacySafeResult` gebaut, mit Codes und einer Auswahl der Freigabe.
- Er besteht aus dem verbindlichen Kern (DE wörtlich aus §8.2, EN aus der Übersetzungsdatei), der versionierten Ergänzung `RPBD-PROMPT-1`, der Antwortsprache und dem abgegrenzten Datenblock.
- Ablauf: auswählen, lokal erzeugen, vollständig anzeigen, Warnung, Kopieren nur auf Klick.
- Es gibt keinen Netzwerkpfad, keine Schlüssel und keine Speicherung.
- Ohne aktuelle Freigabe gibt es nur einen allgemeinen Methodenprompt.

## 5. Konsequenzen

- Weitere geschützte Ausgaben (etwa BYOAI in AP04b) können auf `PrivacySafeResult` und dem Dokumentmodell aufsetzen. Den Filter selbst müssen sie nicht ändern.
- Der Filter ist konservativ: Bei vielen 1–2-Personen-Veränderungen (Demodaten) bleiben die meisten Werte unterdrückt. Das ist Policy-Verhalten und kein Fehler; die feste Kohorte ist die vorgesehene Alternative (E-06 B).
- Die Projektdatei wächst um das Protokoll. Die Größengrenze wurde mit Herleitung auf 136 MiB angehoben.
- Die Policy bleibt ein Produktmechanismus. Sie ersetzt weder eine Anonymitätsgarantie noch eine Zugriffskontrolle noch eine rechtliche Prüfung.
