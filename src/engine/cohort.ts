/**
 * Feste Kohorte – Methodenversion COHORT-1 (Spez. v1 §4.3).
 * Mitglieder = Schnittmenge der Personen mit gültigem Entgeltwert in JEDEM Jahr des Intervalls [from, to].
 */
import type { ReasonCode } from '../domain/codes';
import { METHOD_VERSIONS, type AnalysisOptions, type Classification, type Project } from '../domain/types';
import { assertValidProject, isValidYear } from '../domain/validate';
import { cmp, div, rat, sub, type Rational } from '../math/rational';
import { DEFAULT_OPTIONS, classify, definitionChangedBetween, payOf, personKey, validateOptions } from './analyze';
import { mean, median, sortCents } from './stats';

export interface CohortYear {
  readonly year: number;
  readonly nFixed: number;
  readonly nDynamic: number;
  /** Anteil der festen Kohorte an der dynamischen Menge (nFixed / nDynamic). */
  readonly coverage: Rational | null;
  readonly median: Rational | null;
  readonly mean: Rational | null;
  readonly rangeCents: bigint | null;
  readonly rpbd: Rational | null;
  readonly reasons: readonly ReasonCode[];
}

export interface CohortDelta {
  readonly fromYear: number;
  readonly toYear: number;
  readonly value: Rational | null;
  readonly classification: Classification | null;
}

export interface CohortResult {
  readonly methodVersion: typeof METHOD_VERSIONS.cohort;
  readonly groupKey: string;
  readonly fromYear: number;
  readonly toYear: number;
  readonly members: number;
  readonly years: readonly CohortYear[];
  readonly deltas: readonly CohortDelta[];
  readonly cumulative: Rational | null;
  /** Durchschnitt je Jahr = cumulative / (toYear − fromYear); keine CAGR (wie intervalDelta, AP02.1 F-06). */
  readonly cumulativePerYear: Rational | null;
  /** Einstufung von cumulative mit ε (wie intervalDelta, AP02.1 F-06). */
  readonly cumulativeClassification: Classification | null;
  readonly definitionChanged: boolean;
  readonly reasons: readonly ReasonCode[];
  /** Nur für die Analystenansicht; nie in geschützte Ausgaben übernehmen. */
  readonly memberKeys: readonly string[];
}

const LOW_COVERAGE = rat(1n, 2n);

export function fixedCohort(
  project: Project,
  groupKey: string,
  fromYear: number,
  toYear: number,
  opts: AnalysisOptions = DEFAULT_OPTIONS
): CohortResult {
  validateOptions(opts);
  const meta = project.groups.find((g) => g.key === groupKey);
  const definitionChanged = definitionChangedBetween(meta, fromYear, toYear);
  const empty = {
    methodVersion: METHOD_VERSIONS.cohort,
    groupKey,
    fromYear,
    toYear,
    members: 0,
    years: [],
    deltas: [],
    cumulative: null,
    cumulativePerYear: null,
    cumulativeClassification: null,
    definitionChanged,
    memberKeys: []
  };
  // Jahresgrenzen VOR der jahresweisen Schleife (AP01.1)
  if (!isValidYear(fromYear) || !isValidYear(toYear) || fromYear >= toYear) {
    return { ...empty, reasons: ['INTERVAL_INVALID'] };
  }
  assertValidProject(project);
  const years: number[] = [];
  for (let y = fromYear; y <= toYear; y++) years.push(y);

  // Gültige Werte je Jahr und Person
  const perYear = new Map<number, Map<string, bigint>>();
  const observed = new Set<number>();
  let missingComponent = 0;
  for (const o of project.observations) {
    if (o.groupKey !== groupKey || o.year < fromYear || o.year > toYear) continue;
    observed.add(o.year);
    const p = payOf(o, opts.basis);
    if ('reason' in p) {
      if (p.reason === 'MISSING_COMPONENT') missingComponent++;
      continue;
    }
    let m = perYear.get(o.year);
    if (!m) perYear.set(o.year, (m = new Map()));
    m.set(personKey(o, project.idMode), p.value);
  }
  const reasons: ReasonCode[] = [];
  if (years.some((y) => !observed.has(y))) return { ...empty, reasons: ['COHORT_NOT_COMPARABLE', 'YEAR_GAP'] };
  if (missingComponent > 0 && opts.basis === 'TOTAL' && opts.totalPolicy === 'block') {
    return { ...empty, reasons: ['MISSING_COMPONENT'] };
  }
  if (missingComponent > 0) reasons.push('MISSING_COMPONENT');
  if (definitionChanged) reasons.push('GROUP_DEFINITION_CHANGED');

  let members: string[] | null = null;
  for (const y of years) {
    const keys = new Set(perYear.get(y)?.keys() ?? []);
    members = members === null ? [...keys] : members.filter((k) => keys.has(k));
  }
  const memberKeys = (members ?? []).sort();

  const cyears: CohortYear[] = years.map((y) => {
    const m = perYear.get(y) ?? new Map<string, bigint>();
    const nDynamic = m.size;
    const vals = memberKeys.map((k) => m.get(k)!);
    const coverage = nDynamic > 0 ? rat(BigInt(memberKeys.length), BigInt(nDynamic)) : null;
    const yr: ReasonCode[] = [];
    if (coverage !== null && cmp(coverage, LOW_COVERAGE) < 0) yr.push('COHORT_LOW_COVERAGE');
    if (vals.length < 2) {
      return { year: y, nFixed: vals.length, nDynamic, coverage, median: null, mean: null, rangeCents: null, rpbd: null, reasons: ['INSUFFICIENT_N', ...yr] };
    }
    const s = sortCents(vals);
    const med = median(s);
    const range = s[s.length - 1]! - s[0]!;
    return { year: y, nFixed: vals.length, nDynamic, coverage, median: med, mean: mean(vals), rangeCents: range, rpbd: div(rat(range), med), reasons: yr };
  });

  const deltas: CohortDelta[] = [];
  for (let i = 1; i < cyears.length; i++) {
    const a = cyears[i - 1]!;
    const b = cyears[i]!;
    const value = a.rpbd !== null && b.rpbd !== null ? sub(b.rpbd, a.rpbd) : null;
    deltas.push({ fromYear: a.year, toYear: b.year, value, classification: value ? classify(value, opts.epsilon) : null });
  }
  const first = cyears[0]!;
  const last = cyears[cyears.length - 1]!;
  const cumulative = first.rpbd !== null && last.rpbd !== null ? sub(last.rpbd, first.rpbd) : null;
  if (memberKeys.length < 2) reasons.push('INSUFFICIENT_N');
  if (cyears.some((c) => c.reasons.includes('COHORT_LOW_COVERAGE'))) reasons.push('COHORT_LOW_COVERAGE');
  const cumulativePerYear = cumulative !== null ? div(cumulative, rat(BigInt(toYear - fromYear))) : null;
  const cumulativeClassification = cumulative !== null ? classify(cumulative, opts.epsilon) : null;
  return { ...empty, members: memberKeys.length, years: cyears, deltas, cumulative, cumulativePerYear, cumulativeClassification, reasons, memberKeys };
}
