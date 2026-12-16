# RPBD INSIGHT – Geschützte Interpretation RPBD-INSIGHT-PROTECTED-1

> Erzeugt mit `tsx tools/gen-docs.ts` aus `src/protected/insight.ts`, den Sprachkatalogen und dieser Vorlage. Nicht von Hand ändern; `tests/unit/docs.test.ts` prüft den Gleichstand.

## 1. Grundsätze (Nachträge N7 und N8, Policy v1.3)

- **Einzige Quelle ist das PrivacySafeResult** (Schicht `src/protected/`, Architekturtest): veröffentlichte gerundete Niveaus und Δ, Einstufung bzw. Richtung aus dem gerundeten Wert, Kohortensicht, Strukturbruchjahre, Freigabestatus. Die Interpretation der Analystensicht (`docs/INSIGHT_RULES.md`) wird nicht wiederverwendet.
- **Keine Rekonstruktion.** Δ-Aussagen nur aus veröffentlichtem Δ; kein Δ aus Niveaus; keine Aussage unterhalb der Auflösung.
- **Keine indirekte Offenlegung.** Bedingungen hängen nie von Gründen einer Unterdrückung, Gruppengrößen, Zu- und Abgängen, Spannweite, Median oder RPBD_Q ab. Diese Größen sind im Ergebnisobjekt nicht enthalten. Werte, die aus verschiedenen Gründen nicht freigegeben sind, ergeben dieselben Aussagen (Test).
- **Vier Teile** bleiben erhalten: Beobachtung, rechnerischer Zusammenhang, mögliche Erklärung, methodische Einschränkung; Reihenfolge je Gruppe in dieser Folge.
- **Im Zweifel keine Aussage.** Erklärungen werden nicht ausgewählt, sondern vollständig als Hypothesen genannt.
- **Prompt.** Der KI-Prompt (RPBD-PROMPT-1) enthält dieselben veröffentlichten Werte, aber keine Aussagen dieses Regelwerks; die KI soll Beobachtungen, rechnerische Zusammenhänge, Hypothesen, Prüfmöglichkeiten, Grenzen und nächste Schritte selbst trennen.

## 2. Regeln

| Regel | Teil | Bedingung |
|---|---|---|
| P-LEVEL | Beobachtung | Ein Jahr gewählt und dessen Niveau freigegeben; oder Zeitraum gewählt, nur das Niveau des Endjahres freigegeben. |
| P-LEVELS | Beobachtung | Zeitraum gewählt; Niveaus beider Endjahre freigegeben. |
| P-DELTA | Beobachtung | Δ zwischen den Endjahren freigegeben. Gerundetes Δ = 0 → Variante „unterhalb der Auflösung“; sonst Δ mit Einstufung aus dem gerundeten Wert und der ganzzahligen Toleranz ε (P-12). |
| P-REL-DOWN | Rechnerischer Zusammenhang | Einstufung Konvergenz. |
| P-REL-UP | Rechnerischer Zusammenhang | Einstufung Divergenz. |
| P-REL-STABLE | Rechnerischer Zusammenhang | Einstufung stabil. |
| P-REL-BELOW | Rechnerischer Zusammenhang | Gerundetes Δ = 0. |
| P-EXP-DYN | Mögliche Erklärung | Konvergenz oder Divergenz; Einzeldaten; dynamische Kohorte. |
| P-EXP-FIXED | Mögliche Erklärung | Konvergenz oder Divergenz; feste Kohorte. |
| P-EXP-AGG | Mögliche Erklärung | Konvergenz oder Divergenz; Aggregatmodus (nur mit Bestätigung freigegeben, P-07). |
| P-NA-LEVEL | Methodische Einschränkung | Ein Jahr gewählt; Niveau nicht freigegeben. |
| P-NA-DELTA | Methodische Einschränkung | Zeitraum gewählt; Δ zwischen den Endjahren nicht freigegeben (unabhängig davon, ob beide Niveaus freigegeben sind). |
| P-LIM-BREAK | Methodische Einschränkung | Strukturbruchjahre b mit from < b ≤ to. |
| P-LIM-WITHHELD | Methodische Einschränkung | Im gewählten Zeitraum ist mindestens ein Niveau oder ein benachbartes Δ nicht freigegeben. |
| P-LIM-FIXED | Methodische Einschränkung | Kohortensicht fest. |
| P-LIM-AGG | Methodische Einschränkung | Aggregatmodus. |
| P-SCEN | Beobachtung | Szenario ausgewählt; Δ zum Ist-Jahr freigegeben. Gerundetes Δ = 0 → Variante „unterhalb der Auflösung“; sonst Richtung niedriger/höher. |
| P-SCEN-NA | Methodische Einschränkung | Szenario ausgewählt; Δ zum Ist-Jahr nicht freigegeben. |

### P-LEVEL

- **Begründung:** Nur veröffentlichte, gerundete Niveaus werden genannt.
- **DE** `pinsight.P-LEVEL`: RPBD {year}: {rpbd} (gerundet).
- **EN** `pinsight.P-LEVEL`: RPBD {year}: {rpbd} (rounded).

### P-LEVELS

- **Begründung:** Beide Niveaus stehen nebeneinander; ein Δ wird daraus nicht gebildet (siehe P-DELTA, P-NA-DELTA).
- **DE** `pinsight.P-LEVELS`: RPBD {from}: {a}; {to}: {b} (gerundet).
- **EN** `pinsight.P-LEVELS`: RPBD {from}: {a}; {to}: {b} (rounded).

### P-DELTA

- **Begründung:** Δ-Aussagen ausschließlich aus dem veröffentlichten Δ. Ein Δ wird nie aus zwei Niveaus berechnet, auch wenn beide freigegeben sind (E-17).
- **DE** `pinsight.P-DELTA`: Veränderung {from}–{to}: {delta}. Bei einer Toleranz von ±{eps} ist das als {status} eingestuft.
- **EN** `pinsight.P-DELTA`: Change {from}–{to}: {delta}. With a tolerance of ±{eps}, this is classified as {status}.
- **DE** `pinsight.P-DELTA-BELOW`: Die Veränderung {from}–{to} liegt unterhalb der Auflösung von 1 Pp.
- **EN** `pinsight.P-DELTA-BELOW`: The change {from}–{to} is below the resolution of 1 pp.

### P-REL-DOWN

- **Begründung:** Exakte Folgerung aus RPBD = Spannweite/Median ohne Beträge; was sich verändert hat, bleibt offen.
- **DE** `pinsight.P-REL-DOWN`: Rechnerisch heißt eine sinkende RPBD: Die Spannweite ist im Verhältnis zum Median kleiner geworden. Ob sich die Spannweite in Euro oder der Median verändert hat, lässt sich aus den freigegebenen Werten nicht ablesen.
- **EN** `pinsight.P-REL-DOWN`: Arithmetically, a falling RPBD means: the range has become smaller relative to the median. Whether the range in euros or the median has changed cannot be read from the released values.

### P-REL-UP

- **Begründung:** Spiegelbild von P-REL-DOWN.
- **DE** `pinsight.P-REL-UP`: Rechnerisch heißt eine steigende RPBD: Die Spannweite ist im Verhältnis zum Median größer geworden. Ob sich die Spannweite in Euro oder der Median verändert hat, lässt sich aus den freigegebenen Werten nicht ablesen.
- **EN** `pinsight.P-REL-UP`: Arithmetically, a rising RPBD means: the range has become larger relative to the median. Whether the range in euros or the median has changed cannot be read from the released values.

### P-REL-STABLE

- **Begründung:** Wie A-STAB in der Analystensicht (F-14): „stabil“ heißt nur |Δ| ≤ ε, keine Proportionalität.
- **DE** `pinsight.P-REL-STABLE`: „Stabil“ heißt nur, dass die gerundete Veränderung höchstens ±{eps} beträgt. Spannweite und Median können sich dennoch verändert haben.
- **EN** `pinsight.P-REL-STABLE`: “Stable” only means that the rounded change is at most ±{eps}. Range and median may nevertheless have changed.

### P-REL-BELOW

- **Begründung:** Unterhalb der Auflösung wird keine Richtung behauptet und nicht „keine Veränderung“ gesagt (P-12).
- **DE** `pinsight.P-REL-BELOW`: Ob und in welche Richtung sich die RPBD verändert hat, lässt sich bei dieser Auflösung nicht sagen; die Veränderung wird nicht als null gelesen.
- **EN** `pinsight.P-REL-BELOW`: Whether and in which direction the RPBD has changed cannot be said at this resolution; the change is not read as zero.

### P-EXP-DYN

- **Begründung:** Nennt alle drei möglichen Erklärungen ohne Auswahl. Eine Auswahl würde Informationen über Spannweite, Median oder Zusammensetzung voraussetzen, die nicht freigegeben sind.
- **DE** `pinsight.P-EXP-DYN`: Mögliche Erklärungen sind Veränderungen an den Rändern der Verteilung, eine Verschiebung des Medians oder eine veränderte Zusammensetzung der Gruppe. Welche zutrifft, lässt sich aus den freigegebenen Werten nicht bestimmen.
- **EN** `pinsight.P-EXP-DYN`: Possible explanations are changes at the edges of the distribution, a shift of the median or a changed composition of the group. Which applies cannot be determined from the released values.

### P-EXP-FIXED

- **Begründung:** Zusammensetzung scheidet in der festen Kohorte aus; Ränder und Median bleiben als Hypothesen.
- **DE** `pinsight.P-EXP-FIXED`: Die feste Kohorte {period} umfasst in allen Jahren dieselben Personen; eine veränderte Zusammensetzung scheidet als Erklärung aus. Möglich sind Veränderungen an den Rändern der Verteilung oder eine Verschiebung des Medians; welche zutrifft, lässt sich aus den freigegebenen Werten nicht bestimmen.
- **EN** `pinsight.P-EXP-FIXED`: The fixed cohort {period} comprises the same people in every year; a changed composition is ruled out as an explanation. Possible are changes at the edges of the distribution or a shift of the median; which applies cannot be determined from the released values.

### P-EXP-AGG

- **Begründung:** Ohne Einzeldaten keine Prüfung der Zusammensetzung.
- **DE** `pinsight.P-EXP-AGG`: Mögliche Erklärungen sind Veränderungen an den Rändern der Verteilung oder eine Verschiebung des Medians. Bei aggregierten Eingaben lassen sich Zusammensetzung und Vergleichbarkeit nicht prüfen.
- **EN** `pinsight.P-EXP-AGG`: Possible explanations are changes at the edges of the distribution or a shift of the median. With aggregated input, composition and comparability cannot be checked.

### P-NA-LEVEL

- **Begründung:** Kein Grund (Größe, Zusammensetzung, Bruch, Berechenbarkeit) wird genannt; sonst würde die Begründung selbst Informationen preisgeben (E-N7-10).
- **DE** `pinsight.P-NA-LEVEL`: Für {year} ist keine RPBD freigegeben.
- **EN** `pinsight.P-NA-LEVEL`: No RPBD is released for {year}.

### P-NA-DELTA

- **Begründung:** Kein Ersatz-Δ aus Niveaus, kein Grund.
- **DE** `pinsight.P-NA-DELTA`: Für {from}–{to} ist keine Veränderung freigegeben.
- **EN** `pinsight.P-NA-DELTA`: No change is released for {from}–{to}.

### P-LIM-BREAK

- **Begründung:** Strukturbrüche sind Teil der Freigabe (Gruppendefinition, keine Personendaten).
- **DE** `pinsight.P-LIM-BREAK`: Strukturbruch gekennzeichnet ({years}): Vergleiche über den Bruch werden nicht freigegeben.
- **EN** `pinsight.P-LIM-BREAK`: Structural break flagged ({years}): comparisons across the break are not released.

### P-LIM-WITHHELD

- **Begründung:** Verhindert, dass Lücken in Tabellen oder Diagrammen als 0 oder als „keine Veränderung“ gelesen werden.
- **DE** `pinsight.P-LIM-WITHHELD`: Einige Werte dieser Gruppe im Zeitraum sind nicht freigegeben; sie werden weder als 0 noch als „keine Veränderung“ gelesen.
- **EN** `pinsight.P-LIM-WITHHELD`: Some values of this group in the period are not released; they are read neither as 0 nor as “no change”.

### P-LIM-FIXED

- **Begründung:** Die feste Kohorte beschreibt nicht die ganze Gruppe.
- **DE** `pinsight.P-LIM-FIXED`: Die feste Kohorte {period} beschreibt nur die in allen Jahren in den Daten der Gruppe beobachteten Personen, nicht die ganze Gruppe.
- **EN** `pinsight.P-LIM-FIXED`: The fixed cohort {period} describes only the people observed in the group’s data in every year, not the whole group.

### P-LIM-AGG

- **Begründung:** Grenze der Eingabeart.
- **DE** `pinsight.P-LIM-AGG`: Aggregierte Eingabe: Die Werte beruhen auf eingegebenen Kennzahlen; Zusammensetzung und Kohorten lassen sich nicht prüfen.
- **EN** `pinsight.P-LIM-AGG`: Aggregated input: the values are based on entered indicators; composition and cohorts cannot be checked.

### P-SCEN

- **Begründung:** Nur Prozentregeln ohne Neueinstellungen (E-N7-2); Szenario-Niveau nur, wenn freigegeben. Szenarien erhalten eine Richtung, keine Einstufung.
- **DE** `pinsight.P-SCEN`: Szenario {id} (hypothetisch), {group}: Prozentregel {bp} auf das Grundgehalt, Ist-Jahr {year}. RPBD im Szenario {level}; Veränderung {delta} ({dir}).
- **EN** `pinsight.P-SCEN`: Scenario {id} (hypothetical), {group}: percentage rule {bp} on base pay, actual year {year}. RPBD in the scenario {level}; change {delta} ({dir}).
- **DE** `pinsight.P-SCEN-BELOW`: Szenario {id} (hypothetisch), {group}: Prozentregel {bp} auf das Grundgehalt, Ist-Jahr {year}. RPBD im Szenario {level}; Veränderung unterhalb der Auflösung.
- **EN** `pinsight.P-SCEN-BELOW`: Scenario {id} (hypothetical), {group}: percentage rule {bp} on base pay, actual year {year}. RPBD in the scenario {level}; change below resolution.

### P-SCEN-NA

- **Begründung:** Wie P-NA-DELTA.
- **DE** `pinsight.P-SCEN-NA`: Szenario {id}, {group}: nicht freigegeben.
- **EN** `pinsight.P-SCEN-NA`: Scenario {id}, {group}: not released.

## 3. Unbedingte Hinweise (fester Wortlaut, feste Reihenfolge; Policy P-21)

Jede geschützte Ausgabe trägt diese Hinweise unabhängig von Daten und Einstufungen; bei ausgewählten Szenarien zusätzlich `protected.note.scenarios`.

- **DE** `protected.note.rounding`: Alle Werte sind gerundet: RPBD auf 1 %, Veränderungen auf 1 Pp. Einstufungen beruhen ausschließlich auf den gerundeten Werten und können deshalb von der vertraulichen Analystenansicht abweichen.
- **EN** `protected.note.rounding`: All values are rounded: RPBD to 1%, changes to 1 pp. Classifications are based solely on the rounded values and may therefore differ from the confidential analyst view.
- **DE** `protected.note.deltaUnrounded`: Veränderungen werden aus ungerundeten Werten berechnet und können deshalb von der Differenz der gerundeten Werte abweichen.
- **EN** `protected.note.deltaUnrounded`: Changes are calculated from unrounded values and may therefore differ from the difference of the rounded values.
- **DE** `protected.note.withheld`: „Nicht freigegeben“ bedeutet: Der Wert wird zum Schutz einzelner Personen nicht gezeigt oder liegt nicht vor. Nicht freigegebene Werte sind weder 0 noch „keine Veränderung“.
- **EN** `protected.note.withheld`: “Not released” means: the value is not shown in order to protect individuals, or it is not available. Values that are not released are neither 0 nor “no change”.
- **DE** `protected.note.fair`: Eine niedrigere RPBD bedeutet nicht mehr Gehaltsgerechtigkeit, eine höhere nicht weniger. Die Kennzahl misst weder Fairness noch Diskriminierung oder Rechtmäßigkeit; eine rechtliche Bewertung findet nicht statt.
- **EN** `protected.note.fair`: A lower RPBD does not mean more pay equity, and a higher one does not mean less. The indicator measures neither fairness nor discrimination nor lawfulness; no legal assessment is made.
- **DE** `protected.note.hypotheses`: Mögliche Erklärungen sind Hypothesen, die mit Wissen über die Organisation zu prüfen sind – keine nachgewiesenen Ursachen.
- **EN** `protected.note.hypotheses`: Possible explanations are hypotheses to be checked with knowledge of the organisation – not proven causes.
- **DE** `protected.note.noAnonymity`: Der Schutz ist eine Produktregel, keine Anonymitätsgarantie: Frühere Freigaben außerhalb dieses Projekts, externe Daten und bereits weitergegebene Berichte können Rückschlüsse ermöglichen.
- **EN** `protected.note.noAnonymity`: The protection is a product rule, not a guarantee of anonymity: earlier releases outside this project, external data and reports already shared can allow inferences.
- **DE** `protected.note.sharing`: Die Weitergabe verantwortet die dafür zuständige Person. Weitergegeben werden sollte nur diese Ausgabe, nie die geöffnete App mit Rohdaten.
- **EN** `protected.note.sharing`: Sharing is the responsibility of the person in charge. Only this output should be shared, never the open app with raw data.
- **DE** `protected.note.scenarios`: Szenarien sind hypothetisch und keine Ist-Ergebnisse.
- **EN** `protected.note.scenarios`: Scenarios are hypothetical and not actual results.

## 4. Prüfung

- `tests/protected/protected.test.ts`: Regeln und Teile, Einstufung nur aus gerundeten Werten, Testpaar E-17 (byteidentische Hinweise), indirekte Offenlegung (verschiedene Unterdrückungsgründe → identische Aussagen), keine versteckten Daten in Bericht, HTML, CSV, XLSX und Prompt.
- `tests/protected/outputs.test.ts`: Szenarien, feste Kohorte, Aggregatmodus, einzelnes Jahr, Auswahlbegrenzung.
- `tests/unit/docs.test.ts`: jede Regel ist dokumentiert, jeder Textschlüssel existiert in sieben Sprachen.
- `e2e/ap04.spec.ts`: Kommunikationsansicht und Berichte in sieben Sprachen.
