/**
 * Faktenadapter für RPBD INSIGHT (AP03.1, Nachtrag N6): übersetzt die Ergebnisse von Analyse und Simulation in das
 * neutrale Faktenmodell der Interpretationsschicht. Hier wird nichts neu berechnet, was die Engine bereits liefert;
 * Werte werden nur übernommen, ihr Zustand (vorhanden/nicht verfügbar) wird festgehalten.
 *
 * Analystenansicht: alle Fakten der vertraulichen Ansicht. Eine künftige Kommunikationsansicht (AP04) darf Fakten nur
 * aus dem durch die Privacy-Schicht freigegebenen Ergebnis bilden; `interpret` weist absolute Beträge dort ab.
 */
import type { ReasonCode } from '../domain/codes';
import type { Project } from '../domain/types';
import { intervalDelta } from '../engine/analyze';
import { interpret } from '../insight/interpret';
import type { Comparison, Fact, InsightView, Interpretation, StateFacts } from '../insight/types';
import { rat, type Rational } from '../math/rational';
import type { ScenarioSpec, SimulationResult } from '../simulate/types';
import type { AnalysisSettings } from './settings';
import { toOptions } from './settings';
import type { AnalysisView, GroupView, ResultRow } from './viewmodel';

export type { Interpretation, Statement, GroupInterpretation, Param } from '../insight/types';
export { INSIGHT_RULES_VERSION } from '../insight/types';

const ok = <T>(v: T): Fact<T> => ({ s: 'ok', v });
const na = <T>(reasons: readonly string[] = []): Fact<T> => ({ s: 'na', reasons });
const rFact = (v: Rational | null, reasons: readonly string[] = []): Fact => (v === null ? na(reasons) : ok(v));
const cFact = (v: bigint | null, reasons: readonly string[] = []): Fact => (v === null ? na(reasons) : ok(rat(v)));

function stateOfRow(row: ResultRow | undefined, g: GroupView | undefined, cohort: 'dynamic' | 'fixed' | 'aggregate'): StateFacts {
  if (!row || row.status === 'missing') {
    const m = na<never>(['YEAR_GAP']);
    return { rpbd: m, median: m, range: m, n: m, quantile: m, excluded: m };
  }
  const cell = cohort === 'dynamic' ? g?.years.find((y) => y.year === row.year) : undefined;
  const reasons: readonly ReasonCode[] = row.reasons;
  return {
    rpbd: rFact(row.rpbd, reasons),
    median: rFact(row.median, reasons),
    range: cFact(row.rangeCents, reasons),
    n: ok(row.n),
    quantile: cohort === 'dynamic' ? rFact(row.quantile, cell?.quantileReasons ?? []) : na(['COHORT_NOT_COMPARABLE']),
    excluded: cell ? ok(cell.nExcluded) : na()
  };
}

/** Vergleiche für die Analyse: je gewählter Gruppe Anfangs- und Endjahr des Zeitraums der gewählten Grundlage. */
export function analysisComparisons(view: AnalysisView, project: Project | null, settings: AnalysisSettings): Comparison[] {
  const { fromYear, toYear, cohort } = view.basis;
  const opts = toOptions(settings);
  return view.summaries.map((s) => {
    const g = view.groups.find((x) => x.key === s.groupKey);
    const rows = view.rows.filter((r) => r.groupKey === s.groupKey);
    const rowAt = (y: number): ResultRow | undefined => rows.find((r) => r.year === y);
    const b = stateOfRow(rowAt(toYear), g, cohort);
    const a = fromYear < toYear ? stateOfRow(rowAt(fromYear), g, cohort) : null;
    const iv = view.intervals?.find((x) => x.groupKey === s.groupKey) ?? null;
    const fixed = view.cohorts.find((c) => c.groupKey === s.groupKey);
    // Vergleichswert der jeweils anderen Kohorte über denselben Zeitraum (beide aus der Engine)
    let other: Fact = na(['COHORT_NOT_COMPARABLE']);
    if (cohort === 'dynamic' && fixed) other = rFact(fixed.cumulative, fixed.reasons);
    if (cohort === 'fixed' && project && fromYear < toYear) other = rFact(intervalDelta(project, s.groupKey, fromYear, toYear, opts).value);
    const inner = (ys: readonly number[]): number[] => ys.filter((y) => y > fromYear && y < toYear);
    const comp = cohort === 'dynamic' ? (iv?.composition ?? null) : null;
    return {
      group: s.groupKey,
      label: s.label,
      a,
      b,
      epsilon: settings.epsilon,
      context: {
        kind: 'analysis',
        fromYear,
        toYear,
        cohort,
        joined: comp ? ok(comp.joined) : na(),
        left: comp ? ok(comp.left) : na(),
        otherCohortDelta: other,
        fixedMembers: fixed && cohort === 'fixed' ? ok(fixed.members) : na(),
        fixedLowCoverage: cohort === 'fixed' && !!fixed?.reasons.includes('COHORT_LOW_COVERAGE'),
        breaks: (g?.breaks ?? s.breaks).filter((y) => y > fromYear && y <= toYear),
        missingYears: iv ? [...iv.missingYearsInside] : inner(rows.filter((r) => r.status === 'missing').map((r) => r.year)),
        yearSteps: rows.filter((r) => r.year > fromYear).map((r) => r.classification)
      }
    } satisfies Comparison;
  });
}

/** Vergleiche für die Simulation: je Szenariogruppe Ist (Baseline) → Szenario. */
export function scenarioComparisons(result: SimulationResult, spec: ScenarioSpec, settings: AnalysisSettings): Comparison[] {
  return result.groups.map((g) => {
    const st = (y: SimulationResult['groups'][number]['baseline']): StateFacts => ({
      rpbd: rFact(y.rpbd, y.reasons),
      median: rFact(y.median, y.reasons),
      range: cFact(y.rangeCents, y.reasons),
      n: ok(y.n),
      quantile: rFact(y.quantile.value, y.quantile.reasons),
      excluded: ok(y.nExcluded)
    });
    // Lage der Neueinstellungen zur bisherigen Spannweite (Basis wie die Simulation; unbekannte Zulagen → nicht verfügbar)
    const hires = spec.hires.filter((h) => h.groupKey === g.groupKey);
    const pays = hires.map((h) => (result.basis === 'BASE' ? h.baseCents : h.allowanceCents === null ? null : h.baseCents + h.allowanceCents));
    const lo = g.baseline.minCents;
    const hi = g.baseline.maxCents;
    const known = pays.every((p) => p !== null) && lo !== null && hi !== null;
    const below = known ? pays.filter((p) => p! < lo!).length : 0;
    const above = known ? pays.filter((p) => p! > hi!).length : 0;
    const rule = g.rule.kind === 'none' ? { kind: 'none' as const } : g.rule.kind === 'percent' ? { kind: 'percent' as const, bp: g.rule.basisPoints } : { kind: 'absolute' as const, cents: g.rule.cents };
    return {
      group: g.groupKey,
      label: g.label,
      a: st(g.baseline),
      b: st(g.scenario),
      epsilon: settings.epsilon,
      context: {
        kind: 'scenario',
        year: result.baselineYear,
        basis: result.basis,
        rule,
        hires: g.hires,
        hiresBelow: known ? ok(below) : na(['MISSING_COMPONENT']),
        hiresAbove: known ? ok(above) : na(['MISSING_COMPONENT']),
        sumA: cFact(g.sum.baselineCents, ['MISSING_COMPONENT']),
        sumB: cFact(g.sum.scenarioCents, ['MISSING_COMPONENT'])
      }
    } satisfies Comparison;
  });
}

/** Interpretation der Analystenansicht (lokal, deterministisch). */
export const interpretAnalysis = (view: AnalysisView, project: Project | null, settings: AnalysisSettings, insightView: InsightView = 'analyst'): Interpretation =>
  interpret({ view: insightView, comparisons: analysisComparisons(view, project, settings) });

export const interpretScenario = (result: SimulationResult, spec: ScenarioSpec, settings: AnalysisSettings): Interpretation =>
  interpret({ view: 'analyst', comparisons: scenarioComparisons(result, spec, settings) });
