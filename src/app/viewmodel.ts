/**
 * Viewmodel der Analystenansicht (AP02): bereitet Engine-Ergebnisse für Übersicht, Analyse und Datenqualität auf.
 * Keine eigenen Formeln: alle Kennzahlen stammen aus analyze/fixedCohort/intervalDelta/analyzeAggregates
 * (Spez. §9.2 „keine duplizierten Formeln in Diagrammen oder Export“). Werte bleiben exakte Brüche;
 * Zahlen (toNumber) entstehen nur für die Diagrammgeometrie.
 */
import type { ReasonCode } from '../domain/codes';
import type { AnalysisResult, Classification, Composition, GroupMeta, Project, YearResult } from '../domain/types';
import { analyzeAggregates, type AggregateGroupResult } from '../engine/aggregate';
import { analyze, intervalDelta, type IntervalDeltaResult } from '../engine/analyze';
import { fixedCohort, type CohortResult } from '../engine/cohort';
import { toNumber, type Rational } from '../math/rational';
import { toAggregateInput, type AggregateRow } from './aggregates';
import { toOptions, type AnalysisSettings } from './settings';

/** Höchstzahl gleichzeitig dargestellter Gruppen in Diagrammen (validierte Farbpalette mit 6 Plätzen). */
export const MAX_CHART_SERIES = 6;

export type CellStatus = 'ok' | 'notComputable' | 'missing';

export interface YearCell {
  readonly year: number;
  readonly status: CellStatus;
  readonly n: number;
  readonly rpbd: Rational | null;
  readonly quantile: Rational | null;
  readonly quantileReasons: readonly ReasonCode[];
  readonly median: Rational | null;
  readonly minCents: bigint | null;
  readonly maxCents: bigint | null;
  readonly rangeCents: bigint | null;
  readonly nExcluded: number;
  readonly reasons: readonly ReasonCode[];
}

export interface DeltaCell {
  readonly fromYear: number;
  readonly toYear: number;
  readonly value: Rational | null;
  readonly quantileValue: Rational | null;
  readonly classification: Classification | null;
  readonly reasons: readonly ReasonCode[];
  readonly composition: Composition | null;
  readonly definitionChanged: boolean;
}

export interface GroupView {
  readonly key: string;
  readonly label: string;
  readonly meta: GroupMeta;
  /** Farbplatz 0–5; null, wenn mehr Gruppen existieren als Plätze (dann nach Auswahl vergeben). */
  readonly slot: number | null;
  /** Ein Eintrag je Jahr des Projektzeitraums (fehlende Jahre als 'missing'). */
  readonly years: readonly YearCell[];
  /** Ein Eintrag je Jahr nach dem ersten Projektjahr (Vorjahresvergleich, nur benachbarte Kalenderjahre). */
  readonly deltas: readonly DeltaCell[];
  /** Letztes Jahr mit berechenbarer RPBD. */
  readonly latest: YearCell | null;
  /** Vorjahresvergleich, der im letzten berechenbaren Jahr endet. */
  readonly latestDelta: DeltaCell | null;
  readonly breaks: readonly number[];
}

export interface QualitySummary {
  readonly observations: number;
  readonly persons: number;
  readonly groups: number;
  readonly years: readonly number[];
  readonly unknownAllowances: number;
  readonly gaps: readonly { readonly group: string; readonly year: number }[];
  readonly breaks: readonly { readonly group: string; readonly year: number }[];
  readonly notComputable: readonly { readonly group: string; readonly year: number; readonly reasons: readonly ReasonCode[] }[];
  readonly smallGroups: readonly { readonly group: string; readonly year: number; readonly n: number }[];
  readonly compositionChanges: number;
  readonly excludedRows: number;
}

export interface Overview {
  readonly result: AnalysisResult;
  readonly years: readonly number[];
  readonly groups: readonly GroupView[];
  readonly quality: QualitySummary;
}

const EMPTY_YEAR = (year: number): YearCell => ({
  year,
  status: 'missing',
  n: 0,
  rpbd: null,
  quantile: null,
  quantileReasons: [],
  median: null,
  minCents: null,
  maxCents: null,
  rangeCents: null,
  nExcluded: 0,
  reasons: []
});

function yearCell(y: YearResult): YearCell {
  return {
    year: y.year,
    status: y.rpbd !== null ? 'ok' : 'notComputable',
    n: y.n,
    rpbd: y.rpbd,
    quantile: y.quantile.value,
    quantileReasons: y.quantile.reasons,
    median: y.median,
    minCents: y.minCents,
    maxCents: y.maxCents,
    rangeCents: y.rangeCents,
    nExcluded: y.nExcluded,
    reasons: y.reasons
  };
}

export const yearSpan = (from: number, to: number): number[] => (from > to ? [] : Array.from({ length: to - from + 1 }, (_, i) => from + i));

export function projectYears(project: Project): number[] {
  if (project.observations.length === 0) return [];
  let lo = Infinity;
  let hi = -Infinity;
  for (const o of project.observations) {
    if (o.year < lo) lo = o.year;
    if (o.year > hi) hi = o.year;
  }
  return yearSpan(lo, hi);
}

/** Übersicht und Datenqualität für alle Gruppen (dynamische Kohorte). */
export function buildOverview(project: Project, settings: AnalysisSettings): Overview {
  const result = analyze(project, toOptions(settings));
  const years = projectYears(project);
  const metas = new Map(project.groups.map((g) => [g.key, g]));
  const total = result.groups.length;
  const groups: GroupView[] = result.groups.map((g, gi) => {
    const byYear = new Map(g.years.map((y) => [y.year, yearCell(y)]));
    const cells = years.map((y) => byYear.get(y) ?? EMPTY_YEAR(y));
    const engineDeltas = new Map(g.deltas.map((d) => [d.toYear, d]));
    const deltas: DeltaCell[] = years.slice(1).map((y) => {
      const d = engineDeltas.get(y);
      if (d) return { ...d };
      // Kein Engine-Delta: Jahr fehlt (Lücke) oder Vorjahr fehlt
      return { fromYear: y - 1, toYear: y, value: null, quantileValue: null, classification: null, reasons: ['YEAR_GAP'], composition: null, definitionChanged: false };
    });
    const latest = [...cells].reverse().find((c) => c.status === 'ok') ?? null;
    const latestDelta = latest ? (deltas.find((d) => d.toYear === latest.year) ?? null) : null;
    const meta = metas.get(g.groupKey) ?? { key: g.groupKey, label: g.label };
    return { key: g.groupKey, label: g.label, meta, slot: total <= MAX_CHART_SERIES ? gi : null, years: cells, deltas, latest, latestDelta, breaks: meta.definitionBreaks ?? [] };
  });
  return { result, years, groups, quality: quality(project, groups) };
}

function quality(project: Project, groups: readonly GroupView[]): QualitySummary {
  const persons = new Set(project.observations.map((o) => (project.idMode === 'global' ? o.employeeId : `${o.groupKey}\u0000${o.employeeId}`)));
  const gaps: { group: string; year: number }[] = [];
  const breaks: { group: string; year: number }[] = [];
  const notComputable: { group: string; year: number; reasons: readonly ReasonCode[] }[] = [];
  const smallGroups: { group: string; year: number; n: number }[] = [];
  let compositionChanges = 0;
  let excludedRows = 0;
  for (const g of groups) {
    const observed = g.years.filter((c) => c.status !== 'missing').map((c) => c.year);
    const first = Math.min(...observed);
    const last = Math.max(...observed);
    for (const c of g.years) {
      if (c.status === 'missing' && c.year > first && c.year < last) gaps.push({ group: g.key, year: c.year });
      if (c.status === 'notComputable') notComputable.push({ group: g.key, year: c.year, reasons: c.reasons });
      if (c.status !== 'missing' && c.n < 10) smallGroups.push({ group: g.key, year: c.year, n: c.n });
      excludedRows += c.nExcluded;
    }
    for (const b of g.breaks) breaks.push({ group: g.key, year: b });
    for (const d of g.deltas) if (d.composition && (d.composition.joined > 0 || d.composition.left > 0)) compositionChanges++;
  }
  return {
    observations: project.observations.length,
    persons: persons.size,
    groups: groups.length,
    years: projectYears(project),
    unknownAllowances: project.observations.filter((o) => o.allowanceCents === null).length,
    gaps,
    breaks,
    notComputable,
    smallGroups,
    compositionChanges,
    excludedRows
  };
}

// ---------------------------------------------------------------------------------------------
// Analyse mit Filtern (AP02.1, F-06): EINE Zeilenquelle je Auswahl. Diagramme, Ergebnistabelle, Zusammenfassung und
// Intervall-Δ entstehen aus denselben Zeilen und entsprechen damit immer der gewählten Kohorte und Kennzahl.
// Bewusst abweichende Sichten (Nebeneinanderansicht dynamisch/fest, normiertes Band) weisen ihre Grundlage aus.

export interface AnalysisSelection {
  readonly groups: readonly string[];
  readonly fromYear: number;
  readonly toYear: number;
  readonly cohort: 'dynamic' | 'fixed';
  readonly indicator: 'original' | 'quantile';
}

export type SelectionAdjustment = 'FIXED_NEEDS_TWO_YEARS' | 'FIXED_NOT_IN_AGGREGATE' | 'QUANTILE_NOT_FOR_FIXED' | 'QUANTILE_NOT_IN_AGGREGATE' | 'PERIOD_ADJUSTED' | 'GROUPS_ADJUSTED';

export interface SelectionContext {
  readonly years: readonly number[];
  readonly groupKeys: readonly string[];
  readonly mode: 'individual' | 'aggregate';
}

/**
 * Macht eine Auswahl gültig: Eine nicht verfügbare feste Kohorte (Einjahreszeitraum, Aggregatmodus) oder
 * Quantilkontrolle (feste Kohorte, Aggregatmodus) bleibt nie aktiv; jede Anpassung wird benannt.
 */
export function normalizeSelection(sel: AnalysisSelection, ctx: SelectionContext): { readonly selection: AnalysisSelection; readonly adjustments: readonly SelectionAdjustment[] } {
  const adjustments: SelectionAdjustment[] = [];
  let { fromYear, toYear, cohort, indicator } = sel;
  const ys = ctx.years;
  if (ys.length > 0 && (!ys.includes(fromYear) || !ys.includes(toYear) || fromYear > toYear)) {
    const f = ys.includes(fromYear) ? fromYear : ys[0]!;
    const t = ys.includes(toYear) ? toYear : ys[ys.length - 1]!;
    fromYear = Math.min(f, t);
    toYear = Math.max(f, t);
    adjustments.push('PERIOD_ADJUSTED');
  }
  const groups = sel.groups.filter((k) => ctx.groupKeys.includes(k));
  if (groups.length !== sel.groups.length) adjustments.push('GROUPS_ADJUSTED');
  if (cohort === 'fixed' && ctx.mode === 'aggregate') {
    cohort = 'dynamic';
    adjustments.push('FIXED_NOT_IN_AGGREGATE');
  } else if (cohort === 'fixed' && fromYear >= toYear) {
    cohort = 'dynamic';
    adjustments.push('FIXED_NEEDS_TWO_YEARS');
  }
  if (indicator === 'quantile' && ctx.mode === 'aggregate') {
    indicator = 'original';
    adjustments.push('QUANTILE_NOT_IN_AGGREGATE');
  } else if (indicator === 'quantile' && cohort === 'fixed') {
    indicator = 'original';
    adjustments.push('QUANTILE_NOT_FOR_FIXED');
  }
  return { selection: { groups, fromYear, toYear, cohort, indicator }, adjustments };
}

export interface SeriesPoint {
  readonly year: number;
  readonly value: Rational | null;
  readonly num: number | null;
  readonly n: number;
  readonly status: CellStatus;
  readonly reasons: readonly ReasonCode[];
}
export interface SeriesDelta {
  readonly fromYear: number;
  readonly toYear: number;
  readonly value: Rational | null;
  readonly num: number | null;
  readonly classification: Classification | null;
  readonly reasons: readonly ReasonCode[];
}
export interface Series {
  readonly key: string;
  readonly label: string;
  readonly slot: number;
  readonly points: readonly SeriesPoint[];
  readonly deltas: readonly SeriesDelta[];
  readonly breaks: readonly number[];
}

/** Berechnungsgrundlage aller Darstellungen dieser Auswahl. */
export interface PresentationBasis {
  readonly cohort: 'dynamic' | 'fixed' | 'aggregate';
  readonly indicator: 'original' | 'quantile';
  readonly fromYear: number;
  readonly toYear: number;
}

/** Eine Zeile je Gruppe und Jahr – Werte der GEWÄHLTEN Kohorte und Kennzahl. */
export interface ResultRow {
  readonly groupKey: string;
  readonly label: string;
  readonly slot: number;
  readonly year: number;
  readonly status: CellStatus;
  /** n der gewählten Kohorte (feste Kohorte: Mitglieder mit gültigem Wert). */
  readonly n: number;
  /** Nur dynamische Kohorte (Analystenansicht); sonst null. */
  readonly minCents: bigint | null;
  readonly maxCents: bigint | null;
  readonly median: Rational | null;
  readonly rangeCents: bigint | null;
  /** Original-RPBD der gewählten Kohorte. */
  readonly rpbd: Rational | null;
  /** Experimenteller Indikator, nur dynamische Kohorte. */
  readonly quantile: Rational | null;
  /** Gewählte Kennzahl (rpbd oder quantile). */
  readonly value: Rational | null;
  /** Vorjahres-Δ der gewählten Kennzahl in derselben Kohorte, nur innerhalb des Zeitraums. */
  readonly delta: Rational | null;
  /** Nur Original-RPBD (der experimentelle Indikator wird nicht eingestuft). */
  readonly classification: Classification | null;
  /** Nur dynamische Kohorte. */
  readonly composition: Composition | null;
  /** Nur feste Kohorte: Anteil an der dynamischen Menge. */
  readonly coverage: Rational | null;
  readonly reasons: readonly ReasonCode[];
  readonly deltaReasons: readonly ReasonCode[];
}

export interface IntervalRow {
  readonly groupKey: string;
  readonly label: string;
  readonly slot: number;
  readonly value: Rational | null;
  readonly perYear: Rational | null;
  readonly classification: Classification | null;
  readonly reasons: readonly ReasonCode[];
  readonly missingYearsInside: readonly number[];
  readonly composition: Composition | null;
  /** Nur feste Kohorte. */
  readonly members: number | null;
}

export interface GroupSummary {
  readonly groupKey: string;
  readonly label: string;
  readonly slot: number;
  /** Letzte berechenbare Zeile im Zeitraum (gewählte Kohorte und Kennzahl). */
  readonly last: ResultRow | null;
  /** Dieselbe Zeile wie im Diagramm und in der Tabelle; null, wenn für diese Grundlage nicht verfügbar. */
  readonly interval: IntervalRow | null;
  readonly breaks: readonly number[];
  readonly members: number | null;
  readonly reasons: readonly ReasonCode[];
}

export interface AnalysisView {
  readonly years: readonly number[];
  readonly selection: AnalysisSelection;
  readonly adjustments: readonly SelectionAdjustment[];
  readonly basis: PresentationBasis;
  readonly rows: readonly ResultRow[];
  /** Diagrammreihen aus `rows` (höchstens MAX_CHART_SERIES Gruppen). */
  readonly series: readonly Series[];
  readonly overflow: readonly string[];
  /** Gewählte Gruppen (dynamische Sicht) – nur für Band und Nebeneinanderansicht, beide mit ausgewiesener Grundlage. */
  readonly groups: readonly GroupView[];
  /** Feste Kohorte je Gruppe über den Zeitraum (Nebeneinanderansicht); leer im Aggregatmodus oder bei einem Jahr. */
  readonly cohorts: readonly CohortResult[];
  /** Intervall-Δ der gewählten Grundlage; null = für diese Grundlage nicht verfügbar (Quantil, Aggregat, ein Jahr). */
  readonly intervals: readonly IntervalRow[] | null;
  readonly summaries: readonly GroupSummary[];
}

const num = (r: Rational | null): number | null => (r === null ? null : toNumber(r));

export function defaultSelection(o: { readonly years: readonly number[]; readonly groups: readonly GroupView[] }): AnalysisSelection {
  const ys = o.years;
  return {
    groups: o.groups.slice(0, MAX_CHART_SERIES).map((g) => g.key),
    fromYear: ys[0] ?? 2000,
    toYear: ys[ys.length - 1] ?? 2000,
    cohort: 'dynamic',
    indicator: 'original'
  };
}

/**
 * Analyse einer Auswahl. `project` = null im Aggregatmodus (dann stammen die Werte aus aggregateOverview).
 * `groupViews` und `years` aus buildOverview bzw. aggregateOverview mit denselben Einstellungen.
 */
export function buildAnalysis(
  project: Project | null,
  settings: AnalysisSettings,
  source: { readonly years: readonly number[]; readonly groups: readonly GroupView[] },
  requested: AnalysisSelection
): AnalysisView {
  const opts = toOptions(settings);
  const mode = project === null ? 'aggregate' : 'individual';
  const { selection: sel, adjustments } = normalizeSelection(requested, { years: source.years, groupKeys: source.groups.map((g) => g.key), mode });
  const years = yearSpan(sel.fromYear, sel.toYear);
  const chosen = source.groups.filter((g) => sel.groups.includes(g.key));
  const slotOf = (g: GroupView, i: number): number => g.slot ?? i;
  const multiYear = sel.fromYear < sel.toYear;
  const cohorts = project && multiYear ? chosen.map((g) => fixedCohort(project, g.key, sel.fromYear, sel.toYear, opts)) : [];
  const basis: PresentationBasis = { cohort: mode === 'aggregate' ? 'aggregate' : sel.cohort, indicator: sel.indicator, fromYear: sel.fromYear, toYear: sel.toYear };

  const rowsFor = (g: GroupView, slot: number): ResultRow[] => {
    if (basis.cohort === 'fixed') {
      const c = cohorts.find((x) => x.groupKey === g.key);
      return years.map((y): ResultRow => {
        const cy = c?.years.find((x) => x.year === y);
        const d = c?.deltas.find((x) => x.toYear === y);
        const base = { groupKey: g.key, label: g.label, slot, year: y, minCents: null, maxCents: null, quantile: null, composition: null };
        if (!cy) {
          return { ...base, status: 'notComputable', n: 0, median: null, rangeCents: null, rpbd: null, value: null, delta: null, classification: null, coverage: null, reasons: c?.reasons ?? [], deltaReasons: [] };
        }
        const inPeriod = y > sel.fromYear;
        return {
          ...base,
          status: cy.rpbd !== null ? 'ok' : 'notComputable',
          n: cy.nFixed,
          median: cy.median,
          rangeCents: cy.rangeCents,
          rpbd: cy.rpbd,
          value: cy.rpbd,
          delta: inPeriod ? (d?.value ?? null) : null,
          classification: inPeriod ? (d?.classification ?? null) : null,
          coverage: cy.coverage,
          reasons: cy.reasons,
          deltaReasons: inPeriod && d && d.value === null ? ['PREVIOUS_NOT_COMPUTABLE'] : []
        };
      });
    }
    const q = sel.indicator === 'quantile';
    return years.map((y): ResultRow => {
      const c = g.years.find((x) => x.year === y) ?? EMPTY_YEAR(y);
      const d = y > sel.fromYear ? g.deltas.find((x) => x.toYear === y) : undefined;
      const value = q ? c.quantile : c.rpbd;
      return {
        groupKey: g.key,
        label: g.label,
        slot,
        year: y,
        status: c.status === 'missing' ? 'missing' : value !== null ? 'ok' : 'notComputable',
        n: c.n,
        minCents: c.minCents,
        maxCents: c.maxCents,
        median: c.median,
        rangeCents: c.rangeCents,
        rpbd: c.rpbd,
        quantile: c.quantile,
        value,
        delta: d ? (q ? d.quantileValue : d.value) : null,
        classification: d && !q ? d.classification : null,
        composition: d?.composition ?? null,
        coverage: null,
        reasons: q ? [...c.reasons, ...c.quantileReasons] : c.reasons,
        deltaReasons: d && c.status !== 'missing' ? d.reasons : []
      };
    });
  };

  const rowsByGroup = chosen.map((g, i) => ({ g, slot: slotOf(g, i), rows: rowsFor(g, slotOf(g, i)) }));
  const rows = rowsByGroup.flatMap((x) => x.rows);
  const series: Series[] = rowsByGroup.slice(0, MAX_CHART_SERIES).map(({ g, slot, rows: rs }) => ({
    key: g.key,
    label: g.label,
    slot,
    breaks: g.breaks,
    points: rs.map((r) => ({ year: r.year, value: r.value, num: num(r.value), n: r.n, status: r.status, reasons: r.reasons })),
    deltas: rs
      .filter((r) => r.year > sel.fromYear)
      .map((r) => ({ fromYear: r.year - 1, toYear: r.year, value: r.delta, num: num(r.delta), classification: r.classification, reasons: r.delta === null ? [...r.deltaReasons, ...(r.status !== 'ok' ? r.reasons : [])] : r.deltaReasons }))
  }));

  let intervals: IntervalRow[] | null = null;
  if (multiYear && basis.indicator === 'original') {
    if (basis.cohort === 'fixed') {
      intervals = rowsByGroup.map(({ g, slot }) => {
        const c = cohorts.find((x) => x.groupKey === g.key)!;
        return { groupKey: g.key, label: g.label, slot, value: c.cumulative, perYear: c.cumulativePerYear, classification: c.cumulativeClassification, reasons: c.reasons, missingYearsInside: [], composition: null, members: c.members };
      });
    } else if (basis.cohort === 'dynamic' && project) {
      intervals = rowsByGroup.map(({ g, slot }) => {
        const iv = intervalDelta(project, g.key, sel.fromYear, sel.toYear, opts);
        return { groupKey: g.key, label: g.label, slot, value: iv.value, perYear: iv.perYear, classification: iv.classification, reasons: iv.reasons, missingYearsInside: iv.missingYearsInside, composition: iv.composition, members: null };
      });
    }
  }

  const summaries: GroupSummary[] = rowsByGroup.map(({ g, slot, rows: rs }) => {
    const c = basis.cohort === 'fixed' ? cohorts.find((x) => x.groupKey === g.key) : undefined;
    return {
      groupKey: g.key,
      label: g.label,
      slot,
      last: [...rs].reverse().find((r) => r.status === 'ok') ?? null,
      interval: intervals?.find((x) => x.groupKey === g.key) ?? null,
      breaks: g.breaks,
      members: c ? c.members : null,
      reasons: c ? c.reasons : []
    };
  });

  return {
    years,
    selection: sel,
    adjustments,
    basis,
    rows,
    series,
    overflow: chosen.slice(MAX_CHART_SERIES).map((g) => g.key),
    groups: chosen,
    cohorts,
    intervals,
    summaries
  };
}

// ---------------------------------------------------------------------------------------------
// Aggregatmodus

export interface AggregateView {
  readonly results: readonly AggregateGroupResult[];
  readonly years: readonly number[];
}

export function buildAggregateView(rows: readonly AggregateRow[], settings: AnalysisSettings): AggregateView {
  const results = analyzeAggregates(rows.map(toAggregateInput), toOptions(settings));
  const all = results.flatMap((r) => r.years.map((y) => y.year));
  const years = all.length ? yearSpan(Math.min(...all), Math.max(...all)) : [];
  return { results, years };
}

/** Aggregatergebnisse in der Form der Übersicht (keine Kohorten, keine Zusammensetzung, kein Quantilindikator). */
export function aggregateOverview(rows: readonly AggregateRow[], settings: AnalysisSettings): { readonly years: readonly number[]; readonly groups: readonly GroupView[] } {
  const { results, years } = buildAggregateView(rows, settings);
  const total = results.length;
  const groups: GroupView[] = results.map((r, gi) => {
    const byYear = new Map(r.years.map((y) => [y.year, y]));
    const cells: YearCell[] = years.map((y) => {
      const a = byYear.get(y);
      if (!a) return EMPTY_YEAR(y);
      return { ...EMPTY_YEAR(y), status: a.rpbd !== null ? 'ok' : 'notComputable', n: a.n, rpbd: a.rpbd, median: a.median, rangeCents: a.rangeCents, reasons: a.reasons };
    });
    const engineDeltas = new Map(r.deltas.map((d) => [d.toYear, d]));
    const deltas: DeltaCell[] = years.slice(1).map((y) => {
      const d = engineDeltas.get(y);
      return d
        ? { fromYear: d.fromYear, toYear: d.toYear, value: d.value, quantileValue: null, classification: d.classification, reasons: d.reasons, composition: null, definitionChanged: false }
        : { fromYear: y - 1, toYear: y, value: null, quantileValue: null, classification: null, reasons: ['YEAR_GAP'], composition: null, definitionChanged: false };
    });
    const latest = [...cells].reverse().find((c) => c.status === 'ok') ?? null;
    const latestDelta = latest ? (deltas.find((d) => d.toYear === latest.year) ?? null) : null;
    return { key: r.groupKey, label: r.groupKey, meta: { key: r.groupKey, label: r.groupKey }, slot: total <= MAX_CHART_SERIES ? gi : null, years: cells, deltas, latest, latestDelta, breaks: [] };
  });
  return { years, groups };
}
