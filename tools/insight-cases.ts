/**
 * Lädt die synthetischen Interpretationsfälle (tests/fixtures/insight_cases.json) als Vergleiche des Faktenmodells.
 * JSON-Fakten: {"ok": Wert} | {"na": [Gründe]} | "sup" (unterdrückt). Brüche als „Zähler/Nenner“, Beträge in Cent.
 */
import { readFileSync } from 'node:fs';
import type { Comparison, Fact, StateFacts } from '../src/insight/types';
import { parseFractionString, type Rational } from '../src/math/rational';

type J = { ok: unknown } | { na: string[] } | 'sup';
export interface InsightCase {
  readonly id: string;
  readonly title: string;
  readonly comparison: Comparison;
  readonly expected: { readonly statements: readonly string[]; readonly general: readonly string[]; readonly interpretable?: boolean; readonly reasons?: readonly string[] };
}

const fr = (s: unknown): Rational => parseFractionString(String(s).includes('/') ? String(s) : `${String(s)}/1`);
const fact = <T>(j: J, conv: (v: unknown) => T): Fact<T> => (j === 'sup' ? { s: 'suppressed' } : 'na' in j ? { s: 'na', reasons: j.na } : { s: 'ok', v: conv(j.ok) });
const R = (j: J): Fact => fact(j, fr);
const N = (j: J): Fact<number> => fact(j, (v) => Number(v));

function state(j: Record<string, J> | null): StateFacts | null {
  if (j === null) return null;
  return { rpbd: R(j.rpbd!), median: R(j.median!), range: R(j.range!), n: N(j.n!), quantile: R(j.quantile!), excluded: N(j.excluded!) };
}

export function loadInsightCases(path = new URL('../tests/fixtures/insight_cases.json', import.meta.url)): InsightCase[] {
  const raw = JSON.parse(readFileSync(path, 'utf8')) as { cases: { id: string; title: string; comparison: Record<string, unknown>; expected: InsightCase['expected'] }[] };
  return raw.cases.map((c) => {
    const k = c.comparison.context as Record<string, unknown>;
    const context =
      k.kind === 'analysis'
        ? { kind: 'analysis' as const, fromYear: k.fromYear as number, toYear: k.toYear as number, cohort: k.cohort as 'dynamic', joined: N(k.joined as J), left: N(k.left as J), otherCohortDelta: R(k.otherCohortDelta as J), fixedMembers: N(k.fixedMembers as J), fixedLowCoverage: k.fixedLowCoverage as boolean, breaks: k.breaks as number[], missingYears: k.missingYears as number[], yearSteps: k.yearSteps as never[] }
        : {
            kind: 'scenario' as const,
            year: k.year as number,
            basis: k.basis as 'BASE',
            rule: ((r: Record<string, unknown>) => (r.kind === 'percent' ? { kind: 'percent' as const, bp: r.bp as number } : r.kind === 'absolute' ? { kind: 'absolute' as const, cents: BigInt(r.cents as string) } : { kind: 'none' as const }))(k.rule as Record<string, unknown>),
            hires: k.hires as number,
            hiresBelow: N(k.hiresBelow as J),
            hiresAbove: N(k.hiresAbove as J),
            sumA: R(k.sumA as J),
            sumB: R(k.sumB as J)
          };
    const comparison: Comparison = { group: c.comparison.group as string, label: c.comparison.label as string, a: state(c.comparison.a as Record<string, J> | null), b: state(c.comparison.b as Record<string, J>)!, epsilon: fr(c.comparison.epsilon), context };
    return { id: c.id, title: c.title, comparison, expected: c.expected };
  });
}
