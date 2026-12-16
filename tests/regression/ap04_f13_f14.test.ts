/**
 * AP04 – Regressionstests der Vorabkorrekturen F-13 und F-14 (Regelwerk RPBD-INSIGHT-RULES-2, Nachtrag N7).
 * Vorher (Stand 7a82ea2, Protokoll out/repro_f13_f14_before_7a82ea2.txt):
 *  F-13 C-QCTRL schrieb die Entwicklung „einzelnen Werten an den Rändern“ zu, obwohl die Spannweite unverändert war und
 *       die RPBD allein durch den gestiegenen Median sank (RPBD_Q 0 → 0).
 *  F-14 A-PROP behauptete eine Veränderung „annähernd im gleichen Verhältnis“, obwohl die Spannweite um 100 % stieg und
 *       der Median unverändert blieb (RPBD 0,2 % → 0,4 %, stabil bei ε = 1 Pp).
 */
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { interpretAnalysis, interpretScenario } from '../../src/app/insightFacts';
import { DEFAULT_SETTINGS, toOptions } from '../../src/app/settings';
import { buildAnalysis, buildOverview, defaultSelection } from '../../src/app/viewmodel';
import { PROJECT_SCHEMA, type Observation, type Project } from '../../src/domain/types';
import { interpret } from '../../src/insight/interpret';
import type { Comparison, Interpretation, Statement } from '../../src/insight/types';
import { abs, cmp, div, eq, rat, sub, type Rational } from '../../src/math/rational';
import { simulate } from '../../src/simulate/simulate';
import { insightKey } from '../../src/ui/insightKey';
import { translator } from '../../src/ui/translate';
import { LANG_CODES } from '../../src/i18n/languages';

const settings = { ...DEFAULT_SETTINGS, basis: 'BASE' as const };
const EUR = (e: number): bigint => BigInt(e) * 100n;
const obs = (year: number, euros: readonly number[]): Observation[] =>
  euros.map((e, i) => ({ groupKey: 'G', employeeId: `P${String(i + 1).padStart(2, '0')}`, year, baseCents: EUR(e), allowanceCents: null }));
const project = (o: readonly Observation[]): Project => ({ schemaVersion: PROJECT_SCHEMA, currency: 'EUR', idMode: 'global', groups: [{ key: 'G', label: 'Gruppe' }], observations: o });
const rules = (i: Interpretation): string[] => i.groups[0]!.statements.map((s) => s.rule);
const stmt = (i: Interpretation, id: string): Statement => i.groups[0]!.statements.find((s) => s.rule === id)!;
const ratio = (s: Statement, k: string): Rational => s.params[k]!.v as Rational;

const BASE13 = [10000, ...Array<number>(18).fill(50000), 90000];

describe('F-13 – unterschiedliche Entwicklung von RPBD und RPBD_Q ohne Randwert-Zuschreibung', () => {
  const p = project(obs(2026, BASE13));
  const spec = { baselineYear: 2026, groups: [{ groupKey: 'G', rule: { kind: 'absolute' as const, cents: EUR(10000) } }], hires: [] };
  const r = simulate(p, spec, toOptions(settings));
  const sim = interpretScenario(r, spec, settings);
  const pa = project([...obs(2025, BASE13), ...obs(2026, BASE13.map((e) => e + 10000))]);
  const ov = buildOverview(pa, settings);
  const ana = interpretAnalysis(buildAnalysis(pa, settings, ov, { ...defaultSelection(ov), fromYear: 2025, toYear: 2026 }), pa, settings);

  it('Eingangswerte wie in der Freigabe: Median 50.000 → 60.000 €, Spannweite 80.000 € unverändert, RPBD 160 % → 133⅓ %, RPBD_Q 0 → 0', () => {
    const g = r.groups[0]!;
    expect(eq(g.baseline.median!, rat(EUR(50000)))).toBe(true);
    expect(eq(g.scenario.median!, rat(EUR(60000)))).toBe(true);
    expect(g.baseline.rangeCents).toBe(EUR(80000));
    expect(g.scenario.rangeCents).toBe(EUR(80000));
    expect(eq(g.baseline.rpbd!, rat(8n, 5n))).toBe(true);
    expect(eq(g.scenario.rpbd!, rat(4n, 3n))).toBe(true);
    expect(eq(g.baseline.quantile.value!, rat(0n))).toBe(true);
    expect(eq(g.scenario.quantile.value!, rat(0n))).toBe(true);
  });
  for (const [name, i] of [['Simulation', sim], ['Analyse', ana]] as const) {
    it(`${name}: Beobachtung C-QDIFF, rechnerische Einordnung C-QMED, Grenze C-QLIM – keine Erklärung über die Ränder`, () => {
      const ids = rules(i);
      expect(ids).toEqual(expect.arrayContaining(['C-QDIFF', 'C-QMED', 'C-QLIM']));
      expect(ids).not.toContain('C-QEDGE');
      expect(ids).not.toContain('C-QCTRL');
      expect(i.groups[0]!.statements.filter((s) => s.part === 'explanation')).toEqual([]);
      expect(stmt(i, 'C-QDIFF').part).toBe('observation');
      const m = stmt(i, 'C-QMED');
      expect(eq(ratio(m, 'rangeEffect'), rat(0n))).toBe(true);
      expect(eq(ratio(m, 'medianEffect'), rat(-4n, 15n))).toBe(true);
      expect(m.params.rangeA).toEqual(m.params.rangeB);
    });
  }
  it('Texte in allen sieben Sprachen: keine Aussage, die Werte an den Rändern als Ursache benennt; Grenze nennt die Heuristik', () => {
    for (const lang of LANG_CODES) {
      const tr = translator(lang);
      const text = (id: string): string => tr.t(insightKey(stmt(sim, id)), Object.fromEntries(Object.keys(stmt(sim, id).params).map((k) => [k, 'X'])));
      expect(text('C-QLIM')).toMatch(/RPBD_Q/);
      expect(text('C-QMED')).not.toMatch(/\{/);
    }
    const de = translator('de');
    expect(de.t('insight.C-QMED', { medianEffect: 'a', rangeEffect: 'b', rangeA: 'c', rangeB: 'd' })).toContain('nicht als Hinweis');
    expect(de.t('insight.C-QLIM', {})).toContain('heuristischen Schwelle');
    expect(de.t('insight.C-QEDGE', { rangeEffect: 'a', medianEffect: 'b' })).toContain('lässt sich aus diesen Kennzahlen nicht feststellen');
  });
});

describe('F-14 – „stabil“ ist keine Proportionalität', () => {
  const p = project([...obs(2025, [49950, 50050]), ...obs(2026, [49900, 50100])]);
  const ov = buildOverview(p, settings);
  const v = buildAnalysis(p, settings, ov, { ...defaultSelection(ov), fromYear: 2025, toYear: 2026 });
  const i = interpretAnalysis(v, p, settings);
  it('Eingangswerte: Median 50.000 € unverändert, Spannweite 100 → 200 €, RPBD 0,2 % → 0,4 %', () => {
    const row = (y: number) => v.rows.find((x) => x.year === y)!;
    expect(eq(row(2025).median!, rat(EUR(50000)))).toBe(true);
    expect(eq(row(2026).median!, rat(EUR(50000)))).toBe(true);
    expect(row(2025).rangeCents).toBe(EUR(100));
    expect(row(2026).rangeCents).toBe(EUR(200));
    expect(eq(row(2025).rpbd!, rat(1n, 500n))).toBe(true);
    expect(eq(row(2026).rpbd!, rat(1n, 250n))).toBe(true);
  });
  it('kein A-PROP; A-STAB nennt Spannweite +100 % und Median ±0 % mit ε', () => {
    expect(rules(i)).not.toContain('A-PROP');
    const s = stmt(i, 'A-STAB');
    expect(eq(ratio(s, 'rangeRel'), rat(1n))).toBe(true);
    expect(eq(ratio(s, 'medianRel'), rat(0n))).toBe(true);
    expect(eq(ratio(s, 'eps'), rat(1n, 100n))).toBe(true);
    expect(insightKey(s)).toBe('insight.A-STAB');
  });
});

/** Vergleich direkt im Faktenmodell (Analyse, dynamische Kohorte ohne Zu-/Abgänge). */
function cmpOf(rA: bigint, mA: bigint, rB: bigint, mB: bigint, q?: readonly [Rational, Rational], eps = rat(1n, 100n)): Comparison {
  const ok = <T>(v: T) => ({ s: 'ok' as const, v });
  const st = (r: bigint, m: bigint, qq: Rational | undefined) => ({ rpbd: ok(div(rat(r), rat(m))), median: ok(rat(m)), range: ok(rat(r)), n: ok(20), quantile: qq ? ok(qq) : { s: 'na' as const, reasons: ['QUANTILE_N_TOO_SMALL'] }, excluded: ok(0) });
  return {
    group: 'G',
    label: 'G',
    a: st(rA, mA, q?.[0]),
    b: st(rB, mB, q?.[1]),
    epsilon: eps,
    context: { kind: 'analysis', fromYear: 2025, toYear: 2026, cohort: 'dynamic', joined: ok(0), left: ok(0), otherCohortDelta: { s: 'na', reasons: [] }, fixedMembers: { s: 'na', reasons: [] }, fixedLowCoverage: false, breaks: [], missingYears: [], yearSteps: [] }
  };
}
const run = (c: Comparison): readonly Statement[] => interpret({ view: 'analyst', comparisons: [c] }).groups[0]!.statements;

describe('Grenzfälle F-13/F-14', () => {
  it('Δ = 0 exakt bei proportionaler Veränderung: A-PROP mit genau einer relativen Veränderung', () => {
    const s = run(cmpOf(1_500_000n, 5_000_000n, 1_650_000n, 5_500_000n));
    expect(s.map((x) => x.rule)).toEqual(['C-DIR', 'A-PROP']);
    expect(eq(s[1]!.params.rel!.v as Rational, rat(1n, 10n))).toBe(true);
  });
  it('Δ = ε exakt (stabil, Grenze inklusiv) bei nicht proportionaler Veränderung: A-STAB statt A-PROP', () => {
    const ids = run(cmpOf(1_500_000n, 5_000_000n, 1_550_000n, 5_000_000n)).map((x) => x.rule);
    expect(ids).toContain('A-STAB');
    expect(ids).not.toContain('A-PROP');
  });
  it('knapp über ε: weder A-PROP noch A-STAB', () => {
    const ids = run(cmpOf(1_500_000n, 5_000_000n, 1_550_001n, 5_000_000n)).map((x) => x.rule);
    expect(ids).not.toContain('A-STAB');
    expect(ids).not.toContain('A-PROP');
  });
  it('nichts verändert: keine Aussage zu Spannweite/Median', () => {
    expect(run(cmpOf(1_500_000n, 5_000_000n, 1_500_000n, 5_000_000n)).map((x) => x.rule)).toEqual(['C-DIR']);
  });
  it('Ausgangsspannweite 0: A-STAB ohne relative Spannweitenänderung (Textvariante .abs)', () => {
    const s = run(cmpOf(0n, 5_000_000n, 20_000n, 5_000_000n)).find((x) => x.rule === 'A-STAB')!;
    expect('rangeRel' in s.params).toBe(false);
    expect(insightKey(s)).toBe('insight.A-STAB.abs');
  });
  it('ΔQ genau ½ · Δ: keine Gegenüberstellung (Schwelle strikt); knapp darunter: Gegenüberstellung', () => {
    const at = run(cmpOf(1_500_000n, 5_000_000n, 2_000_000n, 5_000_000n, [rat(1n, 5n), rat(1n, 4n)])).map((x) => x.rule);
    expect(at.filter((r) => r.startsWith('C-Q') && r !== 'C-QEXP')).toEqual([]);
    const below = run(cmpOf(1_500_000n, 5_000_000n, 2_000_000n, 5_000_000n, [rat(1n, 5n), rat(249n, 1000n)])).map((x) => x.rule);
    expect(below).toEqual(expect.arrayContaining(['C-QDIFF', 'C-QEDGE', 'C-QLIM']));
  });
  it('Median- und Spannweiteneffekt gleich groß: C-QMED (Grenze ≥), keine Erklärung über die Ränder', () => {
    const ids = run(cmpOf(1_500_000n, 5_000_000n, 2_000_000n, 4_000_000n, [rat(1n, 5n), rat(3n, 20n)])).map((x) => x.rule);
    expect(ids).toContain('C-QMED');
    expect(ids).not.toContain('C-QEDGE');
  });
});

describe('Eigenschaften (fast-check, 500 Fälle)', () => {
  const cents = fc.bigInt({ min: 0n, max: 20_000_000n });
  const pos = fc.bigInt({ min: 1n, max: 20_000_000n });
  const q = fc.tuple(fc.bigInt({ min: 0n, max: 200n }), fc.bigInt({ min: 0n, max: 200n })).map(([a, b]) => [rat(a, 100n), rat(b, 100n)] as const);
  it('A-PROP nur bei exakt gleichem Verhältnis von Spannweite und Median; A-PROP und A-STAB schließen sich aus; A-STAB nur bei |Δ| ≤ ε', () => {
    fc.assert(
      fc.property(cents, pos, cents, pos, (rA, mA, rB, mB) => {
        const s = run(cmpOf(rA, mA, rB, mB));
        const ids = s.map((x) => x.rule);
        const d = sub(div(rat(rB), rat(mB)), div(rat(rA), rat(mA)));
        if (ids.includes('A-PROP')) {
          expect(rA > 0n && rA !== rB).toBe(true);
          expect(eq(div(rat(rB), rat(rA)), div(rat(mB), rat(mA)))).toBe(true);
        }
        expect(ids.includes('A-PROP') && ids.includes('A-STAB')).toBe(false);
        if (ids.includes('A-STAB')) expect(cmp(abs(d), rat(1n, 100n))).toBeLessThanOrEqual(0);
      }),
      { numRuns: 500, seed: 13014 }
    );
  });
  it('Erklärung über die Ränder nur bei überwiegendem Spannweiteneffekt; C-QDIFF immer mit C-QLIM; C-QMED und C-QEDGE schließen sich aus', () => {
    fc.assert(
      fc.property(cents, pos, cents, pos, q, (rA, mA, rB, mB, qq) => {
        const s = run(cmpOf(rA, mA, rB, mB, qq));
        const ids = s.map((x) => x.rule);
        expect(ids.includes('C-QDIFF')).toBe(ids.includes('C-QLIM'));
        expect(ids.includes('C-QMED') && ids.includes('C-QEDGE')).toBe(false);
        if (ids.includes('C-QMED') || ids.includes('C-QEDGE')) expect(ids).toContain('C-QDIFF');
        const e = s.find((x) => x.rule === 'C-QEDGE');
        if (e) expect(cmp(abs(e.params.rangeEffect!.v as Rational), abs(e.params.medianEffect!.v as Rational))).toBe(1);
        if (ids.includes('C-QDIFF')) expect(ids.includes('C-QMED') || ids.includes('C-QEDGE')).toBe(true);
      }),
      { numRuns: 500, seed: 13013 }
    );
  });
});
