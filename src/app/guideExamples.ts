/**
 * RPBD GUIDE – Rechenbeispiele (AP03.1). Jede Zahl eines Rechenbeispiels wird hier mit denselben Funktionen berechnet,
 * die auch die Analyse, die Simulation und die Interpretation verwenden (Engine, Simulationsschicht, Regelwerk). Die
 * Sprachkataloge enthalten nur Text mit Platzhaltern; formatiert wird in der Sprache der Oberfläche. So können
 * Beispieltext und Berechnung nicht auseinanderlaufen, und jede Sprache zeigt die Zahlen in ihrem eigenen Format.
 * Geprüft durch tests/guide/examples.test.ts gegen unabhängig von Hand gerechnete Werte.
 */
import { analyzeAggregates } from '../engine/aggregate';
import { classify, computeYear, DEFAULT_EPSILON, DEFAULT_OPTIONS } from '../engine/analyze';
import { fixedCohort } from '../engine/cohort';
import { mean as meanOf } from '../engine/stats';
import type { Classification, Observation, Project } from '../domain/types';
import { PROJECT_SCHEMA } from '../domain/types';
import { interpret } from '../insight/interpret';
import type { Comparison } from '../insight/types';
import { add, div, mul, rat, sub, type Rational } from '../math/rational';
import { applyRule } from '../simulate/validate';
import { createRelease } from '../privacy/filter';
import { emptyLedger } from '../privacy/ledger';
import type { ReleaseConfig } from '../privacy/types';
import { buildPrivacyInput } from './privacyInput';
import { DEFAULT_SETTINGS } from './settings';

/** Darstellungsart eines Beispielwerts; die Oberfläche formatiert sprachgerecht. */
export type ExampleParam =
  | { readonly t: 'eur'; readonly v: bigint | Rational; readonly d: number }
  | { readonly t: 'eurSigned'; readonly v: bigint; readonly d: number }
  | { readonly t: 'pct'; readonly v: Rational; readonly d: number }
  | { readonly t: 'pctSigned'; readonly v: Rational; readonly d: number }
  | { readonly t: 'pp'; readonly v: Rational; readonly d: number }
  | { readonly t: 'class'; readonly v: Classification }
  | { readonly t: 'int'; readonly v: number };

export type ExampleParams = Readonly<Record<string, ExampleParam>>;

const EUR = (euros: number): bigint => BigInt(euros) * 100n;
/** Standardoptionen der Analyse, Entgeltbasis Grundgehalt (die Beispiele haben keine Zulagen, außer „basis“). */
const OPTS = { ...DEFAULT_OPTIONS, basis: 'BASE' as const };
const eur = (v: bigint | Rational, d = 0): ExampleParam => ({ t: 'eur', v, d });
const pct = (v: Rational, d = 2): ExampleParam => ({ t: 'pct', v, d });
const pp = (v: Rational, d = 2): ExampleParam => ({ t: 'pp', v, d });

function obs(year: number, values: readonly number[], ids?: readonly string[], allowances?: readonly (number | null)[]): Observation[] {
  return values.map((v, i) => ({ groupKey: 'g', employeeId: ids?.[i] ?? `P${i + 1}`, year, baseCents: EUR(v), allowanceCents: allowances ? (allowances[i] === null ? null : EUR(allowances[i]!)) : null }));
}
/** Kennzahlen eines Jahres über die Engine (Grundgehalt, Standardoptionen). */
function yearOf(values: readonly number[], basis: 'BASE' | 'TOTAL' = 'BASE', allowances?: readonly (number | null)[]) {
  return computeYear(2025, obs(2025, values, undefined, allowances), { ...OPTS, basis }, 'global').result;
}
const must = <T>(v: T | null | undefined): T => {
  if (v === null || v === undefined) throw new Error('guide example: value not available');
  return v;
};
const project = (observations: readonly Observation[]): Project => ({ schemaVersion: PROJECT_SCHEMA, currency: 'EUR', idMode: 'global', groups: [{ key: 'g', label: 'g' }], observations });

const EXAMPLES: Readonly<Record<string, () => ExampleParams>> = {
  rpbd: () => {
    const v = [48000, 52000, 60000, 75000];
    const y = yearOf(v);
    return { a: eur(EUR(v[0]!)), b: eur(EUR(v[1]!)), c: eur(EUR(v[2]!)), d: eur(EUR(v[3]!)), median: eur(must(y.median)), range: eur(must(y.rangeCents)), rpbd: pct(must(y.rpbd)) };
  },
  rpbdQ: () => {
    const v = [40000, 42000, 44000, 46000, 48000, 50000, 52000, 54000, 56000, 90000];
    const y = yearOf(v);
    return {
      n: { t: 'int', v: y.n },
      min: eur(EUR(v[0]!)),
      second: eur(EUR(v[8]!)),
      max: eur(EUR(v[9]!)),
      median: eur(must(y.median)),
      rpbd: pct(must(y.rpbd)),
      p10: eur(must(y.quantile.p10)),
      p90: eur(must(y.quantile.p90)),
      q: pct(must(y.quantile.value))
    };
  },
  median: () => {
    const v = [45000, 50000, 52000, 58000, 95000];
    const y = yearOf(v);
    const y4 = yearOf(v.slice(0, 4));
    return { a: eur(EUR(v[0]!)), b: eur(EUR(v[1]!)), c: eur(EUR(v[2]!)), d: eur(EUR(v[3]!)), e: eur(EUR(v[4]!)), median: eur(must(y.median)), mean: eur(meanOf(v.map(EUR))), median4: eur(must(y4.median)) };
  },
  spread: () => {
    const y1 = yearOf([50000, 70000]);
    const y2 = yearOf([55000, 75000]);
    return {
      a1: eur(EUR(50000)),
      b1: eur(EUR(70000)),
      plus: eur(EUR(5000)),
      a2: eur(EUR(55000)),
      b2: eur(EUR(75000)),
      range: eur(must(y1.rangeCents)),
      median1: eur(must(y1.median)),
      median2: eur(must(y2.median)),
      rpbd1: pct(must(y1.rpbd)),
      rpbd2: pct(must(y2.rpbd)),
      delta: pp(sub(must(y2.rpbd), must(y1.rpbd)))
    };
  },
  cohorts: () => {
    const p = project([...obs(2024, [50000, 60000, 80000], ['A', 'B', 'C']), ...obs(2025, [51000, 61200, 52000], ['A', 'B', 'D'])]);
    const d1 = computeYear(2024, p.observations.filter((o) => o.year === 2024), OPTS, 'global').result;
    const d2 = computeYear(2025, p.observations.filter((o) => o.year === 2025), OPTS, 'global').result;
    const f = fixedCohort(p, 'g', 2024, 2025, OPTS);
    const f1 = must(f.years[0]?.rpbd);
    const f2 = must(f.years[1]?.rpbd);
    return {
      a1: eur(EUR(50000)),
      b1: eur(EUR(60000)),
      c1: eur(EUR(80000)),
      a2: eur(EUR(51000)),
      b2: eur(EUR(61200)),
      d2: eur(EUR(52000)),
      raise: pct(rat(2n, 100n), 0),
      dyn1: pct(must(d1.rpbd)),
      dyn2: pct(must(d2.rpbd)),
      dynDelta: pp(sub(must(d2.rpbd), must(d1.rpbd))),
      members: { t: 'int', v: f.members },
      fix1: pct(f1),
      fix2: pct(f2),
      fixDelta: pp(must(f.cumulative))
    };
  },
  classification: () => {
    const eps = DEFAULT_EPSILON;
    const ds = [rat(8n, 1000n), rat(1n, 100n), rat(12n, 1000n), rat(-25n, 1000n)];
    const out: Record<string, ExampleParam> = { eps: pp(eps, 0) };
    ds.forEach((d, i) => {
      out[`d${i + 1}`] = pp(d);
      out[`c${i + 1}`] = { t: 'class', v: classify(d, eps) };
    });
    return out;
  },
  tolerance: () => {
    const y1 = yearOf([50000, 70000]);
    const y2 = yearOf([51000, 71000]);
    const d = sub(must(y2.rpbd), must(y1.rpbd));
    return {
      a1: eur(EUR(50000)),
      b1: eur(EUR(70000)),
      a2: eur(EUR(51000)),
      b2: eur(EUR(71000)),
      r1: pct(must(y1.rpbd)),
      r2: pct(must(y2.rpbd)),
      delta: pp(d),
      eps: pp(DEFAULT_EPSILON, 0),
      cls1: { t: 'class', v: classify(d, DEFAULT_EPSILON) },
      cls0: { t: 'class', v: classify(d, rat(0n)) }
    };
  },
  band: () => {
    const v = [48000, 52000, 60000, 75000];
    const y = yearOf(v);
    const m = must(y.median);
    const lo = div(rat(EUR(v[0]!)), m);
    const hi = div(rat(EUR(v[3]!)), m);
    return { a: eur(EUR(v[0]!)), d: eur(EUR(v[3]!)), median: eur(m), lo: pct(lo, 1), hi: pct(hi, 1), height: pct(sub(hi, lo), 1), rpbd: pct(must(y.rpbd), 1) };
  },
  basis: () => {
    const base = yearOf([55000, 60000], 'BASE', [5000, 0]);
    const total = yearOf([55000, 60000], 'TOTAL', [5000, 0]);
    return {
      base1: eur(EUR(55000)),
      allow1: eur(EUR(5000)),
      base2: eur(EUR(60000)),
      rangeBase: eur(must(base.rangeCents)),
      medianBase: eur(must(base.median)),
      rpbdBase: pct(must(base.rpbd)),
      total: eur(must(total.maxCents)),
      rpbdTotal: pct(must(total.rpbd), 0)
    };
  },
  fteModel: () => {
    const v = [EUR(50000), EUR(70000)];
    const rule = { kind: 'percent', basisPoints: 1000 } as const;
    const sum = v.reduce((s, x) => s + x, 0n);
    const sum2 = v.map((x) => applyRule(x, rule)).reduce((s, x) => s + x, 0n);
    return { a: eur(v[0]!), b: eur(v[1]!), sum: eur(sum), pct: pct(rat(1000n, 10000n), 0), sum2: eur(sum2), diff: { t: 'eurSigned', v: sum2 - sum, d: 0 }, rel: { t: 'pctSigned', v: div(rat(sum2 - sum), rat(sum)), d: 0 } };
  },
  simRules: () => {
    const v = [EUR(50000), EUR(70000)];
    const pr = { kind: 'percent', basisPoints: 1000 } as const;
    const ab = { kind: 'absolute', cents: EUR(5000) } as const;
    const y0 = yearOf([50000, 70000]);
    const v1 = v.map((x) => applyRule(x, pr));
    const v2 = v.map((x) => applyRule(x, ab));
    const y1 = computeYear(2025, v1.map((c, i) => ({ groupKey: 'g', employeeId: `P${i}`, year: 2025, baseCents: c, allowanceCents: null })), OPTS, 'global').result;
    const y2 = computeYear(2025, v2.map((c, i) => ({ groupKey: 'g', employeeId: `P${i}`, year: 2025, baseCents: c, allowanceCents: null })), OPTS, 'global').result;
    return {
      a: eur(v[0]!),
      b: eur(v[1]!),
      range0: eur(must(y0.rangeCents)),
      median0: eur(must(y0.median)),
      r0: pct(must(y0.rpbd)),
      pct: pct(rat(1000n, 10000n), 0),
      a1: eur(v1[0]!),
      b1: eur(v1[1]!),
      range1: eur(must(y1.rangeCents)),
      median1: eur(must(y1.median)),
      r1: pct(must(y1.rpbd)),
      amount: eur(EUR(5000)),
      a2: eur(v2[0]!),
      b2: eur(v2[1]!),
      median2: eur(must(y2.median)),
      r2: pct(must(y2.rpbd))
    };
  },
  simRounding: () => {
    const x1 = 3333333n;
    const x2 = 5000n;
    const r1 = { kind: 'percent', basisPoints: 300 } as const;
    const r2 = { kind: 'percent', basisPoints: 1 } as const;
    const raw = (c: bigint, bp: number): Rational => mul(rat(c), add(rat(1n), rat(BigInt(bp), 10000n)));
    return {
      p1: pct(rat(300n, 10000n), 0),
      x1: eur(x1, 2),
      raw1: eur(raw(x1, 300), 4),
      y1: eur(applyRule(x1, r1), 2),
      p2: pct(rat(1n, 10000n), 2),
      x2: eur(x2, 2),
      raw2: eur(raw(x2, 1), 3),
      y2: eur(applyRule(x2, r2), 2)
    };
  },
  aggregate: () => {
    const r = analyzeAggregates([{ groupKey: 'g', year: 2025, basis: 'BASE', n: 12, minCents: EUR(42000), maxCents: EUR(66000), median2Cents: 2n * EUR(51000) }], OPTS)[0]!;
    const y = r.years[0]!;
    return { n: { t: 'int', v: y.n }, min: eur(EUR(42000)), median: eur(must(y.median)), max: eur(EUR(66000)), range: eur(must(y.rangeCents)), rpbd: pct(must(y.rpbd)) };
  },
  insight: () => {
    // Das Beispiel aus „Spreizung“, durch das Regelwerk interpretiert: genannt werden nur die tatsächlich feuernden Regeln
    const y1 = yearOf([50000, 70000]);
    const y2 = yearOf([55000, 75000]);
    const st = (y: ReturnType<typeof yearOf>) => ({
      rpbd: { s: 'ok' as const, v: must(y.rpbd) },
      median: { s: 'ok' as const, v: must(y.median) },
      range: { s: 'ok' as const, v: rat(must(y.rangeCents)) },
      n: { s: 'ok' as const, v: y.n },
      quantile: { s: 'na' as const, reasons: ['QUANTILE_N_TOO_SMALL'] },
      excluded: { s: 'ok' as const, v: 0 }
    });
    const c: Comparison = {
      group: 'g',
      label: 'g',
      a: st(y1),
      b: st(y2),
      epsilon: DEFAULT_EPSILON,
      context: { kind: 'analysis', fromYear: 2024, toYear: 2025, cohort: 'fixed', joined: { s: 'na', reasons: [] }, left: { s: 'na', reasons: [] }, otherCohortDelta: { s: 'na', reasons: [] }, fixedMembers: { s: 'ok', v: 2 }, fixedLowCoverage: false, breaks: [], missingYears: [], yearSteps: [classify(sub(must(y2.rpbd), must(y1.rpbd)), DEFAULT_EPSILON)] }
    };
    const rules = interpret({ view: 'analyst', comparisons: [c] }).groups[0]!.statements.map((s) => s.rule);
    if (rules.join(' ') !== 'C-DIR C-REL-DOWN C-DECOMP C-SMALLN') throw new Error(`guide example insight: unexpected rules ${rules.join(' ')}`);
    return {
      r1: pct(must(y1.rpbd)),
      r2: pct(must(y2.rpbd)),
      delta: pp(sub(must(y2.rpbd), must(y1.rpbd))),
      eps: pp(DEFAULT_EPSILON, 0),
      cls: { t: 'class', v: classify(sub(must(y2.rpbd), must(y1.rpbd)), DEFAULT_EPSILON) },
      range: eur(must(y1.rangeCents)),
      m1: eur(must(y1.median)),
      m2: eur(must(y2.median)),
      n: { t: 'int', v: 2 },
      minN: { t: 'int', v: 10 }
    };
  },
  /** Freigabe (AP04): 12 Personen, im Folgejahr 13 mit genau einem Zugang – über den Privacy-Filter gerechnet. */
  release: () => {
    const base = Array.from({ length: 12 }, (_, i) => 40000 + i * 2000);
    const o = [...obs(2025, base), ...obs(2026, [...base, 70000])];
    const p = project(o);
    const src = { mode: 'individual' as const, project: p, aggregates: [], settings: { ...DEFAULT_SETTINGS, basis: 'BASE' as const }, scenarios: [] };
    const cfg: ReleaseConfig = { k: 10, epsilonPp: 1, from: 2025, to: 2026, groups: ['g'], views: {}, labelMode: 'codes', labelsConfirmed: false, aggregateConfirmed: [], scenarios: [] };
    const out = createRelease(buildPrivacyInput(src, cfg, emptyLedger()), cfg, emptyLedger());
    if (!out.ok) throw new Error('guide example release: refused');
    const g = out.result.groups[0]!;
    const l26 = g.levels.find((l) => l.year === 2026)!.value;
    const l25 = g.levels.find((l) => l.year === 2025)!.value;
    const d = g.deltas.find((x) => x.from === 2025 && x.to === 2026)!.value;
    if (l26.s !== 'released' || l25.s !== 'withheld' || d.s !== 'withheld') throw new Error('guide example release: unexpected result');
    const y1 = computeYear(2025, o.filter((x) => x.year === 2025), OPTS, 'global').result;
    const y2 = computeYear(2026, o.filter((x) => x.year === 2026), OPTS, 'global').result;
    return { n1: { t: 'int', v: 12 }, n2: { t: 'int', v: 13 }, a: pct(must(y1.rpbd)), b: pct(must(y2.rpbd)), delta: pp(sub(must(y2.rpbd), must(y1.rpbd))), pub: pct(rat(BigInt(l26.v), 100n), 0), k: { t: 'int', v: 10 } };
  }
};

const cache = new Map<string, ExampleParams>();

/** Werte des Rechenbeispiels eines Guide-Themas (leer, wenn das Beispiel keine berechneten Werte hat). */
export function guideExampleParams(topic: string): ExampleParams {
  const hit = cache.get(topic);
  if (hit) return hit;
  const f = EXAMPLES[topic];
  const v = f ? f() : {};
  cache.set(topic, v);
  return v;
}

export const COMPUTED_EXAMPLES: readonly string[] = Object.keys(EXAMPLES);
