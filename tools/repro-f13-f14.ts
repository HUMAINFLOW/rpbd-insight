/**
 * Reproduktion F-13 und F-14 (Freigabe AP04 §2). Läuft gegen den Stand vor und nach der Korrektur.
 * Gibt die feuernden Interpretationsregeln und die Texte der betroffenen Aussagen (DE) aus.
 *  F-13: 20 Personen (10.000 €, 18 × 50.000 €, 90.000 €), +10.000 € je Person, BASE – als Simulation und als Analyse
 *        zweier Jahre mit denselben Personen.
 *  F-14: dieselben zwei Personen, 49.950/50.050 € → 49.900/50.100 €, ε = 1 Pp.
 */
import { interpretAnalysis, interpretScenario } from '../src/app/insightFacts';
import { DEFAULT_SETTINGS } from '../src/app/settings';
import { buildAnalysis, buildOverview, defaultSelection } from '../src/app/viewmodel';
import { PROJECT_SCHEMA, type Observation, type Project } from '../src/domain/types';
import { simulate } from '../src/simulate/simulate';
import { toOptions } from '../src/app/settings';
import { translator } from '../src/ui/translate';
import { insightKey } from '../src/ui/insightKey';
import type { Interpretation, Statement } from '../src/insight/types';
import { toFixed } from '../src/math/rational';

const settings = { ...DEFAULT_SETTINGS, basis: 'BASE' as const };
const EUR = (e: number): bigint => BigInt(e) * 100n;
const obs = (year: number, euros: readonly number[]): Observation[] => euros.map((e, i) => ({ groupKey: 'G', employeeId: `P${String(i + 1).padStart(2, '0')}`, year, baseCents: EUR(e), allowanceCents: null }));
const project = (o: readonly Observation[]): Project => ({ schemaVersion: PROJECT_SCHEMA, currency: 'EUR', idMode: 'global', groups: [{ key: 'G', label: 'Gruppe' }], observations: o });
const tr = translator('de');

const fmt = (s: Statement): string => {
  const p = Object.fromEntries(Object.entries(s.params).map(([k, v]) => [k, typeof v.v === 'object' && v.v !== null && 'n' in (v.v as object) ? toFixed(v.v as never, 4) : String(v.v)]));
  return tr.t(insightKey(s), p);
};
const show = (label: string, i: Interpretation): void => {
  const g = i.groups[0]!;
  console.log(`${label}: Regeln ${g.statements.map((s) => s.rule).join(' ')}`);
  for (const s of g.statements) if (/^(C-Q|A-PROP|A-STAB)/.test(s.rule)) console.log(`  ${s.rule} [${s.part}]: ${fmt(s)}`);
};

// F-13 als Simulation
const base13 = [10000, ...Array<number>(18).fill(50000), 90000];
const p13 = project(obs(2026, base13));
const spec13 = { baselineYear: 2026, groups: [{ groupKey: 'G', rule: { kind: 'absolute' as const, cents: EUR(10000) } }], hires: [] };
const r13 = simulate(p13, spec13, toOptions(settings));
const g13 = r13.groups[0]!;
const pct = (r: { n: bigint; d: bigint } | null): string => (r === null ? '–' : `${toFixed(r as never, 4)}`);
console.log(`F-13 Werte: Median ${g13.baseline.median ? toFixed(g13.baseline.median, 2) : '–'} → ${g13.scenario.median ? toFixed(g13.scenario.median, 2) : '–'} Cent; Spannweite ${g13.baseline.rangeCents} → ${g13.scenario.rangeCents} Cent; RPBD ${pct(g13.baseline.rpbd)} → ${pct(g13.scenario.rpbd)}; RPBD_Q ${pct(g13.baseline.quantile.value)} → ${pct(g13.scenario.quantile.value)}`);
show('F-13 Simulation', interpretScenario(r13, spec13, settings));

// F-13 als Analyse (2025 → 2026, dieselben Personen)
const p13a = project([...obs(2025, base13), ...obs(2026, base13.map((e) => e + 10000))]);
const ov = buildOverview(p13a, settings);
const v13 = buildAnalysis(p13a, settings, ov, { ...defaultSelection(ov), fromYear: 2025, toYear: 2026 });
show('F-13 Analyse', interpretAnalysis(v13, p13a, settings));

// F-14
const p14 = project([...obs(2025, [49950, 50050]), ...obs(2026, [49900, 50100])]);
const ov14 = buildOverview(p14, settings);
const v14 = buildAnalysis(p14, settings, ov14, { ...defaultSelection(ov14), fromYear: 2025, toYear: 2026 });
const row = (y: number) => v14.rows.find((r) => r.year === y)!;
console.log(`F-14 Werte: Median ${toFixed(row(2025).median!, 2)} → ${toFixed(row(2026).median!, 2)} Cent; Spannweite ${row(2025).rangeCents} → ${row(2026).rangeCents} Cent; RPBD ${pct(row(2025).rpbd)} → ${pct(row(2026).rpbd)}`);
show('F-14 Analyse', interpretAnalysis(v14, p14, settings));
