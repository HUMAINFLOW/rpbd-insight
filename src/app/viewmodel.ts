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
// Analyse mit Filtern

export interface AnalysisSelection {
  readonly groups: readonly string[];
  readonly fromYear: number;
  readonly toYear: number;
  readonly cohort: 'dynamic' | 'fixed';
  readonly indicator: 'original' | 'quantile';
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

export interface AnalysisView {
  readonly years: readonly number[];
  readonly selection: AnalysisSelection;
  /** Diagrammreihen (höchstens MAX_CHART_SERIES). */
  readonly series: readonly Series[];
  /** Ausgewählte Gruppen, die wegen der Reihengrenze nicht im Diagramm stehen (nur Tabelle). */
  readonly overflow: readonly string[];
  readonly groups: readonly GroupView[];
  /** Feste Kohorte je Gruppe über das gewählte Intervall (für die Nebeneinanderansicht). */
  readonly cohorts: readonly CohortResult[];
  /** Ausdrücklich gewähltes Intervall-Δ (Paper Gl. 5) je Gruppe. */
  readonly intervals: readonly IntervalDeltaResult[];
}

const num = (r: Rational | null): number | null => (r === null ? null : toNumber(r));

export function defaultSelection(o: Overview): AnalysisSelection {
  const ys = o.years;
  return {
    groups: o.groups.slice(0, MAX_CHART_SERIES).map((g) => g.key),
    fromYear: ys[0] ?? 2000,
    toYear: ys[ys.length - 1] ?? 2000,
    cohort: 'dynamic',
    indicator: 'original'
  };
}

export function buildAnalysis(project: Project, settings: AnalysisSettings, overview: Overview, sel: AnalysisSelection): AnalysisView {
  const opts = toOptions(settings);
  const years = yearSpan(sel.fromYear, sel.toYear);
  const chosen = overview.groups.filter((g) => sel.groups.includes(g.key));
  const charted = chosen.slice(0, MAX_CHART_SERIES);
  const validInterval = sel.fromYear < sel.toYear;
  const cohorts = validInterval ? chosen.map((g) => fixedCohort(project, g.key, sel.fromYear, sel.toYear, opts)) : [];
  const intervals = validInterval ? chosen.map((g) => intervalDelta(project, g.key, sel.fromYear, sel.toYear, opts)) : [];
  const series: Series[] = charted.map((g, i) => {
    const slot = g.slot ?? i;
    if (sel.cohort === 'fixed') {
      const c = cohorts.find((x) => x.groupKey === g.key);
      const points: SeriesPoint[] = years.map((y) => {
        const cy = c?.years.find((x) => x.year === y);
        if (!cy) return { year: y, value: null, num: null, n: 0, status: 'missing', reasons: c?.reasons ?? [] };
        return { year: y, value: cy.rpbd, num: num(cy.rpbd), n: cy.nFixed, status: cy.rpbd !== null ? 'ok' : 'notComputable', reasons: cy.reasons };
      });
      const deltas: SeriesDelta[] = (c?.deltas ?? []).map((d) => ({ fromYear: d.fromYear, toYear: d.toYear, value: d.value, num: num(d.value), classification: d.classification, reasons: [] }));
      return { key: g.key, label: g.label, slot, points, deltas, breaks: g.breaks };
    }
    const q = sel.indicator === 'quantile';
    const points: SeriesPoint[] = years.map((y) => {
      const c = g.years.find((x) => x.year === y) ?? EMPTY_YEAR(y);
      const value = q ? c.quantile : c.rpbd;
      const reasons = q ? [...c.reasons, ...c.quantileReasons] : c.reasons;
      return { year: y, value, num: num(value), n: c.n, status: c.status === 'missing' ? 'missing' : value !== null ? 'ok' : 'notComputable', reasons };
    });
    const deltas: SeriesDelta[] = g.deltas
      .filter((d) => d.toYear > sel.fromYear && d.toYear <= sel.toYear)
      .map((d) => {
        const value = q ? d.quantileValue : d.value;
        return { fromYear: d.fromYear, toYear: d.toYear, value, num: num(value), classification: q ? null : d.classification, reasons: d.reasons };
      });
    return { key: g.key, label: g.label, slot, points, deltas, breaks: g.breaks };
  });
  return {
    years,
    selection: sel,
    series,
    overflow: chosen.slice(MAX_CHART_SERIES).map((g) => g.key),
    groups: chosen,
    cohorts,
    intervals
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

/** Diagrammreihen aus Gruppenansichten (für den Aggregatmodus: nur dynamische Werte, keine Kohorten). */
export function seriesFromGroups(groups: readonly GroupView[], sel: Pick<AnalysisSelection, 'groups' | 'fromYear' | 'toYear'>): Series[] {
  const years = yearSpan(sel.fromYear, sel.toYear);
  return groups
    .filter((g) => sel.groups.includes(g.key))
    .slice(0, MAX_CHART_SERIES)
    .map((g, i) => ({
      key: g.key,
      label: g.label,
      slot: g.slot ?? i,
      breaks: g.breaks,
      points: years.map((y) => {
        const c = g.years.find((x) => x.year === y) ?? EMPTY_YEAR(y);
        return { year: y, value: c.rpbd, num: num(c.rpbd), n: c.n, status: c.status, reasons: c.reasons };
      }),
      deltas: g.deltas
        .filter((d) => d.toYear > sel.fromYear && d.toYear <= sel.toYear)
        .map((d) => ({ fromYear: d.fromYear, toYear: d.toYear, value: d.value, num: num(d.value), classification: d.classification, reasons: d.reasons }))
    }));
}
