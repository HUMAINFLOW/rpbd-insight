/**
 * RPBD INSIGHT (AP03.1): regelbasierter Interpretationsservice – Regeln, Gate, Determinismus, Privacy-Grenze.
 * Ergänzend prüft tools/compare-insight.py die synthetischen Fälle aus tests/fixtures/insight_cases.json unabhängig.
 */
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { demoProject } from '../../src/app/demo';
import { analysisComparisons, interpretAnalysis, interpretScenario } from '../../src/app/insightFacts';
import { DEFAULT_SETTINGS } from '../../src/app/settings';
import { buildAnalysis, buildOverview, type AnalysisSelection } from '../../src/app/viewmodel';
import type { Project } from '../../src/domain/types';
import { interpret, InsightPolicyError } from '../../src/insight/interpret';
import { RULES } from '../../src/insight/rules';
import type { Comparison, Fact, Interpretation } from '../../src/insight/types';
import { eq, rat, type Rational } from '../../src/math/rational';
import { simulate } from '../../src/simulate/simulate';
import type { ScenarioSpec } from '../../src/simulate/types';
import { obs, project } from '../helpers/build';

const ids = (i: Interpretation, group?: string): string[] => (group ? i.groups.find((g) => g.group === group)! : i.groups[0]!).statements.map((s) => s.rule);
const ser = (x: unknown): string => JSON.stringify(x, (_k, v) => (typeof v === 'bigint' ? `${v}n` : v));

function analysisOf(p: Project, sel: Partial<AnalysisSelection>, settings = DEFAULT_SETTINGS): Interpretation {
  const o = buildOverview(p, settings);
  const v = buildAnalysis(p, settings, o, { groups: o.groups.map((g) => g.key), fromYear: o.years[0]!, toYear: o.years[o.years.length - 1]!, cohort: 'dynamic', indicator: 'original', ...sel });
  return interpretAnalysis(v, p, settings);
}

describe('Beispiel der Freigabe (Abnahme AP02.1 §6.3): RPBD sinkt bei konstanter Spannweite und steigendem Median', () => {
  // 2025: 50.000 / 70.000 → RPBD 33,33 %; 2026: 55.000 / 75.000 → Spannweite 20.000, Median 65.000, RPBD 30,77 %
  const p = project([obs('G', 'a', 2025, 50000), obs('G', 'b', 2025, 70000), obs('G', 'a', 2026, 55000), obs('G', 'b', 2026, 75000)]);
  const i = analysisOf(p, {});
  it('Beobachtung, rechnerischer Zusammenhang und methodische Einschränkung – getrennt und belegt', () => {
    const g = i.groups[0]!;
    expect(g.interpretable).toBe(true);
    const dir = g.statements.find((s) => s.rule === 'C-DIR')!;
    expect(dir.part).toBe('observation');
    expect(dir.params.cls).toEqual({ t: 'class', v: 'CONVERGENCE' });
    expect(eq((dir.params.rpbdA as { v: Rational }).v, rat(1n, 3n))).toBe(true);
    expect(eq((dir.params.rpbdB as { v: Rational }).v, rat(4n, 13n))).toBe(true);
    const rel = g.statements.find((s) => s.rule === 'C-REL-DOWN')!;
    expect(rel.part).toBe('relation');
    expect(rel.params.rangeA).toEqual(rel.params.rangeB);
    expect(rel.evidence.map((e) => `${e.side}.${e.fact}`)).toEqual(['a.rpbd', 'b.rpbd', 'a.range', 'b.range', 'a.median', 'b.median']);
    // Zerlegung: Spannweiteneffekt 0, Medianeffekt = gesamte Veränderung
    const dec = g.statements.find((s) => s.rule === 'C-DECOMP')!;
    expect(dec.level).toBe('detail');
    expect(eq((dec.params.rangeEffect as { v: Rational }).v, rat(0n))).toBe(true);
    expect(eq((dec.params.medianEffect as { v: Rational }).v, rat(-1n, 39n))).toBe(true);
    // methodische Einschränkung: keine Gleichsetzung mit Gerechtigkeit
    expect(i.general.map((s) => s.rule)).toContain('G-FAIR');
    expect(ids(i)).not.toContain('C-REL-UP');
    // Reihenfolge: Beobachtung → Zusammenhang → Erklärung → Einschränkung
    const order = ['observation', 'relation', 'explanation', 'limitation'];
    const parts = g.statements.map((s) => order.indexOf(s.part));
    expect([...parts].sort((x, y) => x - y)).toEqual(parts);
  });
});

describe('Gate: keine Interpretation unzureichender oder ungültiger Ergebnisse', () => {
  it('Endjahr nicht berechenbar (n = 1) → nicht interpretierbar, nur der Grund', () => {
    const p = project([obs('G', 'a', 2025, 50000), obs('G', 'b', 2025, 70000), obs('G', 'a', 2026, 55000)]);
    const g = analysisOf(p, {}).groups[0]!;
    expect(g.interpretable).toBe(false);
    expect(g.statements.map((s) => s.rule)).toEqual(['NA']);
    expect(g.statements[0]!.params.reasons).toEqual({ t: 'codes', v: ['INSUFFICIENT_N'] });
  });
  it('TOTAL blockiert (unbekannte Zulagen) → nicht interpretierbar mit Grund MISSING_COMPONENT; BASE interpretierbar', () => {
    const p = project([obs('G', 'a', 2025, 50000, null), obs('G', 'b', 2025, 70000), obs('G', 'a', 2026, 55000), obs('G', 'b', 2026, 75000)]);
    const total = analysisOf(p, {}).groups[0]!;
    expect(total.interpretable).toBe(false);
    expect(total.statements[0]!.params.reasons).toEqual({ t: 'codes', v: ['MISSING_COMPONENT'] });
    expect(analysisOf(p, {}, { ...DEFAULT_SETTINGS, basis: 'BASE' }).groups[0]!.interpretable).toBe(true);
  });
  it('ohne interpretierbare Gruppe keine allgemeinen Aussagen', () => {
    const p = project([obs('G', 'a', 2026, 55000)]);
    const i = analysisOf(p, {});
    expect(i.groups[0]!.interpretable).toBe(false);
    expect(i.general).toEqual([]);
  });
});

describe('Demodaten: Zusammensetzung, Kohortenvergleich, Strukturbruch, Lücke', () => {
  const p = demoProject('de');
  it('Kundenservice 2022–2026 dynamisch: Divergenz; Zusammensetzungseffekt; feste Kohorte anders eingestuft; Strukturbruch', () => {
    const i = analysisOf(p, { groups: ['DEMO-SVC'] });
    expect(ids(i, 'DEMO-SVC')).toEqual(expect.arrayContaining(['C-DIR', 'A-COMP', 'A-COHORT-DIFF', 'A-BREAK']));
    const diff = i.groups[0]!.statements.find((s) => s.rule === 'A-COHORT-DIFF')!;
    expect(diff.params.cls).toEqual({ t: 'class', v: 'DIVERGENCE' });
    expect(diff.params.otherCls).toEqual({ t: 'class', v: 'STABLE' });
    expect(diff.part).toBe('explanation');
  });
  it('dieselbe Gruppe in der festen Kohorte: Vergleich mit der dynamischen Kohorte, keine Zusammensetzungsaussage', () => {
    const i = analysisOf(p, { groups: ['DEMO-SVC'], cohort: 'fixed' });
    expect(ids(i, 'DEMO-SVC')).toContain('A-COHORT-DIFF');
    expect(ids(i, 'DEMO-SVC')).not.toContain('A-COMP');
  });
  it('Logistikplanung 2022–2026: Lücke 2024 als Einschränkung', () => {
    const i = analysisOf(p, { groups: ['DEMO-LOG'] });
    expect(ids(i, 'DEMO-LOG')).toContain('A-GAP');
    expect(i.groups[0]!.statements.find((s) => s.rule === 'A-GAP')!.params.years).toEqual({ t: 'years', v: [2024] });
  });
  it('einzelnes Jahr: nur Niveau und Datenqualität', () => {
    const i = analysisOf(p, { fromYear: 2026, toYear: 2026 });
    for (const g of i.groups) expect(g.statements.every((s) => s.rule.startsWith('L-'))).toBe(true);
  });
  it('Softwareentwicklung 2024–2025: RPBD +58,5 Pp, RPBD_Q nur +1,1 Pp; Spannweiteneffekt überwiegt → Beobachtung, mögliche Erklärung über die Ränder, Grenze', () => {
    const i = analysisOf(p, { groups: ['DEMO-SWE'], fromYear: 2024, toYear: 2025 });
    const r = ids(i, 'DEMO-SWE');
    expect(r).toEqual(expect.arrayContaining(['C-QDIFF', 'C-QEDGE', 'C-QLIM']));
    expect(r).not.toContain('C-QMED');
  });
});

describe('Simulation: Regelwirkungen S01–S03 und Modellbetrag', () => {
  const p = project([obs('G', 'a', 2025, 50000, 0), obs('G', 'b', 2025, 70000, 0)]);
  const run = (spec: ScenarioSpec): Interpretation => interpretScenario(simulate(p, spec), spec, DEFAULT_SETTINGS);
  const spec = (rule: ScenarioSpec['groups'][number]['rule'], hires: ScenarioSpec['hires'] = []): ScenarioSpec => ({ baselineYear: 2025, groups: [{ groupKey: 'G', rule }], hires });
  it('S01 +10 %: gleiche Rate skaliert, RPBD unverändert; Modellbetrag mit Hinweis „keine Payroll-Kosten“', () => {
    const i = run(spec({ kind: 'percent', basisPoints: 1000 }));
    expect(ids(i)).toEqual(['C-DIR', 'S-SUM', 'S-PCT', 'C-SMALLN', 'S-FTE']);
    expect(i.groups[0]!.statements.find((s) => s.rule === 'S-PCT')!.params.dir).toEqual({ t: 'dir', v: 'unchanged' });
    expect(i.general.map((s) => s.rule)).toEqual(['G-FAIR', 'G-HYP', 'G-SCEN']);
  });
  it('S02 +5.000 € je Person: Spannweite gleich, Median steigt, RPBD sinkt', () => {
    const i = run(spec({ kind: 'absolute', cents: 500_000n }));
    expect(ids(i)).toEqual(['C-DIR', 'S-SUM', 'C-DECOMP', 'S-ABS', 'C-SMALLN', 'S-FTE']);
    expect(i.groups[0]!.statements[0]!.params.dir).toEqual({ t: 'dir', v: 'lower' });
  });
  it('S03 Neueinstellung 90.000 über dem bisherigen Maximum: erweitert die Spannweite', () => {
    const i = run(spec({ kind: 'none' }, [{ id: 'H1', groupKey: 'G', baseCents: 9_000_000n, allowanceCents: 0n }]));
    const out = i.groups[0]!.statements.find((s) => s.rule === 'S-HIRE-OUT')!;
    expect(out.params.above).toEqual({ t: 'count', v: 1 });
    expect(out.params.below).toEqual({ t: 'count', v: 0 });
    expect(ids(i)).toContain('C-SMALLN');
  });
  it('Neueinstellung innerhalb der Spannweite: verändert vor allem den Median', () => {
    expect(ids(run(spec({ kind: 'none' }, [{ id: 'H1', groupKey: 'G', baseCents: 5_500_000n, allowanceCents: 0n }])))).toContain('S-HIRE-IN');
  });
  it('unbekannte Zulagen der Neueinstellung unter TOTAL: Szenario nicht berechenbar → nicht interpretiert', () => {
    const i = run(spec({ kind: 'none' }, [{ id: 'H1', groupKey: 'G', baseCents: 5_500_000n, allowanceCents: null }]));
    expect(i.groups[0]!.interpretable).toBe(false);
    expect(i.groups[0]!.statements[0]!.params.reasons).toEqual({ t: 'codes', v: ['MISSING_COMPONENT'] });
  });
});

describe('Determinismus, Belege und Privacy-Grenze', () => {
  const p = demoProject('de');
  const o = buildOverview(p, DEFAULT_SETTINGS);
  const v = buildAnalysis(p, DEFAULT_SETTINGS, o, { groups: o.groups.map((g) => g.key), fromYear: 2022, toYear: 2026, cohort: 'dynamic', indicator: 'original' });
  const comps = analysisComparisons(v, p, DEFAULT_SETTINGS);

  it('gleiche Fakten → gleiche Interpretation (Aussagen, Reihenfolge, Parameter)', () => {
    expect(ser(interpret({ view: 'analyst', comparisons: comps }))).toBe(ser(interpret({ view: 'analyst', comparisons: comps })));
  });

  it('jede Aussage beruht nur auf vorhandenen Fakten; unterdrückte Fakten werden nie verwendet (Eigenschaft)', () => {
    const paths = ['a.rpbd', 'a.median', 'a.range', 'a.n', 'a.quantile', 'a.excluded', 'b.rpbd', 'b.median', 'b.range', 'b.n', 'b.quantile', 'b.excluded', 'context.joined', 'context.left', 'context.otherCohortDelta', 'context.fixedMembers'];
    const suppress = (c: Comparison, ps: readonly string[]): Comparison => {
      const copy = JSON.parse(JSON.stringify(c, (_k, v) => (typeof v === 'bigint' ? { __b: String(v) } : v)), (_k, v) => (v && typeof v === 'object' && '__b' in v ? BigInt(v.__b) : v)) as Comparison & Record<string, unknown>;
      for (const p of ps) {
        const [side, key] = p.split('.') as [string, string];
        const target = (side === 'context' ? copy.context : side === 'a' ? copy.a : copy.b) as unknown as Record<string, Fact<unknown>> | null;
        if (target) target[key] = { s: 'suppressed' };
      }
      return copy;
    };
    fc.assert(
      fc.property(fc.subarray(paths), (ps) => {
        const masked = comps.map((c) => suppress(c, ps));
        const out = interpret({ view: 'analyst', comparisons: masked });
        for (const g of out.groups)
          for (const s of g.statements) {
            for (const e of s.evidence) expect(ps.includes(`${e.side}.${e.fact}`), `${s.rule} nutzt unterdrücktes ${e.side}.${e.fact}`).toBe(false);
            const rule = RULES.find((r) => r.id === s.rule);
            if (rule) for (const req of rule.requires) expect(ps.includes(req)).toBe(false);
          }
        // Unterdrückte RPBD → Gruppe nicht interpretiert, Grund PRIVACY_SUPPRESSED, keine weiteren Aussagen
        if (ps.includes('b.rpbd')) for (const g of out.groups) expect(g.statements.map((s) => s.rule)).toEqual(['NA']);
      }),
      { numRuns: 300 }
    );
  });

  it('Kommunikationsansicht: absolute Beträge werden abgewiesen; ohne sie entstehen keine Aussagen über Beträge', () => {
    expect(() => interpret({ view: 'communication', comparisons: comps })).toThrow(InsightPolicyError);
    const sup = { s: 'suppressed' } as const;
    const safe = comps.map((c) => ({
      ...c,
      a: c.a ? { ...c.a, median: sup, range: sup } : null,
      b: { ...c.b, median: sup, range: sup }
    }));
    const out = interpret({ view: 'communication', comparisons: safe });
    for (const g of out.groups) for (const s of g.statements) for (const p of Object.values(s.params)) expect(p.t).not.toBe('eur');
    expect(out.groups.some((g) => g.statements.some((s) => s.rule === 'C-DIR'))).toBe(true);
  });
});
