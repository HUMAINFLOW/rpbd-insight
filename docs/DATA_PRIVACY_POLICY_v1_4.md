# RPBD INSIGHT – Daten- und Privacy-Policy v1.4

**Stand:** 18.12.2026 (AP05, Release Candidate 1.0.0) · **Policy-ID:** `PRIV-POLICY-1.4` · **Filter:** `PRIV-FILTER-3` · **Status:** finale Fassung für Version 1.0.0, zur Abnahme; fasst v1.3 einschließlich F-16a, F-21 und F-21a zusammen
**Ersetzt:** v1.3. Änderungen gegenüber v1 sind mit **[N2]**, gegenüber v1.1 mit **[N7]**, gegenüber v1.2 mit **[N8]** und gegenüber v1.3 mit **[N9]** markiert. Keine Regel wird gelockert.

Diese Policy ist ein Schutzmechanismus des Produkts. Sie ist keine Anonymitätsgarantie und keine Rechtsprüfung.

## D – Daten und Import (umgesetzt in AP01/AP01.1)

| ID | Regel | Tests |
|---|---|---|
| D-01 | Pflichtfelder: Gruppe (Text, ≤ 120 Zeichen), Mitarbeiter-ID (immer Text, ≤ 64), Jahr (vierstellig, 2000–2100), Grundgehalt > 0. Zulagen ≥ 0 oder leer. Optional Gruppen-ID. | import.test I03 |
| D-02 | Beträge exakt in Cent; mehr als zwei Nachkommastellen sind ein Fehler. Ausnahme: binäre Gleitkomma-Artefakte aus XLSX, gerundet mit Hinweis. Obergrenze 10¹² €. | values-csv.test |
| D-03 | Leere Zulage = unbekannt, 0 = echte Null. Fehlendes Grundgehalt ist ein Fehler. | engine.test M06 |
| D-04 | Schlüssel Gruppe + Jahr + ID eindeutig; Duplikat = Fehler. | import.test I01 |
| D-05 | Locale ausdrücklich (de/en); mehrdeutige Werte sind Fehler; nur Euro. | values-csv.test, import.test I02 |
| D-06 | XLSX nur als Daten: Formel-, Fehler-, Wahrheits- und Datumszellen in Datenspalten sind Fehler; Makros werden abgewiesen; externe Verweise werden ignoriert und gemeldet. **[N2] Doppelte Zell- oder Zeilenadressen, absteigende Zeilen und Zellen außerhalb ihrer Zeile sind Fehler (F-03).** | container.test, ap01_1.test F-03 |
| D-07 | Nicht benötigte Spalten werden ignoriert, gemeldet und nicht gespeichert. **[N2] Auch Werte in Spalten ohne Kopfzeile werden gemeldet, nie still übergangen.** | import.test, ap01_1.test F-04 |
| D-08 | Vorschau, dann atomarer Commit; bestehende Projekte bleiben unverändert. **[N2] Der Commit prüft die vollständige Fehlerzahl (`counts.error`, nicht die angezeigte Liste) und validiert das Ergebnisprojekt zentral (D-13).** | import.test I04, ap01_1.test F-01/F-02 |
| D-09 | Limits: 10 MiB Datei, 50 MiB tatsächlich entpackt, 50.000 Datenzeilen, 2.000 ZIP-Einträge, XML-Tiefe 64. **[N2] Höchstens 1.000.000 belegte Zellen bzw. gemeinsame Zeichenketten und 65.536 Formatvorlagen; Tabellen werden durchgängig dünn besetzt verarbeitet, ohne Expansion auf die Zeilenbreite (F-04).** | container.test, ap01_1.test F-04 |
| D-10 | ID-Modus „global“ oder „je Gruppe“ mit Vorschlag (E-07). | golden.test, import.test |
| D-11 | Fehlende Jahre oder Zeilen bedeuten keine Beobachtung; keine Ableitung von Ein- oder Austritten bzw. Nullgehältern. | engine.test |
| D-12 | Importbefunde enthalten Zeile, Spalte und Code, aber keine Beträge. | import.test |
| **D-13** | **[N2] Zentrale Projektvalidierung `validateProject()`:** eine Funktion prüft alle Invarianten (Schema, Währung, ID-Modus, Gruppen, Beträge, Jahre, Eindeutigkeit Gruppe/ID/Jahr, im globalen Modus Eindeutigkeit ID/Jahr). Verbindlich für Dateiimport, Merge, manuelle Erfassung (AP02), Öffnen von Projektdateien (AP02) und jeden Engine-Eingang. | ap01_1.test F-02 |
| **D-14** | **[N2] Meldungen werden vollständig gezählt.** Nur die Anzeige ist begrenzt (je Schweregrad 1.000, Warnungen verdrängen keine Fehler). Bei Kürzung erscheint `ISSUES_TRUNCATED` mit den vollständigen Zahlen. Die Freigabe hängt ausschließlich an der Fehlerzahl (F-01). | ap01_1.test F-01 |
| **D-15** | **[N2] Ohne Fehler wird jeder gelesene Datensatz zu genau einer Beobachtung;** andernfalls ist der Import gesperrt (`IMPORT_INCONSISTENT`). | pipeline.ts |

## R – Berechnung (umgesetzt)

| ID | Regel | Tests |
|---|---|---|
| R-01 | RPBD nur bei n ≥ 2 und Median > 0, sonst reason code (nie 0). | engine.test |
| R-02 | TOTAL nur bei bekannten Zulagen; Standard „blockieren“. | engine.test |
| R-03 | Vorjahres-Δ nur bei benachbarten Kalenderjahren; Intervall-Δ nur auf ausdrückliche Auswahl. | engine.test M04 |
| R-04 | Klassifikation exakt, Grenze inklusiv stabil, ε ≥ 0. | engine.test M09 |
| R-05 | Feste Kohorte nach COHORT-1. | golden.test C01 |
| R-06 | RPBD_Q ab n ≥ 10, experimentell, ersetzt RPBD nicht. | engine.test |
| R-07 | Keine Überläufe, keine Präzisionsverluste; Rundung nur in der Ausgabe. | rational.test, properties.test |
| **R-08** | **[N2] Die Engine rechnet nur auf validen Projekten** (`ProjectValidationError` statt stiller Rechnung). Jahresangaben von `intervalDelta`, `fixedCohort` und im Aggregatmodus werden **vor jeder jahresweisen Schleife** auf 2000–2100 geprüft (`INTERVAL_INVALID`). | ap01_1.test |

## P – Freigabe für geschützte Ausgaben (umgesetzt in AP04, Filter `PRIV-FILTER-1`)

**[N7]** Geschützte Ausgaben sind Kommunikationsansicht, geschützte Berichte (HTML, PDF über Browserdruck, PNG, CSV, XLSX), geschützte Interpretation und KI-Prompt. Sie sind ausnahmslos Ausschnitte genau einer Freigabe (`PrivacySafeResult`).

| ID | Regel |
|---|---|
| P-01 | Mindestgröße k = 10 je Gruppe und Jahr; nur nach oben konfigurierbar. |
| P-02 | Δ, Intervall-Δ, feste Kohorte und Szenariovergleich nur, wenn alle beteiligten Gruppen-Perioden P-01 erfüllen. |
| P-03 | Bei 1–2 beobachteten Zu- oder Abgängen wird das dynamische Δ unterdrückt. Alternativ wird das Fixed-Cohort-Δ angeboten, wenn die feste Kohorte in beiden Jahren P-01 und P-11 erfüllt (E-06 B). |
| P-04 | Nie enthalten: IDs, absolute Beträge, Min/Max/Median, normierte Bandgrenzen, Einzelpunkte, exakte Gruppengrößen ohne Freigabe – weder sichtbar noch versteckt. |
| P-05 | Unterdrückte Werte erscheinen als „nicht freigegeben“, nie als 0. |
| P-06 | Beim Strukturbruch wird das Δ über den Bruch unterdrückt, mit Hinweis. |
| P-07 | Aggregatmodus: Δ-Freigabe erst nach Bestätigung von Vergleichbarkeit und Gruppengrößen; k gilt unverändert. |
| P-08 | Warnung bei überlappenden Gruppen und mehreren Berichten; jeder Bericht trägt Policy-ID, Basis, Kohortenart, ε, Zeitraum und Gruppenauswahl. |
| P-09 | Genau eine versionierte Filterfunktion erzeugt `PrivacySafeResult`; Ausgabemodule importieren nie aus der Engine. |
| P-10 | **[N2: E-15 A bestätigt] Rekonstruktionsschutz:** Ableitbarkeitsprüfung über den Graphen aus veröffentlichten Niveaus (Kante Wurzel–Jahr) und Differenzen (Kante Jahr–Jahr) per Union-Find. Ein unterdrücktes Δ(a,b) darf nicht über veröffentlichte Kanten verbunden sein; näherungsweise Rekonstruktion aus gerundeten Werten zählt mit. Ist es verbunden, werden die Niveauwerte des **älteren Segments** (Jahre ≤ a) und alle Intervall-Δ über die Lücke zusätzlich unterdrückt (`PRIVACY_COMPLEMENTARY`), bis zum Fixpunkt. Das jüngste Segment bleibt sichtbar. |
| P-11 | **[N2: E-16 A bestätigt] Differenzgruppenregel:** Werte über die feste Kohorte F und die dynamische Menge D desselben Gruppen-Jahres und derselben Basis dürfen nur gemeinsam veröffentlicht werden, wenn D \ F leer ist oder mindestens k Personen umfasst. Sonst zeigt eine Ausgabe nur eine der beiden Sichten, mit Vermerk. |
| P-12 | **[N2: E-17 A mit Präzisierung] Auflösung, Status und Hinweise:** RPBD wird auf 1 %, Δ auf 1 Pp gerundet (kaufmännisch, aus ungerundeten Werten). Status und Richtung werden ausschließlich aus dem veröffentlichten gerundeten Wert abgeleitet; gerundetes Δ = 0 → „unterhalb der Auflösung“. ε ist im Kommunikationsmodus ein ganzzahliges Vielfaches der Auflösung. **Der Hinweis auf rundungsbedingte Unterschiede zur Analystenansicht erscheint in jeder Kommunikationsausgabe unbedingt, mit festem Wortlaut, und hängt nie davon ab, ob sich die ungerundete Einstufung tatsächlich unterscheidet.** Ebenso unbedingt erscheint der Hinweis, dass Δ-Werte aus ungerundeten Niveaus berechnet werden und von der Differenz der gerundeten Niveaus abweichen können. Eine Kennzeichnung einzelner Werte ist nur zulässig, wenn sie sich vollständig aus veröffentlichten Werten berechnen lässt (gerundetes Δ ≠ Differenz der veröffentlichten gerundeten Niveaus). |
| **P-13** | **[N7, E-N7-1] Freigabeprotokoll:** Jede Freigabe wird mit Kennung, Parametern und allen veröffentlichten gerundeten Werten, den Datenfingerabdrücken der beteiligten Gruppen-Jahre und allen geschützten Kanten in der Projektdatei (Format 3) gespeichert. Neue Freigaben werden mit allen früheren als **ein** Ableitungsgraph geprüft (N2.5-2 über Freigaben). Was veröffentlicht wurde, bleibt veröffentlicht und wird nicht zurückgenommen. Zurücksetzen nur ausdrücklich, mit Warnung; neutrale Codes bleiben. **[N8, F-15] Prüfung beim Öffnen:** Ab Formatversion 3 ist das Protokoll Pflicht. Geprüft werden Struktur, eindeutige Kennungen, fortlaufende Freigaben, Basisbindung, zulässige Jahre und Werte, die Graphbeziehungen (jeder Wert im Graphen der gebundenen Kohortensicht, Knoten genau die Endpunkte veröffentlichter Werte, geschützte Kanten nie veröffentlicht und nie ableitbar) und ab Formatversion 4 eine Prüfsumme über den gesamten Inhalt. Jede Abweichung: Datei abgewiesen, Arbeitsbereich unverändert, kein leeres Ersatzprotokoll. Die Prüfsumme erkennt Beschädigung und Unvollständigkeit, schützt aber nicht vor absichtlicher Manipulation. Dateien der Versionen 1 und 2 haben keine Freigabehistorie; das Protokoll trägt dann einen sichtbaren Migrationsvermerk. |
| **P-14** | **[N7, E-N7-9] Projektstände:** Ändern sich die Daten eines bereits veröffentlichten Gruppen-Jahres (Fingerabdruck), wird dafür nur ein identischer gerundeter Wert erneut gezeigt; neue Werte, die dieses Gruppen-Jahr berühren, werden nicht freigegeben (`LEDGER_CHANGED`). Macht ein früherer Stand einen nach aktuellem Stand geschützten Wert ableitbar, wird gewarnt und für die Gruppe nichts Neues freigegeben (`LEDGER_EXPOSURE`). **[N8, F-16] Die Sperre gilt gruppenweit:** für alle Werte der Gruppe in allen geschützten Ausgabekanälen, auch für Werte außerhalb der betroffenen Teilgraphen und für Szenarien. Erneut gezeigt werden nur bereits veröffentlichte, unveränderte Werte. **[N8.7, F-16a]** Geprüft wird über alle Jahre mit protokollierten Werten der Gruppe, unabhängig vom gewählten Freigabezeitraum. Eine festgestellte Altlast wird dauerhaft im Protokoll vermerkt und gilt für jeden späteren Zeitraum und Projektstand, bis das Protokoll ausdrücklich zurückgesetzt wird. |
| **P-15** | **[N7, E-N7-7/E-N7-8] Festlegungen mit der ersten Freigabe:** Entgeltbasis (projektweit) sowie Kohortensicht und Zeitraum der festen Kohorte (je Gruppe). Eine andere Basis wird abgelehnt (`BASIS_LOCKED`), eine andere Sicht unterdrückt alle Werte der Gruppe (`LEDGER_VIEW`). Damit hält P-11 auch über Freigaben. |
| **P-16** | **[N7, E-N7-2] Szenarien:** Geschützt nur Szenarien mit Prozentregeln (oder ohne Anpassung) ohne hypothetische Neueinstellungen und mit aktueller Baseline. Betragsregeln und Neueinstellungen nur in Analystenansicht und vertraulichen Ausgaben. Szenariowerte sind Knoten desselben Graphen (Szenario-Δ zum Ist-Jahr, Szenario-Niveau zur Wurzel). Modellbeträge nie. |
| **P-17** | **[N7, E-N7-3] Gruppen in geschützten Ausgaben:** Standard sind neutrale, stabile Codes (G01 …). Gruppenbezeichnungen nur nach ausdrücklicher Bestätigung, dass sie keine personenbezogenen oder vertraulichen Angaben enthalten. Beschreibungen und Zuordnungsgrundlagen nie. Der KI-Prompt verwendet ausnahmslos Codes. **[N8, F-20] Die Bestätigung ist an genau die freizugebenden Bezeichnungen gebunden** (Prüfsumme über Gruppenschlüssel und Bezeichnung jeder ausgewählten Gruppe). Ändert sich eine Bezeichnung oder kommt eine Gruppe hinzu, ist sie ungültig und muss erneuert werden; Bestätigungen aus Formatversion 3 gelten nicht weiter. |
| **P-18** | **[N7, E-N7-10/E-N7-11] Inhalt des Ergebnisobjekts:** nur gerundete RPBD-Niveaus und Δ, Einstufung bzw. Richtung aus dem gerundeten Wert, Zeitraum, Strukturbruchjahre, Kohortensicht, Codes bzw. bestätigte Bezeichnungen, Parameter und Versionen. Nicht enthalten: Gründe einer Unterdrückung, n, Zu- und Abgänge, Spannweiten, Mediane, Beträge, RPBD_Q. „Nicht freigegeben“ steht auch für „nicht berechenbar“. |
| **P-19** | **[N7, E-N7-4] Umfang einer Freigabe:** höchstens 10 Jahre; Niveaus je Jahr und Δ für **alle** Jahrespaare im Zeitraum. Auswahl in Ansicht, Bericht und Prompt (Gruppen, Teilzeitraum, Szenarien) erzeugt deshalb keine neuen Werte. |
| **P-20** | **[N7, E-N7-5/E-N7-6] Ergänzende Unterdrückung (Präzisierung P-10):** Geschützt sind alle aus einer Regel unterdrückten Werte: Niveaus (Kante R–Jahr; P-01, Szenario-Baseline) und Δ (Kante Jahr–Jahr; P-02, P-03, P-06, P-07). Kandidaten werden deterministisch in fester Reihenfolge geprüft – benachbarte Δ vom jüngsten zum ältesten Paar, Intervall-Δ nach Spannweite (jüngere zuerst), Niveaus vom jüngsten zum ältesten Jahr, Szenario-Δ, Szenario-Niveaus – und ergänzend unterdrückt, sobald sie ein geschütztes Paar verbinden würden. Bei einer Lücke ergibt das genau P-10 (älteres Segment ohne Niveaus, jüngstes sichtbar). Folge für P-07: Ohne Bestätigung ist nur das jüngste Niveau einer Aggregatgruppe sichtbar. |
| **P-21** | **[N7, E-N7-21] Unbedingte Hinweise** jeder geschützten Ausgabe, fester Wortlaut, feste Reihenfolge: Rundung und abweichende Einstufung (E-17), Δ aus ungerundeten Werten (E-17), Bedeutung von „nicht freigegeben“, keine Gleichsetzung mit Fairness, Hypothesencharakter, keine Anonymitätsgarantie, Weitergabeverantwortung. Dazu die Leiste „keine Rollen- oder Zugriffsgrenze“. |
| **P-22** | **[N7, E-N7-18] Getrennte vertrauliche Ausgaben:** Analystenbericht (ungerundet, mit n und Beträgen) und Rohdatenexport (nur nach gesondertem Opt-in) sind sichtbar als vertraulich gekennzeichnet (Kopfband, Dateiname `RPBD-CONFIDENTIAL-…`, erste Tabellenzeile) und entstehen nie aus PrivacySafeResult. |
| **P-23** | **[N8, F-19] Wertebereich:** Veröffentlicht werden nur gerundete Werte, die als JavaScript-Zahl exakt sind (Betrag ≤ 9.007.199.254.740.991 %, bzw. Pp). Größere Werte werden weder begrenzt noch gerundet, sondern mit dem Grund `VALUE_RANGE` zurückgehalten und wie jeder unterdrückte Wert geschützt. Dieselbe Grenze gilt für Ergebnisobjekt, Anzeige, Exporte und Projektdatei. Vertrauliche Exporte geben Werte, die als Zahl nicht exakt sind, als exakten Text aus. |
| **P-24** | **[N8, F-17] Projektbestand und Historie:** Die aktive Freigabekonfiguration bezieht sich nur auf vorhandene Gruppen und Szenarien und wird beim Speichern entsprechend bereinigt. Das Protokoll behält historische Gruppen (mit ihren nie wieder vergebenen Codes), Szenarien und Werte. Neu hinzugekommene Gruppen werden nicht stillschweigend in eine gespeicherte Auswahl übernommen. Ein anderes oder neues Projekt hat sein eigenes Protokoll; beim Schließen oder Ersetzen eines Projekts mit Freigaben weist die App darauf hin. |
| **P-25** | **[N8.8, F-21] Gruppenübergreifende Differenzgruppen (Schwelle k):** Überschneiden sich die Personenmengen zweier Gruppen-Jahre verschiedener Gruppen und ist eine Differenzmenge nicht leer und kleiner als k – oder sind die Mengen identisch –, dürfen nicht beide veröffentlicht oder ableitbar werden (Projektgraph mit gemeinsamer Wurzel, Grund `CROSS_GROUP`). Grundlage ist der aktuelle Projektbestand mit globalen IDs; es werden keine Personendaten gespeichert. **[N9, F-21a]** Grundlage der Prüfung ist für jede Gruppe die im Protokoll **gebundene** Kohortensicht samt Zeitraum, unabhängig von aktueller Einstellung, Auswahl oder Filter; Personenmengen und Graphknoten beziehen sich auf dieselbe Grundlage. Sind beide Seiten eines solchen Paares schon durch frühere Freigaben verbunden, gilt die dauerhafte Sperre (P-14) für **beide** Gruppen, auch wenn nur eine ausgewählt ist. |
| **P-26** | **[N8.8, F-21] Nicht überprüfbare Historie:** Fehlt ein früher veröffentlichtes Gruppen-Jahr im Projektbestand oder ist es geändert, werden für dieses Jahr in keiner Gruppe neue Werte freigegeben (`HISTORY_UNVERIFIABLE`, Warnung). |

### Prüfanforderungen für AP04 (N2.5)

1. **Einzelausgabe:** Für jede Kommunikationsausgabe ist kein unterdrückter Wert aus den veröffentlichten Werten ableitbar (Union-Find-Invariante, P-10).
2. **Kombinierte Ausgaben:** Alle Werte, die über Ansichten, Präsentation, Berichte, Exporte und Prompt eines Projekts veröffentlicht werden, gelten als **ein** Graph. Auch in der Vereinigung bleibt jeder unterdrückte Wert unableitbar.
3. **Dynamisch + fest:** Kombinationen aus dynamischer und fester Kohorte (Niveau und Δ) halten P-11 ein, auch über mehrere Ausgaben.
4. **Eigenschaftsbasiert:** zufällige Zeitreihen, Gruppengrößen, Wechselmuster und Strukturbrüche; geprüft werden die Invarianten 1–3.
5. **E-17:** Der Rundungshinweis ist byte-identisch vorhanden, unabhängig davon, ob Analysten- und Kommunikationseinstufung übereinstimmen oder nicht (Testpaar mit beiden Fällen).

## A – KI-Prompt, Stufe 1 (Umsetzung AP04)

| ID | Regel |
|---|---|
| A-01 | Der Prompt entsteht nur aus `PrivacySafeResult`; keine IDs, Beträge, Dateinamen oder Freitexte; ohne Freigabe kein n und keine Wechsel. Prompt-Inhalte zählen zu den kombinierten Ausgaben (Prüfanforderung 2). |
| A-02 | Vorschau und Kopieren nur auf ausdrückliche Aktion; kein Netzwerkweg. BYOAI nur in AP04b. |
| **A-03** | **[N7, E-N7-15]** Prompt-Sprache Deutsch (verbindlicher Kern, wörtlich aus Spez. §8.2) oder Englisch (Übersetzungsdatei); Antwortsprache aus den sieben Sprachen. Eine versionierte Ergänzung (`RPBD-PROMPT-1`) verlangt die sechs Teile der Freigabe AP04 (Beobachtungen, rechnerische Zusammenhänge, alternative Hypothesen, Prüfmöglichkeiten, Grenzen, nächste Schritte) und untersagt Kausalbehauptungen ohne Evidenz, Rechts- und Konformitätsbewertungen, individuelle Vergütungsempfehlungen, Rekonstruktionen, erfundene Quellen und Benchmarks, Neuberechnung oder Umdeutung der RPBD und die Behandlung von Szenarien als Ist-Ergebnisse. Ohne aktuelle Freigabe nur ein allgemeiner Methodenprompt. |

## S – Speicher, Netz, Export (Umsetzung AP02/AP04)

| ID | Regel |
|---|---|
| S-01 | Gehaltsdaten nur im RAM; nichts in Web Storage, IndexedDB oder Service-Worker-Cache. |
| S-02 | Projektdatei nur bei explizitem Speichern, mit Warnhinweis. BigInt-Beträge als Zeichenketten. **[N2] Beim Öffnen wird die Datei mit `validateProject()` geprüft (D-13).** |
| S-03 | Keine externen Fonts, CDNs oder Telemetrie; CSP verbietet Netzwerkzugriffe. |
| S-04 | Rohdatenexport nur auf gesondertes Opt-in, als vertraulich markiert; CSV-Formelzeichen werden neutralisiert. **[N7] Gilt für alle CSV/XLSX-Exporte: Textzellen, die mit =, +, -, @, Tabulator oder CR beginnen, erhalten ein Apostroph; XLSX ohne Formeln, ohne docProps, mit Inline-Text; HTML ohne Skripte, Kommentare, data-Attribute, verborgene Elemente, eingebettetes JSON und externe Ressourcen (CSP `default-src 'none'`); PNG lokal aus SVG ohne Textmetadaten.** |
| S-05 | „Alles löschen“ verwirft Daten, Ergebnisse, Szenarien und Prompt-Kontext im RAM. **[N7] Ebenso Freigabe, Freigabeprotokoll und Freigabekonfiguration im Arbeitsspeicher. Bereits gespeicherte Projektdateien und weitergegebene Ausgaben bleiben unberührt.** |

## Grenzen (N7, N8)

- Die Policy ist ein Produktmechanismus, keine Anonymitätsgarantie und keine rechtliche Prüfung. Das Erreichen von k ersetzt keine Risikoanalyse.
- Nicht erfasst werden Freigaben außerhalb dieses Projektprotokolls (andere Projektdateien, andere Werkzeuge, zurückgesetzte Protokolle), externe Daten und bereits weitergegebene Berichte.
- Gruppenbezogene IDs verhindern das Erkennen von Überschneidungen zwischen Gruppen (Warnung). Bei globalen IDs schließt die Importprüfung Überschneidungen im selben Jahr aus.
- Die App ist keine Rollen- oder Zugriffsgrenze. PDF-Dateien entstehen über den Browserdruck; deren Metadaten (z. B. Erstellungszeit, Erzeuger) setzt der Browser.
- **[N8.7, F-16a]** Ohne Vermerk (Protokoll der Version 2) und ohne die Daten früher veröffentlichter Jahre lässt sich eine Altlast nicht mehr aus den Daten erkennen; es wirken die geschützten Kanten und Fingerabdrücke des Protokolls.
- **[N8.8, F-21]** Gruppenübergreifende Überschneidungen werden nur mit globalen IDs und nur im aktuellen Projektbestand erkannt (P-25). Für frühere Stände wirkt die Jahressperre (P-26) nur dort, wo ein veröffentlichtes Gruppen-Jahr fehlt oder geändert ist. Personenmengen früherer Stände werden bewusst nicht gespeichert (E-N8-C).
