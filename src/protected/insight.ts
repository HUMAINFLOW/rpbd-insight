/**
 * RPBD INSIGHT in geschützten Ausgaben – Regelwerk RPBD-INSIGHT-PROTECTED-1 (AP04, Nachtrag N7).
 *
 * Eigene Regeln für die geschützte Sicht; keine Wiederverwendung der Analysteninterpretation. Einzige Quelle ist das
 * PrivacySafeResult: veröffentlichte gerundete Niveaus und Δ, Einstufung aus dem gerundeten Δ (P-12), Kohortensicht,
 * Strukturbruchjahre, Freigabestatus. Daraus folgt:
 *  - kein unterdrücktes Δ wird aus Niveaus rekonstruiert (Δ-Aussagen nur aus veröffentlichtem Δ);
 *  - keine Aussage unterhalb der veröffentlichten Auflösung (gerundetes Δ = 0 → „unterhalb der Auflösung“);
 *  - Bedingungen hängen nur von veröffentlichten Werten und Freigabestatus ab – nie von Gründen einer Unterdrückung,
 *    Gruppengrößen, Zu- und Abgängen, Spannweite oder Median (keine Offenlegung über Klassen, Hinweise oder Bedingungen);
 *  - im Zweifel keine Aussage. Vier Teile bleiben erhalten: Beobachtung, rechnerischer Zusammenhang, mögliche Erklärung,
 *    methodische Einschränkung.
 */
import { msg, type Arg, type Msg, type Part } from '../export/doc';
import type { PrivacySafeResult, Released, SafeDelta, SafeGroup } from '../privacy/types';

export const PROTECTED_INSIGHT_VERSION = 'RPBD-INSIGHT-PROTECTED-1' as const;

export interface Selection {
  /** Gruppencodes in Anzeigereihenfolge. */
  readonly groups: readonly string[];
  readonly from: number;
  readonly to: number;
  readonly scenarios: readonly string[];
}

export interface ProtectedStatement {
  readonly rule: string;
  readonly part: Part;
  readonly text: Msg;
}
export interface ProtectedGroupInterpretation {
  readonly code: string;
  readonly label: string;
  readonly statements: readonly ProtectedStatement[];
}
export interface ProtectedInterpretation {
  readonly version: typeof PROTECTED_INSIGHT_VERSION;
  readonly groups: readonly ProtectedGroupInterpretation[];
  readonly scenarios: readonly ProtectedStatement[];
  /** Unbedingte Hinweise mit festem Wortlaut (E-17); unabhängig von Daten und Einstufungen. */
  readonly notes: readonly Msg[];
}

const PARTS: readonly Part[] = ['observation', 'relation', 'explanation', 'limitation'];

/** Alle Regeln mit Teil und Textschlüsseln (Quelle für docs/PROTECTED_RULES.md und die Vollständigkeitstests). */
export const PROTECTED_RULES: readonly { readonly id: string; readonly part: Part; readonly keys: readonly string[] }[] = [
  { id: 'P-LEVEL', part: 'observation', keys: ['pinsight.P-LEVEL'] },
  { id: 'P-LEVELS', part: 'observation', keys: ['pinsight.P-LEVELS'] },
  { id: 'P-DELTA', part: 'observation', keys: ['pinsight.P-DELTA', 'pinsight.P-DELTA-BELOW'] },
  { id: 'P-REL-DOWN', part: 'relation', keys: ['pinsight.P-REL-DOWN'] },
  { id: 'P-REL-UP', part: 'relation', keys: ['pinsight.P-REL-UP'] },
  { id: 'P-REL-STABLE', part: 'relation', keys: ['pinsight.P-REL-STABLE'] },
  { id: 'P-REL-BELOW', part: 'relation', keys: ['pinsight.P-REL-BELOW'] },
  { id: 'P-EXP-DYN', part: 'explanation', keys: ['pinsight.P-EXP-DYN'] },
  { id: 'P-EXP-FIXED', part: 'explanation', keys: ['pinsight.P-EXP-FIXED'] },
  { id: 'P-EXP-AGG', part: 'explanation', keys: ['pinsight.P-EXP-AGG'] },
  { id: 'P-NA-LEVEL', part: 'limitation', keys: ['pinsight.P-NA-LEVEL'] },
  { id: 'P-NA-DELTA', part: 'limitation', keys: ['pinsight.P-NA-DELTA'] },
  { id: 'P-LIM-BREAK', part: 'limitation', keys: ['pinsight.P-LIM-BREAK'] },
  { id: 'P-LIM-WITHHELD', part: 'limitation', keys: ['pinsight.P-LIM-WITHHELD'] },
  { id: 'P-LIM-FIXED', part: 'limitation', keys: ['pinsight.P-LIM-FIXED'] },
  { id: 'P-LIM-AGG', part: 'limitation', keys: ['pinsight.P-LIM-AGG'] },
  { id: 'P-SCEN', part: 'observation', keys: ['pinsight.P-SCEN', 'pinsight.P-SCEN-BELOW'] },
  { id: 'P-SCEN-NA', part: 'limitation', keys: ['pinsight.P-SCEN-NA'] }
];

/** Unbedingte Hinweise jeder geschützten Ausgabe, fester Wortlaut und feste Reihenfolge (Policy P-12, E-17). */
export const UNCONDITIONAL_NOTES: readonly string[] = [
  'protected.note.rounding',
  'protected.note.deltaUnrounded',
  'protected.note.withheld',
  'protected.note.fair',
  'protected.note.hypotheses',
  'protected.note.noAnonymity',
  'protected.note.sharing'
];

export const releasedArg = (r: Released, kind: 'pct' | 'dpp'): Arg => (r.s === 'released' ? { t: kind, v: r.v } : { t: 'withheld' });
export const levelOf = (g: SafeGroup, year: number): Released => g.levels.find((l) => l.year === year)?.value ?? { s: 'withheld' };
export function deltaOf(g: SafeGroup, from: number, to: number): SafeDelta | null {
  return g.deltas.find((d) => d.from === from && d.to === to) ?? null;
}

function groupStatements(r: PrivacySafeResult, g: SafeGroup, sel: Selection): ProtectedStatement[] {
  const out: ProtectedStatement[] = [];
  const add = (rule: string, part: Part, key: string, args?: Record<string, Arg>): void => void out.push({ rule, part, text: msg(key, args) });
  const { from, to } = sel;
  const lf = levelOf(g, from);
  const lt = levelOf(g, to);
  if (from === to) {
    if (lt.s === 'released') add('P-LEVEL', 'observation', 'pinsight.P-LEVEL', { year: { t: 'year', v: to }, rpbd: { t: 'pct', v: lt.v } });
    else add('P-NA-LEVEL', 'limitation', 'pinsight.P-NA-LEVEL', { year: { t: 'year', v: to } });
  } else {
    const d = deltaOf(g, from, to);
    if (lf.s === 'released' && lt.s === 'released') add('P-LEVELS', 'observation', 'pinsight.P-LEVELS', { from: { t: 'year', v: from }, to: { t: 'year', v: to }, a: { t: 'pct', v: lf.v }, b: { t: 'pct', v: lt.v } });
    else if (lt.s === 'released') add('P-LEVEL', 'observation', 'pinsight.P-LEVEL', { year: { t: 'year', v: to }, rpbd: { t: 'pct', v: lt.v } });
    if (d && d.value.s === 'released' && d.status) {
      const v = d.value.v;
      const eps: Arg = { t: 'num', v: r.epsilonPp, digits: 0, unit: 'pp' };
      if (d.status === 'BELOW_RESOLUTION') add('P-DELTA', 'observation', 'pinsight.P-DELTA-BELOW', { from: { t: 'year', v: from }, to: { t: 'year', v: to } });
      else add('P-DELTA', 'observation', 'pinsight.P-DELTA', { from: { t: 'year', v: from }, to: { t: 'year', v: to }, delta: { t: 'dpp', v }, status: { t: 'status', v: d.status }, eps });
      if (d.status === 'CONVERGENCE') add('P-REL-DOWN', 'relation', 'pinsight.P-REL-DOWN');
      else if (d.status === 'DIVERGENCE') add('P-REL-UP', 'relation', 'pinsight.P-REL-UP');
      else if (d.status === 'STABLE') add('P-REL-STABLE', 'relation', 'pinsight.P-REL-STABLE', { eps });
      else add('P-REL-BELOW', 'relation', 'pinsight.P-REL-BELOW');
      if (d.status === 'CONVERGENCE' || d.status === 'DIVERGENCE') {
        if (r.mode === 'aggregate') add('P-EXP-AGG', 'explanation', 'pinsight.P-EXP-AGG');
        else if (g.view === 'fixed' && g.fixedPeriod) add('P-EXP-FIXED', 'explanation', 'pinsight.P-EXP-FIXED', { period: { t: 'period', from: g.fixedPeriod.from, to: g.fixedPeriod.to } });
        else add('P-EXP-DYN', 'explanation', 'pinsight.P-EXP-DYN');
      }
    } else {
      add('P-NA-DELTA', 'limitation', 'pinsight.P-NA-DELTA', { from: { t: 'year', v: from }, to: { t: 'year', v: to } });
    }
  }
  const breaks = g.breaks.filter((b) => b > from && b <= to);
  if (breaks.length > 0) add('P-LIM-BREAK', 'limitation', 'pinsight.P-LIM-BREAK', { years: { t: 'years', v: breaks } });
  const years = g.levels.filter((l) => l.year >= from && l.year <= to);
  const anyWithheld = years.some((l) => l.value.s === 'withheld') || g.deltas.some((d) => d.from >= from && d.to <= to && d.to === d.from + 1 && d.value.s === 'withheld');
  if (anyWithheld) add('P-LIM-WITHHELD', 'limitation', 'pinsight.P-LIM-WITHHELD');
  if (g.view === 'fixed' && g.fixedPeriod) add('P-LIM-FIXED', 'limitation', 'pinsight.P-LIM-FIXED', { period: { t: 'period', from: g.fixedPeriod.from, to: g.fixedPeriod.to } });
  if (r.mode === 'aggregate') add('P-LIM-AGG', 'limitation', 'pinsight.P-LIM-AGG');
  return PARTS.flatMap((p) => out.filter((s) => s.part === p));
}

function scenarioStatements(r: PrivacySafeResult, sel: Selection): ProtectedStatement[] {
  const out: ProtectedStatement[] = [];
  for (const s of r.scenarios) {
    if (!sel.scenarios.includes(s.id)) continue;
    for (const sg of s.groups) {
      if (!sel.groups.includes(sg.code)) continue;
      const args: Record<string, Arg> = { id: { t: 'str', v: s.id }, group: { t: 'str', v: sg.label }, year: { t: 'year', v: s.baselineYear }, bp: { t: 'bp', v: sg.bp } };
      if (sg.delta.s === 'released' && sg.direction) {
        const key = sg.direction === 'BELOW_RESOLUTION' ? 'pinsight.P-SCEN-BELOW' : 'pinsight.P-SCEN';
        out.push({ rule: 'P-SCEN', part: 'observation', text: msg(key, { ...args, level: releasedArg(sg.level, 'pct'), delta: { t: 'dpp', v: sg.delta.v }, dir: { t: 'dir', v: sg.direction } }) });
      } else out.push({ rule: 'P-SCEN-NA', part: 'limitation', text: msg('pinsight.P-SCEN-NA', args) });
    }
  }
  return out;
}

/** Interpretation ausschließlich aus dem PrivacySafeResult; gleiche Eingabe → gleiche Aussagen. */
export function interpretProtected(r: PrivacySafeResult, sel: Selection): ProtectedInterpretation {
  const groups = sel.groups.flatMap((code) => {
    const g = r.groups.find((x) => x.code === code);
    return g ? [{ code: g.code, label: g.label, statements: groupStatements(r, g, sel) }] : [];
  });
  const scenarios = scenarioStatements(r, sel);
  const notes = UNCONDITIONAL_NOTES.map((k) => msg(k));
  if (scenarios.length > 0) notes.push(msg('protected.note.scenarios'));
  return { version: PROTECTED_INSIGHT_VERSION, groups, scenarios, notes };
}
