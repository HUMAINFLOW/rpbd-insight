# RPBD INSIGHT – Interpretationsregeln RPBD-INSIGHT-RULES-1

> Erzeugt mit `tsx tools/gen-docs.ts` aus `src/insight/rules.ts`, den Sprachkatalogen und dieser Vorlage. Nicht von Hand ändern; `tests/unit/docs.test.ts` prüft den Gleichstand.

## 1. Grundsätze

- **Lokal und deterministisch.** Reine Funktion `interpret(input)` in `src/insight/` (Schicht hängt nur von `math` ab): keine Uhr, kein Zufall, keine Netzwerk- oder KI-Anbindung. Gleiche Eingaben ergeben gleiche Aussagen in gleicher Reihenfolge.
- **Faktenmodell.** Jede Kennzahl ist `ok` (Wert), `na` (nicht verfügbar, mit Begründungscodes) oder `suppressed` (durch die Privacy-Schicht unterdrückt). Eine Regel deklariert die Fakten, die sie liest (`requires`), und feuert nur, wenn alle `ok` sind; unterdrückte Fakten können deshalb weder direkt noch über eine Regel in einen Text gelangen.
- **Gate.** Fehlt die RPBD in A oder B, wird die Gruppe nicht interpretiert; ausgegeben wird nur „keine Interpretation“ mit den Codes der nicht verfügbaren Fakten (unterdrückte Fakten werden nicht als Beleg genannt). Bei einem einzelnen Jahr werden nur Niveau- und Datenqualitätsaussagen erzeugt (L-LEVEL, L-SMALLN, L-EXCL).
- **Vier Teile.** Jede Aussage gehört genau einem Teil an: Beobachtung, rechnerischer Zusammenhang, mögliche Erklärung, methodische Einschränkung. Reihenfolge je Gruppe: Teile in dieser Folge, innerhalb eines Teils Regelreihenfolge.
- **Rückführbarkeit.** Jede Aussage trägt ihre Belege (Fakten und Seite A/B/Kontext) und einen Verweis auf das passende Guide-Thema. Zahlen werden exakt (rational) berechnet und erst in der Oberfläche sprachgerecht formatiert.
- **Grenzen der Aussagen.** Keine unbelegten Kausalaussagen (Erklärungen sind ausdrücklich „mögliche“), keine Rechts- oder Konformitätsbewertung, keine individuellen Gehaltsempfehlungen, keine Gleichsetzung sinkender RPBD mit mehr Gerechtigkeit (G-FAIR steht bei jeder Interpretation).
- **Kommunikationsansicht (AP04, vorbereitet).** `interpret` lehnt Eingaben der Sicht `communication` ab, sobald absolute Beträge (Median, Spannweite, Modellbeträge) enthalten sind (`InsightPolicyError`, Policy P-04). Die spätere Ansicht kann nur auf freigegebenen, relativen Kennzahlen aufsetzen.
- **Versionierung.** Jede Änderung einer Bedingung, einer Schwelle, der Reihenfolge oder der Bedeutung eines Textes erhöht die Version (RPBD-INSIGHT-RULES-1). Schwellen dieser Version: kleine Gruppe n < 10; Quantilkontrolle |ΔQ| < 1/2 · |Δ|; Stabilitätstoleranz ε aus den Analyseeinstellungen.

## 2. Regeln

Δ = RPBD_B − RPBD_A (Analyse: A = Anfangsjahr, B = Endjahr; Simulation: A = Ist-Jahr, B = Szenario). R = Spannweite, M = Median, Q = RPBD_Q, class(·, ε) = Einstufung wie in der Analyse.

| Regel | Teil | Ebene | Bereich | Liest (requires) | Belege zusätzlich | Guide |
|---|---|---|---|---|---|---|
| C-DIR | Beobachtung | Zusammenfassung | beide | a.rpbd, b.rpbd | – | classification |
| C-REL-DOWN | Rechnerischer Zusammenhang | Zusammenfassung | Analyse | a.rpbd, b.rpbd, a.range, b.range, a.median, b.median | – | spread |
| C-REL-UP | Rechnerischer Zusammenhang | Zusammenfassung | Analyse | a.rpbd, b.rpbd, a.range, b.range, a.median, b.median | – | spread |
| C-DECOMP | Rechnerischer Zusammenhang | Vertiefung | beide | a.rpbd, b.rpbd, a.range, b.range, a.median, b.median | – | rpbd |
| C-QCTRL | Mögliche Erklärung | Zusammenfassung | beide | a.rpbd, b.rpbd, a.quantile, b.quantile | – | rpbdQ |
| C-QEXP | Methodische Einschränkung | Vertiefung | beide | a.quantile, b.quantile | – | rpbdQ |
| C-SMALLN | Methodische Einschränkung | Zusammenfassung | beide | a.n, b.n | – | median |
| C-EXCL | Methodische Einschränkung | Zusammenfassung | beide | a.excluded, b.excluded | – | basis |
| A-PROP | Rechnerischer Zusammenhang | Vertiefung | Analyse | a.rpbd, b.rpbd, a.range, b.range, a.median, b.median | – | tolerance |
| A-COMP | Mögliche Erklärung | Zusammenfassung | Analyse | a.rpbd, b.rpbd, context.joined, context.left | – | cohorts |
| A-COHORT-DIFF | Mögliche Erklärung | Zusammenfassung | Analyse | a.rpbd, b.rpbd, context.otherCohortDelta | – | cohorts |
| A-COHORT-SAME | Rechnerischer Zusammenhang | Vertiefung | Analyse | a.rpbd, b.rpbd, context.otherCohortDelta | – | cohorts |
| A-FIXCOV | Methodische Einschränkung | Zusammenfassung | Analyse | context.fixedMembers | context.fixedLowCoverage | cohorts |
| A-MIXED | Beobachtung | Vertiefung | Analyse | a.rpbd, b.rpbd | context.yearSteps | classification |
| A-BREAK | Methodische Einschränkung | Zusammenfassung | Analyse | – | context.breaks | breaks |
| A-GAP | Methodische Einschränkung | Zusammenfassung | Analyse | – | context.missingYears | classification |
| A-AGG | Methodische Einschränkung | Zusammenfassung | Analyse | – | context.cohort | rpbd |
| S-PCT | Rechnerischer Zusammenhang | Zusammenfassung | Simulation | a.rpbd, b.rpbd | context.rule, context.hires | simRules |
| S-ABS | Rechnerischer Zusammenhang | Zusammenfassung | Simulation | a.rpbd, b.rpbd, a.range, b.range, a.median, b.median | context.rule, context.hires | simRules |
| S-HIRE-OUT | Rechnerischer Zusammenhang | Zusammenfassung | Simulation | a.range, b.range, context.hiresBelow, context.hiresAbove | – | simHires |
| S-HIRE-IN | Rechnerischer Zusammenhang | Zusammenfassung | Simulation | a.median, b.median, context.hiresBelow, context.hiresAbove | context.hires | simHires |
| S-SUM | Beobachtung | Zusammenfassung | Simulation | context.sumA, context.sumB | – | fteModel |
| S-FTE | Methodische Einschränkung | Zusammenfassung | Simulation | context.sumA, context.sumB | – | fteModel |

### C-DIR

- **Bedingung:** immer, sobald das Gate passiert ist. Analyse: Einstufung class(Δ, ε); Simulation: Richtung sign(Δ).
- **Begründung:** Die Beobachtung steht am Anfang und nennt beide Werte, die Differenz und die Einstufungsregel – sonst nichts.
- **DE** `insight.C-DIR.analysis`: Die RPBD lag {from} bei {rpbdA} und {to} bei {rpbdB}, eine Veränderung um {delta}. Bei einer Toleranz von ±{eps} ist das als {cls} eingestuft.
- **EN** `insight.C-DIR.analysis`: The RPBD was {rpbdA} in {from} and {rpbdB} in {to}, a change of {delta}. With a tolerance of ±{eps} this is classified as {cls}.
- **DE** `insight.C-DIR.scenario`: Im Szenario läge die RPBD bei {rpbdB} statt {rpbdA} im Ist-Jahr {year}: {delta}, {dir}.
- **EN** `insight.C-DIR.scenario`: In the scenario the RPBD would be {rpbdB} instead of {rpbdA} in actual year {year}: {delta}, {dir}.

### C-REL-DOWN

- **Bedingung:** Analyse; Δ < 0 und R_B ≥ R_A.
- **Begründung:** Aus R_B/M_B < R_A/M_A und R_B ≥ R_A folgt zwingend M_B > M_A: sinkende relative Spreizung bei nicht kleinerer absoluter Spreizung (Paper, Abschnitt Grenzen).
- **DE** `insight.C-REL-DOWN`: Die relative Spreizung ist gesunken, obwohl die Spannweite nicht kleiner wurde ({rangeA} → {rangeB}). Rechnerisch ist das nur möglich, weil der Median stärker stieg ({medianA} → {medianB}). Die absoluten Abstände sind nicht geschrumpft.
- **EN** `insight.C-REL-DOWN`: Relative spread fell although the range did not shrink ({rangeA} → {rangeB}). Arithmetically this is only possible because the median rose more strongly ({medianA} → {medianB}). The absolute gaps did not narrow.

### C-REL-UP

- **Bedingung:** Analyse; Δ > 0 und R_B ≤ R_A.
- **Begründung:** Spiegelbild: aus R_B ≤ R_A und steigender RPBD folgt M_B < M_A.
- **DE** `insight.C-REL-UP`: Die relative Spreizung ist gestiegen, obwohl die Spannweite nicht größer wurde ({rangeA} → {rangeB}). Rechnerisch ist das nur möglich, weil der Median sank ({medianA} → {medianB}).
- **EN** `insight.C-REL-UP`: Relative spread rose although the range did not widen ({rangeA} → {rangeB}). Arithmetically this is only possible because the median fell ({medianA} → {medianB}).

### C-DECOMP

- **Bedingung:** Δ ≠ 0 und M_A > 0. cf = R_B / M_A; Spannweiteneffekt = cf − RPBD_A; Medianeffekt = RPBD_B − cf.
- **Begründung:** Exakte additive Zerlegung (Summe = Δ, rationale Arithmetik); sie zeigt, welcher Teil der Veränderung aus Spannweite bzw. Median stammt.
- **DE** `insight.C-DECOMP`: Zerlegung der Veränderung: Spannweiteneffekt {rangeEffect}, Medianeffekt {medianEffect}. Der Spannweiteneffekt ist die Veränderung bei altem Median: Spannweite {rangeB} geteilt durch Median {medianA} ergäbe {cf}. Beide Effekte ergeben zusammen genau die Veränderung der RPBD.
- **EN** `insight.C-DECOMP`: Decomposition of the change: range effect {rangeEffect}, median effect {medianEffect}. The range effect is the change at the old median: range {rangeB} divided by median {medianA} would give {cf}. Together both effects add up exactly to the change in RPBD.

### C-QCTRL

- **Bedingung:** class(Δ) ≠ STABLE und (class(ΔQ) = STABLE oder class(ΔQ) ≠ class(Δ) oder |ΔQ| < 1/2 · |Δ|).
- **Begründung:** Bewegt sich die robuste Größe deutlich schwächer oder anders, tragen vermutlich Randwerte die Veränderung. Formuliert als mögliche Erklärung, ohne Ursache.
- **DE** `insight.C-QCTRL`: Die robuste Kontrollgröße RPBD_Q veränderte sich schwächer oder in andere Richtung ({qA} → {qB}, {qDelta}) als die RPBD ({delta}). Das deutet darauf hin, dass vor allem einzelne Werte an den Rändern die Veränderung tragen. Warum diese Werte sich verändert haben, lässt sich daraus nicht ablesen.
- **EN** `insight.C-QCTRL`: The robust control measure RPBD_Q changed less or in another direction ({qA} → {qB}, {qDelta}) than the RPBD ({delta}). This suggests that the change is driven mainly by single values at the edges. Why those values changed cannot be read from this.

### C-QEXP

- **Bedingung:** Q_A und Q_B verfügbar.
- **Begründung:** Wer RPBD_Q liest, erfährt, dass es experimentell ist und ab welchem n es berechnet wird.
- **DE** `insight.C-QEXP`: RPBD_Q ist experimentell: Abstand zwischen 10. und 90. Perzentil, geteilt durch den Median; erst ab n ≥ {minN} berechnet.
- **EN** `insight.C-QEXP`: RPBD_Q is experimental: the gap between the 10th and 90th percentile divided by the median; calculated only from n ≥ {minN}.

### C-SMALLN

- **Bedingung:** min(n_A, n_B) < 10.
- **Begründung:** Einzelne Personen bestimmen Minimum, Maximum und Median kleiner Gruppen; entspricht dem Hinweis „unter 10 Beobachtungen“ der Analyse.
- **DE** `insight.C-SMALLN`: Kleine Gruppe (kleinstes n = {n}, weniger als {minN}): Einzelne Personen können Spannweite und Median stark verschieben. Veränderungen sind entsprechend vorsichtig zu lesen.
- **EN** `insight.C-SMALLN`: Small group (smallest n = {n}, fewer than {minN}): single people can shift the range and the median considerably. Read changes with corresponding caution.

### C-EXCL

- **Bedingung:** ausgeschlossen_A + ausgeschlossen_B > 0.
- **Begründung:** Ausgeschlossene Zeilen verändern die Grundlage; die Zahl wird genannt.
- **DE** `insight.C-EXCL.analysis`: Ausgeschlossene Beobachtungen: {exA} im Jahr {from} und {exB} im Jahr {to}, etwa wegen fehlender Vergütungsbestandteile. Die Kennzahlen beruhen nur auf den übrigen.
- **EN** `insight.C-EXCL.analysis`: Excluded observations: {exA} in {from} and {exB} in {to}, for example because pay components are missing. The measures are based only on the rest.
- **DE** `insight.C-EXCL.scenario`: Ausgeschlossene Beobachtungen: {exA} im Ist und {exB} im Szenario, etwa wegen unbekannter Zulagen bei Gesamtvergütung. Die Kennzahlen beruhen nur auf den übrigen.
- **EN** `insight.C-EXCL.scenario`: Excluded observations: {exA} in the actual year and {exB} in the scenario, for example because allowances are unknown under total pay. The measures are based only on the rest.

### A-PROP

- **Bedingung:** Analyse; class(Δ) = STABLE, R_A ≠ R_B, R_A > 0, M_A > 0. Genannt: R_B/R_A − 1 und M_B/M_A − 1.
- **Begründung:** „Stabil“ wird nicht als „unverändert“ missverstanden.
- **DE** `insight.A-PROP`: „Stabil“ heißt nicht, dass sich nichts verändert hat: Spannweite ({rangeRel}) und Median ({medianRel}) haben sich annähernd im gleichen Verhältnis verändert.
- **EN** `insight.A-PROP`: “Stable” does not mean nothing changed: the range ({rangeRel}) and the median ({medianRel}) changed in roughly the same proportion.

### A-COMP

- **Bedingung:** Analyse; dynamische Kohorte; Zugänge + Abgänge > 0 im Zeitraum.
- **Begründung:** Zusammensetzungseffekt als mögliche Erklärung, nie als Ursache.
- **DE** `insight.A-COMP`: Die Zusammensetzung hat sich zwischen {from} und {to} verändert (Zugänge: {joined}, Abgänge: {left}). Ein Teil der Veränderung kann auf diese Wechsel zurückgehen statt auf veränderte Vergütungen derselben Personen.
- **EN** `insight.A-COMP`: The composition changed between {from} and {to} (joiners: {joined}, leavers: {left}). Part of the change may stem from these movements rather than from changed pay of the same people.

### A-COHORT-DIFF

- **Bedingung:** Analyse; Einzeldaten; class(Δ) ≠ class(Δ der jeweils anderen Kohorte) bei gleichem ε.
- **Begründung:** Unterschiedliche Einstufung beider Kohorten ist der empirische Hinweis auf Zu- und Abgangseffekte.
- **DE** `insight.A-COHORT-DIFF`: Die andere Kohortensicht kommt zu einem anderen Ergebnis: In der {cohort} ergibt sich {cls}, in der jeweils anderen Kohorte {otherDelta} ({otherCls}). Unterschiede zwischen dynamischer und fester Kohorte sprechen für einen Einfluss von Zu- und Abgängen.
- **EN** `insight.A-COHORT-DIFF`: The other cohort view leads to a different result: the {cohort} shows {cls}, the other cohort {otherDelta} ({otherCls}). Differences between the dynamic and the fixed cohort point to an influence of joiners and leavers.

### A-COHORT-SAME

- **Bedingung:** Analyse; Einzeldaten; class(Δ) = class(Δ der anderen Kohorte).
- **Begründung:** Robustheit gegenüber der Kohortenwahl (Vertiefung).
- **DE** `insight.A-COHORT-SAME`: Die jeweils andere Kohorte ist über denselben Zeitraum gleich eingestuft ({otherDelta}). Die Einstufung hängt damit nicht an der Wahl der Kohorte.
- **EN** `insight.A-COHORT-SAME`: The other cohort has the same classification over the same period ({otherDelta}). The classification therefore does not depend on the choice of cohort.

### A-FIXCOV

- **Bedingung:** Analyse; feste Kohorte; Mitglieder < ½ der dynamischen n in mindestens einem Jahr (COHORT_LOW_COVERAGE).
- **Begründung:** Die feste Kohorte beschreibt dann vor allem die Stammbelegschaft.
- **DE** `insight.A-FIXCOV`: Die feste Kohorte umfasst nur {members} Personen und in mindestens einem Jahr weniger als die Hälfte der Gruppe. Sie beschreibt dann vor allem die durchgehend beschäftigten Personen, nicht die ganze Gruppe.
- **EN** `insight.A-FIXCOV`: The fixed cohort contains only {members} people and in at least one year less than half of the group. It then mainly describes the people employed throughout, not the whole group.

### A-MIXED

- **Bedingung:** Analyse; die Jahresschritte im Zeitraum enthalten Konvergenz und Divergenz.
- **Begründung:** Die Gesamtveränderung verdeckt gegenläufige Schritte.
- **DE** `insight.A-MIXED`: Zwischen {from} und {to} wechseln sich Konvergenz und Divergenz ab. Die Gesamtveränderung fasst gegenläufige Jahresschritte zusammen.
- **EN** `insight.A-MIXED`: Between {from} and {to} convergence and divergence alternate. The overall change combines yearly steps in opposite directions.

### A-BREAK

- **Bedingung:** Analyse; gekennzeichnete Strukturbrüche b mit from < b ≤ to.
- **Begründung:** Vergleiche über eine geänderte Gruppendefinition sind eingeschränkt.
- **DE** `insight.A-BREAK`: Strukturbruch gekennzeichnet ({years}). Vergleiche über einen Strukturbruch hinweg sind nur eingeschränkt aussagekräftig.
- **EN** `insight.A-BREAK`: Structural break flagged ({years}). Comparisons across a structural break are only of limited value.

### A-GAP

- **Bedingung:** Analyse; Jahre zwischen from und to ohne Beobachtungen.
- **Begründung:** Der Verlauf in fehlenden Jahren ist unbekannt.
- **DE** `insight.A-GAP`: Im Zeitraum fehlen Beobachtungen für {years}. Der Verlauf in diesen Jahren ist unbekannt.
- **EN** `insight.A-GAP`: Observations are missing for {years} within the period. The course in those years is unknown.

### A-AGG

- **Bedingung:** Analyse; Datenart Aggregat.
- **Begründung:** Ohne Einzeldaten keine Prüfung von Zusammensetzung, Kohorten und RPBD_Q.
- **DE** `insight.A-AGG`: Aggregierte Eingabe: Die RPBD beruht auf eingegebenen Werten für Minimum, Median und Maximum. Zusammensetzung, Kohorten und RPBD_Q lassen sich damit nicht prüfen.
- **EN** `insight.A-AGG`: Aggregate input: the RPBD is based on entered values for minimum, median and maximum. Composition, cohorts and RPBD_Q cannot be checked with them.

### S-PCT

- **Bedingung:** Simulation; Regel prozentual; keine Neueinstellungen.
- **Begründung:** Proportionalität: nur Rundung je Person und – bei TOTAL – unveränderte Zulagen verändern die RPBD.
- **DE** `insight.S-PCT`: Die prozentuale Erhöhung ({bp}) wirkt auf das Grundgehalt; ohne Neueinstellungen ergibt sich eine RPBD-Veränderung von {delta} ({dir}). Würde der gleiche Satz auf die gesamte betrachtete Vergütung wirken, bliebe die RPBD bis auf die Rundung je Person gleich; Abweichungen entstehen durch diese Rundung und bei Gesamtvergütung durch unveränderte Zulagen.
- **EN** `insight.S-PCT`: The percentage increase ({bp}) applies to base pay; without new hires the RPBD changes by {delta} ({dir}). If the same rate applied to all pay considered, the RPBD would stay the same apart from per-person rounding; deviations come from that rounding and, under total pay, from unchanged allowances.

### S-ABS

- **Bedingung:** Simulation; Regel Betrag je Person; keine Neueinstellungen; R_A = R_B.
- **Begründung:** Verschiebung um einen festen Betrag: gleiche Spannweite, höherer Median, rechnerisch niedrigere RPBD.
- **DE** `insight.S-ABS`: Ein gleicher Betrag für alle verschiebt alle Vergütungen um denselben Wert: Die Spannweite bleibt {range}, der Median steigt von {medianA} auf {medianB}. Bei gleicher Spannweite und höherem Median sinkt die RPBD rechnerisch, obwohl die absoluten Abstände gleich bleiben.
- **EN** `insight.S-ABS`: The same amount for everyone shifts all pay by the same value: the range stays {range}, the median rises from {medianA} to {medianB}. With an unchanged range and a higher median the RPBD falls arithmetically, although the absolute gaps stay the same.

### S-HIRE-OUT

- **Bedingung:** Simulation; Neueinstellungen unter Minimum oder über Maximum des Ist-Jahres (gleiche Entgeltbasis) > 0.
- **Begründung:** Nennt die Lage der Neueinstellungen und die Spannweite vorher/nachher, ohne Kausalbehauptung.
- **DE** `insight.S-HIRE-OUT`: Neueinstellungen außerhalb der bisherigen Spannweite des Ist-Jahres: {below} darunter, {above} darüber. Die Spannweite verändert sich von {rangeA} auf {rangeB}.
- **EN** `insight.S-HIRE-OUT`: New hires outside the previous range of the actual year: {below} below, {above} above. The range changes from {rangeA} to {rangeB}.

### S-HIRE-IN

- **Bedingung:** Simulation; Neueinstellungen > 0, alle innerhalb der bisherigen Spannweite.
- **Begründung:** Median vorher/nachher; Beiträge von Neueinstellungen und Regel werden nicht getrennt behauptet.
- **DE** `insight.S-HIRE-IN`: Alle Neueinstellungen ({hires}) liegen innerhalb der bisherigen Spannweite des Ist-Jahres. Der Median verändert sich von {medianA} auf {medianB}; dazu tragen die Neueinstellungen und eine Anpassungsregel gemeinsam bei.
- **EN** `insight.S-HIRE-IN`: All new hires ({hires}) lie within the previous range of the actual year. The median changes from {medianA} to {medianB}; the new hires and any adjustment rule contribute to this together.

### S-SUM

- **Bedingung:** Simulation; Modellbetrag Ist > 0. Differenz und relative Veränderung exakt.
- **Begründung:** Größenordnung der Annahme (FTE-normiert).
- **DE** `insight.S-SUM`: Der FTE-normierte Modellbetrag ändert sich von {sumA} auf {sumB} ({diff}, {rel}).
- **EN** `insight.S-SUM`: The FTE-normalised model amount changes from {sumA} to {sumB} ({diff}, {rel}).

### S-FTE

- **Bedingung:** Simulation; Modellbeträge verfügbar.
- **Begründung:** Abgrenzung zu Personalkosten und Budget.
- **DE** `insight.S-FTE`: Der Modellbetrag ist die Summe vergleichbarer jährlicher Vollzeitäquivalente – keine tatsächlichen Personalkosten und kein Budget.
- **EN** `insight.S-FTE`: The model amount is the sum of comparable annual full-time equivalents – not actual personnel costs and not a budget.

## 3. Allgemeine Hinweise und Sonderfälle

### G-FAIR (beide)

- **Bedingung:** Analyse und Simulation, sobald mindestens eine Gruppe interpretiert wird. Keine Gleichsetzung sinkender RPBD mit Gerechtigkeit; keine Rechtsbewertung.
- **DE:** Eine niedrigere RPBD bedeutet nicht mehr Gehaltsgerechtigkeit und eine höhere nicht weniger. Die Kennzahl beschreibt die Spreizung, nicht ihre Ursachen oder ihre Angemessenheit. Eine rechtliche oder vertragliche Bewertung findet nicht statt.
- **EN:** A lower RPBD does not mean more pay equity, and a higher one does not mean less. The measure describes spread, not its causes or its appropriateness. No legal or contractual assessment is made.

### G-HYP (beide)

- **Bedingung:** Analyse und Simulation, sobald mindestens eine Gruppe interpretiert wird. Erklärungen sind Hypothesen.
- **DE:** Beobachtungen und rechnerische Zusammenhänge folgen aus den Daten. Mögliche Erklärungen sind Hypothesen, die mit Wissen über die Organisation zu prüfen sind – keine nachgewiesenen Ursachen.
- **EN:** Observations and arithmetic relationships follow from the data. Possible explanations are hypotheses to be checked with knowledge of the organisation – not proven causes.

### G-SCEN (Simulation)

- **Bedingung:** Nur Simulation, sobald mindestens eine Gruppe interpretiert wird. Szenarien sind hypothetisch und keine Empfehlung für einzelne Gehälter.
- **DE:** Szenarien sind hypothetisch: Sie zeigen, wie sich die Kennzahlen unter angenommenen Änderungen verhalten würden. Sie sind keine Empfehlung für einzelne Gehälter.
- **EN:** Scenarios are hypothetical: they show how the measures would behave under assumed changes. They are not a recommendation for individual salaries.

### NA

- **Bedingung:** RPBD in A oder B nicht verfügbar (Gate).
- **DE:** Keine Interpretation: Die RPBD ist für diesen Vergleich nicht verfügbar. {reasons}
- **EN:** No interpretation: the RPBD is not available for this comparison. {reasons}

### L-LEVEL

- **Bedingung:** nur ein Jahr gewählt; RPBD verfügbar.
- **DE:** Im Jahr {year} beträgt die RPBD {rpbd} bei n = {n}.
- **EN:** In {year} the RPBD is {rpbd} with n = {n}.

### L-SMALLN

- **Bedingung:** nur ein Jahr; n < 10.
- **DE:** Kleine Gruppe (n = {n}, weniger als {minN}): Einzelne Personen können Spannweite und Median stark verschieben.
- **EN:** Small group (n = {n}, fewer than {minN}): single people can shift the range and the median considerably.

### L-EXCL

- **Bedingung:** nur ein Jahr; ausgeschlossene Beobachtungen > 0.
- **DE:** Ausgeschlossene Beobachtungen: {ex}, etwa wegen fehlender Vergütungsbestandteile. Die RPBD beruht auf den übrigen.
- **EN:** Excluded observations: {ex}, for example because pay components are missing. The RPBD is based on the rest.

## 4. Prüfung

- `tests/insight/insight.test.ts`: Paper-Beispiel, Gate, Demodaten, Simulation, Determinismus, Unterdrückungseigenschaft (300 zufällige Fälle: kein unterdrückter Fakt erscheint in Parametern oder Belegen), Kommunikationsansicht.
- `tests/fixtures/insight_cases.json`: 20 synthetische Fälle X01–X20 mit von Hand hergeleiteten erwarteten Aussagen und Hinweisen.
- `tools/compare-insight.py`: unabhängige Python-Implementierung derselben Regeln; Dreifachvergleich Erwartung = Python = TypeScript (`npm run crosscheck`, Protokoll `out/crosscheck_insight.md`).
- Alle Texte liegen in sieben Sprachen vor; `tests/unit/i18n_seven.test.ts` prüft Schlüssel, Platzhalter, Sprachmischung und Glossar.
