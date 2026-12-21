# RPBD INSIGHT – Methodendokument (Entwurf, Stand AP04)

**Methodenversionen:** RPBD-ORIGINAL-1 · COHORT-1 · RPBD-Q10-Q90-EXP-1 (experimentell) · RPBD-AGGREGATE-1 · RPBD-SIM-1 (Simulation)
**Primärquelle:** Logara, T. (2026). *Relative Pay Band Development as a Governance Instrument for Analyzing Compensation Equity Dynamics – A Privacy-Preserving Indicator for Structural Monitoring Over Time.* International Journal of Progressive Research in Engineering Management and Science (IJPREMS), 6(1), 126–138. doi:10.58257/IJPREMS50931
**Grundlage:** Spezifikation v1 + Nachträge N1–N8, Data Privacy Policy v1.3

Dieses Dokument trennt strikt zwischen der **publizierten Methode** (Abschnitt 1) und **Erweiterungen von RPBD INSIGHT** (Abschnitte 2–5). Erweiterungen sind vorgeschlagene Operationalisierungen und nicht empirisch validiert.

---

## 1. Publizierte Methode (Paper)

Für eine Vergleichsgruppe g im Zeitraum t:

| Größe | Definition | Paper |
|---|---|---|
| RPBD | (Max − Min) / Median der Vergütungen | Gl. 1, 4, 7 |
| ΔRPBD | RPBD_t − RPBD_{t−1} | Gl. 2, 3, 8, 9 |
| kumulative Differenz | RPBD_n − RPBD_0 | Gl. 5 |
| Durchschnitt je Periode | (RPBD_n − RPBD_0) / n | Gl. 6 |
| Lesart | Δ < 0 Konvergenz, Δ = 0 Stabilisierung, Δ > 0 Divergenz | Abschnitt 3 |

Das Paper legt keine Toleranz fest und versteht die Kennzahl als Monitoring- und Frühwarnsignal. Sie ist keine Fairnessbewertung und keine Ursachenanalyse.

**Reproduktion:** Die Beispieldaten des Papers (Tabellen 3–4) liegen als Fixture `tests/fixtures/PAPER-1.csv` vor. Die Engine reproduziert die Tabellen 5–6 exakt:

| Gruppe | RPBD (exakt) | gerundet | Δ (gerundet) |
|---|---|---|---|
| A | 1/3 → 11/29 → 1/3 | 0,333 → 0,379 → 0,333 | +0,046 / −0,046 |
| B | 14/117 → 5/59 → 3/62 | 0,120 → 0,085 → 0,048 | −0,035 / −0,036 |

Das Paper druckt für B in t2 −0,036. Das entspricht der Rechnung mit ungerundeten Werten; aus den gerundeten Tabellenwerten ergäbe sich −0,037. RPBD INSIGHT rechnet daher nur ungerundet.

**Nicht umgesetzt (E-08):** Gl. 10 (relative Veränderung RPBD_t/RPBD_{t−1} − 1) und Gl. 12 (ln(RPBD_n/RPBD_0)). Gründe:

- Die Spezifikation stellt Veränderungen in Prozentpunkten dar, nicht als relative Raten.
- Beide Maße sind bei RPBD = 0 nicht definiert und werden in der Nähe von 0 instabil.
- Gl. 11 ist algebraisch identisch mit Gl. 2 und braucht keine eigene Umsetzung.

## 2. Operationalisierung in RPBD INSIGHT

### 2.1 Entgeltbasis

- **BASE:** nur das Grundgehalt.
- **TOTAL:** Grundgehalt + vollständig bekannte Zulagen. Eine leere Zulage bedeutet „unbekannt“ (nicht 0). Sobald eine Zulage einer Person unbekannt ist, ist TOTAL für dieses Gruppen-Jahr standardmäßig **blockiert** (`MISSING_COMPONENT`). Ausdrücklich wählbar ist `excludeRows`: Die Zeilen werden ausgeschlossen, Anzahl und Grund bleiben sichtbar.
- Ohne Grundgehalt entsteht nie eine Gesamtvergütung (`MISSING_BASE`).

### 2.2 Berechenbarkeit

Die Engine rechnet nur auf Projekten, die die zentrale Validierung bestehen (`validateProject`, Policy D-13/R-08); sonst wirft sie `ProjectValidationError`, statt still mit verletzten Invarianten zu rechnen (z. B. würde eine doppelt erfasste Person doppelt zählen). RPBD nur bei n ≥ 2 gültigen Werten und Median > 0. Sonst liefert die Engine **keinen Wert** (nie 0) und einen reason code (`INSUFFICIENT_N`, `NON_POSITIVE_MEDIAN` …). Der Median bei gerader Anzahl ist das arithmetische Mittel der beiden mittleren Werte.

### 2.3 Zeitlogik (Spez. §4.2)

- Das Vorjahres-Δ wird nur für benachbarte Kalenderjahre berechnet. Fehlt t−1, gibt es kein Δ (`YEAR_GAP`). Ein „Vorjahr“ über eine Lücke hinweg wird nie berechnet.
- Intervall-Δ (Paper Gl. 5) nur auf ausdrückliche Auswahl von a < b, beide im Bereich 2000–2100 (sonst `INTERVAL_INVALID`, geprüft vor jeder Schleife); Durchschnitt je Jahr = Δ/(b−a) (Paper Gl. 6), keine CAGR. Fehlende Jahre innerhalb des Intervalls werden ausgewiesen.
- Ein kumulatives Δ von 0 kann Bewegung verdecken. Paper-Gruppe A: +0,046 und −0,046 ergeben kumulativ 0. Deshalb zeigt die UI immer die Zeitreihe.

### 2.4 Klassifikation

Konvergenz: Δ < −ε · Stabilität: −ε ≤ Δ ≤ ε · Divergenz: Δ > ε.

- Standard ε = 0,01 (1 Pp). Das ist eine Produktannahme zur Orientierung aus dem Prototyp und keine Signifikanzschwelle.
- **ε = 0 entspricht dem Paper** (nur Vorzeichen).
- Die Vergleiche sind exakt (siehe §5). Grenzwerte gelten als stabil.
- Eine Konvergenz ist nicht automatisch „gut“, eine Divergenz nicht automatisch „schlecht“.

### 2.5 Zusammensetzung und Strukturbruch

Je Vorjahresvergleich zählt die Engine die beobachteten Zu- und Abgänge (`COMPOSITION_CHANGED`). Das sind Änderungen der Gruppenzuordnung in den Daten, keine festgestellten Ein- oder Austritte aus dem Unternehmen. Eine geänderte Gruppendefinition (`definitionBreaks`) wird als `GROUP_DEFINITION_CHANGED` markiert und nie still fortgeschrieben.

## 3. Feste Kohorte (COHORT-1, Spez. §4.3)

- **Mitglieder:** Personen mit gültigem Wert in **jedem** Jahr von a bis b.
- Fehlt ein Jahr vollständig, ist die Analyse blockiert (`COHORT_NOT_COMPARABLE`).
- Je Jahr werden n fest, n dynamisch und die Abdeckung (n fest / n dynamisch) ausgegeben. Bei einer Abdeckung unter ½ kommt der Hinweis `COHORT_LOW_COVERAGE`.
- Die feste Kohorte verringert einen Teil des Zusammensetzungseffekts, beweist aber keine Kausalität.

## 4. Experimenteller Kontrollindikator (RPBD-Q10-Q90-EXP-1)

RPBD_Q = (P90 − P10) / Median, Quantile nach Hyndman/Fan Typ 7 (h = (n−1)·p, nullbasiert, lineare Interpolation).

- Nur ab n ≥ 10. Die Grenze ist im Code erzwungen und lässt sich nicht absenken.
- Immer als `experimental: true` gekennzeichnet. RPBD_Q **ersetzt die Kernmethode nicht** (N1.3 Nr. 6).
- Laufen RPBD und RPBD_Q gegenläufig (das eine konvergiert, das andere divergiert), erscheint die Prüffrage `EXTREME_TREND_DIVERGENCE`. Das ist keine Ursache und kein Fehler.
- Es gilt stets RPBD_Q ≤ RPBD (durch Eigenschaftstests geprüft).

## 5. Rechengenauigkeit (N1.3 Nr. 3)

- Beträge sind ganze Cent (BigInt). Mediane sind exakte Brüche (halbe Cent möglich).
- RPBD, Δ, Mittelwerte und Quantile sind exakte Brüche auf BigInt. Es gibt keine Überläufe und keine Rundung in Zwischenschritten.
- Gleitkomma entsteht nur in `toNumber` (Anzeige, Diagrammgeometrie). Klassifikation, Gleichheit und Grenzwerte nutzen es nie.
- Gerundet wird nur in der Ausgabe, kaufmännisch (half away from zero), ohne negative Null.
- Beispiel: Exakt Δ = +0,01 (0,30 → 0,31) ist stabil. Mit Gleitkomma ergäbe sich 0,010000000000000009 und damit fälschlich „divergiert“.

## 6. Aggregatmodus (RPBD-AGGREGATE-1, Spez. §3.4)

Eingabe je Gruppe/Jahr/Basis: n, Min, Max, Median, optional der Mittelwert. Die RPBD ist identisch mit der Kernformel.

**Konsistenzprüfung, über die Spezifikation hinaus exakt:**

- n ganzzahlig ≥ 2, 0 < Min ≤ Median ≤ Max.
- n = 2 ⇒ Median = (Min+Max)/2.
- Bei ungeradem n ist der Median ein Einzelwert in ganzen Cent.
- Der Mittelwert muss im zulässigen Bereich liegen, der sich exakt aus n, Min, Median und Max ergibt (Toleranz ±½ Cent für gerundete Eingaben):

| n | zulässiger Mittelwert (Min = a, Median = m, Max = b) |
|---|---|
| 2 | = m |
| ungerade, n = 2k+1 | [ (a+m+b + (k−1)(a+m)) / n , (a+m+b + (k−1)(m+b)) / n ] |
| gerade, n = 2k ≥ 4 | [ (a+b+2m + (k−2)(a+m)) / n , (a+b+2m + (k−2)(m+b)) / n ] |

Folgerungen: Bei n = 3 ist der Mittelwert genau (a+m+b)/3, bei n = 4 genau (a+b+2m)/4. Dass der wahre Mittelwert stets im Bereich liegt, ist durch Eigenschaftstests mit Individualdaten geprüft.

**Nicht verfügbar** (`AGGREGATE_MODE_LIMITATION`): feste Kohorte, Zusammensetzung, RPBD_Q, Simulation. Das Δ wird berechnet, trägt aber den Hinweis, dass die Zusammensetzung unbekannt ist.

## 7. Grenzen

- Die RPBD hängt nur an Minimum, Median und Maximum. Ein einzelner Wechsel kann den Wert stark bewegen.
- Konstante absolute Spannweite und steigender Median senken die RPBD, ohne dass der Abstand kleiner wird (M10). Deshalb zeigt die Analystenansicht beide Größen.
- Gleiche RPBD heißt gleiche relative Spannweite, nicht gleiche Struktur (M11).
- Die RPBD misst keinen Gender Pay Gap, keine Diskriminierung und keine Rechtmäßigkeit. Sie ist keine gesetzlich geforderte Kennzahl.
- Etablierte Spreizungsmaße existieren (z. B. Shaw 2014, *Pay Dispersion*). Der Beitrag ist die zeitbezogene, datensparsame Nutzung als Governance-Instrument, keine neue Streuungskennzahl.

## 8. Darstellung in der Analystenoberfläche (AP02)

Die Oberfläche berechnet nichts selbst. Alle Werte stammen aus `analyze`, `fixedCohort`, `intervalDelta` und `analyzeAggregates` (ADR-0003).

| Größe | Darstellung | Rundung |
|---|---|---|
| RPBD, RPBD_Q | Prozent, 1 Nachkommastelle (35,3 %) | exakt aus dem Bruch, kaufmännisch (half away from zero) |
| ΔRPBD | Prozentpunkte mit Vorzeichen, 1 Nachkommastelle in Übersicht und Diagramm-Tooltip, 2 in der Ergebnistabelle; gerundet 0 ohne Vorzeichen | wie oben |
| Intervall-Δ je Jahr | Prozentpunkte, 2 Nachkommastellen | wie oben |
| Beträge | Euro mit 2 Nachkommastellen; der Median kann auf einen halben Cent fallen und wird auf Cent gerundet angezeigt | wie oben |
| Einstufung | Glyphe und Text (Divergenz, Konvergenz, stabil), nie Farbe allein | **aus exakten Werten**, nicht aus der Anzeige |

**Berechnungsgrundlage der Analyse (AP02.1, F-06):** Zeitreihe, Δ-Diagramm, Ergebnistabelle, Intervall-Δ und Textzusammenfassung entsprechen immer derselben Grundlage. Jedes Panel nennt sie.

| Auswahl | Werte | Intervall-Δ |
|---|---|---|
| dynamische Kohorte, Original-RPBD | `analyze` | `intervalDelta` (Differenz, je Jahr, Einstufung) |
| dynamische Kohorte, Quantilkontrolle | RPBD_Q und Δ RPBD_Q aus `analyze`, keine Einstufung; Original-RPBD als beschriftete Vergleichsspalte | nicht verfügbar (kein Intervall für den experimentellen Indikator) |
| feste Kohorte | `fixedCohort` (n fest, Median, Spannweite, RPBD, Δ, Einstufung, Anteil fest; kein Min/Max) | kumulative Veränderung der festen Kohorte mit `cumulativePerYear` und `cumulativeClassification` aus der Engine |
| Aggregatwerte | `analyzeAggregates` | nicht verfügbar |

Die feste Kohorte braucht mindestens zwei Jahre; bei einem Jahr stellt die Oberfläche mit Hinweis auf die dynamische Kohorte um. Medianwerte auf einem halben Cent werden mit drei Nachkommastellen angezeigt (z. B. 50.000,005 €).

Weil die Einstufung exakt erfolgt, kann ein angezeigtes Δ von „+1,0 Pp“ bei ε = 1 Pp als Divergenz gelten (z. B. exakt +1,004 Pp). Die Ergebnistabelle weist darauf hin. Für die Kommunikationsansicht gilt ab AP04 Policy P-12: Status ausschließlich aus dem veröffentlichten, gerundeten Wert.

- **Normiertes Band:** Je Gruppe und Jahr wird die Spanne von Minimum/Median bis Maximum/Median gezeigt, die Höhe entspricht der RPBD. Seit AP03 ist es in der Analystenansicht standardmäßig eingeschaltet und abschaltbar (N5.4 Nr. 3). Es erscheint nur dort, wo es methodisch verfügbar ist: bei Einzeldaten und dynamischer Kohorte. In geschützten Ausgaben erscheint es nie (Policy P-04).
- **Zeitreihen:** Fehlende Jahre bleiben Lücken; es wird nichts interpoliert und kein Wert durch 0 ersetzt. Die Überschrift der Analyse nennt immer das verwendete Intervall. Die Übersicht zeigt je Gruppe deren eigenes letztes Intervall und verdichtet Gruppen mit unterschiedlichen letzten Jahren nicht.
- **Aggregatmodus in der Oberfläche:** RPBD und Vorjahres-Δ je Gruppe. Feste Kohorte, Zusammensetzung, Quantilindikator und Intervall-Δ sind nicht verfügbar und in der Oberfläche gesperrt.
- **Demodaten (E-09):** Der Generator nutzt einen festen Seed (20261215) und vier Gruppen, 2022–2026, mit 12 bis 40 Beobachtungen je Gruppenjahr. Enthalten sind Zu- und Abgänge, ein Gruppenwechsel, ein Ausreißer (Softwareentwicklung 2025), eine Jahreslücke (Logistikplanung 2024), ein Strukturbruch (Kundenservice ab 2025) und unbekannte Zulagen (Logistikplanung 2023). Alle Werte sind synthetisch; nur Bezeichnungen werden übersetzt.

## 9. Simulation (RPBD-SIM-1, Spez. §6, Nachtrag N5)

Ein Szenario ist eine ausdrückliche Annahme über ein unverändertes Ist-Jahr. Es schreibt nie in die Ist-Daten. Alle Szenariobeobachtungen sind als hypothetisch gekennzeichnet; Neueinstellungen tragen die Kennung `hyp:H1`, `hyp:H2` usw.

**Rechenreihenfolge**

1. Baseline: alle Beobachtungen der gewählten Gruppen im Ist-Jahr, unverändert.
2. Je Gruppe höchstens eine Anpassung, nur auf das Grundgehalt:
   - prozentual: `base × (10 000 + bp) / 10 000` mit 1 bp = 0,01 %, je Person auf ganze Cent gerundet (halb weg von null)
   - absolut: `base + Betrag`, exakt in Cent

   Zulagen bleiben unverändert; unbekannte Zulagen bleiben unbekannt.
3. Hypothetische Neueinstellungen kommen danach hinzu und werden nicht angepasst.
4. Kennzahlen für Baseline und Szenario berechnet dieselbe Engine-Funktion wie in der Analyse (`computeYear`), mit gleicher Basis und gleicher TOTAL-Regel. Eine zweite Formel gibt es nicht.
5. Veränderungen (Szenario − Baseline) sind exakt. Die Richtung der RPBD-Veränderung folgt nur dem Vorzeichen; die zeitbezogenen Begriffe Konvergenz und Divergenz werden nicht verwendet.
6. FTE-Modellsumme: Summe der einbezogenen Beträge der gewählten Basis. Sie ist ein Modellbetrag und keine Payroll-Kostenrechnung (Teilzeit, unterjährige Beschäftigung und Arbeitgeberanteile fehlen). Bei TOTAL mit unbekannten Zulagen und der Regel „blockieren“ ist sie nicht verfügbar.

**Beispiele (Spez. §10.2, Tests S01–S03)**

| Fall | Szenario | Ergebnis |
|---|---|---|
| S01 | [50.000, 70.000] + 10 % | [55.000, 77.000]; RPBD bleibt 1/3; Modellsumme 120.000 → 132.000 € |
| S02 | [50.000, 70.000] + 5.000 € je Person | Median 65.000; RPBD 20.000/65.000 ≈ 30,77 % |
| S03 | [50.000, 70.000] + Neueinstellung 90.000 | n = 3; Median 70.000; RPBD 40.000/70.000 ≈ 57,14 %; Modellsumme 210.000 € |

**Rundungsgrenzen:** 3 % auf 33.333,33 € ergibt 34.333,3299 €, gerundet 34.333,33 €. 0,01 % auf 50,00 € ergibt 50,005 €, gerundet 50,01 €. Sehr kleine Beträge können durch die Rundung unverändert bleiben; sie zählen dann nicht als angepasst.

**Baseline-Bindung:** Jedes Szenario trägt eine SHA-256-Prüfsumme genau der Ist-Daten, auf denen es rechnet (N5.7). Ändern sich diese Daten, zeigt die Oberfläche keine Ergebnisse mehr, bis der Anwender das Szenario ausdrücklich neu bezieht oder löscht.

**Grenzen der Aussage:** Die Simulation beschreibt, wie sich die beobachtete Spreizung unter den Annahmen verändern würde. Eine niedrigere RPBD ist kein Nachweis von mehr Gehaltsgerechtigkeit. Es gibt keine Empfehlung oder Optimierung individueller Gehälter. Vertragliche und rechtliche Zulässigkeit werden nicht geprüft. Aus Aggregatdaten wird nichts simuliert.

## 10. Interpretation (RPBD-INSIGHT-RULES-2; Nachtrag N6, Korrekturen F-13/F-14 in Nachtrag N7)

Die Interpretation fügt keine Kennzahl hinzu. Sie liest die Ergebnisse der Analyse (Endjahre des gewählten Zeitraums, Kohorte, Entgeltbasis, ε) bzw. der Simulation (Ist-Jahr gegen Szenario) und ordnet sie in vier Teilen ein: Beobachtung, rechnerischer Zusammenhang, mögliche Erklärung, methodische Einschränkung.

- **Grundlage:** interpretiert wird stets die ursprüngliche RPBD; RPBD_Q dient nur als Kontrollgröße. Zeigen die Diagramme RPBD_Q, steht über der Interpretation ein eigener Hinweis „Abweichende Grundlage“ (Bedingung der Abnahme AP03.1 zu Entscheidung 3).
- **Rechnerische Zusammenhänge** sind exakte Folgerungen. Beispiel: Sinkt die RPBD, obwohl die Spannweite nicht kleiner wurde, muss der Median gestiegen sein. Die Zerlegung Δ = (R_B/M_A − R_A/M_A) + (R_B/M_B − R_B/M_A) ist exakt additiv.
- **Mögliche Erklärungen** (Zusammensetzung, Veränderungen an den Rändern der Verteilung, abweichende Kohorten) werden nur genannt, wenn eine Regel sie aus den Daten stützt, und sind als Hypothesen formuliert.
- **RPBD und RPBD_Q (F-13):** Eine unterschiedliche Entwicklung beider Größen wird zunächst nur als Beobachtung genannt (C-QDIFF), zusammen mit der Grenze, dass die Schwelle ½ eine Heuristik ist und keine Ursachenanalyse erlaubt (C-QLIM). Eine Veränderung an den Rändern wird nur dann als mögliche Erklärung genannt, wenn die exakte Zerlegung einen größeren Spannweiten- als Medianeffekt ausweist (C-QEDGE) – ohne Zuschreibung zu einzelnen Werten. Überwiegt der Medianeffekt (etwa bei unveränderter Spannweite), wird ausdrücklich gesagt, dass die Abweichung kein Hinweis auf Randwerte ist (C-QMED).
- **Stabil ist nicht proportional (F-14):** „Stabil“ heißt nur |Δ| ≤ ε. Proportionalität wird nur behauptet, wenn die RPBD exakt gleich bleibt (A-PROP); sonst werden Spannweite und Median mit ihren tatsächlichen Veränderungen genannt (A-STAB).
- **Zu- und Abgänge** sind Personen, die in den Daten einer Gruppe neu bzw. nicht mehr beobachtet werden. Sie sind nicht mit Ein- oder Austritten im Unternehmen gleichzusetzen (auch Gruppenwechsel oder fehlende Datensätze).
- **Einschränkungen** (kleine Gruppen, Ausschlüsse, Lücken, Strukturbrüche, Aggregatdaten, FTE-Modellbetrag) haben Vorrang vor weiteren Aussagen.
- **Keine Interpretation** ohne RPBD in beiden Zuständen (Gate) und keine Entwicklungsaussage bei einem einzelnen Jahr.
- **Schwellen dieser Version:** kleine Gruppe n < 10 (wie der Hinweis der Analyse); Gegenüberstellung RPBD/RPBD_Q, wenn die RPBD nicht stabil ist und RPBD_Q stabil ist, anders eingestuft ist oder |ΔRPBD_Q| < ½ · |ΔRPBD| (explorative, versionierte Heuristik, kein validierter Nachweis eines Rand- oder Ausreißereffekts).

Bedingungen, Texte in DE/EN und Prüfungen je Regel: `docs/INSIGHT_RULES.md` (erzeugt aus dem Regelwerk).

## 11. Geschützte Ausgaben (AP04, AP04.1; Nachträge N7 und N8, Policy v1.3)

Geschützte Ausgaben fügen keine Kennzahl hinzu. Sie zeigen einen Ausschnitt **einer** Freigabe (PrivacySafeResult, Filter PRIV-FILTER-2, Policy PRIV-POLICY-1.3). Grundlage sind dieselben exakten Ergebnisse wie in der Analystenansicht.

- **Rundung (P-12):** RPBD auf ganze Prozent, Δ auf ganze Prozentpunkte, jeweils kaufmännisch (halbe Werte von null weg). Δ wird aus den **ungerundeten** Niveaus berechnet und erst dann gerundet. Es kann deshalb von der Differenz der gerundeten Niveaus abweichen (30,4 % → 31,6 % ergibt 1 Pp, obwohl die gezeigten Niveaus 30 % und 32 % lauten). Ein Δ wird nie aus zwei gezeigten Niveaus gebildet.
- **Einstufung im Kommunikationsmodus:** ausschließlich aus dem gerundeten Δ und einer ganzzahligen Toleranz ε (Standard: Analyse-ε, auf ganze Pp aufgerundet). Gerundetes Δ = 0 heißt „unterhalb der Auflösung“, nicht „stabil“ und nicht „0“. Einstufungen können deshalb von der Analystenansicht abweichen; jede geschützte Ausgabe sagt das (E-17).
- **Mindestgröße und Zusammensetzung (P-01 bis P-03, P-06, P-07):** Niveaus erst ab k = 10 Personen (k nur nach oben einstellbar). Δ nicht bei abhängigen Werten, bei 1–2 Zu- oder Abgängen in der dynamischen Sicht, über Strukturbrüche und im Aggregatmodus ohne Bestätigung.
- **Rekonstruktionsschutz (P-10, N2.5):** Je Gruppe und Kohortensicht bilden Wurzel, Jahre und Szenarien einen Graphen; Niveaus und Δ sind seine Kanten. Ein geschütztes Paar darf über veröffentlichte Kanten nicht verbunden sein, auch nicht über frühere Freigaben (Freigabeprotokoll). Ergänzend unterdrückt wird in fester Reihenfolge (Policy P-20). Bei einer Lücke ergibt das genau P-10: älteres Segment ohne Niveaus, jüngstes sichtbar.
- **Feste Kohorte:** eine Kohortensicht je Gruppe (P-11); mit der ersten Freigabe festgelegt.
- **Wertebereich (AP04.1, P-23):** Gerundet wird exakt; veröffentlicht werden nur Werte bis 9.007.199.254.740.991 % bzw. Pp (als Zahl exakt). Größere Werte werden nicht begrenzt, sondern mit `VALUE_RANGE` zurückgehalten.
- **Projektstände (AP04.1, P-14):** Macht ein früherer Stand einen geschützten Wert ableitbar, wird für die ganze Gruppe nichts Neues freigegeben, auch keine Szenarien.
- **Szenarien:** nur Prozentregeln ohne Neueinstellungen (E-N7-2). Gezeigt werden das gerundete Szenario-Δ zum Ist-Jahr mit Richtung (niedriger, höher, unterhalb der Auflösung) und, wenn freigegeben, das gerundete Szenario-Niveau – ausdrücklich hypothetisch.
- **Nicht in geschützten Ausgaben:** Beträge, Spannweiten, Mediane, normiertes Band, n, Zu- und Abgänge, Gründe einer Unterdrückung, RPBD_Q, Beschreibungen und Zuordnungsgrundlagen der Gruppen; Bezeichnungen nur nach Bestätigung, sonst neutrale Codes.
- **Interpretation:** eigenes Regelwerk RPBD-INSIGHT-PROTECTED-1 (`docs/PROTECTED_RULES.md`) mit vier Teilen, nur aus veröffentlichten Werten; keine Auswahl unter möglichen Erklärungen.
- **KI-Prompt (Stufe 1):** verbindlicher Kern (Spez. §8.2), versionierte Ergänzung RPBD-PROMPT-1, Datenblock nur mit Codes und veröffentlichten Werten. Lokal erzeugt, vollständig angezeigt, nur auf ausdrückliche Aktion kopiert; keine Übertragung durch die App.

Grenzen: Die Policy ist ein Produktmechanismus, keine Anonymitätsgarantie und keine Rollen- oder Zugriffsgrenze. Freigaben außerhalb des Projektprotokolls, externe Daten und bereits weitergegebene Berichte sind nicht erfasst (Nachtrag N7.5).

## 12. Reason codes

Die vollständige Liste steht in `src/i18n/codes.<sprache>.json` für alle sieben Sprachen; ein Test prüft Vollständigkeit und Platzhalter.
