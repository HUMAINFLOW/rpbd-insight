/**
 * RPBD SIMULATE – Berechnung (Methodenversion RPBD-SIM-1; Spez. v1 §6; Nachtrag N5).
 * Rein, deterministisch, exakt; ohne DOM, Uhr, Zufall und UI-Texte. Projekt und Spezifikation werden nie verändert.
 *
 * Berechnungsreihenfolge:
 *  1. Baseline = alle Beobachtungen der gewählten Gruppen im Baseline-Jahr (unverändert übernommen).
 *  2. Je Gruppe höchstens eine Regel auf das GRUNDGEHALT jeder Baseline-Beobachtung:
 *     Prozent: base × (10 000 + bp) / 10 000, je Person auf ganze Cent gerundet (halb weg von null);
 *     absolut: base + Betrag (exakt in Cent). Zulagen bleiben unverändert; unbekannt bleibt unbekannt.
 *  3. Danach hypothetische Neueinstellungen als zusätzliche Beobachtungen (nicht angepasst).
 *  4. Kennzahlen für Baseline und Szenario mit DERSELBEN Engine-Funktion und denselben Optionen (computeYear):
 *     n, Median, Spannweite, RPBD, experimentell RPBD_Q; BASE/TOTAL und TOTAL-Regel wie in der Analyse.
 *  5. ΔRPBD = RPBD(Szenario) − RPBD(Baseline), exakt; Richtung nur nach Vorzeichen, ohne Wertung.
 *  6. Modellsumme = Σ einbezogener FTE-normierter Beträge der gewählten Basis (Einbeziehung nach der Engine-Regel payOf);
 *     bei blockierter TOTAL-Berechnung nicht verfügbar. Kein Payroll-Aufwand.
 */
import { METHOD_VERSIONS, type AnalysisOptions, type Observation, type Project } from '../domain/types';
import { assertValidProject } from '../domain/validate';
import { computeYear, DEFAULT_OPTIONS, payOf, validateOptions } from '../engine/analyze';
import { div, rat, sign, sub, type Rational } from '../math/rational';
import {
  SIMULATION_METHOD,
  type Direction,
  type GroupSimulation,
  type ModelSum,
  type ScenarioObservation,
  type ScenarioSpec,
  type SimulationResult
} from './types';
import { applyRule, ScenarioValidationError, validateScenario } from './validate';

/** Präfix der Kennungen hypothetischer Beobachtungen (nur szenariointern, nie in Ist-Daten). */
export const HYPOTHETICAL_ID_PREFIX = 'hyp:';

/** Szenariobeobachtungen der gewählten Gruppen (Schritte 1–3). Prüft vorher Projekt und Szenario. */
export function scenarioObservations(project: Project, spec: ScenarioSpec): ScenarioObservation[] {
  assertValidProject(project);
  const issues = validateScenario(project, spec);
  if (issues.length > 0) throw new ScenarioValidationError(issues);
  return buildObservations(project, spec);
}

function buildObservations(project: Project, spec: ScenarioSpec): ScenarioObservation[] {
  const rules = new Map(spec.groups.map((g) => [g.groupKey, g.rule]));
  const out: ScenarioObservation[] = [];
  for (const o of project.observations) {
    if (o.year !== spec.baselineYear) continue;
    const rule = rules.get(o.groupKey);
    if (!rule) continue;
    const base = applyRule(o.baseCents, rule);
    out.push(Object.freeze({ groupKey: o.groupKey, employeeId: o.employeeId, year: o.year, baseCents: base, allowanceCents: o.allowanceCents, hypothetical: true as const, origin: base === o.baseCents ? ('unchanged' as const) : ('adjusted' as const), baselineBaseCents: o.baseCents }));
  }
  for (const h of spec.hires) {
    out.push(Object.freeze({ groupKey: h.groupKey, employeeId: `${HYPOTHETICAL_ID_PREFIX}${h.id}`, year: spec.baselineYear, baseCents: h.baseCents, allowanceCents: h.allowanceCents, hypothetical: true as const, origin: 'hire' as const, baselineBaseCents: null }));
  }
  return out;
}

/** Modellsumme nach der Einbeziehungsregel der Engine; null, wenn die Jahresberechnung blockiert ist. */
function modelSumOf(rows: readonly Observation[], opts: AnalysisOptions, blocked: boolean): bigint | null {
  if (blocked) return null;
  let s = 0n;
  for (const o of rows) {
    const p = payOf(o, opts.basis);
    if ('value' in p) s += p.value;
  }
  return s;
}

function sumOf(baseline: bigint | null, scenario: bigint | null): ModelSum {
  const diff = baseline !== null && scenario !== null ? scenario - baseline : null;
  return { baselineCents: baseline, scenarioCents: scenario, diffCents: diff, relative: diff !== null && baseline !== null && baseline > 0n ? div(rat(diff), rat(baseline)) : null };
}

const direction = (d: Rational | null): Direction | null => (d === null ? null : sign(d) < 0 ? 'lower' : sign(d) > 0 ? 'higher' : 'unchanged');

export function simulate(project: Project, spec: ScenarioSpec, opts: AnalysisOptions = DEFAULT_OPTIONS): SimulationResult {
  validateOptions(opts);
  const scenario = scenarioObservations(project, spec);
  const labels = new Map(project.groups.map((g) => [g.key, g.label]));
  const byGroup = <T extends Observation>(rows: readonly T[]): Map<string, T[]> => {
    const m = new Map<string, T[]>();
    for (const o of rows) {
      const list = m.get(o.groupKey);
      if (list) list.push(o);
      else m.set(o.groupKey, [o]);
    }
    return m;
  };
  const baselineRows = byGroup(project.observations.filter((o) => o.year === spec.baselineYear));
  const scenarioRows = byGroup(scenario);
  const groups: GroupSimulation[] = spec.groups.map((sg) => {
    const base = baselineRows.get(sg.groupKey) ?? [];
    const scen = scenarioRows.get(sg.groupKey) ?? [];
    const b = computeYear(spec.baselineYear, base, opts, project.idMode);
    const s = computeYear(spec.baselineYear, scen, opts, project.idMode);
    const deltaRpbd = b.result.rpbd !== null && s.result.rpbd !== null ? sub(s.result.rpbd, b.result.rpbd) : null;
    const bq = b.result.quantile.value;
    const sq = s.result.quantile.value;
    return {
      groupKey: sg.groupKey,
      label: labels.get(sg.groupKey) ?? sg.groupKey,
      rule: sg.rule,
      adjustedRows: scen.filter((o) => o.origin === 'adjusted').length,
      hires: scen.filter((o) => o.origin === 'hire').length,
      baseline: b.result,
      scenario: s.result,
      deltaN: s.result.n - b.result.n,
      deltaMedian: b.result.median !== null && s.result.median !== null ? sub(s.result.median, b.result.median) : null,
      deltaRangeCents: b.result.rangeCents !== null && s.result.rangeCents !== null ? s.result.rangeCents - b.result.rangeCents : null,
      deltaRpbd,
      direction: direction(deltaRpbd),
      deltaQuantile: bq !== null && sq !== null ? sub(sq, bq) : null,
      sum: sumOf(modelSumOf(base, opts, b.keys === null), modelSumOf(scen, opts, s.keys === null))
    };
  });
  const missing = groups.filter((g) => g.sum.baselineCents === null || g.sum.scenarioCents === null).length;
  const total = missing > 0 ? sumOf(null, null) : sumOf(groups.reduce((a, g) => a + g.sum.baselineCents!, 0n), groups.reduce((a, g) => a + g.sum.scenarioCents!, 0n));
  return {
    kind: 'SimulationResult',
    hypothetical: true,
    methodVersion: SIMULATION_METHOD,
    engineVersions: METHOD_VERSIONS,
    baselineYear: spec.baselineYear,
    basis: opts.basis,
    totalPolicy: opts.totalPolicy,
    groups,
    total: { ...total, groupsMissing: missing }
  };
}
