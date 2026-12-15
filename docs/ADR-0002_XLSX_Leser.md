# ADR-0002: Eigener XLSX-Datenleser – Umfang, Sicherheitsverhalten, Abweichung von ADR-0001

**Status:** umgesetzt in AP01, ergänzt in AP01.1 (Nachtrag N2) · **Datum:** 15.12.2026
**Bezug:** Nachtrag N1, E-03 A und N1.3 Nr. 2; ADR-0001 Punkt 5

## Kontext

ExcelJS wird abgelöst (Audit-Befunde, keine Pflege seit 2023). Die eigene Implementierung muss einen klar begrenzten, getesteten Umfang haben. Tatsächliche Entpackgrößen, fehlerhafte Archive, externe Referenzen und nicht unterstützte Zelltypen sind sicher zu behandeln, ohne neue schwerwiegende Sicherheits- oder Kompatibilitätsprobleme.

## Entscheidung

Drei kleine, getrennt getestete Bausteine:

| Baustein | Datei | Umfang | Zeilen |
|---|---|---|---:|
| ZIP-Leser | `src/import/zip.ts` | eigenes Zentralverzeichnis-Parsing, Abgleich mit lokalen Köpfen, CRC-32, Inflate über `fflate.Inflate` (nur rohes DEFLATE, Streaming in 16-KiB-Blöcken) | 189 |
| XML-Scanner | `src/import/xml.ts` | ereignisbasiert, ohne DTD, nur vordefinierte Entitäten | 186 |
| XLSX-Datenleser | `src/import/xlsx.ts` | Arbeitsmappe → genau ein Tabellenblatt → typisierte Zellen | 291 |

**Abweichung von ADR-0001:** Statt `DOMParser` wird ein eigener strikter XML-Scanner eingesetzt. Gründe:

- Er verhält sich in Node (Tests, Gegenprüfung) und allen Browsern identisch.
- Eine DTD-Verarbeitung ist ausgeschlossen, nicht nur abgeschaltet.
- Er liest ereignisbasiert, ohne das ganze Tabellenblatt als DOM aufzubauen.
- Die Importschicht braucht keine DOM-Typen (`tsconfig` ohne `lib: DOM`).

Von fflate wird ausschließlich `Inflate` (rohes DEFLATE) verwendet, nicht dessen ZIP-Parser.

## Unterstützter Umfang

- Transitional OOXML (`.xlsx`), ein Datenträger, Komprimierungsmethoden 0 und 8, UTF-8.
- Blattwahl: ausdrücklich gewählter Name, sonst ein Blatt namens „Daten“, sonst das erste sichtbare.
- Zelltypen: Zahl (`n`, gespeicherte Dezimaldarstellung, locale-unabhängig), gemeinsame Zeichenkette (`s`, inklusive Rich Text, ohne Phonetik), `inlineStr`, `str` ohne Formel, Escape-Folgen `_xHHHH_`.
- Formatvorlagen nur zur Datumserkennung (eingebaute IDs, eigene Formatcodes) und für reine Nullen-Formate bei IDs („000“ → „001“, mit Hinweis).

## Sicher behandelt (abgewiesen oder ignoriert, nie ausgeführt oder gefolgt)

| Fall | Verhalten | Code | Test |
|---|---|---|---|
| Entpackte Bytes > 50 MiB (gezählt beim Inflate, unabhängig von Kopfangaben) | Abbruch | `ZIP_ENTRY_TOO_LARGE` | Zip-Bombe 60 MiB; gefälschte Größe 100 B; Budget über mehrere Teile; Bombe im Tabellenblatt |
| Angegebene ≠ tatsächliche Größe | Abbruch | `ZIP_SIZE_MISMATCH` | gefälschte Größe unter dem Limit |
| CRC falsch, Deflate beschädigt, Datei abgeschnitten | Abbruch | `ZIP_CRC_MISMATCH`, `ZIP_CORRUPT` | Manipulationstests |
| Lokaler Kopf ≠ Zentralverzeichnis, doppelte Teilnamen | Abbruch (Schutz vor Parser-Differenzen) | `ZIP_HEADER_MISMATCH`, `ZIP_DUPLICATE_ENTRY` | Manipulationstests |
| Verschlüsselung, ZIP64, mehrteilig, andere Methoden, > 2.000 Einträge | Abbruch | `ZIP_ENCRYPTED`, `ZIP64_UNSUPPORTED`, … | Manipulationstests |
| OLE-Container (.xls, kennwortgeschützte .xlsx) | Abbruch mit Hinweis | `FILE_FORMAT_LEGACY_XLS` | – |
| `<!DOCTYPE`/`<!ENTITY` (Billion Laughs, XXE) | Abbruch vor jeder Auswertung | `XML_DTD_NOT_ALLOWED` | direkt und im Tabellenblatt |
| Unbekannte Entitäten, ungültige Zeichenreferenzen, nicht wohlgeformt, Tiefe > 64, UTF-16, Nicht-UTF-8-Deklaration | Abbruch | `XML_*` | XML-Tests |
| Formelzellen (auch Shared/Array) | in Datenspalten Fehler; Wert wird nie übernommen | `CELL_FORMULA` | Zelltyp-Tests |
| Fehlerwerte, Wahrheitswerte, Datumszellen (`t="d"`, Datumsformate), unbekannte Typen | in Datenspalten Fehler | `CELL_*` | Zelltyp-Tests |
| Externe Verknüpfungen, externe Beziehungen (Hyperlinks, externalLink) | ignoriert und gemeldet; die Importschicht hat keine Netzwerk-API (Architekturtest), ab AP02 zusätzlich CSP `connect-src 'none'` | `XLSX_EXTERNAL_*` | Test mit `TargetMode="External"` |
| Makro-Arbeitsmappen (Content-Type oder `vbaProject.bin`) | Abbruch | `XLSX_MACRO_WORKBOOK` | beide Varianten |
| Datei > 10 MiB, > 50.000 Zeilen, Zelltext > 32.767 Zeichen | Abbruch | `FILE_TOO_LARGE`, `ROW_LIMIT_EXCEEDED`, `XML_TOO_LARGE` | Limit-Tests |
| Beliebige Bytes / zufällig beschädigte XLSX | nie ein Absturz, immer strukturierter Fehler | – | je 500 Fuzz-Läufe (fester Seed) |

## Kompatibilität (geprüft)

| Erzeuger | Datei | Ergebnis |
|---|---|---|
| Microsoft Excel (Originaldatei, Blockformat) | `RGE_Berechnungsbeispiel_korrigiert.xlsx` | exakt gleich der Referenz |
| ExcelJS 4.4.0 (Legacy-Vorlage) | `RPBD_Eingabevorlage.xlsx` | exakt gleich der Referenz |
| LibreOffice Calc 24.2 | `PAPER-1_libreoffice.xlsx`, `RPBD_Eingabevorlage_libreoffice.xlsx` | exakt gleich der Referenz |
| fflate-Testgenerator | Sicherheits- und Zelltyp-Fälle | wie erwartet |

**Noch nicht geprüft:** Google Sheets, Apple Numbers, Excel im Strict-OOXML-Modus. Vorschlag: In AP02 entsteht ein Kompatibilitätskorpus mit je einer Exportdatei, die erzeugt wird, sobald diese Programme verfügbar sind.

## Ergänzung AP01.1 (Befunde F-03, F-04 der Gegenprüfung)

| Thema | Verhalten seit AP01.1 | Code |
|---|---|---|
| Doppelte Zelladresse in einer Zeile (auch leere, nur formatierte Zellen; auch implizite Adresse ohne `r`, die mit einer expliziten kollidiert) | Abbruch, kein Überschreiben | `XLSX_DUPLICATE_CELL` |
| Doppelte Zeilennummer | Abbruch | `XLSX_DUPLICATE_CELL` |
| Absteigende Zeilennummern; Zelle, deren Adresse nicht zu ihrer Zeile passt | Abbruch | `XLSX_CELL_REF_INVALID` |
| Eindeutige, aber unsortierte Zellen einer Zeile | zulässig | – |
| Zellen weit rechts (bis XFD) | **durchgängig dünn besetzte Verarbeitung**: Zeilen sind `Map<Spalte, Zelle>`, keine Expansion auf die Zeilenbreite; Speicher wächst linear mit den belegten Zellen | – |
| Belegte Zellen bzw. gemeinsame Zeichenketten > 1.000.000 | Abbruch (gilt auch für CSV) | `CELL_LIMIT_EXCEEDED` |
| Formatvorlagen > 65.536 | Abbruch | `CELL_LIMIT_EXCEEDED` |
| Werte in Spalten ohne Kopfzeile | nicht übernommen, als `COLUMN_IGNORED` (Grund `noHeader`) gemeldet | – |

Speicherbedarf: Duplikate werden mit einer Spaltenmenge **je Zeile** erkannt (höchstens 16.384 Einträge, danach verworfen). Für Zeilen genügt die strenge Aufsteigend-Prüfung, die OOXML ohnehin vorschreibt. Es gibt keinen Satz über alle Zeilen.

## Kompatibilitätsaussagen (E-18 B)

Als „unterstützt“ dürfen nur Erzeuger genannt werden, für die Testdateien im Repository liegen (derzeit: Microsoft Excel über das Berechnungsbeispiel, ExcelJS, LibreOffice Calc 24.2). Der Nachweis weiterer Office-Formate ist Auflage vor AP05. Bis dahin wird keine Kompatibilität beworben, die nicht verifiziert ist.

## Schreiben (Export)

Noch nicht Teil von AP01. Das minimale XLSX-Schreiben (`fflate.zipSync` + Vorlagen-XML) folgt mit den Exporten (AP02/AP04). Bei CSV werden führende `= + - @ Tab CR` neutralisiert (Policy S-04).

## Konsequenzen

- Etwa 670 Zeilen eigener Containercode unter Test. Es gibt keine Abhängigkeit mit bekannten Audit-Befunden (`npm audit` für fflate 0.8.3: keine).
- **Restrisiko:** unbekannte Eigenheiten anderer Erzeuger. Sie führen zu einer verständlichen Ablehnung, nicht zu falschen Werten, weil Zelltypen streng geprüft werden.
- **Leistung:** XLSX mit 20.000 Zeilen in rund 0,4 s (`out/perf.json`).
