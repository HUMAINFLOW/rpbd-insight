/**
 * PURE RPBD ENGINE – Methodenversion RPBD-ORIGINAL-1 (Spez. v1 §4.1–4.2, §4.4–4.5; Nachtrag N1).
 * Frei von DOM, Netzwerk, Uhr, Zufall und UI-Texten. Eingaben werden nie verändert.
 */
import type { ReasonCode } from '../domain/codes';
import {
  METHOD_VERSIONS,
  RESULT_SCHEMA,
  type AnalysisOptions,
  type AnalysisResult,
  type Basis,
  type Classification,
  type Composition,
  type DeltaResult,
  type GroupMeta,
  type GroupResult,
  type Observation,
  type Project,
  type QuantileResult,
  type YearResult
} from '../domain/types';
import { assertValidProject, isValidYear } from '../domain/validate';
import { cmp, div, neg, rat, sign, sub, toFractionString, type Rational } from '../math/rational';
import { mean, median, quantileType7, sortCents } from './stats';

export const DEFAULT_EPSILON: Rational = rat(1n, 100n);
export const QUANTILE_MIN_N = 10;
const P10 = rat(1n, 10n);
const P90 = rat(9n, 10n);

export const DEFAULT_OPTIONS: AnalysisOptions = Object.freeze({
  basis: 'TOTAL',
  epsilon: DEFAULT_EPSILON,
  totalPolicy: 'block',
  quantileMinN: QUANTILE_MIN_N
});

export function validateOptions(o: AnalysisOptions): void {
  if (o.basis !== 'BASE' && o.basis !== 'TOTAL') throw new RangeError('options.basis');
  if (sign(o.epsilon) < 0) throw new RangeError('options.epsilon must be >= 0');
  if (o.totalPolicy !== 'block' && o.totalPolicy !== 'excludeRows') throw new RangeError('options.totalPolicy');
  if (!Number.isInteger(o.quantileMinN) || o.quantileMinN < QUANTILE_MIN_N) {
    throw new RangeError(`options.quantileMinN must be an integer >= ${QUANTILE_MIN_N}`);
  }
}

/** Klassifikation, exakt; Grenzen inklusiv stabil (Spez. §4.2, Test M09). */
export function classify(delta: Rational, epsilon: Rational): Classification {
  if (cmp(delta, epsilon) > 0) return 'DIVERGENCE';
  if (cmp(delta, neg(epsilon)) < 0) return 'CONVERGENCE';
  return 'STABLE';
}

/** Personenschlüssel je ID-Modus (Spez. §3.2, E-07). */
export function personKey(o: Observation, idMode: Project['idMode']): string {
  return idMode === 'global' ? o.employeeId : `${o.groupKey}\u0000${o.employeeId}`;
}

type PayResult = { readonly value: bigint } | { readonly reason: ReasonCode };

export function payOf(o: Observation, basis: Basis): PayResult {
  if (typeof o.baseCents !== 'bigint' || o.baseCents <= 0n) return { reason: 'MISSING_BASE' };
  if (basis === 'BASE') return { value: o.baseCents };
  if (o.allowanceCents === null) return { reason: 'MISSING_COMPONENT' };
  if (o.allowanceCents < 0n) return { reason: 'INVALID_VALUE' };
  return { value: o.baseCents + o.allowanceCents };
}

/** Interne Jahresberechnung mit Personenschlüsseln (nicht Teil des exportierten Ergebnisses). */
interface YearComputation {
  readonly result: YearResult;
  readonly keys: ReadonlySet<string> | null; // null, wenn das Jahr blockiert ist
}

function quantileOf(sorted: readonly bigint[], med: Rational, minN: number, upstream: readonly ReasonCode[]): QuantileResult {
  const base = { experimental: true as const, methodVersion: METHOD_VERSIONS.quantile };
  if (upstream.length > 0) return { ...base, p10: null, p90: null, value: null, reasons: upstream };
  if (sorted.length < minN) return { ...base, p10: null, p90: null, value: null, reasons: ['QUANTILE_N_TOO_SMALL'] };
  const p10 = quantileType7(sorted, P10);
  const p90 = quantileType7(sorted, P90);
  return { ...base, p10, p90, value: div(sub(p90, p10), med), reasons: [] };
}

export function computeYear(
  year: number,
  rows: readonly Observation[],
  opts: AnalysisOptions,
  idMode: Project['idMode']
): YearComputation {
  const values: bigint[] = [];
  const keys = new Set<string>();
  const excluded: Partial<Record<ReasonCode, number>> = {};
  let nExcluded = 0;
  for (const o of rows) {
    const p = payOf(o, opts.basis);
    if ('reason' in p) {
      excluded[p.reason] = (excluded[p.reason] ?? 0) + 1;
      nExcluded++;
    } else {
      values.push(p.value);
      keys.add(personKey(o, idMode));
    }
  }
  const blocked = opts.basis === 'TOTAL' && opts.totalPolicy === 'block' && (excluded.MISSING_COMPONENT ?? 0) > 0;
  const empty = {
    minCents: null,
    maxCents: null,
    rangeCents: null,
    median: null,
    mean: null,
    rpbd: null
  };
  if (blocked) {
    const reasons: ReasonCode[] = ['MISSING_COMPONENT'];
    return {
      keys: null,
      result: { year, n: values.length, nExcluded, excluded, ...empty, reasons, quantile: quantileOf([], rat(1n), opts.quantileMinN, reasons) }
    };
  }
  const reasons: ReasonCode[] = [];
  if (nExcluded > 0) for (const r of Object.keys(excluded) as ReasonCode[]) reasons.push(r);
  if (values.length < 2) {
    const r: ReasonCode[] = ['INSUFFICIENT_N', ...reasons];
    return {
      keys,
      result: { year, n: values.length, nExcluded, excluded, ...empty, reasons: r, quantile: quantileOf([], rat(1n), opts.quantileMinN, ['INSUFFICIENT_N']) }
    };
  }
  const sorted = sortCents(values);
  const minCents = sorted[0]!;
  const maxCents = sorted[sorted.length - 1]!;
  const med = median(sorted);
  if (sign(med) <= 0) {
    const r: ReasonCode[] = ['NON_POSITIVE_MEDIAN', ...reasons];
    return {
      keys,
      result: { year, n: values.length, nExcluded, excluded, ...empty, minCents, maxCents, rangeCents: maxCents - minCents, reasons: r, quantile: quantileOf([], rat(1n), opts.quantileMinN, ['NON_POSITIVE_MEDIAN']) }
    };
  }
  const rpbd = div(rat(maxCents - minCents), med);
  return {
    keys,
    result: {
      year,
      n: values.length,
      nExcluded,
      excluded,
      minCents,
      maxCents,
      rangeCents: maxCents - minCents,
      median: med,
      mean: mean(values),
      rpbd,
      reasons,
      quantile: quantileOf(sorted, med, opts.quantileMinN, [])
    }
  };
}

function compositionOf(prev: ReadonlySet<string>, cur: ReadonlySet<string>): Composition {
  let stayed = 0;
  for (const k of cur) if (prev.has(k)) stayed++;
  return { joined: cur.size - stayed, left: prev.size - stayed, stayed };
}

export function definitionChangedBetween(meta: GroupMeta | undefined, fromYear: number, toYear: number): boolean {
  return (meta?.definitionBreaks ?? []).some((y) => y > fromYear && y <= toYear);
}

export interface GroupComputation {
  readonly result: GroupResult;
  readonly years: ReadonlyMap<number, YearComputation>;
}

export function computeGroup(
  meta: GroupMeta,
  observations: readonly Observation[],
  opts: AnalysisOptions,
  idMode: Project['idMode']
): GroupComputation {
  const byYear = new Map<number, Observation[]>();
  for (const o of observations) {
    if (o.groupKey !== meta.key) continue;
    const list = byYear.get(o.year);
    if (list) list.push(o);
    else byYear.set(o.year, [o]);
  }
  const yearsSorted = [...byYear.keys()].sort((a, b) => a - b);
  const comps = new Map<number, YearComputation>();
  for (const y of yearsSorted) comps.set(y, computeYear(y, byYear.get(y)!, opts, idMode));

  const deltas: DeltaResult[] = [];
  for (let i = 1; i < yearsSorted.length; i++) {
    const y = yearsSorted[i]!;
    const definitionChanged = definitionChangedBetween(meta, y - 1, y);
    if (yearsSorted[i - 1] !== y - 1) {
      deltas.push({
        fromYear: y - 1,
        toYear: y,
        value: null,
        classification: null,
        reasons: ['YEAR_GAP'],
        composition: null,
        definitionChanged,
        quantileValue: null
      });
      continue;
    }
    const prev = comps.get(y - 1)!;
    const cur = comps.get(y)!;
    const composition = prev.keys && cur.keys ? compositionOf(prev.keys, cur.keys) : null;
    const reasons: ReasonCode[] = [];
    if (prev.result.rpbd === null) reasons.push('PREVIOUS_NOT_COMPUTABLE');
    if (cur.result.rpbd === null) for (const r of cur.result.reasons) if (!reasons.includes(r)) reasons.push(r);
    if (composition && (composition.joined > 0 || composition.left > 0)) reasons.push('COMPOSITION_CHANGED');
    if (definitionChanged) reasons.push('GROUP_DEFINITION_CHANGED');
    let value: Rational | null = null;
    let classification: Classification | null = null;
    let quantileValue: Rational | null = null;
    if (prev.result.rpbd !== null && cur.result.rpbd !== null) {
      value = sub(cur.result.rpbd, prev.result.rpbd);
      classification = classify(value, opts.epsilon);
      const qp = prev.result.quantile.value;
      const qc = cur.result.quantile.value;
      if (qp !== null && qc !== null) {
        quantileValue = sub(qc, qp);
        const cq = classify(quantileValue, opts.epsilon);
        const opposite =
          (classification === 'DIVERGENCE' && cq === 'CONVERGENCE') ||
          (classification === 'CONVERGENCE' && cq === 'DIVERGENCE');
        if (opposite) reasons.push('EXTREME_TREND_DIVERGENCE');
      }
    }
    deltas.push({ fromYear: y - 1, toYear: y, value, classification, reasons, composition, definitionChanged, quantileValue });
  }
  return {
    result: { groupKey: meta.key, label: meta.label, years: yearsSorted.map((y) => comps.get(y)!.result), deltas },
    years: comps
  };
}

function groupMetas(project: Project): GroupMeta[] {
  const metas = new Map<string, GroupMeta>();
  for (const g of project.groups) metas.set(g.key, g);
  for (const o of project.observations) if (!metas.has(o.groupKey)) metas.set(o.groupKey, { key: o.groupKey, label: o.groupKey });
  return [...metas.values()].sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
}

/**
 * Hauptfunktion: analysiert alle Gruppen eines Projekts (dynamische Kohorte).
 * Wirft ProjectValidationError, wenn das Projekt eine Invariante verletzt (AP01.1: keine Rechnung auf ungültigen Daten).
 */
export function analyze(project: Project, opts: AnalysisOptions = DEFAULT_OPTIONS): AnalysisResult {
  validateOptions(opts);
  assertValidProject(project);
  const groups = groupMetas(project).map((m) => computeGroup(m, project.observations, opts, project.idMode).result);
  return {
    kind: 'AnalysisResult',
    schemaVersion: RESULT_SCHEMA,
    methodVersions: METHOD_VERSIONS,
    options: {
      basis: opts.basis,
      epsilon: toFractionString(opts.epsilon),
      totalPolicy: opts.totalPolicy,
      quantileMinN: opts.quantileMinN
    },
    groups
  };
}

export interface IntervalDeltaResult {
  readonly groupKey: string;
  readonly fromYear: number;
  readonly toYear: number;
  readonly value: Rational | null;
  /** Durchschnitt je Jahr = Differenz / (b − a); keine CAGR (Spez. §4.2, Paper Gl. 6). */
  readonly perYear: Rational | null;
  readonly classification: Classification | null;
  readonly reasons: readonly ReasonCode[];
  readonly missingYearsInside: readonly number[];
  readonly composition: Composition | null;
  readonly definitionChanged: boolean;
}

/** Kumulative Differenz RPBD(b) − RPBD(a) für ausdrücklich gewählte Jahre (Spez. §4.2, Paper Gl. 5). */
export function intervalDelta(
  project: Project,
  groupKey: string,
  fromYear: number,
  toYear: number,
  opts: AnalysisOptions = DEFAULT_OPTIONS
): IntervalDeltaResult {
  validateOptions(opts);
  const base = { groupKey, fromYear, toYear, value: null, perYear: null, classification: null, missingYearsInside: [], composition: null, definitionChanged: false };
  // Jahresgrenzen VOR jeder jahresweisen Schleife (AP01.1): höchstens YEAR_MAX − YEAR_MIN Iterationen
  if (!isValidYear(fromYear) || !isValidYear(toYear) || fromYear >= toYear) {
    return { ...base, reasons: ['INTERVAL_INVALID'] };
  }
  assertValidProject(project);
  const meta = groupMetas(project).find((g) => g.key === groupKey) ?? { key: groupKey, label: groupKey };
  const gc = computeGroup(meta, project.observations, opts, project.idMode);
  const a = gc.years.get(fromYear);
  const b = gc.years.get(toYear);
  const missingYearsInside: number[] = [];
  for (let y = fromYear + 1; y < toYear; y++) if (!gc.years.has(y)) missingYearsInside.push(y);
  const definitionChanged = definitionChangedBetween(meta, fromYear, toYear);
  const reasons: ReasonCode[] = [];
  if (!a || !b) return { ...base, missingYearsInside, definitionChanged, reasons: ['YEAR_GAP'] };
  if (a.result.rpbd === null) reasons.push('PREVIOUS_NOT_COMPUTABLE');
  if (b.result.rpbd === null) for (const r of b.result.reasons) if (!reasons.includes(r)) reasons.push(r);
  const composition = a.keys && b.keys ? compositionOf(a.keys, b.keys) : null;
  if (composition && (composition.joined > 0 || composition.left > 0)) reasons.push('COMPOSITION_CHANGED');
  if (definitionChanged) reasons.push('GROUP_DEFINITION_CHANGED');
  if (a.result.rpbd === null || b.result.rpbd === null) {
    return { ...base, missingYearsInside, composition, definitionChanged, reasons };
  }
  const value = sub(b.result.rpbd, a.result.rpbd);
  return {
    groupKey,
    fromYear,
    toYear,
    value,
    perYear: div(value, rat(BigInt(toYear - fromYear))),
    classification: classify(value, opts.epsilon),
    reasons,
    missingYearsInside,
    composition,
    definitionChanged
  };
}
