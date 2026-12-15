# ADR-0004: Simulationsschicht, Projektdatei Version 2, Sprach- und Hilfearchitektur

**Status:** umgesetzt in AP03 (Nachtrag N5) · **Datum:** 15.12.2026
**Grundlage:** Spez. v1 §6, §5.2, §5.3; Abnahme AP02.1 §2–§5; ADR-0001, ADR-0003

## 1. Schichten

```text
math ← domain ← engine ← simulate ← app ← ui
                 import ↗                ↖ i18n
```

| Schicht | Inhalt | Regeln (durch `tests/unit/architecture.test.ts` erzwungen) |
|---|---|---|
| `src/simulate` (neu) | Szenariomodell, Regeln, Validierung (Struktur und Datenbezug getrennt), Berechnung `simulate`, Baseline-Prüfsumme, SHA-256 | darf nur `engine`, `domain`, `math` importieren; kein DOM, kein Netz, keine Uhr, kein Zufall |
| `src/app/scenarios.ts` (neu) | Zustandsübergänge im Arbeitsbereich: Entwurf, Speichern, Verwerfen, Bearbeiten, Neubeziehen, Löschen; Eingabetexte → exakte Werte | einzige Brücke der UI zur Simulationsschicht |
| `src/ui/screens/Simulation.tsx` (neu) | Bildschirm | formatiert nur; Veränderungen (Δn, ΔMedian, ΔSpannweite, ΔRPBD, ΔRPBD_Q, Summen) kommen aus `simulate` |

**Keine zweite Formel.** `simulate` berechnet Baseline und Szenario mit der Engine-Funktion `computeYear` und bezieht die Modellsumme über die Einbeziehungsregel `payOf` der Engine. Ein Eigenschaftstest prüft unter anderem, dass n und ausgeschlossene Zeilen der Baseline genau den Ist-Beobachtungen entsprechen.

**Unveränderlichkeit.** `simulate` erzeugt neue, eingefrorene Szenariobeobachtungen (`hypothetical: true`, `origin`). Tests rechnen auf tief eingefrorenen Projekten und vergleichen die Serialisierung vorher und nachher. Szenarioaktionen im Arbeitsbereich lassen `project`, `source` und `revision` identisch.

## 2. Baseline-Bindung

**Gewählt:** Jedes Szenario speichert eine SHA-256-Prüfsumme der Ist-Daten, auf denen es rechnet (kanonische Form in N5.7).

- **Status:** Er wird bei jeder Anzeige gegen die aktuellen Daten bestimmt. Bei Abweichung erscheinen keine Ergebnisse, und Bearbeiten ist gesperrt.
- **Ausweg:** Ausdrückliches Neubeziehen erzeugt einen Entwurf. Erst Speichern ersetzt das gespeicherte Szenario.

**Verworfen:**

- **Kopie der Baseline im Szenario:** doppelte Daten im Arbeitsspeicher und in der Datei; die Dateigrenze würde sich nahezu verdoppeln.
- **Revisionszähler:** nicht dateifest; reagiert außerdem auf Änderungen, die die Baseline nicht betreffen.

**SHA-256 ohne Abhängigkeit:** `crypto.subtle` ist asynchron und unter `file://` nicht überall verfügbar. Die rund 80 Zeilen der eigenen Implementierung sind gegen NIST-Vektoren und `node:crypto` geprüft (Eigenschaftstest mit Unicode). Gruppen-Jahres-Prüfsummen werden je Projektobjekt zwischengespeichert; Projekte sind unveränderlich.

## 3. Projektdatei Version 2

`formatVersion: 2` ergänzt `scenarios`; Version 1 ist weiterhin lesbar. Der strikte Parser aus AP02.1 bleibt unverändert: keine doppelten Schlüssel, Tiefenbegrenzung, keine Umwandlung von Dateiwerten in Zeichenketten.

- **Strukturprüfung beim Öffnen:** `validateScenarioStructure` prüft wie beim Speichern, aber ohne Datenbezug.
- **Datenbezug:** Jahr vorhanden, Gruppen bekannt, Prüfsumme gleich. Er bestimmt nur den Status, nicht die Annahme der Datei. Damit gilt auch für Szenarien: Jeder speicherbare Zustand öffnet wieder (N4).
- **Dateigrenze:** Sie ist aus allen Grenzen hergeleitet (64 MiB) und mit einem Zustand an allen Grenzen getestet.

## 4. Sprachen

- **Register:** `src/i18n/languages.ts` führt sieben Codes mit nativer Bezeichnung, Status (`available` oder `planned`) und Zahlenformatprofil (Dezimal- und Gruppentrennzeichen, Mindestgruppierung, Abstand vor %, Stellung des €, Prozentpunkt-Kurzform).
- **Wählbarkeit:** `AVAILABLE_LANGS` (AP03: en, de) bestimmt die Auswahl. Der Typ `Lang` und die Kataloge in `translate.ts` sind daran gebunden. Wird eine Sprache freigeschaltet, ohne dass ihr Katalog vorliegt, scheitert die Typprüfung.
- **Formatierung:** `ui/format.ts` formatiert nach Profil, ohne `Intl` zur Laufzeit; das Ergebnis ist reproduzierbar und hängt nicht von der Browser-ICU ab. Tests vergleichen alle sieben Profile mit `Intl.NumberFormat` der Node-Laufzeit (CLDR 48). Englisch und Deutsch sind byte-identisch zu AP02.
- **Startsprache:** `pickLang` nimmt die gespeicherte ausdrückliche Wahl, sonst Englisch. `navigator.languages` wird nicht mehr gelesen.
- **Für AP03.1 vorgesehen:** je Sprache `ui.<code>.json` und `codes.<code>.json`; Quelle bisher `tools/i18n_source.py` (DE/EN-Paare), künftig je Sprache eine Datei mit Schlüsselgleichheitstest. Zu klären ist auch das Eingabe-Zahlenformat der geplanten Sprachen (z. B. französische Gruppierung mit schmalem Leerzeichen).

## 5. Hilfe (RPBD GUIDE, Grundarchitektur)

- **Themenregister:** `src/ui/help/topics.ts` führt 15 Themen mit Kennung und Status. Texte liegen nur in den Katalogen (`help.<id>.title`, `.short` und optional `.example`); ein Test prüft die Vollständigkeit für jede verfügbare Sprache.
- **Komponente `Help`:**
  - Disclosure-Schaltfläche mit `aria-expanded` und `aria-controls`.
  - Die Erläuterung erscheint im Textfluss unter der Überschrift, nicht als Overlay. Das vermeidet Positionierungs- und Überlaufprobleme auf Mobilgeräten.
  - Vertiefung mit Rechenbeispiel nur auf Anforderung; Esc schließt und gibt den Fokus zurück.
  - Themen ohne Inhalt („planned“) zeigen kein Symbol.
- **Keine Abhängigkeit:** kein Netz, keine KI.
- **Rechenbeispiele:** Die Zahlen in den Hilfetexten werden gegen die Engine getestet (`tests/unit/i18n.test.ts`).

## 6. Gestaltung

Die Simulation verwendet ausschließlich bestehende Tokens und Bausteine: Filterfläche, Chips, Segmentschalter, Grundlage-Zeile, Datentabelle und den Bohrkern der Übersicht.

- **Bohrkern-Paar:** Je Gruppe zeigt es Ist (volle Gruppenfarbe) und Szenario (Schraffur in der Gruppenfarbe mit Kontur). „Hypothetisch“ ist damit unabhängig von der Farbe erkennbar und zusätzlich im Text, in Spaltenköpfen und in der Grundlage-Zeile benannt.
- **Richtung:** neutrale Glyphe und Text („niedriger als Ist“), nie Rot/Grün.
- **Fallback:** Für `color-mix` gibt es einen Fallback ohne Mischfarbe.

## 7. Konsequenzen

- Szenarien sind Teil der vertraulichen Projektdatei und gelten als genauso sensibel wie Einzeldaten. Es gibt keine neue Speicherstelle.
- AP03.1 kann Sprachen und Hilfeinhalte ergänzen, ohne die Architektur zu ändern.
- Der regelbasierte Interpretationsservice (AP03.1) erhält mit `SimulationResult` und `AnalysisView` validierte, deterministische Eingaben.
