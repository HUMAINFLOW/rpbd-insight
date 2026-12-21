# RPBD INSIGHT – User guide

_RPBD INSIGHT 1.0 · HUMAINFLOW Research Lab · All examples use synthetic data._

## What the tool is for {#purpose}

Salaries can rise overall without the gaps between them changing in the same way. RPBD INSIGHT helps you examine pay structures within comparable groups of roles, follow how they develop over several years and work through hypothetical pay adjustments before anything is decided.

The tool compares the distance between the lowest and the highest salary of a group with the group’s typical pay level, the median. This ratio is the **Relative Pay Band Development (RPBD)** after Logara (2026).

RPBD INSIGHT is meant for HR professionals, compensation specialists, managers and researchers. It is free to use and runs entirely in your browser. RPBD INSIGHT is open-source software: the source code is licensed under the MIT License and this guide under CC BY 4.0 (page **Licenses**).

> Results are prompts for a professional review. They do not assess pay equity, discrimination or legal compliance, and they do not recommend individual salaries.

## Getting started in five minutes {#start}

1. **Open the tool.** Open the website or the offline file `RPBD_INSIGHT.html`. On first use the interface is in English; choose another language in the header. The browser remembers only this choice.
2. **Load demo data.** On the start page choose **Load demo data**. The demo contains four synthetic comparison groups from 2022 to 2026 with joiners and leavers, one outlier, a data gap and a structural break.
3. **Overview.** Each comparison group appears as a stack of layers, one per year. The wider a layer, the larger the relative spread.
4. **Analysis.** Select groups and a period. Compare RPBD, median and range, and read the interpretation below the charts.
5. **Simulation.** Create a scenario, for example the same amount for everyone, and compare it with the actual year. The actual data stay unchanged.
6. **Reports.** Create a release and look at the protected communication view, which shows only filtered, rounded results.

The question marks next to measures and functions open the **RPBD GUIDE** with short explanations. The **Method** page contains the formula, the extensions, the limits and the glossary.

## Understanding the RPBD with an example {#example}

A comparison group has three people. In the following year each of them earns €10,000 more. The absolute range stays the same, but its ratio to the median becomes smaller.

| Measure | 2025 | 2026 |
|---|---|---|
| Minimum | €40,000 | €50,000 |
| Median | €50,000 | €60,000 |
| Maximum | €60,000 | €70,000 |
| Range (max − min) | €20,000 | €20,000 |
| RPBD | 40.0% | 33.3% |

RPBD = (maximum − minimum) / median. In 2025 the range of €20,000 is exactly 40% of the median; in 2026 the same range is only 33.3% of the higher median. The RPBD falls by about 6.7 percentage points (pp), although no absolute gap has narrowed.

The difference between two RPBD values is given in percentage points: from 40.0% to 33.3% is about −6.7 pp, not −6.7% in relative terms.

| Classification | What it describes |
|---|---|
| Convergence | The RPBD becomes smaller by more than the tolerance. |
| Stable | The change lies within the tolerance (default ±1 pp). |
| Divergence | The RPBD becomes larger by more than the tolerance. |

> A lower RPBD means a narrower spread relative to the median. It does not mean that pay has become fairer, and “stable” does not mean that salaries stayed the same.

## Preparing your data {#data}

First define a comparison group that can be justified, for example people with comparable tasks and levels of responsibility. An organisational department is not automatically a suitable comparison group. Document your criteria, especially when roles or group definitions change over time.

| Column (EN / DE) | What it contains |
|---|---|
| Group / Gruppe | Comparison group, for example A or Software development. |
| Employee ID / Mitarbeiter-ID | Stable pseudonym, for example P001. No names. |
| Year / Jahr | Calendar year from 2000 to 2100. |
| Base pay / Grundgehalt | Comparable annual full-time amount in euros, greater than 0. |
| Allowances / Zulagen | Annual amount in euros; 0 means none; empty means unknown. |
| Group ID / Gruppen-ID (optional) | Stable group key independent of the group name. |

Example in long format (one row per person, group and year, synthetic values):

| Group | Employee ID | Year | Base pay | Allowances |
|---|---|---|---|---|
| A | P001 | 2025 | 40000 | 0 |
| A | P002 | 2025 | 50000 | 0 |
| A | P001 | 2026 | 50000 | 0 |
| A | P002 | 2026 | 60000 | 0 |

- Use exactly one row per person, group and year. English and German column headings are recognised.
- Choose the ID mode that matches your pseudonyms: **unique across groups** (recommended; overlaps between groups can then be detected) or **unique per group**.
- Format ID cells in Excel as text, especially with leading zeros.
- Use the same currency, the same annual basis and comparable full-time equivalents. The tool does not convert part-time work, partial years or currencies.
- Enter only the data you need. Synthetic input templates (XLSX, CSV and aggregate data) are part of the offline package (folder `templates/`), which you can download at the top of this page.

## Import, manual entry and aggregate data {#import}

### Importing a file

1. Choose **Data → Import** (or **Import data** on the start page). CSV and XLSX files are supported; if a workbook has several sheets, select the relevant one.
2. Check and confirm the number format of the file (for example 1,234.56 or 1.234,56) and the ID mode. The number format of the file is independent of the interface language.
3. Read every error and warning in the preview. Errors must be corrected. Warnings are prompts to check, not a confirmation that the data are correct.
4. Decide whether to replace or merge existing data, check the effect and confirm.

Files are limited to 10 MiB and 50,000 data rows. The source file is never changed. Formulas, duplicate observations, invalid amounts and certain problematic file structures are rejected; export formula results as values first. Reading has been tested with synthetic files written by RPBD INSIGHT and by LibreOffice; files from other spreadsheet programs have not been verified.

### Entering and editing manually

Open **Data → Enter and edit** to add or change observations. Changes are kept as a draft first: you can undo single steps, discard the draft or apply all changes explicitly.

Under **Data → Comparison groups** you can maintain group labels and descriptions and mark structural break years. A structural break is a change in the group definition that limits comparisons across that year.

### Aggregate data only

If you only have summaries, choose **Enter aggregate data** on the start page. For each group, year and pay basis enter the number of people, the minimum, the median and the maximum. The tool calculates the RPBD and the year-on-year changes from them. Fixed cohorts, the quantile indicator and the simulation are not available for aggregate data, because the composition of the groups is unknown.

## Project files {#project}

Under **Data → Project file** you save the confirmed project state as a `.json` file: data, group labels, settings, saved scenarios and the release log. Confirm the confidentiality notice first. The file contains individual pay data and is not encrypted; store it only in an authorised location.

**Choose project file** opens a saved project. The file is fully checked before it replaces the current workspace. Project files from earlier versions are converted; the tool states when a file contained no release log.

**Settings → Delete everything** removes data, drafts, scenarios, results and settings from memory. Files that were already downloaded or shared are not affected.

## Pay basis, cohort and tolerance {#settings}

The analysis settings apply to all views and are saved with the project file.

| Setting | Meaning |
|---|---|
| Base pay (BASE) | Base pay only. Unknown allowances do not matter. |
| Total pay (TOTAL) | Base pay plus known allowances. Unknown allowances block the value by default; alternatively, rows with unknown allowances can be excluded and are then reported. |
| Dynamic cohort | Each year all people observed with valid values in that year. |
| Fixed cohort | Only people with valid values in every year of the period. |
| Tolerance ε | Threshold for the classification, default ±1 pp; 0 corresponds to the paper. Not a significance test. |

## RPBD and the experimental quantile indicator {#indicators}

The RPBD is calculated exactly as a fraction from the values in cents and only rounded for display (one decimal place). At least two valid values and a positive median are required.

**RPBD_Q (experimental)** replaces minimum and maximum by the 10th and 90th percentile: RPBD_Q = (P90 − P10) / median, with linear interpolation (Hyndman and Fan, type 7). It is available from ten valid observations in the dynamic cohort and is always labelled as experimental. RPBD_Q is never larger than the RPBD. It serves as a control: if both develop differently, the edges of the distribution may play a role. It does not replace the RPBD, and the interpretation is always based on the original RPBD.

## Absolute and relative range {#range}

The **absolute range** is maximum minus minimum in euros. The **relative range** is the RPBD: the same range relative to the median. Both views answer different questions, which is why the confidential analyst view shows both.

The **normalised band** shows the minimum and maximum as percentages of the median (median = 100%). It is shown by default where available and can be switched off.

How an increase works depends on its form:

| Starting point | Scenario | RPBD |
|---|---|---|
| €50,000 and €70,000 | Actual | 33.3% |
| €50,000 and €70,000 | +10%: €55,000 / €77,000 | 33.3% |
| €50,000 and €70,000 | +€5,000: €55,000 / €75,000 | 30.8% |

A percentage increase of the whole pay under consideration leaves the RPBD essentially unchanged (apart from rounding to cents). A fixed amount raises the median while the range stays the same, so the RPBD falls.

## Dynamic and fixed cohorts {#cohorts}

The **dynamic cohort** describes the group as it actually was in each year, including joiners and leavers. Changes can therefore also come from a different composition.

The **fixed cohort** follows only the people who were present with valid values in every year of the selected period. It shows how pay developed for the same people. Pay attention to coverage: if only a few people remain, the result says little about the whole group. The fixed cohort needs at least two years and is not available for aggregate data.

## Reading the charts {#charts}

- **Overview (layers):** one layer per year; the width is the RPBD. Missing years remain visible as gaps.
- **RPBD per year:** the development over time; gaps are not filled in.
- **Change on previous year:** the difference to the directly preceding calendar year; never across a gap.
- **Interval Δ:** for a period of several years, the change between the first and the last year. The change per year is this difference divided by the number of years. A cumulative change of zero can hide opposite steps.
- **Normalised band:** minimum and maximum relative to the median (= 100%).
- **Dynamic and fixed cohort:** both cohorts side by side, with the number of people in each.
- **Results table** and **summary in words:** all values of the charts as text, for checking and for screen readers.

## Simulation {#simulation}

The simulation shows how hypothetical pay adjustments or new hires could affect a comparison group. It is a model calculation, not a forecast and not a pay decision.

1. Open **Simulation** and choose **New scenario**. Give it a clear name and select an actual year and the comparison groups.
2. Choose an increase of base pay in percent (0.01 to 100) or as an amount per person per year, the same for all groups or different per group. Pay cuts are not provided for.
3. If needed, add hypothetical new hires with group, base pay and allowances. They are added after the adjustment and are not adjusted themselves.
4. Allowances of existing people stay unchanged; empty allowances stay unknown.
5. Compare actual and scenario: median, range, RPBD, change in percentage points, the quantile indicator where available, and the FTE-normalised model amount.
6. Save or discard the scenario explicitly. To keep it after closing the browser, also save the project file.

The FTE-normalised model amount is the sum of comparable annual full-time amounts. It is not an actual personnel cost and not a budget. If the actual data change, a saved scenario is marked as based on an outdated baseline; it is recalculated only after you rebase it explicitly.

## Interpretation and RPBD GUIDE {#interpretation}

Below the analysis and the simulation, a rule-based interpretation explains the result in plain language. It separates four kinds of statement: **observation**, **arithmetic relationship**, **possible explanation** and **limitation**. Expand an entry to see the values it is based on.

Possible explanations are hypotheses that need to be checked with knowledge of the organisation, not proven causes. Check data quality, group assignment and structural breaks. No AI is involved: the texts follow fixed, versioned rules that are documented in the method documentation.

## Releases, communication view and reports {#reports}

The analyst view is confidential: it shows unrounded values, group sizes and amounts, including for small groups. Everything intended for sharing is created from a **release**.

### Creating a release

Open **Reports → Release** and set:

- the period (at most 10 years) and the groups;
- the minimum size k per group and year (at least 10; can only be raised);
- the tolerance in whole percentage points;
- for each group exactly one view (dynamic or fixed cohort); it is fixed with the group’s first release;
- confirmation that the group labels contain no personal or confidential information; otherwise neutral codes are shown;
- for aggregate data, confirmation that comparability and group sizes have been checked.

The privacy filter then decides which values may be shown, rounds them (RPBD to 1%, changes to 1 pp) and records the release in the release log.

### Communication view

**Reports → Communication view** shows only the values of the current release, with notes on rounding and on what “not released” means. Values that are not released are neither 0 nor “no change”. The view is not an access boundary: anyone who can operate the app can also open the analyst view. Only generated files should be shared, never the open app.

### Reports and exports

**Reports → Reports and exports** creates files locally from the preview, without hidden data, metadata or formulas:

- HTML file, tables as CSV, tables as XLSX, charts as PNG, and **Print or save as PDF**;
- **Protected report** (from the release): intended for sharing;
- **Analyst report (confidential)**: unrounded values, group sizes and amounts; for authorised persons only;
- **Raw data export (confidential)**: all individual records; only after a separate confirmation.

Every file states whether it is protected or confidential. The person in charge decides on sharing; files already shared cannot be recalled.

## Privacy mechanisms and the release log {#privacy}

- **Local processing:** all calculations run in your browser. The application sends no data, uses no telemetry and loads no external resources. The browser stores only your language choice.
- **Privacy filter:** in protected outputs it suppresses groups and years below the minimum size, values from which other values could be derived, small changes in composition, comparisons across structural breaks and – with IDs unique across groups – values that would reveal people through nearly identical groups.
- **Release log:** each release is recorded in the project and saved with the project file. New releases are checked together with all earlier releases of the project, so that combinations do not reveal protected values. If a group was compromised by earlier releases, no further values are released for it.
- **Limits:** the log knows only releases made in this project. Releases from other project files, external information and reports already shared can still allow inferences. The protection is a product rule, not a guarantee of anonymity.

## AI Advisor: creating a prompt {#advisor}

The **AI Advisor** creates a text prompt for an external AI assistant of your choice. There is no connection to any AI service and no API key.

1. **Select results:** only values of the current release are used; groups appear as neutral codes. Without a release, only a general method prompt without project data is possible.
2. **Review the prompt:** the full text is shown, with its length and version. Nothing has been sent.
3. **Share on your own responsibility:** the prompt leaves the app only if you copy it. An AI service processes it under its own terms. Check beforehand whether sharing is permitted. AI responses are unverified and not results of RPBD INSIGHT.

## Limits of the method {#limits}

- The RPBD depends on only three values per group and year: minimum, median and maximum. Single unusual salaries at the edges can change it strongly.
- It describes spread, not its causes or its appropriateness. It is not a measure of fairness, discrimination or legal compliance.
- Small groups give unstable results; the analysis flags groups with fewer than ten people.
- Changes in composition, part-time work, partial years and differing pay components affect comparability.
- The tolerance is a convention, not a statistical test. Simulations are hypothetical.

## Offline use and the hosted version {#offline}

The hosted website and the offline file contain the same application. The offline file `RPBD_INSIGHT.html` works without an internet connection and without installation; open it in a current browser. Tested browsers and known gaps are listed in the release notes.

This user guide is available offline in the application. Under **Downloads** at the top of this page you can save it as a PDF in all seven languages; the hosted version also offers the complete offline package with SHA-256 checksums. In the offline package the PDFs are in the folder `guide/`. **Print or save as PDF** creates a PDF of the current language.

## Common problems {#errors}

| Situation | What to do |
|---|---|
| No RPBD is shown. | Check that there are at least two valid values and a positive median; with total pay, check for unknown allowances. |
| RPBD_Q is missing. | At least ten valid observations are needed, in the dynamic cohort and with individual data. |
| A change (Δ) is missing. | Check the directly preceding year and whether both years can be calculated; missing years are never replaced by 0. |
| A number became invalid after switching the language. | Check the original format; correct it or accept the reinterpreted value that is offered. |
| Import or opening a project fails. | Read the error code; check file size, columns and IDs; export formulas as values. |
| A value is “not released”. | The privacy filter protects individuals or the value is not available; see the notes in the communication view. |
| A release is refused. | Read the reason, for example unconfirmed labels, a changed pay basis or invalid settings. |
