# RPBD INSIGHT – Daten- und Privacy-Policy v1

> **Ersetzt durch v1.1** (`DATA_PRIVACY_POLICY_v1_1.md`, Nachtrag N2). Diese Fassung bleibt nur zur Nachvollziehbarkeit erhalten.

**Stand:** 15.12.2026 (AP01) · **Policy-ID:** `PRIV-POLICY-1` · **Status:** Arbeitsgrundlage nach Nachtrag N1; die Regeln P-10 bis P-12 stehen unter Bestätigungsvorbehalt (E-15 bis E-17, siehe AP01-Bericht §5)
**Ersetzt:** Entwurf v0 (AP00). Änderungen sind mit **[neu]** bzw. **[geändert]** markiert.

Diese Policy ist ein Schutzmechanismus des Produkts. Sie ist keine Anonymitätsgarantie und keine Rechtsprüfung. Die Spalte „Umsetzung“ zeigt, wo eine Regel implementiert und getestet ist oder wird.

## D – Daten und Import (umgesetzt in AP01)

| ID | Regel | Umsetzung / Tests |
|---|---|---|
| D-01 | Pflichtfelder: Gruppe (Text, ≤ 120 Zeichen), Mitarbeiter-ID (immer Text, ≤ 64), Jahr (vierstellig, 2000–2100), Grundgehalt > 0. Zulagen ≥ 0 oder leer. Optional Gruppen-ID. | `import/values.ts`, `table.ts` · import.test I03 |
| D-02 | Beträge exakt in Cent. Mehr als zwei Nachkommastellen sind ein Fehler; einzige Ausnahme sind binäre Gleitkomma-Artefakte aus XLSX (≥ 15 signifikante Stellen, Abweichung ≤ 10⁻⁶ Cent), die mit Hinweis `CELL_FLOAT_ARTIFACT_ROUNDED` gerundet werden. Obergrenze 10¹² €. **[geändert]** | values-csv.test |
| D-03 | Leere Zulage = unbekannt, 0 = echte Null. Fehlendes Grundgehalt ist ein Fehler, nie Zulage allein. | engine.test M06, import.test |
| D-04 | Der Schlüssel Gruppe + Jahr + ID ist eindeutig; Duplikat = Fehler, kein Überschreiben. | import.test I01 |
| D-05 | Locale ausdrücklich (de/en). Vorschlag aus dem Dateiinhalt, Konflikt-Hinweis bei gemischten Formaten. Mehrdeutige Werte sind Fehler (`AMOUNT_AMBIGUOUS`). Nur Euro; andere Währungszeichen werden abgewiesen. | values-csv.test, import.test I02 |
| D-06 | XLSX nur als Daten (ADR-0002): Formel-, Fehler-, Wahrheits- und Datumszellen in Datenspalten sind Fehler; Makros werden abgewiesen; externe Verweise werden ignoriert und gemeldet. | security/container.test |
| D-07 | Nicht benötigte Spalten werden ignoriert, im Importprotokoll genannt und nicht gespeichert. | import.test |
| D-08 | Vorschau, dann atomarer Commit. Bei Fehlern kein Commit; „ersetzen“ oder „zusammenführen“ mit Konfliktliste. Bestehende Projekte bleiben unverändert (reine Funktionen). | import.test I04 |
| D-09 | Limits (E-13): 10 MiB Datei, 50 MiB tatsächlich entpackt, 50.000 Datenzeilen, 2.000 ZIP-Einträge, XML-Tiefe 64. **[geändert: entpackte Bytes werden beim Inflate gezählt]** | security/container.test |
| D-10 | ID-Modus „global“ oder „je Gruppe“ (E-07): Gleiche IDs in mehreren Gruppen im selben Jahr erzeugen den Vorschlag „je Gruppe“. Gruppenwechsel werden nur bei globalen IDs ausgewiesen. | golden.test, import.test |
| D-11 | Fehlende Jahre oder Zeilen bedeuten keine Beobachtung. Es werden keine Ein- oder Austritte und keine Nullgehälter abgeleitet. | engine.test M03/M04 |
| D-12 | Importbefunde enthalten Zeile, Spalte und Code, aber **keine Beträge**. **[neu]** | import.test |

## R – Berechnung (umgesetzt in AP01)

| ID | Regel | Umsetzung / Tests |
|---|---|---|
| R-01 | RPBD nur bei n ≥ 2 und Median > 0, sonst reason code (nie 0). | engine.test M01–M03 |
| R-02 | TOTAL nur bei bekannten Zulagen, Standard „blockieren“; „Zeilen ausschließen“ nur ausdrücklich und kenntlich. | engine.test M05/M06 |
| R-03 | Vorjahres-Δ nur bei benachbarten Kalenderjahren (`YEAR_GAP`); Intervall-Δ nur auf ausdrückliche Auswahl. | engine.test M04 |
| R-04 | Klassifikation exakt rational, Grenze inklusiv stabil; ε ≥ 0 (Standard 1/100; 0 = Paper-Modus). | engine.test M09 |
| R-05 | Feste Kohorte nach COHORT-1; ein fehlendes Jahr blockiert. | golden.test C01, cohort-aggregate.test |
| R-06 | RPBD_Q (Typ 7) erst ab n ≥ 10 (im Code erzwungen), experimentell, ersetzt RPBD nicht. | engine.test M07/M08 |
| R-07 | Keine Überläufe, keine Präzisionsverluste (BigInt-Brüche); gerundet wird nur in der Ausgabe. | rational.test, properties.test |

## P – Freigabe für die Kommunikationsansicht (Umsetzung AP04)

| ID | Regel |
|---|---|
| P-01 | Mindestgröße k = 10 je Gruppe und Jahr; nur nach oben konfigurierbar. |
| P-02 | Δ, Intervall-Δ, feste Kohorte und Szenariovergleich nur, wenn alle beteiligten Gruppen-Perioden P-01 erfüllen. |
| P-03 | **[geändert, E-06 B]** Bei 1–2 beobachteten Zu- oder Abgängen wird das dynamische Δ unterdrückt. Als Alternative wird das Fixed-Cohort-Δ angeboten, wenn die feste Kohorte in beiden Jahren P-01 erfüllt **und** P-11 eingehalten ist. |
| P-04 | Nie enthalten: IDs, absolute Beträge, Min/Max/Median, normierte Bandgrenzen, Einzelpunkte, exakte Gruppengrößen ohne Freigabe – weder sichtbar noch versteckt (DOM, Tooltip, Datei, Prompt). |
| P-05 | Unterdrückte Werte erscheinen als „nicht freigegeben“, nie als 0. |
| P-06 | Beim Strukturbruch wird das Δ über den Bruch unterdrückt, mit Hinweis. |
| P-07 | Aggregatmodus: Δ-Freigabe erst nach Bestätigung von Vergleichbarkeit und Gruppengrößen; k gilt unverändert. |
| P-08 | Warnung bei überlappenden Gruppen (globale IDs) und Hinweis, wenn bei „IDs je Gruppe“ keine Prüfung möglich ist. Jeder Bericht trägt Policy-ID, Basis, Kohortenart, ε, Zeitraum und Gruppenauswahl. |
| P-09 | Genau eine versionierte Filterfunktion erzeugt `PrivacySafeResult`. Ausgabemodule importieren nie aus der Engine (Architekturtest vorbereitet). |
| **P-10** | **[neu, N1.3 Nr. 4] Rekonstruktionsschutz in der Zeitreihe.** Je Gruppe, Basis und Kohortenart bilden die Jahre Knoten eines Graphen mit einem Wurzelknoten. Jeder veröffentlichte Niveauwert RPBD_t ist eine Kante Wurzel–t, jedes veröffentlichte Δ bzw. Intervall-Δ eine Kante zwischen seinen Jahren. Ein unterdrücktes Δ(a,b) gilt als **rekonstruierbar**, wenn a und b über veröffentlichte Kanten verbunden sind (Union-Find). Das gilt auch für gerundete Werte: Näherungsweise Rekonstruktion zählt als Rekonstruktion. Ist ein unterdrücktes Δ rekonstruierbar, werden zusätzlich die Niveauwerte des älteren Segments (aller Jahre ≤ a) und alle Intervall-Δ über die Lücke unterdrückt (`PRIVACY_COMPLEMENTARY`). Danach wird bis zum Fixpunkt erneut geprüft. Δ innerhalb eines Segments ohne Verankerung bleiben zulässig. Invariante für AP04-Tests: Kein unterdrückter Wert ist aus den veröffentlichten Werten ableitbar. |
| **P-11** | **[neu, N1.3 Nr. 4] Gemeinsame Veröffentlichung dynamischer und fester Kohorte (Differenzgruppenregel).** Für dasselbe Gruppen-Jahr und dieselbe Basis ist die feste Kohorte F eine Teilmenge der dynamischen Menge D. Werte über F und D (Niveau oder Δ) dürfen nur dann gemeinsam veröffentlicht werden, wenn die Differenzgruppe D \ F leer ist oder mindestens k Personen umfasst. Sonst wird in einem Bericht nur eine der beiden Sichten gezeigt; der Bericht vermerkt, welche. Die Regel gilt sinngemäß für überlappende Gruppen und über mehrere Berichte (Warnung nach P-08). |
| **P-12** | **[neu, N1.3 Nr. 5, E-05 A] Auflösung und Status.** RPBD wird auf 1 %, Δ auf 1 Pp gerundet (kaufmännisch, aus ungerundeten Werten). Status und Richtung werden **ausschließlich aus dem veröffentlichten gerundeten Wert** abgeleitet: gerundetes Δ > ε → divergiert, < −ε → konvergiert, sonst stabil; gerundetes Δ = 0 → „unterhalb der Auflösung“ ohne Richtung. ε muss im Kommunikationsmodus ein ganzzahliges Vielfaches der Auflösung sein (0, 1 Pp, 2 Pp …). Damit verrät der Status nichts unterhalb der Auflösung. Weicht der Status von der Analystenansicht ab (ungerundet), erscheint ein Hinweis. Weicht das gerundete Δ von der Differenz der gerundeten Niveaus ab (Beispiel B: 12 % → 8 %, Δ −3 Pp), wird dies als **Rundungsdifferenz** gekennzeichnet. RPBD = 0 und RPBD < 0,5 % erscheinen gleich („0 %“). |

## A – KI-Prompt, Stufe 1 (Umsetzung AP04)

| ID | Regel |
|---|---|
| A-01 | Der Prompt entsteht nur aus `PrivacySafeResult`: neutrale Gruppencodes, freigegebene gerundete Werte, Basis, Kohortenart, Methodenversion. Ohne Freigabe kein n und keine Wechsel; keine Budgets, Dateinamen oder Freitexte. |
| A-02 | Vorschau und Kopieren nur auf ausdrückliche Aktion. Kein Netzwerkweg (CSP `connect-src 'none'`). BYOAI nur im separaten AP04b (N1.3 Nr. 7). |

## S – Speicher, Netz, Export (Umsetzung AP02/AP04, vorbereitet in AP01)

| ID | Regel | Stand AP01 |
|---|---|---|
| S-01 | Gehaltsdaten nur im RAM; nichts in Web Storage, IndexedDB oder Service-Worker-Cache. | Architekturtest verbietet Speicher-APIs in `src/` |
| S-02 | Projektdatei nur bei explizitem Speichern, mit Warnhinweis. BigInt-Beträge als Zeichenketten serialisiert. | AP02 |
| S-03 | Keine externen Fonts, CDNs oder Telemetrie; CSP verbietet Netzwerkzugriffe. | Architekturtest verbietet Netzwerk-APIs in `src/` |
| S-04 | Rohdatenexport nur auf gesondertes Opt-in, als vertraulich markiert; CSV-Zellen mit führendem `= + - @ Tab CR` werden neutralisiert. | AP02/AP04 |
| S-05 | „Alles löschen“ verwirft Daten, Ergebnisse, Szenarien und Prompt-Kontext im RAM. | AP02 |
