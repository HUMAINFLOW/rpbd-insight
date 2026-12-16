/**
 * Regelausführung RPBD-INSIGHT-RULES-2: deterministisch, lokal, ohne Zufall und ohne Uhr.
 *  1. Gate: Fehlt eine Kern-Kennzahl (RPBD in A oder B), wird die Gruppe NICHT interpretiert; ausgegeben wird nur der
 *     Grund (Codes). Bei einem einzelnen Jahr werden nur Datenqualitätsregeln angewandt.
 *  2. Jede Regel feuert nur, wenn alle deklarierten Fakten vorhanden und nicht unterdrückt sind.
 *  3. Reihenfolge: Gruppen wie übergeben; innerhalb einer Gruppe Beobachtung, Zusammenhang, Erklärung, Einschränkung,
 *     jeweils in Regelreihenfolge.
 *  4. Kommunikationsansicht (AP04): Absolute Beträge dürfen nicht vorhanden sein (Policy P-04); sonst Abbruch.
 */
import type { Rational } from '../math/rational';
import { GENERAL, RULES, type Access, type FactPath, type Rule } from './rules';
import { INSIGHT_RULES_VERSION, type Comparison, type Evidence, type Fact, type GroupInterpretation, type InsightInput, type Interpretation, type Part, type Statement } from './types';

const PART_ORDER: readonly Part[] = ['observation', 'relation', 'explanation', 'limitation'];

export class InsightPolicyError extends Error {}

function factAt(c: Comparison, path: FactPath): Fact<unknown> | undefined {
  const [side, key] = path.split('.') as [string, string];
  if (side === 'context') return (c.context as unknown as Record<string, Fact<unknown> | undefined>)[key];
  const s = side === 'a' ? c.a : c.b;
  return s ? (s as unknown as Record<string, Fact<unknown>>)[key] : undefined;
}

const available = (c: Comparison, path: FactPath): boolean => factAt(c, path)?.s === 'ok';

function access(c: Comparison): Access {
  const get = (p: FactPath): unknown => {
    const f = factAt(c, p);
    if (!f || f.s !== 'ok') throw new Error(`insight: fact ${p} not available`);
    return f.v;
  };
  return { c, r: (p) => get(p) as Rational, n: (p) => get(p) as number };
}

const EUR_PATHS: readonly FactPath[] = ['a.median', 'a.range', 'b.median', 'b.range', 'context.sumA', 'context.sumB'];

/** Kommunikationsansicht: absolute Beträge und normierte Extremwerte sind nie freigegeben (Policy P-04, Spez. §8.2). */
function assertCommunicationSafe(c: Comparison): void {
  for (const p of EUR_PATHS) {
    const f = factAt(c, p);
    if (f && f.s === 'ok') throw new InsightPolicyError(`communication view must not receive absolute amounts (${p})`);
  }
}

function reasonsOf(c: Comparison): string[] {
  const out: string[] = [];
  for (const s of [c.a, c.b]) if (s && s.rpbd.s === 'na') out.push(...s.rpbd.reasons);
  if ((c.a && c.a.rpbd.s === 'suppressed') || c.b.rpbd.s === 'suppressed') out.push('PRIVACY_SUPPRESSED');
  return [...new Set(out)];
}

function interpretOne(c: Comparison): GroupInterpretation {
  const core: FactPath[] = c.a ? ['a.rpbd', 'b.rpbd'] : ['b.rpbd'];
  if (!core.every((p) => available(c, p))) {
    // Belege: nur die nicht verfügbaren Kern-Kennzahlen; unterdrückte werden nicht einmal als Beleg genannt
    const evidence = core.filter((p) => factAt(c, p)?.s === 'na').map((p) => ({ side: p[0] as 'a' | 'b', fact: 'rpbd' }));
    return { group: c.group, label: c.label, interpretable: false, statements: [{ rule: 'NA', part: 'limitation', level: 'summary', params: { reasons: { t: 'codes', v: reasonsOf(c) } }, evidence }] };
  }
  const x = access(c);
  const statements: Statement[] = [];
  if (!c.a) {
    // Einzelnes Jahr: Niveau und Datenqualität, keine Veränderungsaussagen
    statements.push({ rule: 'L-LEVEL', part: 'observation', level: 'summary', params: { rpbd: { t: 'ratio', v: x.r('b.rpbd') }, ...(available(c, 'b.n') ? { n: { t: 'count', v: x.n('b.n') } } : {}), ...(c.context.kind === 'analysis' ? { year: { t: 'year', v: c.context.toYear } } : {}) }, evidence: [{ side: 'b', fact: 'rpbd' }], guide: 'rpbd' });
    if (available(c, 'b.n') && x.n('b.n') < 10) statements.push({ rule: 'L-SMALLN', part: 'limitation', level: 'summary', params: { n: { t: 'count', v: x.n('b.n') }, minN: { t: 'count', v: 10 } }, evidence: [{ side: 'b', fact: 'n' }], guide: 'median' });
    if (available(c, 'b.excluded') && x.n('b.excluded') > 0) statements.push({ rule: 'L-EXCL', part: 'limitation', level: 'summary', params: { ex: { t: 'count', v: x.n('b.excluded') } }, evidence: [{ side: 'b', fact: 'excluded' }], guide: 'basis' });
    return { group: c.group, label: c.label, interpretable: true, statements };
  }
  const applicable = (r: Rule): boolean => r.scope === 'both' || r.scope === c.context.kind;
  const fired: Statement[] = [];
  for (const r of RULES) {
    if (!applicable(r) || !r.requires.every((p) => available(c, p)) || !r.when(x)) continue;
    const evidence: Evidence[] = [...r.requires, ...(r.cites ?? [])].map((p) => {
      const [side, fact] = p.split('.') as ['a' | 'b' | 'context', string];
      return { side, fact };
    });
    fired.push({ rule: r.id, part: r.part, level: r.level, params: r.params(x), evidence, ...(r.guide ? { guide: r.guide } : {}) });
  }
  for (const part of PART_ORDER) for (const s of fired) if (s.part === part) statements.push(s);
  return { group: c.group, label: c.label, interpretable: true, statements };
}

export function interpret(input: InsightInput): Interpretation {
  if (input.view === 'communication') input.comparisons.forEach(assertCommunicationSafe);
  const groups = input.comparisons.map(interpretOne);
  const kinds = new Set(input.comparisons.map((c) => c.context.kind));
  const general: Statement[] = GENERAL.filter((g) => g.scope === 'both' || kinds.has(g.scope)).map((g) => ({ rule: g.id, part: 'limitation', level: 'summary', params: {}, evidence: [], guide: g.guide }));
  return { version: INSIGHT_RULES_VERSION, view: input.view, groups, general: groups.some((g) => g.interpretable) ? general : [] };
}
