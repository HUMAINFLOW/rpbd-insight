# Method description

**Method versions:** `RPBD-ORIGINAL-1` · `COHORT-1` · `RPBD-Q10-Q90-EXP-1` (experimental) · `RPBD-AGGREGATE-1` · `RPBD-SIM-1` (simulation) · `RPBD-INSIGHT-RULES-2` (interpretation) · `PRIV-POLICY-1.4` / `PRIV-FILTER-3` (protected outputs)

**Primary source:** Logara, T. (2026). Relative Pay Band Development as a Governance Instrument for Analyzing Compensation Equity Dynamics – A Privacy-Preserving Indicator for Structural Monitoring Over Time. *International Journal of Progressive Research in Engineering Management and Science (IJPREMS)*, 6(1), 126–138. https://doi.org/10.58257/IJPREMS50931

This document separates the **published method** (section 1) from the **extensions in RPBD INSIGHT** (sections 2–11). The extensions are proposed operationalisations. They have not been validated empirically.

A German-language version of an earlier state of this description is kept in [METHOD_DE.md](METHOD_DE.md) as a development record.

---

## 1. Published method

For a comparison group *g* in period *t*:

| Quantity | Definition | Paper |
|---|---|---|
| RPBD | (max − min) / median of pay values | eq. 1, 4, 7 |
| ΔRPBD | RPBD_t − RPBD_{t−1} | eq. 2, 3, 8, 9 |
| cumulative difference | RPBD_n − RPBD_0 | eq. 5 |
| average per period | (RPBD_n − RPBD_0) / n | eq. 6 |
| reading | Δ < 0 convergence, Δ = 0 stabilisation, Δ > 0 divergence | section 3 |

The paper does not define a tolerance and presents the measure as a monitoring and early-warning signal. It is not a fairness assessment and not a causal analysis.

**Reproduction.** The example data of the paper (tables 3–4) are included as the fixture `tests/fixtures/PAPER-1.csv`. The engine reproduces tables 5–6 exactly:

| Group | RPBD (exact) | rounded | Δ (rounded) |
|---|---|---|---|
| A | 1/3 → 11/29 → 1/3 | 0.333 → 0.379 → 0.333 | +0.046 / −0.046 |
| B | 14/117 → 5/59 → 3/62 | 0.120 → 0.085 → 0.048 | −0.035 / −0.036 |

For group B in t2 the paper prints −0.036. This corresponds to computing with unrounded values; the rounded table values would give −0.037. RPBD INSIGHT therefore computes only with unrounded values.

**Not implemented:** eq. 10 (relative change RPBD_t / RPBD_{t−1} − 1) and eq. 12 (ln(RPBD_n / RPBD_0)). Reasons:

- Changes are presented in percentage points, not as relative rates.
- Both measures are undefined at RPBD = 0 and unstable near 0.
- Eq. 11 is algebraically identical to eq. 2 and needs no separate implementation.

## 2. Operationalisation

### 2.1 Pay basis

- **BASE:** base salary only.
- **TOTAL:** base salary plus fully known allowances. An empty allowance means “unknown”, not 0. If any allowance of a person is unknown, TOTAL for that group-year is **blocked** by default (`MISSING_COMPONENT`). The user can explicitly choose `excludeRows`: the rows are excluded, and their number and the reason remain visible.
- Without a base salary there is never a total (`MISSING_BASE`).

### 2.2 Computability

The engine computes only on projects that pass the central validation (`validateProject`); otherwise it throws `ProjectValidationError` instead of silently computing with violated invariants (for example, a person recorded twice would count twice). RPBD requires n ≥ 2 valid values and a median > 0. Otherwise the engine returns **no value** (never 0) and a reason code (`INSUFFICIENT_N`, `NON_POSITIVE_MEDIAN`, …). For an even number of values the median is the arithmetic mean of the two middle values.

### 2.3 Time logic

- The year-on-year Δ is computed only for adjacent calendar years. If t−1 is missing, there is no Δ (`YEAR_GAP`). A “previous year” across a gap is never computed.
- The interval Δ (paper eq. 5) is computed only on explicit selection of a < b, both in the range 2000–2100 (otherwise `INTERVAL_INVALID`). Average per year = Δ / (b − a) (paper eq. 6); no compound rate. Missing years within the interval are reported.
- A cumulative Δ of 0 can hide movement. Paper group A: +0.046 and −0.046 give a cumulative 0. The user interface therefore always shows the time series.

### 2.4 Classification

Convergence: Δ < −ε · stability: −ε ≤ Δ ≤ ε · divergence: Δ > ε.

- Default ε = 0.01 (1 percentage point). This is a product assumption for orientation, not a significance threshold.
- **ε = 0 corresponds to the paper** (sign only).
- Comparisons are exact (section 5). Values on the boundary count as stable.
- Convergence is not automatically “good”, divergence not automatically “bad”.

### 2.5 Composition and structural breaks

For each year-on-year comparison the engine counts observed joiners and leavers of the group (`COMPOSITION_CHANGED`). These are changes of group membership in the data, not established hires or departures. A changed group definition (`definitionBreaks`) is flagged as `GROUP_DEFINITION_CHANGED` and never silently continued.

## 3. Fixed cohort (`COHORT-1`)

- **Members:** people with a valid value in **every** year from a to b.
- If a year is missing completely, the analysis is blocked (`COHORT_NOT_COMPARABLE`).
- For each year the engine reports n fixed, n dynamic and the coverage (n fixed / n dynamic). Below ½ coverage the notice `COHORT_LOW_COVERAGE` appears.
- The fixed cohort reduces part of the composition effect but does not establish causality.

## 4. Experimental control indicator (`RPBD-Q10-Q90-EXP-1`)

RPBD_Q = (P90 − P10) / median, quantiles after Hyndman and Fan type 7 (h = (n − 1)·p, zero-based, linear interpolation).

- Only for n ≥ 10. The limit is enforced in code and cannot be lowered.
- Always flagged as `experimental: true`. RPBD_Q **does not replace the core method**.
- If RPBD and RPBD_Q move in opposite directions (one converges, the other diverges), the review prompt `EXTREME_TREND_DIVERGENCE` appears. This is neither a cause nor an error.
- RPBD_Q ≤ RPBD always holds (checked by property-based tests).

## 5. Numerical exactness

- Amounts are integer cents (BigInt). Medians are exact fractions (half cents possible).
- RPBD, Δ, means and quantiles are exact fractions on BigInt. There is no overflow and no rounding in intermediate steps.
- Floating point appears only in `toNumber` (display, chart geometry). Classification, equality and boundaries never use it.
- Rounding happens only for output, half away from zero, without negative zero.
- Example: an exact Δ = +0.01 (0.30 → 0.31) is stable. With floating point the result would be 0.010000000000000009 and wrongly “divergent”.

## 6. Aggregate mode (`RPBD-AGGREGATE-1`)

Input per group, year and basis: n, min, max, median, optionally the mean. RPBD is computed with the core formula.

**Consistency checks (exact):**

- n is an integer ≥ 2, 0 < min ≤ median ≤ max.
- n = 2 ⇒ median = (min + max) / 2.
- For odd n the median is a single value in whole cents.
- The mean must lie in the admissible range that follows exactly from n, min, median and max (tolerance ±½ cent for rounded inputs):

| n | admissible mean (min = a, median = m, max = b) |
|---|---|
| 2 | = m |
| odd, n = 2k+1 | [ (a+m+b + (k−1)(a+m)) / n , (a+m+b + (k−1)(m+b)) / n ] |
| even, n = 2k ≥ 4 | [ (a+b+2m + (k−2)(a+m)) / n , (a+b+2m + (k−2)(m+b)) / n ] |

Consequences: for n = 3 the mean is exactly (a+m+b)/3, for n = 4 exactly (a+b+2m)/4. That the true mean always lies in the range is checked by property-based tests with individual data.

**Not available** (`AGGREGATE_MODE_LIMITATION`): fixed cohort, composition, RPBD_Q, simulation. Δ is computed but carries the notice that the composition is unknown.

## 7. Limitations of the measure

- RPBD depends only on minimum, median and maximum. A single change of personnel can move the value considerably.
- A constant absolute range with a rising median lowers RPBD although the distance has not become smaller. The analyst view therefore shows both quantities.
- Equal RPBD means equal relative range, not equal structure.
- RPBD does not measure a gender pay gap, discrimination or lawfulness. It is not a legally required indicator.
- Established dispersion measures exist (for example Shaw 2014, *Pay Dispersion*). The contribution of the method is the time-related, data-minimising use as a governance instrument, not a new dispersion statistic.

## 8. Presentation in the analyst interface

The user interface computes nothing itself. All values come from `analyze`, `fixedCohort`, `intervalDelta` and `analyzeAggregates`.

| Quantity | Presentation | Rounding |
|---|---|---|
| RPBD, RPBD_Q | percent, 1 decimal (35.3 %) | exact from the fraction, half away from zero |
| ΔRPBD | percentage points with sign; 1 decimal in overview and chart tooltip, 2 in the results table; rounded 0 without sign | as above |
| interval Δ per year | percentage points, 2 decimals | as above |
| amounts | euro with 2 decimals; a median on a half cent is shown with 3 decimals (for example 50,000.005 €) | as above |
| classification | glyph and text (divergence, convergence, stable), never colour alone | **from exact values**, not from the display |

Time series, Δ chart, results table, interval Δ and text summary always use the same basis, and each panel names it:

| Selection | Values | Interval Δ |
|---|---|---|
| dynamic cohort, original RPBD | `analyze` | `intervalDelta` (difference, per year, classification) |
| dynamic cohort, quantile control | RPBD_Q and Δ RPBD_Q from `analyze`, no classification; original RPBD as labelled comparison column | not available |
| fixed cohort | `fixedCohort` (n fixed, median, range, RPBD, Δ, classification, share fixed; no min/max) | cumulative change of the fixed cohort |
| aggregate data | `analyzeAggregates` | not available |

Because classification is exact, a displayed Δ of “+1.0 pp” with ε = 1 pp can count as divergence (for example exactly +1.004 pp). The results table points this out. In the communication view the status is derived only from the published, rounded value (section 11).

- **Normalised band:** for each group and year the span from min/median to max/median is shown; its height equals RPBD. It is shown only where it is methodologically available (individual data, dynamic cohort) and never in protected outputs.
- **Time series:** missing years remain gaps; nothing is interpolated and no value is replaced by 0.
- **Demo data:** generated with a fixed seed (20261215): four groups, 2022–2026, 12 to 40 observations per group-year, with joiners and leavers, a group change, an outlier, a year gap, a structural break and unknown allowances. All values are synthetic.

## 9. Simulation (`RPBD-SIM-1`)

A scenario is an explicit assumption applied to an unchanged base year. It never writes to the actual data. All scenario observations are marked as hypothetical; hypothetical hires carry the identifiers `hyp:H1`, `hyp:H2`, ….

**Order of computation**

1. Baseline: all observations of the selected groups in the base year, unchanged.
2. At most one adjustment per group, applied to the base salary only:
   - percentage: `base × (10 000 + bp) / 10 000` with 1 bp = 0.01 %, rounded per person to whole cents (half away from zero)
   - absolute: `base + amount`, exact in cents

   Allowances remain unchanged; unknown allowances remain unknown.
3. Hypothetical hires are added afterwards and are not adjusted.
4. Baseline and scenario are computed by the same engine function as the analysis (`computeYear`), with the same basis and TOTAL rule. There is no second formula.
5. Changes (scenario − baseline) are exact. The direction of the RPBD change follows only its sign; the time-related terms convergence and divergence are not used.
6. Model sum: the sum of included amounts of the selected basis. It is a model amount and not a payroll cost calculation (part-time, partial-year employment and employer contributions are missing). For TOTAL with unknown allowances and the rule “block” it is not available.

**Examples (tests S01–S03)**

| Case | Scenario | Result |
|---|---|---|
| S01 | [50,000, 70,000] + 10 % | [55,000, 77,000]; RPBD stays 1/3; model sum 120,000 → 132,000 € |
| S02 | [50,000, 70,000] + 5,000 € per person | median 65,000; RPBD 20,000/65,000 ≈ 30.77 % |
| S03 | [50,000, 70,000] + hire at 90,000 | n = 3; median 70,000; RPBD 40,000/70,000 ≈ 57.14 %; model sum 210,000 € |

**Rounding boundaries:** 3 % on 33,333.33 € gives 34,333.3299 €, rounded 34,333.33 €. 0.01 % on 50.00 € gives 50.005 €, rounded 50.01 €. Very small adjustments can leave an amount unchanged after rounding; it then does not count as adjusted.

**Baseline binding:** every scenario carries a SHA-256 checksum of exactly the actual data it is computed on. If these data change, the interface shows no results until the user explicitly re-binds or deletes the scenario.

**Scope of statements:** the simulation describes how the observed spread would change under the assumptions. A lower RPBD is no evidence of greater pay equity. There is no recommendation or optimisation of individual salaries. Contractual and legal admissibility are not checked. Nothing is simulated from aggregate data.

## 10. Interpretation (`RPBD-INSIGHT-RULES-2`)

The interpretation adds no new measure. It reads the results of the analysis (end years of the selected period, cohort, pay basis, ε) or of the simulation (base year against scenario) and presents them in four parts: observation, arithmetic relation, possible explanation, methodological limitation.

- **Basis:** the original RPBD is always interpreted; RPBD_Q serves only as a control quantity. If the charts show RPBD_Q, a separate notice about the different basis appears above the interpretation.
- **Arithmetic relations** are exact consequences. Example: if RPBD falls although the range did not become smaller, the median must have risen. The decomposition Δ = (R_B/M_A − R_A/M_A) + (R_B/M_B − R_B/M_A) is exactly additive (R = range, M = median, A/B = start/end).
- **Possible explanations** (composition, changes at the edges of the distribution, differing cohorts) are named only if a rule supports them from the data, and they are phrased as hypotheses.
- **RPBD and RPBD_Q:** a different development of both quantities is first reported only as an observation, together with the limitation that the threshold ½ is a heuristic and permits no causal analysis. A change at the edges is named as a possible explanation only if the exact decomposition shows a larger range effect than median effect, without attribution to individual values. If the median effect dominates, the text states explicitly that the difference is no indication of edge values.
- **Stable is not proportional:** “stable” only means |Δ| ≤ ε. Proportionality is stated only if RPBD remains exactly equal; otherwise range and median are reported with their actual changes.
- **Joiners and leavers** are people who appear in or disappear from a group's data. They must not be equated with hires or departures (group changes or missing records are also possible).
- **Limitations** (small groups, exclusions, gaps, structural breaks, aggregate data, model sum) take precedence over further statements.
- **No interpretation** without RPBD in both states, and no development statement for a single year.
- **Thresholds of this version:** small group n < 10; contrast RPBD/RPBD_Q if RPBD is not stable and RPBD_Q is stable, classified differently, or |ΔRPBD_Q| < ½ · |ΔRPBD| (exploratory, versioned heuristic, not a validated proof of an edge or outlier effect).

Conditions, texts and checks per rule: [INSIGHT_RULES.md](INSIGHT_RULES.md) (generated from the rule set; German).

## 11. Protected outputs (`PRIV-POLICY-1.4`, `PRIV-FILTER-3`)

Protected outputs add no new measure. They show an extract of **one** release (`PrivacySafeResult`), computed by the privacy filter from the same exact results as the analyst view.

- **Rounding:** RPBD to whole percent, Δ to whole percentage points, half away from zero. Δ is computed from the **unrounded** levels and only then rounded, so it can differ from the difference of the rounded levels (30.4 % → 31.6 % gives 1 pp although the levels shown are 30 % and 32 %). A Δ is never formed from two displayed levels.
- **Classification in communication mode:** only from the rounded Δ and an integer tolerance ε (default: analysis ε rounded up to whole pp). A rounded Δ of 0 means “below resolution”, not “stable” and not “0”. Classifications can therefore differ from the analyst view; every protected output says so.
- **Minimum size and composition:** levels only from k = 10 people (k can only be raised). No Δ for dependent values, for 1–2 joiners or leavers in the dynamic view, across structural breaks, and in aggregate mode without confirmation.
- **Reconstruction protection:** per group and cohort view, root, years and scenarios form a graph whose edges are the levels and Δ values. A protected pair must not be connected through published edges, including through earlier releases recorded in the release ledger. Additional values are suppressed in a fixed, deterministic order.
- **Cross-group difference sets:** if the sets of people of two group-years of different groups overlap and a difference set is non-empty and smaller than k (or the sets are identical), both must not be published or derivable. The check uses the cohort view bound in the release ledger for each group; if both sides are already connected by earlier releases, both groups are permanently locked.
- **Fixed cohort:** one cohort view per group, fixed with the first release.
- **Value range:** only values that are exact as JavaScript numbers are published (up to 9,007,199,254,740,991 % or pp); larger values are withheld with `VALUE_RANGE`.
- **Project history:** if an earlier project state makes a protected value derivable, nothing new is released for the whole group, including scenarios. If a previously published group-year is missing or changed, no new values are released for that year in any group (`HISTORY_UNVERIFIABLE`).
- **Scenarios:** only percentage rules without hires. Shown are the rounded scenario Δ to the base year with direction (lower, higher, below resolution) and, if released, the rounded scenario level, explicitly marked as hypothetical.
- **Never in protected outputs:** amounts, ranges, medians, normalised band, n, joiners and leavers, reasons for suppression, RPBD_Q, group descriptions and assignment criteria; group names only after confirmation, otherwise neutral codes.
- **Interpretation:** separate rule set `RPBD-INSIGHT-PROTECTED-1` ([PROTECTED_RULES.md](PROTECTED_RULES.md)) in four parts, based only on published values.
- **Prompt (`RPBD-PROMPT-1`):** fixed core text, versioned supplement, data block only with codes and published values. Generated locally, shown in full and copied only on explicit user action; the application transmits nothing.

The complete rule set is specified in [DATA_PRIVACY_POLICY_v1_4.md](DATA_PRIVACY_POLICY_v1_4.md) (German). The policy is a product mechanism. It is not a guarantee of anonymity and not a role or access boundary. Releases outside the project's release ledger, external data and reports already passed on are not covered.

## 12. Reason codes

The complete list is in `src/i18n/codes.<language>.json` for all seven languages; a test checks completeness and placeholders.

## 13. Verification

- Golden-master tests reproduce the paper example and a spreadsheet example provided by the method author.
- An independent Python reference implementation (`reference/rpbd_reference.py`) computes the expected values (`reference/expected_values.json`); `npm run crosscheck` compares 143 engine values, 10 simulation values, 31 interpretation cases and 14 privacy-filter cases against independent Python implementations.
- Property-based tests (fast-check) check invariants such as RPBD_Q ≤ RPBD and the admissible mean range.

See [testing.md](testing.md).
