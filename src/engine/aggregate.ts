/**
 * Modus B: Aggregatdaten – Methodenversion RPBD-AGGREGATE-1 (Spez. v1 §3.4).
 * Berechnet die ursprüngliche RPBD aus n, Min, Max, Median ohne Individualdaten.
 * Nicht verfügbar (AGGREGATE_MODE_LIMITATION): Kohorten, Zusammensetzung, RPBD_Q, Simulation.
 *
 * Konsistenzprüfung exakt: Neben den Bedingungen der Spezifikation (n ≥ 2, 0 < Min ≤ Median ≤ Max,
 * n = 2 ⇒ Median = (Min+Max)/2) wird der zulässige Bereich des Mittelwerts aus n, Min, Median, Max
 * hergeleitet (docs/method.md, Abschnitt 6). Mittelwerte werden mit ±½ Cent Rundungstoleranz geprüft.
 */
import type { ReasonCode } from '../domain/codes';
import { METHOD_VERSIONS, type AnalysisOptions, type Basis, type Classification } from '../domain/types';
import { isValidYear } from '../domain/validate';
import { add, cmp, div, mul, rat, sub, type Rational } from '../math/rational';
import { DEFAULT_OPTIONS, classify, validateOptions } from './analyze';

export interface AggregateInput {
  readonly groupKey: string;
  readonly year: number;
  readonly basis: Basis;
  readonly n: number;
  readonly minCents: bigint;
  readonly maxCents: bigint;
  /** 2 × Median in Cent (der Median kann auf einen halben Cent fallen). */
  readonly median2Cents: bigint;
  /** Optionaler Mittelwert in Cent, als exakter Bruch (Eingabe i. d. R. auf Cent gerundet). */
  readonly mean?: Rational | null;
}

export interface AggregateCheck {
  readonly ok: boolean;
  readonly reasons: readonly ReasonCode[];
  /** Zulässiger Mittelwertbereich (ohne Toleranz), falls herleitbar. */
  readonly meanRange: readonly [Rational, Rational] | null;
}

const HALF_CENT = rat(1n, 2n);

/** Exakter zulässiger Bereich des arithmetischen Mittels bei gegebenem n, Min, Median, Max. */
export function feasibleMeanRange(n: number, min: bigint, median2: bigint, max: bigint): [Rational, Rational] {
  const N = BigInt(n);
  const mn = rat(min);
  const mx = rat(max);
  const md = rat(median2, 2n);
  if (n === 2) return [md, md];
  if (n % 2 === 1) {
    const m = BigInt((n - 1) / 2);
    const fixed = add(add(mn, md), mx);
    const lo = add(fixed, mul(rat(m - 1n), add(mn, md)));
    const hi = add(fixed, mul(rat(m - 1n), add(md, mx)));
    return [div(lo, rat(N)), div(hi, rat(N))];
  }
  const m = BigInt(n / 2);
  const fixed = add(add(mn, mx), mul(rat(2n), md));
  const lo = add(fixed, mul(rat(m - 2n), add(mn, md)));
  const hi = add(fixed, mul(rat(m - 2n), add(md, mx)));
  return [div(lo, rat(N)), div(hi, rat(N))];
}

export function checkAggregate(a: AggregateInput): AggregateCheck {
  const reasons: ReasonCode[] = [];
  if (!Number.isSafeInteger(a.n) || a.n < 2) return { ok: false, reasons: ['INSUFFICIENT_N'], meanRange: null };
  if (a.minCents <= 0n || !isValidYear(a.year)) return { ok: false, reasons: ['INVALID_VALUE'], meanRange: null };
  const twoMin = 2n * a.minCents;
  const twoMax = 2n * a.maxCents;
  if (a.minCents > a.maxCents || a.median2Cents < twoMin || a.median2Cents > twoMax) {
    return { ok: false, reasons: ['AGGREGATE_INCONSISTENT'], meanRange: null };
  }
  if (a.n % 2 === 1 && a.median2Cents % 2n !== 0n) reasons.push('AGGREGATE_INCONSISTENT'); // ungerades n: Median ist ein Einzelwert in Cent
  if (a.n === 2 && a.median2Cents !== a.minCents + a.maxCents) reasons.push('AGGREGATE_INCONSISTENT');
  const range = feasibleMeanRange(a.n, a.minCents, a.median2Cents, a.maxCents);
  if (a.mean !== undefined && a.mean !== null) {
    const lo = sub(range[0], HALF_CENT);
    const hi = add(range[1], HALF_CENT);
    if (cmp(a.mean, lo) < 0 || cmp(a.mean, hi) > 0) reasons.push('AGGREGATE_INCONSISTENT');
  }
  const uniq = [...new Set(reasons)];
  return { ok: uniq.length === 0, reasons: uniq, meanRange: range };
}

export interface AggregateYear {
  readonly year: number;
  readonly n: number;
  readonly rpbd: Rational | null;
  readonly median: Rational | null;
  readonly rangeCents: bigint | null;
  readonly reasons: readonly ReasonCode[];
}
export interface AggregateDelta {
  readonly fromYear: number;
  readonly toYear: number;
  readonly value: Rational | null;
  readonly classification: Classification | null;
  readonly reasons: readonly ReasonCode[];
}
export interface AggregateGroupResult {
  readonly methodVersion: typeof METHOD_VERSIONS.aggregate;
  readonly groupKey: string;
  readonly basis: Basis;
  readonly years: readonly AggregateYear[];
  readonly deltas: readonly AggregateDelta[];
  /** Funktionen, die im Aggregatmodus nicht verfügbar sind. */
  readonly unavailable: readonly ('COHORT' | 'COMPOSITION' | 'QUANTILE' | 'SIMULATION')[];
}

export class AggregateDuplicateError extends Error {
  constructor(readonly groupKey: string, readonly year: number) {
    super(`aggregate: duplicate entry for group/year/basis`);
  }
}

export function analyzeAggregates(inputs: readonly AggregateInput[], opts: AnalysisOptions = DEFAULT_OPTIONS): AggregateGroupResult[] {
  validateOptions(opts);
  const byGroup = new Map<string, Map<number, AggregateInput>>();
  for (const a of inputs) {
    if (a.basis !== opts.basis) continue; // Kennzahlen verschiedener Basen nicht mischen
    let g = byGroup.get(a.groupKey);
    if (!g) byGroup.set(a.groupKey, (g = new Map()));
    if (g.has(a.year)) throw new AggregateDuplicateError(a.groupKey, a.year);
    g.set(a.year, a);
  }
  const keys = [...byGroup.keys()].sort();
  return keys.map((k) => {
    const g = byGroup.get(k)!;
    const ys = [...g.keys()].sort((a, b) => a - b);
    const years: AggregateYear[] = ys.map((y) => {
      const a = g.get(y)!;
      const c = checkAggregate(a);
      if (!c.ok) return { year: y, n: a.n, rpbd: null, median: null, rangeCents: null, reasons: c.reasons };
      const med = rat(a.median2Cents, 2n);
      return { year: y, n: a.n, rpbd: div(rat(a.maxCents - a.minCents), med), median: med, rangeCents: a.maxCents - a.minCents, reasons: [] };
    });
    const deltas: AggregateDelta[] = [];
    for (let i = 1; i < years.length; i++) {
      const p = years[i - 1]!;
      const c = years[i]!;
      if (p.year !== c.year - 1) {
        deltas.push({ fromYear: c.year - 1, toYear: c.year, value: null, classification: null, reasons: ['YEAR_GAP'] });
        continue;
      }
      if (p.rpbd === null || c.rpbd === null) {
        deltas.push({ fromYear: p.year, toYear: c.year, value: null, classification: null, reasons: ['PREVIOUS_NOT_COMPUTABLE'] });
        continue;
      }
      const v = sub(c.rpbd, p.rpbd);
      // Zusammensetzung unbekannt: Hinweis AGGREGATE_MODE_LIMITATION
      deltas.push({ fromYear: p.year, toYear: c.year, value: v, classification: classify(v, opts.epsilon), reasons: ['AGGREGATE_MODE_LIMITATION'] });
    }
    return {
      methodVersion: METHOD_VERSIONS.aggregate,
      groupKey: k,
      basis: opts.basis,
      years,
      deltas,
      unavailable: ['COHORT', 'COMPOSITION', 'QUANTILE', 'SIMULATION']
    };
  });
}
