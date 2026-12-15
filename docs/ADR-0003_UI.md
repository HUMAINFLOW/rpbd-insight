# ADR-0003: Oberfläche, Build-Varianten und Gestaltungssystem

**Status:** umgesetzt in AP02, ergänzt in AP02.1 (Nachtrag N4) · **Datum:** 15.12.2026
**Grundlage:** E-01 A (Preact + TypeScript), E-02 A (eigene SVG-Diagramme), Spez. §5, §7.3, §9; Nachtrag N3.4

## 1. Schichten

```text
math ← domain ← engine ← app ← ui
                 import ↗      ↖ i18n
```

| Schicht | Inhalt | Regeln (durch `tests/unit/architecture.test.ts` erzwungen) |
|---|---|---|
| `src/app` | Arbeitsbereich, Demodaten (E-09), Projektdatei, Entwurfsbearbeitung, Einstellungen, Viewmodel | wie Engine: kein DOM, kein Netz, keine Uhr, kein Zufall (Demodaten nutzen einen eigenen PRNG mit festem Seed) |
| `src/ui` | Preact-Komponenten, Diagramme, Formatierung, Übersetzer | kein Netz, kein `eval`, keine Worker oder Service Worker, kein `innerHTML` o. Ä., keine Konsolenausgaben; Web Storage nur in `ui/prefs.ts` (Sprache); Zugriff auf die Engine nur über `src/app` |
| `src/i18n` | `ui.de.json`, `ui.en.json` (erzeugt aus `tools/i18n_source.py`), `codes.*.json` | Schlüsselgleichheit, Platzhaltergleichheit und Vollständigkeit per Test |

**Keine duplizierten Formeln.** Alle Kennzahlen kommen aus `analyze`, `fixedCohort`, `intervalDelta` und `analyzeAggregates`. Das Viewmodel ordnet nur an und wandelt für die Diagrammgeometrie in Gleitkommazahlen um. Angezeigte Werte rundet `ui/format.ts` exakt aus Brüchen (kaufmännisch).

**Zustand nur im Arbeitsspeicher.** Ein `Workspace`-Objekt mit reinen Übergängen. Jeder Weg, auf dem Daten hineinkommen, liefert ein validiertes Projekt:

- Import: `commitImport`
- Projektdatei: `parseWorkbook` → `validateProject`
- manuelle Erfassung: `confirmDraft` → `validateProject`
- Demodaten: `demoProject` → `validateProject`

`Workspace`-Funktionen weisen ungültige Projekte zusätzlich ab (Verteidigungslinie).

**`ValidatedProject`** (optional nach N3.4 Nr. 2) wurde **nicht** eingeführt. Gemessen im Browser mit 20.000 Beobachtungen: Filterwechsel 150–200 ms, Öffnen 0,5 s (`out/perf-ui.json`). Die Engine validiert weiterhin an jedem Eingang.

## 2. Build-Varianten und Sicherheit

`npm run build` erzeugt mit Vite (Ergebnis in `dist/`) und anschließend `tools/build-offline.ts` zwei Varianten:

| Variante | Datei | CSP |
|---|---|---|
| Offline (Vorschau) | `dist-offline/RPBD_INSIGHT.html`, eine Datei, per Doppelklick (`file://`) nutzbar | `default-src 'none'; script-src 'sha256-…'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; connect-src 'none'; object-src/base-uri/form-action/frame-src/worker-src/manifest-src/media-src 'none'` |
| Online (für später) | `dist/index.html` + `assets/` | wie oben, aber `script-src 'self'`, Stile und Schriften `'self'` |

- `connect-src 'none'` schließt jeden Netzwerkzugriff technisch aus. Der E2E-Test weist nach, dass `fetch` und externe Bilder im Browser scheitern.
- `style-src 'unsafe-inline'` ist nötig für Stilattribute (Diagrammbreiten). Für Skripte gibt es keine Ausnahme.
- **Befund beim Bau:** Der Minifier schreibt `\u0000`-Escapes aus den Steuerzeichen-Regexen des Imports als echte NUL-Zeichen. Ein HTML-Parser ersetzt NUL durch U+FFFD. Das hätte den CSP-Hash gebrochen und die Regex still verändert. `build-offline.ts` schreibt deshalb alle Steuerzeichen und U+2028/2029 wieder als `\uXXXX` (auch im Online-Asset) und bricht ab, falls welche übrig bleiben. Der E2E-Test „Steuerzeichen in ID“ prüft die Wirkung im gebauten Bundle.
- `<!--` und `</script` im Inline-Skript werden als `\x3C…` geschrieben (gleichwertig in Zeichenketten, Templates und regulären Ausdrücken).
- Das Bundle enthält als URL-Text nur die XML-Namensräume von SVG, MathML und XHTML (Preact). Sie werden nie abgerufen (Test).
- Schriften sind lokal als Data-URL eingebettet: keine Google Fonts, kein CDN.

## 3. Gestaltungssystem (HUMAINFLOW Research Lab)

**Leitidee:** ruhig, wissenschaftlich, eigenständig. Die Kennzahl misst die Breite eines Bandes, deshalb ist das wiederkehrende Motiv die **Schicht**:

- Die Übersicht zeigt jede Gruppe als „Bohrkern“: ein Jahr je Schicht, Breite = RPBD auf gemeinsamem Maßstab.
- Fehlende Jahre bleiben leer, nicht berechenbare Jahre sind schraffiert, ein Strukturbruch erscheint als Bruchkante.
- Das Markenzeichen in der Kopfzeile besteht aus drei Schichten.

| Token | Wert | Rolle |
|---|---|---|
| Papier / Ebene | `#ffffff` / `#f2f5f6` | Flächen (kühles Weiß, kein Creme) |
| Tinte / Tinte 2 | `#15242c` / `#4b5d67` | Text, Achsen |
| Linie | `#d4dde1` | Haarlinien |
| Petrol / Petrol-Tinte / Petrol tief | `#00849e` / `#00627a` / `#0b3c49` | Marke, Buttons und Links, Vertraulichkeitsleiste |
| Gruppenpalette | `#00849e, #d0640a, #4a5bdb, #b8407e, #4f8a0b, #8a56c9` | sechs Plätze in fester Reihenfolge |

- **Typografie:** Source Serif 4 (Überschriften, Formel, Methodentext) und Source Sans 3 (Bedienung, Zahlen). Beide sind variabel, lokal eingebettet und unter SIL OFL 1.1 lizenziert. Kennzahlen stehen in der Sans, Tabellen in tabellarischen Ziffern.
- **Farbe für die Gruppen:**
  - Die Palette wurde mit dem Farbvalidator geprüft (Licht-Band, Chroma-Untergrenze, CVD-Abstand benachbarter Paare ≥ 8, Normalsicht ≥ 15, Kontrast ≥ 3:1): alle Prüfungen bestanden. Petrol musste dafür auf `#00849e` angehoben werden, die Ausgangsfarbe `#0e7c86` lag unter der Chroma-Grenze.
  - Die Farbe folgt der Gruppe, nie dem Rang.
  - Mehr als sechs Gruppen stehen nur in den Tabellen, mit Hinweis.
- **Richtung ohne Rot/Grün** (Spez. §5.2): Divergenz, Konvergenz und Stabilität erscheinen als neutrale Glyphe plus Text. Warn- und Fehlerfarben gibt es nur für Datenqualität und Importfehler.
- **Bewegung:** einziger Moment ist das Aufziehen der Schichten beim ersten Anzeigen. Bei `prefers-reduced-motion` ist es abgeschaltet.

## 4. Diagramme (E-02)

Eigene SVG-Komponenten (`src/ui/charts`):

- **Linienzeitreihe:** Lücken bleiben Lücken; nicht berechenbare Jahre als hohler Marker; Strukturbrüche als benannte gestrichelte Referenzlinie.
- **Δ-Säulen:** Null-Linie, Toleranzband ±ε, nicht berechenbare Δ als hohle Raute.
- **Normiertes Band:** nur in der Analystenansicht und nur auf ausdrückliches Einschalten.
- **Bohrkern** in der Übersicht.

Alle Diagramme sind fokussierbar. Pfeiltasten wählen das Jahr, Esc schließt den Tooltip, und der Tooltip nennt jede Reihe. Dieselben Werte stehen auch in Tabelle und Textzusammenfassung.

## 5. Barrierefreiheit

- Skip-Link, Landmarken, nach jedem Seitenwechsel Fokus auf die Überschrift (Tabwechsel behalten den Fokus).
- Tabs nach WAI-ARIA, Segmentschalter als echte Radiogruppen.
- Beschriftungen sind von Fehlermeldungen getrennt (`aria-describedby`).
- Scrollbare Tabellen sind fokussierbare, benannte Regionen.
- Sichtbarer Fokus (`:focus-visible`).
- Geprüft mit axe-core (WCAG 2.1 A/AA) auf neun Bildschirmen: 0 Verstöße.

## 6. Ergänzungen AP02.1 (Nachtrag N4)

- **Eine Zeilenquelle je Analyse-Auswahl (F-06):** `buildAnalysis` erzeugt `ResultRow`s der gewählten Kohorte und Kennzahl. Diagrammreihen, Δ-Säulen, Ergebnistabelle, Zusammenfassung und Intervall-Δ werden daraus abgeleitet, nicht parallel berechnet. `normalizeSelection` hält die Auswahl gültig. Jedes Panel zeigt seine Grundlage (`.panel-basis`, aus den vorhandenen Tokens Ebene, Tinte und Petrol).
- **Zentrale Projektgrenzen (F-07):** `src/domain/limits.ts` ist die einzige Quelle. Die Größengrenze der Projektdatei wird aus den Grenzen hergeleitet (`maxProjectFileBytes`) und durch einen Grenzfalltest belegt.
- **Strikter JSON-Parser (F-08):** `src/app/json.ts` statt `JSON.parse` für Projektdateien. Doppelte Schlüssel sind ein Fehler; Objekte haben keinen Prototyp; die Tiefe ist begrenzt. Keine neue Abhängigkeit, weil der Parser klein ist und genau diese Eigenschaften braucht.
- **Importbestätigung (E-07/E-12):** `commitConfirmed` in der Anwendungsschicht, Häkchen in der Oberfläche.

## 7. Alternativen

- **React statt Preact:** größer, ohne Vorteil für diesen Umfang (E-01).
- **Diagrammbibliothek** (Plotly, Chart.js): verworfen nach E-02. Größe, Netzwerkannahmen und Barrierefreiheit wären schwerer kontrollierbar.
- **Hash-Router:** nicht nötig. Die Navigation hält den Zustand im RAM, ein Neuladen verwirft Daten bewusst (Spez. §5.3).
- **Web Worker:** kein nachgewiesener Bedarf (Spez. §9.2), außerdem per CSP gesperrt.
