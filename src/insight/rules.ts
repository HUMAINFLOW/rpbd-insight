/**
 * Interpretationsregeln RPBD-INSIGHT-RULES-2 (dokumentiert in docs/INSIGHT_RULES.md, unabhängig nachgeprüft durch
 * tools/compare-insight.py). Jede Regel deklariert die Fakten, die sie benötigt (`requires`). Fehlt einer davon oder ist
 * er unterdrückt, feuert die Regel nicht – sie kann ihn damit weder direkt noch indirekt offenlegen.
 * Bedingungen arbeiten mit exakten Brüchen; Toleranz ε wie in der Analyse (Grenzen inklusiv stabil).
 */
import { abs, cmp, div, mul, neg, rat, sign, sub, type Rational } from '../math/rational';
import type { Classification, Comparison, Param, Part } from './types';

export const SMALL_N = 10;
/**
 * Gegenüberstellung RPBD/RPBD_Q (C-QDIFF und Folgeregeln): Anteil, unterhalb dessen die Veränderung von RPBD_Q als
 * „deutlich schwächer“ gilt (|Δ RPBD_Q| < 1/2 · |Δ RPBD|). Explorative, versionierte Heuristik (bestätigt mit der Abnahme
 * AP03.1) – kein validierter Nachweis eines Rand- oder Ausreißereffekts. Seit Version 2 (F-13) begründet sie nur eine
 * Beobachtung; eine Erklärung über die Ränder setzt zusätzlich voraus, dass rechnerisch der Spannweiteneffekt überwiegt.
 */
export const QCTRL_RATIO = rat(1n, 2n);

/** Pfad eines Fakts: Seite a/b (Zustand) oder context. */
export type FactPath = `a.${'rpbd' | 'median' | 'range' | 'n' | 'quantile' | 'excluded'}` | `b.${'rpbd' | 'median' | 'range' | 'n' | 'quantile' | 'excluded'}` | `context.${string}`;

export interface Rule {
  readonly id: string;
  readonly part: Part;
  readonly level: 'summary' | 'detail';
  readonly scope: 'analysis' | 'scenario' | 'both';
  readonly guide?: string;
  readonly requires: readonly FactPath[];
  /** Weitere Belege aus dem Kontext (Strukturangaben ohne Kennzahlwert), zusätzlich zu `requires`. */
  readonly cites?: readonly FactPath[];
  readonly when: (x: Access) => boolean;
  readonly params: (x: Access) => Record<string, Param>;
}

/** Zugriff auf vorhandene Fakten (nur nach erfolgreicher Prüfung von `requires`). */
export interface Access {
  readonly c: Comparison;
  r(path: FactPath): Rational;
  n(path: FactPath): number;
}

export function classify(delta: Rational, eps: Rational): Classification {
  if (cmp(delta, eps) > 0) return 'DIVERGENCE';
  if (cmp(delta, neg(eps)) < 0) return 'CONVERGENCE';
  return 'STABLE';
}
const delta = (x: Access): Rational => sub(x.r('b.rpbd'), x.r('a.rpbd'));
const qdelta = (x: Access): Rational => sub(x.r('b.quantile'), x.r('a.quantile'));
/** Heuristik: RPBD nicht stabil, RPBD_Q stabil, anders eingestuft oder weniger als halb so stark verändert. */
function qdiff(x: Access): boolean {
  const c1 = classify(delta(x), x.c.epsilon);
  const c2 = classify(qdelta(x), x.c.epsilon);
  const weaker = cmp(abs(qdelta(x)), mul(QCTRL_RATIO, abs(delta(x)))) < 0;
  return c1 !== 'STABLE' && (c2 === 'STABLE' || c2 !== c1 || weaker);
}
/** Exakte Zerlegung Δ = Spannweiteneffekt + Medianeffekt (siehe C-DECOMP). */
function effects(x: Access): { readonly cf: Rational; readonly range: Rational; readonly median: Rational } {
  const cf = div(x.r('b.range'), x.r('a.median'));
  return { cf, range: sub(cf, x.r('a.rpbd')), median: sub(x.r('b.rpbd'), cf) };
}
const rel = (b: Rational, a: Rational): Rational => div(sub(b, a), a);
const dir = (d: Rational): 'lower' | 'unchanged' | 'higher' => (sign(d) < 0 ? 'lower' : sign(d) > 0 ? 'higher' : 'unchanged');
const isAnalysis = (c: Comparison): boolean => c.context.kind === 'analysis';
const ctx = <K extends string>(c: Comparison, k: K): unknown => (c.context as unknown as Record<string, unknown>)[k];

/** Beschriftung der beiden Zustände: Jahre (Analyse) bzw. Ist-Jahr und Szenario. */
function sides(c: Comparison): Record<string, Param> {
  return c.context.kind === 'analysis' ? { from: { t: 'year', v: c.context.fromYear }, to: { t: 'year', v: c.context.toYear } } : { year: { t: 'year', v: c.context.year } };
}

const CORE: readonly FactPath[] = ['a.rpbd', 'b.rpbd'];
const SHAPE: readonly FactPath[] = ['a.rpbd', 'b.rpbd', 'a.range', 'b.range', 'a.median', 'b.median'];

export const RULES: readonly Rule[] = [
  // ---------------------------------------------------------------- gemeinsame Regeln (Vergleich A → B)
  {
    id: 'C-DIR',
    part: 'observation',
    level: 'summary',
    scope: 'both',
    guide: 'classification',
    requires: CORE,
    when: () => true,
    params: (x) => ({
      ...sides(x.c),
      rpbdA: { t: 'ratio', v: x.r('a.rpbd') },
      rpbdB: { t: 'ratio', v: x.r('b.rpbd') },
      delta: { t: 'pp', v: delta(x) },
      ...(isAnalysis(x.c) ? { cls: { t: 'class', v: classify(delta(x), x.c.epsilon) }, eps: { t: 'pp', v: x.c.epsilon } } : { dir: { t: 'dir', v: dir(delta(x)) } })
    })
  },
  {
    // Relative Spreizung gesunken, obwohl die Spannweite nicht kleiner wurde → rechnerisch: Median stieg stärker
    id: 'C-REL-DOWN',
    part: 'relation',
    level: 'summary',
    scope: 'analysis',
    guide: 'spread',
    requires: SHAPE,
    when: (x) => sign(delta(x)) < 0 && cmp(x.r('b.range'), x.r('a.range')) >= 0,
    params: (x) => ({ ...sides(x.c), rangeA: { t: 'eur', v: x.r('a.range') }, rangeB: { t: 'eur', v: x.r('b.range') }, medianA: { t: 'eur', v: x.r('a.median') }, medianB: { t: 'eur', v: x.r('b.median') } })
  },
  {
    // Relative Spreizung gestiegen, obwohl die Spannweite nicht größer wurde → rechnerisch: Median sank
    id: 'C-REL-UP',
    part: 'relation',
    level: 'summary',
    scope: 'analysis',
    guide: 'spread',
    requires: SHAPE,
    when: (x) => sign(delta(x)) > 0 && cmp(x.r('b.range'), x.r('a.range')) <= 0,
    params: (x) => ({ ...sides(x.c), rangeA: { t: 'eur', v: x.r('a.range') }, rangeB: { t: 'eur', v: x.r('b.range') }, medianA: { t: 'eur', v: x.r('a.median') }, medianB: { t: 'eur', v: x.r('b.median') } })
  },
  {
    // Zerlegung: RPBD_B − RPBD_A = (R_B/M_A − R_A/M_A) + (R_B/M_B − R_B/M_A) – Spannweiten- und Medianeffekt, exakt
    id: 'C-DECOMP',
    part: 'relation',
    level: 'detail',
    scope: 'both',
    guide: 'rpbd',
    requires: SHAPE,
    when: (x) => sign(delta(x)) !== 0 && sign(x.r('a.median')) > 0,
    params: (x) => {
      const e = effects(x);
      return { ...sides(x.c), cf: { t: 'ratio', v: e.cf }, rangeEffect: { t: 'pp', v: e.range }, medianEffect: { t: 'pp', v: e.median }, medianA: { t: 'eur', v: x.r('a.median') }, rangeB: { t: 'eur', v: x.r('b.range') } };
    }
  },
  {
    // F-13: Unterschiedliche Entwicklung von RPBD und RPBD_Q ist zunächst nur eine Beobachtung (heuristische Schwelle)
    id: 'C-QDIFF',
    part: 'observation',
    level: 'summary',
    scope: 'both',
    guide: 'rpbdQ',
    requires: ['a.rpbd', 'b.rpbd', 'a.quantile', 'b.quantile'],
    when: qdiff,
    params: (x) => ({ qA: { t: 'ratio', v: x.r('a.quantile') }, qB: { t: 'ratio', v: x.r('b.quantile') }, qDelta: { t: 'pp', v: qdelta(x) }, delta: { t: 'pp', v: delta(x) } })
  },
  {
    // F-13: Überwiegt rechnerisch der Medianeffekt (z. B. unveränderte Spannweite), ist die Abweichung kein Hinweis auf Ränder
    id: 'C-QMED',
    part: 'relation',
    level: 'summary',
    scope: 'both',
    guide: 'spread',
    requires: [...SHAPE, 'a.quantile', 'b.quantile'],
    when: (x) => qdiff(x) && sign(x.r('a.median')) > 0 && cmp(abs(effects(x).median), abs(effects(x).range)) >= 0,
    params: (x) => ({ medianEffect: { t: 'pp', v: effects(x).median }, rangeEffect: { t: 'pp', v: effects(x).range }, rangeA: { t: 'eur', v: x.r('a.range') }, rangeB: { t: 'eur', v: x.r('b.range') } })
  },
  {
    // Nur wenn rechnerisch der Spannweiteneffekt überwiegt: Veränderungen an den Rändern als mögliche Erklärung, ohne
    // Zuschreibung zu einzelnen Werten
    id: 'C-QEDGE',
    part: 'explanation',
    level: 'summary',
    scope: 'both',
    guide: 'rpbdQ',
    requires: [...SHAPE, 'a.quantile', 'b.quantile'],
    when: (x) => qdiff(x) && sign(x.r('a.median')) > 0 && cmp(abs(effects(x).range), abs(effects(x).median)) > 0,
    params: (x) => ({ rangeEffect: { t: 'pp', v: effects(x).range }, medianEffect: { t: 'pp', v: effects(x).median } })
  },
  {
    // Grenzen der Gegenüberstellung: heuristisch, keine Ursachenanalyse möglich
    id: 'C-QLIM',
    part: 'limitation',
    level: 'summary',
    scope: 'both',
    guide: 'rpbdQ',
    requires: ['a.rpbd', 'b.rpbd', 'a.quantile', 'b.quantile'],
    when: qdiff,
    params: () => ({})
  },
  {
    id: 'C-QEXP',
    part: 'limitation',
    level: 'detail',
    scope: 'both',
    guide: 'rpbdQ',
    requires: ['a.quantile', 'b.quantile'],
    when: () => true,
    params: () => ({ minN: { t: 'count', v: SMALL_N } })
  },
  {
    id: 'C-SMALLN',
    part: 'limitation',
    level: 'summary',
    scope: 'both',
    guide: 'median',
    requires: ['a.n', 'b.n'],
    when: (x) => Math.min(x.n('a.n'), x.n('b.n')) < SMALL_N,
    params: (x) => ({ n: { t: 'count', v: Math.min(x.n('a.n'), x.n('b.n')) }, minN: { t: 'count', v: SMALL_N } })
  },
  {
    id: 'C-EXCL',
    part: 'limitation',
    level: 'summary',
    scope: 'both',
    guide: 'basis',
    requires: ['a.excluded', 'b.excluded'],
    when: (x) => x.n('a.excluded') + x.n('b.excluded') > 0,
    params: (x) => ({ ...sides(x.c), exA: { t: 'count', v: x.n('a.excluded') }, exB: { t: 'count', v: x.n('b.excluded') } })
  },
  // ---------------------------------------------------------------- Analyse
  {
    // F-14: Proportionalität nur, wenn rechnerisch nachgewiesen: RPBD exakt gleich (Δ = 0) bei veränderter Spannweite
    id: 'A-PROP',
    part: 'relation',
    level: 'detail',
    scope: 'analysis',
    guide: 'spread',
    requires: SHAPE,
    when: (x) => sign(delta(x)) === 0 && cmp(x.r('a.range'), x.r('b.range')) !== 0 && sign(x.r('a.range')) > 0 && sign(x.r('a.median')) > 0,
    params: (x) => ({ rel: { t: 'rel', v: rel(x.r('b.range'), x.r('a.range')) } })
  },
  {
    // F-14: „stabil“ heißt nur |Δ| ≤ ε; Spannweite und Median werden mit ihren tatsächlichen Veränderungen genannt
    id: 'A-STAB',
    part: 'relation',
    level: 'detail',
    scope: 'analysis',
    guide: 'tolerance',
    requires: SHAPE,
    when: (x) =>
      classify(delta(x), x.c.epsilon) === 'STABLE' &&
      sign(x.r('a.median')) > 0 &&
      !(sign(delta(x)) === 0 && cmp(x.r('a.range'), x.r('b.range')) !== 0 && sign(x.r('a.range')) > 0) &&
      (cmp(x.r('a.range'), x.r('b.range')) !== 0 || cmp(x.r('a.median'), x.r('b.median')) !== 0),
    params: (x) => ({
      eps: { t: 'pp', v: x.c.epsilon },
      rangeA: { t: 'eur', v: x.r('a.range') },
      rangeB: { t: 'eur', v: x.r('b.range') },
      medianA: { t: 'eur', v: x.r('a.median') },
      medianB: { t: 'eur', v: x.r('b.median') },
      medianRel: { t: 'rel', v: rel(x.r('b.median'), x.r('a.median')) },
      ...(sign(x.r('a.range')) > 0 ? { rangeRel: { t: 'rel', v: rel(x.r('b.range'), x.r('a.range')) } } : {})
    })
  },
  {
    // Dynamische Kohorte: Zusammensetzung änderte sich; Vergleich mit der festen Kohorte, soweit verfügbar
    id: 'A-COMP',
    part: 'explanation',
    level: 'summary',
    scope: 'analysis',
    guide: 'cohorts',
    requires: ['a.rpbd', 'b.rpbd', 'context.joined', 'context.left'],
    when: (x) => ctx(x.c, 'cohort') === 'dynamic' && x.n('context.joined') + x.n('context.left') > 0,
    params: (x) => ({ ...sides(x.c), joined: { t: 'count', v: x.n('context.joined') }, left: { t: 'count', v: x.n('context.left') } })
  },
  {
    // Andere Kohorte über denselben Zeitraum anders eingestuft → Hinweis auf Zusammensetzungseffekt
    id: 'A-COHORT-DIFF',
    part: 'explanation',
    level: 'summary',
    scope: 'analysis',
    guide: 'cohorts',
    requires: ['a.rpbd', 'b.rpbd', 'context.otherCohortDelta'],
    when: (x) => ctx(x.c, 'cohort') !== 'aggregate' && classify(delta(x), x.c.epsilon) !== classify(x.r('context.otherCohortDelta'), x.c.epsilon),
    params: (x) => ({
      ...sides(x.c),
      cohort: { t: 'codes', v: [String(ctx(x.c, 'cohort'))] },
      cls: { t: 'class', v: classify(delta(x), x.c.epsilon) },
      otherDelta: { t: 'pp', v: x.r('context.otherCohortDelta') },
      otherCls: { t: 'class', v: classify(x.r('context.otherCohortDelta'), x.c.epsilon) }
    })
  },
  {
    id: 'A-COHORT-SAME',
    part: 'relation',
    level: 'detail',
    scope: 'analysis',
    guide: 'cohorts',
    requires: ['a.rpbd', 'b.rpbd', 'context.otherCohortDelta'],
    when: (x) => ctx(x.c, 'cohort') !== 'aggregate' && classify(delta(x), x.c.epsilon) === classify(x.r('context.otherCohortDelta'), x.c.epsilon),
    params: (x) => ({ ...sides(x.c), cohort: { t: 'codes', v: [String(ctx(x.c, 'cohort'))] }, otherDelta: { t: 'pp', v: x.r('context.otherCohortDelta') } })
  },
  {
    id: 'A-FIXCOV',
    part: 'limitation',
    level: 'summary',
    scope: 'analysis',
    guide: 'cohorts',
    requires: ['context.fixedMembers'],
    cites: ['context.fixedLowCoverage'],
    when: (x) => ctx(x.c, 'cohort') === 'fixed' && ctx(x.c, 'fixedLowCoverage') === true,
    params: (x) => ({ members: { t: 'count', v: x.n('context.fixedMembers') } })
  },
  {
    id: 'A-MIXED',
    part: 'observation',
    level: 'detail',
    scope: 'analysis',
    guide: 'classification',
    requires: CORE,
    cites: ['context.yearSteps'],
    when: (x) => {
      const s = ctx(x.c, 'yearSteps') as readonly (Classification | null)[];
      return s.includes('CONVERGENCE') && s.includes('DIVERGENCE');
    },
    params: (x) => ({ ...sides(x.c) })
  },
  {
    id: 'A-BREAK',
    part: 'limitation',
    level: 'summary',
    scope: 'analysis',
    guide: 'breaks',
    requires: [],
    cites: ['context.breaks'],
    when: (x) => (ctx(x.c, 'breaks') as readonly number[]).length > 0,
    params: (x) => ({ years: { t: 'years', v: ctx(x.c, 'breaks') as readonly number[] } })
  },
  {
    id: 'A-GAP',
    part: 'limitation',
    level: 'summary',
    scope: 'analysis',
    guide: 'classification',
    requires: [],
    cites: ['context.missingYears'],
    when: (x) => (ctx(x.c, 'missingYears') as readonly number[]).length > 0,
    params: (x) => ({ years: { t: 'years', v: ctx(x.c, 'missingYears') as readonly number[] } })
  },
  {
    id: 'A-AGG',
    part: 'limitation',
    level: 'summary',
    scope: 'analysis',
    guide: 'rpbd',
    requires: [],
    cites: ['context.cohort'],
    when: (x) => ctx(x.c, 'cohort') === 'aggregate',
    params: () => ({})
  },
  // ---------------------------------------------------------------- Simulation
  {
    id: 'S-PCT',
    part: 'relation',
    level: 'summary',
    scope: 'scenario',
    guide: 'simRules',
    requires: CORE,
    cites: ['context.rule', 'context.hires'],
    when: (x) => (ctx(x.c, 'rule') as { kind: string }).kind === 'percent' && ctx(x.c, 'hires') === 0,
    params: (x) => ({ bp: { t: 'bp', v: (ctx(x.c, 'rule') as { bp: number }).bp }, delta: { t: 'pp', v: delta(x) }, dir: { t: 'dir', v: dir(delta(x)) } })
  },
  {
    id: 'S-ABS',
    part: 'relation',
    level: 'summary',
    scope: 'scenario',
    guide: 'simRules',
    requires: SHAPE,
    cites: ['context.rule', 'context.hires'],
    when: (x) => (ctx(x.c, 'rule') as { kind: string }).kind === 'absolute' && ctx(x.c, 'hires') === 0 && cmp(x.r('a.range'), x.r('b.range')) === 0 && sign(x.r('a.range')) > 0,
    params: (x) => ({ range: { t: 'eur', v: x.r('a.range') }, medianA: { t: 'eur', v: x.r('a.median') }, medianB: { t: 'eur', v: x.r('b.median') } })
  },
  {
    id: 'S-HIRE-OUT',
    part: 'relation',
    level: 'summary',
    scope: 'scenario',
    guide: 'simHires',
    requires: ['a.range', 'b.range', 'context.hiresBelow', 'context.hiresAbove'],
    when: (x) => x.n('context.hiresBelow') + x.n('context.hiresAbove') > 0,
    params: (x) => ({ below: { t: 'count', v: x.n('context.hiresBelow') }, above: { t: 'count', v: x.n('context.hiresAbove') }, rangeA: { t: 'eur', v: x.r('a.range') }, rangeB: { t: 'eur', v: x.r('b.range') } })
  },
  {
    id: 'S-HIRE-IN',
    part: 'relation',
    level: 'summary',
    scope: 'scenario',
    guide: 'simHires',
    requires: ['a.median', 'b.median', 'context.hiresBelow', 'context.hiresAbove'],
    cites: ['context.hires'],
    when: (x) => (ctx(x.c, 'hires') as number) > 0 && x.n('context.hiresBelow') + x.n('context.hiresAbove') === 0,
    params: (x) => ({ hires: { t: 'count', v: ctx(x.c, 'hires') as number }, medianA: { t: 'eur', v: x.r('a.median') }, medianB: { t: 'eur', v: x.r('b.median') } })
  },
  {
    id: 'S-SUM',
    part: 'observation',
    level: 'summary',
    scope: 'scenario',
    guide: 'fteModel',
    requires: ['context.sumA', 'context.sumB'],
    when: (x) => sign(x.r('context.sumA')) > 0,
    params: (x) => {
      const d = sub(x.r('context.sumB'), x.r('context.sumA'));
      return { sumA: { t: 'eur', v: x.r('context.sumA') }, sumB: { t: 'eur', v: x.r('context.sumB') }, diff: { t: 'eurDelta', v: d }, rel: { t: 'rel', v: div(d, x.r('context.sumA')) } };
    }
  },
  {
    id: 'S-FTE',
    part: 'limitation',
    level: 'summary',
    scope: 'scenario',
    guide: 'fteModel',
    requires: ['context.sumA', 'context.sumB'],
    when: () => true,
    params: () => ({})
  }
];

/** Methodische Hinweise, einmal je Interpretation (keine Fakten). */
export const GENERAL: readonly { readonly id: string; readonly scope: 'analysis' | 'scenario' | 'both'; readonly guide: string }[] = [
  { id: 'G-FAIR', scope: 'both', guide: 'rpbd' },
  { id: 'G-HYP', scope: 'both', guide: 'classification' },
  { id: 'G-SCEN', scope: 'scenario', guide: 'simBaseline' }
];
