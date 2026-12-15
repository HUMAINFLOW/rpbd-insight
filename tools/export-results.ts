/**
 * Exportiert die Engine-Ergebnisse der Referenzfälle als JSON mit exakten Brüchen,
 * damit reference/compare.py sie unabhängig (Python, fractions) gegen reference/expected_values.json prüft.
 * Aufruf: npx tsx tools/export-results.ts out/engine_results.json
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { analyze, DEFAULT_OPTIONS, intervalDelta } from '../src/engine/analyze';
import { fixedCohort } from '../src/engine/cohort';
import { commitImport, importFile } from '../src/import/pipeline';
import { div, rat, toFractionString, type Rational } from '../src/math/rational';
import { simulate } from '../src/simulate/simulate';
import type { ScenarioSpec } from '../src/simulate/types';
import { METHOD_VERSIONS, type AnalysisOptions, type Basis, type Observation, type Project } from '../src/domain/types';

const out = process.argv[2] ?? 'out/engine_results.json';
const F = (r: Rational | null): string | null => (r ? toFractionString(r) : null);
const eur = (r: Rational | null): string | null => (r ? F(div(r, rat(100n))) : null);
const opts = (basis: Basis, extra: Partial<AnalysisOptions> = {}): AnalysisOptions => ({ ...DEFAULT_OPTIONS, basis, ...extra });

function load(file: string, idMode: 'perGroup' = 'perGroup'): Project {
  const bytes = new Uint8Array(readFileSync(new URL(`../tests/fixtures/${file}`, import.meta.url)));
  const p = importFile(bytes, { fileName: file, locale: 'de', idMode });
  const c = commitImport(null, p, 'replace');
  if (!c.ok) throw new Error(`Import fehlgeschlagen: ${file} ${JSON.stringify(p.issues)}`);
  return c.project;
}
const REF: Record<string, string> = { 'PS-Senior Consultants': 'A', 'R&D-UX': 'B', A: 'A', B: 'B' };

function series(p: Project, basis: Basis) {
  const res: Record<string, Record<string, unknown>> = {};
  for (const g of analyze(p, opts(basis)).groups) {
    const ys: Record<string, unknown> = {};
    for (const y of g.years) {
      const d = g.deltas.find((x) => x.toYear === y.year);
      ys[String(y.year)] = { n: y.n, median_eur: eur(y.median), rpbd: F(y.rpbd), delta: F(d?.value ?? null), class: d?.classification ?? null, delta_reasons: d?.reasons ?? null };
    }
    res[REF[g.label] ?? g.label] = ys;
  }
  return res;
}

const P = (vals: number[], year = 2026): Project => ({
  schemaVersion: 'RPBD-PROJECT-1',
  currency: 'EUR',
  idMode: 'perGroup',
  groups: [],
  observations: vals.map((v, i): Observation => ({ groupKey: 'G', employeeId: `P${i}`, year, baseCents: BigInt(Math.round(v * 100)), allowanceCents: 0n }))
});
const merge = (...ps: Project[]): Project => ({ ...ps[0]!, observations: ps.flatMap((p) => p.observations) });
const y0 = (p: Project, o: AnalysisOptions = opts('TOTAL')) => analyze(p, o).groups[0]!.years[0]!;

const template = load('RPBD_Eingabevorlage.xlsx');
const legacy = load('RGE_Berechnungsbeispiel_korrigiert.xlsx');
const paper = load('PAPER-1.csv');
const keyA = template.groups.find((g) => g.label === 'PS-Senior Consultants')!.key;

const ten = [40, 45, 50, 55, 60, 65, 70, 75, 80, 85].map((v) => v * 1000);
const gap = merge(P([50000, 70000], 2024), P([50000, 80000], 2026));
const m5: Project = { ...P([]), observations: [{ groupKey: 'X', employeeId: '1', year: 2026, baseCents: 5500000n, allowanceCents: 500000n }, { groupKey: 'X', employeeId: '2', year: 2026, baseCents: 6000000n, allowanceCents: 0n }] };
const m6: Project = { ...P([]), observations: [
  { groupKey: 'X', employeeId: '1', year: 2026, baseCents: 5500000n, allowanceCents: null },
  { groupKey: 'X', employeeId: '2', year: 2026, baseCents: 6000000n, allowanceCents: 0n },
  { groupKey: 'X', employeeId: '3', year: 2026, baseCents: 6500000n, allowanceCents: 0n }
] };
const f = merge(P([85, 100, 115], 2025), P([84.5, 100, 115.5], 2026));
const g = analyze(gap).groups[0]!;
const fc = (from: number, to: number) => {
  const c = fixedCohort(template, keyA, from, to, opts('TOTAL'));
  return {
    members: c.memberKeys.map((k) => k.split('\u0000')[1]),
    years: Object.fromEntries(c.years.map((y) => [String(y.year), { n_fixed: y.nFixed, n_dynamic: y.nDynamic, rpbd: F(y.rpbd) }])),
    cum: F(c.cumulative)
  };
};

const result = {
  generator: 'tools/export-results.ts (RPBD INSIGHT Research Core)',
  methodVersions: METHOD_VERSIONS,
  T10_1_template_TOTAL: series(template, 'TOTAL'),
  T10_1_template_BASE: series(template, 'BASE'),
  LEGACY_BLOCK_TOTAL: series(legacy, 'TOTAL'),
  PAPER_TOTAL: series(paper, 'TOTAL'),
  C01_fixed_cohort_A_2025_2027: fc(2025, 2027),
  C01b_fixed_cohort_A_2026_2027: fc(2026, 2027),
  M: {
    M01: { rpbd: F(y0(P([50000, 70000])).rpbd), median_eur: eur(y0(P([50000, 70000])).median) },
    M02: { rpbd: F(y0(P([50000, 50000, 50000])).rpbd) },
    M03: { one: y0(P([50000])).reasons[0], none_rpbd: F(y0(P([50000])).rpbd) },
    M04: { delta_prev_2026: F(g.deltas[0]!.value), delta_reason_2026: g.deltas[0]!.reasons[0], interval_delta_2024_2026: F(intervalDelta(gap, 'G', 2024, 2026).value) },
    M05: { BASE: F(y0(m5, opts('BASE')).rpbd), TOTAL: F(y0(m5).rpbd) },
    M06: { TOTAL_blocked_by_default: y0(m6).rpbd === null, TOTAL_partial_if_user_allows: F(y0(m6, opts('TOTAL', { totalPolicy: 'excludeRows' })).rpbd), BASE_rpbd: F(y0(m6, opts('BASE')).rpbd) },
    M07: { median_eur: eur(y0(P(ten)).median), P10_eur: eur(y0(P(ten)).quantile.p10), P90_eur: eur(y0(P(ten)).quantile.p90), rpbd: F(y0(P(ten)).rpbd), rpbd_q: F(y0(P(ten)).quantile.value) },
    M08: { rpbd_q_reason: y0(P(ten.slice(0, 9))).quantile.reasons[0] },
    M09_float_boundary: { exact_delta: F(analyze(f).groups[0]!.deltas[0]!.value), class_exact: analyze(f).groups[0]!.deltas[0]!.classification },
    M10: { rpbd_before: F(y0(P([50000, 60000, 70000])).rpbd), rpbd_after: F(y0(P([52000, 62000, 72000])).rpbd) },
    M11: { rpbd_year1: F(y0(P([50, 50, 60, 60])).rpbd), rpbd_year2: F(y0(P([50, 50, 60, 60])).rpbd) }
  },
  // AP03: Spezifikationstests S01–S03 über die Simulationsschicht (Vergleich: tools/compare-simulation.py)
  S: (() => {
    const base = P([50000, 70000]);
    const sim = (rule: ScenarioSpec['groups'][number]['rule'], hires: ScenarioSpec['hires'] = []) => simulate(base, { baselineYear: base.observations[0]!.year, groups: [{ groupKey: base.observations[0]!.groupKey, rule }], hires }, opts('BASE')).groups[0]!;
    const s1 = sim({ kind: 'percent', basisPoints: 1000 });
    const s2 = sim({ kind: 'absolute', cents: 500_000n });
    const s3 = sim({ kind: 'none' }, [{ id: 'H1', groupKey: base.observations[0]!.groupKey, baseCents: 9_000_000n, allowanceCents: 0n }]);
    const cents = (c: bigint | null): string | null => (c === null ? null : toFractionString(rat(c, 100n)));
    return {
      S01: { min_eur: cents(s1.scenario.minCents), max_eur: cents(s1.scenario.maxCents), rpbd: F(s1.scenario.rpbd), sum_before_eur: cents(s1.sum.baselineCents), sum_after_eur: cents(s1.sum.scenarioCents) },
      S02: { median_eur: eur(s2.scenario.median), rpbd: F(s2.scenario.rpbd), sum_after_eur: cents(s2.sum.scenarioCents) },
      S03: { n: s3.scenario.n, median_eur: eur(s3.scenario.median), rpbd: F(s3.scenario.rpbd), sum_after_eur: cents(s3.sum.scenarioCents) }
    };
  })()
};
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(result, null, 1));
console.log(`geschrieben: ${out}`);
