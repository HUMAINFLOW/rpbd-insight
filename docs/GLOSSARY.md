# RPBD INSIGHT – Mehrsprachiges Fachglossar RPBD-GLOSSARY-1

> Erzeugt mit `tsx tools/gen-docs.ts` aus `src/i18n/glossary.ts`. Nicht von Hand ändern.

Eine Quelle für alle sieben Sprachen der Oberfläche. Die Sprachkataloge verwenden diese Begriffe; `tests/unit/i18n_seven.test.ts` prüft das an den genannten Katalogstellen (Wortstamm, damit Flexion erlaubt ist). Die Begriffe für HR, ES, NL, FR und IT sind vor einer Veröffentlichung durch muttersprachliche Fachleute zu prüfen.

| Kennung | English (en) | Deutsch (de) | Hrvatski (hr) | Español (es) | Nederlands (nl) | Français (fr) | Italiano (it) | geprüft in |
|---|---|---|---|---|---|---|---|---|
| comparisonGroup | comparison group | Vergleichsgruppe | usporedna skupina | grupo de comparación | vergelijkingsgroep | groupe de comparaison | gruppo di confronto | `overview.groupsLabel`, `data.tab.groups` |
| median | median | Median | medijan | mediana | mediaan | médiane | mediana | `sim.metric.median`, `insight.fact.median`, `help.median.title` |
| range | range | Spannweite | raspon | rango | bereik | étendue | campo di variazione | `sim.metric.range`, `insight.fact.range` |
| spread | spread | Spreizung | raspršenost | dispersión | spreiding | dispersion | dispersione | `help.spread.title` |
| dynamicCohort | dynamic cohort | dynamische Kohorte | dinamička kohorta | cohorte dinámica | dynamisch cohort | cohorte dynamique | coorte dinamica | `cohort.dynamic` |
| fixedCohort | fixed cohort | feste Kohorte | fiksna kohorta | cohorte fija | vast cohort | cohorte fixe | coorte fissa | `cohort.fixed` |
| convergence | convergence | Konvergenz | konvergencija | convergencia | convergentie | convergence | convergenza | `class.CONVERGENCE` |
| divergence | divergence | Divergenz | divergencija | divergencia | divergentie | divergence | divergenza | `class.DIVERGENCE` |
| stable | stable | stabil | stabilno | estable | stabiel | stable | stabile | `class.STABLE` |
| tolerance | stability tolerance | Stabilitätstoleranz | tolerancija stabilnosti | tolerancia de estabilidad | stabiliteitstolerantie | tolérance de stabilité | tolleranza di stabilità | `help.tolerance.title` |
| percentagePoint | percentage point | Prozentpunkt | postotni bod | punto porcentual | procentpunt | point de pourcentage | punto percentuale | `help.classification.short` |
| structuralBreak | structural break | Strukturbruch | strukturni lom | ruptura estructural | structuurbreuk | rupture structurelle | rottura strutturale | `overview.break`, `help.breaks.title` |
| basePay | base pay | Grundgehalt | osnovna plaća | salario base | basissalaris | salaire de base | retribuzione base | `basisName.BASE` |
| totalPay | total pay | Gesamtvergütung | ukupna plaća | retribución total | totale beloning | rémunération totale | retribuzione totale | `basisName.TOTAL` |
| allowances | allowances | Zulagen | dodaci | complementos | toeslagen | primes | indennità | `help.basis.short` |
| normalisedBand | normalised band | normiertes Band | normirani pojas | banda normalizada | genormaliseerde band | bande normalisée | banda normalizzata | `analysis.bandTitle`, `help.band.title` |
| quantileCheck | quantile check | Quantilkontrolle | kontrola kvantila | control por cuantiles | kwantielcontrole | contrôle par quantiles | controllo dei quantili | `indicator.quantile`, `help.rpbdQ.title` |
| compositionEffect | composition effect | Zusammensetzungseffekt | učinak sastava | efecto de composición | samenstellingseffect | effet de composition | effetto di composizione | `help.cohorts.short` |
| scenario | scenario | Szenario | scenarij | escenario | scenario | scénario | scenario | `sim.col.scenario` |
| baseline | baseline | Baseline | polazna osnova | línea base | uitgangssituatie | situation de référence | situazione di riferimento | `help.simBaseline.title` |
| hypotheticalHire | hypothetical new hire | hypothetische Neueinstellung | hipotetski novozaposleni | contratación hipotética | hypothetische nieuwe medewerker | embauche hypothétique | assunzione ipotetica | `help.simHires.title` |
| fteModelAmount | FTE-normalised model amount | FTE-normierter Modellbetrag | modelni iznos normiran na FTE | importe modelo normalizado a ETC | FTE-genormaliseerd modelbedrag | montant modèle normalisé en ETP | importo modello normalizzato FTE | `sim.metric.sum`, `help.fteModel.title` |
| observation | observation | Beobachtung | opažanje | observación | waarneming | observation | osservazione | `insight.part.observation` |
| interpretation | interpretation | Interpretation | tumačenje | interpretación | interpretatie | interprétation | interpretazione | `insight.title` |

## Zahlen- und Einheitenprofile

Formate nach CLDR 48 (geprüft gegen `Intl` in `tests/unit/i18n.test.ts`). Prozentpunkt-Kürzel je Sprache aus dem Formatprofil; `tests/unit/i18n_seven.test.ts` prüft, dass die Kataloge genau dieses Kürzel verwenden.

| Sprache | Dezimalzeichen | Gruppierung | Mindestgruppierung (Stellen) | Prozent | Prozentpunkt | Währung |
|---|---|---|---|---|---|---|
| English | „.“ | „,“ | 1 | 12.5% | pp | €1 |
| Deutsch | „,“ | „.“ | 1 | 12,5 % | Pp | 1 € |
| Hrvatski | „,“ | „.“ | 1 | 12,5 % | p. b. | 1 € |
| Español | „,“ | „.“ | 2 | 12,5 % | p. p. | 1 € |
| Nederlands | „,“ | „.“ | 1 | 12,5% | pp | € 1 |
| Français | „,“ | schmales geschütztes Leerzeichen | 1 | 12,5 % | pt | 1 € |
| Italiano | „,“ | „.“ | 2 | 12,5% | p.p. | 1 € |
