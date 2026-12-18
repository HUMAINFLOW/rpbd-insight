/**
 * Der einzige Privacy-Filter (P-09, Version PRIV-FILTER-3): erzeugt aus analystenseitigen Fakten, der Konfiguration und
 * dem Freigabeprotokoll genau ein `PrivacySafeResult` – das einzige Datenobjekt aller geschützten Ausgaben.
 *
 * Ableitungsgraph je Gruppe und Kohortensicht (P-10, N2.5): Knoten sind die Wurzel R, die Jahre und die Szenarien;
 * ein veröffentlichtes Niveau ist die Kante R–Jahr, ein veröffentlichtes Δ die Kante Jahr–Jahr (bzw. Jahr–Szenario).
 * Ein Wert ist (auch näherungsweise, über gerundete Werte) ableitbar, sobald seine Endpunkte verbunden sind.
 * Unterdrückte Werte werden als geschützte Kanten geführt; keine Veröffentlichung darf ihre Endpunkte verbinden –
 * weder innerhalb einer Freigabe noch zusammen mit allen früheren Freigaben des Protokolls.
 *
 * Reihenfolge der Kandidaten (reproduziert P-10 „älteres Segment unterdrückt, jüngstes sichtbar“): zuerst benachbarte Δ
 * vom jüngsten zum ältesten Jahrespaar, dann Intervall-Δ (kürzere zuerst, jeweils jüngere zuerst), dann Niveaus vom
 * jüngsten zum ältesten Jahr, dann Szenario-Δ und -Niveaus.
 * Jeder Kandidat, der ein geschütztes Paar verbinden würde, wird ergänzend unterdrückt (COMPLEMENTARY).
 */
import { METHOD_VERSIONS } from '../domain/types';
import { mul, rat, roundHalfAwayFromZero, sub, type Rational } from '../math/rational';
import { dict, own, withEntry } from '../math/dict';
import { sha256 } from '../math/sha256';
import { assignCodes } from './ledger';
import {
  RELEASE_VALUE_MAX,
  EPSILON_PP_MAX,
  K_MAX,
  K_MIN,
  LEDGER_LIMITS,
  RELEASE_MAX_YEARS,
  PRIVACY_FILTER_VERSION,
  PRIVACY_POLICY_ID,
  type CohortView,
  type DeltaStatus,
  type Direction,
  type GroupReport,
  type Ledger,
  type LedgerNode,
  type LedgerValue,
  type PGroup,
  type PrivacyInput,
  type PrivacySafeResult,
  type PScenario,
  type Released,
  type ReleaseConfig,
  type ReleaseOutcome,
  type ReleaseWarning,
  type SafeDelta,
  type SafeGroup,
  type SafeScenario,
  type SafeScenarioGroup,
  type WithheldItem,
  type WithheldReason
} from './types';

// ------------------------------------------------------------------ Rundung und Einstufung (P-12)

/** Exakter Bruch → ganze Prozent bzw. Prozentpunkte, kaufmännisch (halbe Werte von null weg), exakt als BigInt. */
export const roundPercentExact = (r: Rational): bigint => roundHalfAwayFromZero(mul(r, rat(100n)));

/**
 * Gerundeter Wert als Zahl, solange er exakt darstellbar ist (|v| ≤ RELEASE_VALUE_MAX); sonst null (F-19: keine stille
 * Verfälschung, der Wert wird mit VALUE_RANGE zurückgehalten).
 */
export function roundPercent(r: Rational): number | null {
  const v = roundPercentExact(r);
  const max = BigInt(RELEASE_VALUE_MAX);
  return v > max || v < -max ? null : Number(v);
}

/** F-20: Prüfsumme der Bezeichnungen, die bestätigt werden (Schlüssel und Bezeichnung je ausgewählter Gruppe, in Projektreihenfolge). */
export const labelDigest = (groups: readonly { readonly key: string; readonly label: string }[]): string => sha256(JSON.stringify(groups.map((g) => [g.key, g.label])));

/** Einstufung ausschließlich aus dem veröffentlichten gerundeten Δ; 0 = unterhalb der Auflösung. */
export function deltaStatus(deltaPp: number, epsilonPp: number): DeltaStatus {
  if (deltaPp === 0) return 'BELOW_RESOLUTION';
  if (deltaPp > epsilonPp) return 'DIVERGENCE';
  if (deltaPp < -epsilonPp) return 'CONVERGENCE';
  return 'STABLE';
}
export const scenarioDirection = (deltaPp: number): Direction => (deltaPp === 0 ? 'BELOW_RESOLUTION' : deltaPp > 0 ? 'HIGHER' : 'LOWER');

// ------------------------------------------------------------------ Graph (src/privacy/graph.ts)

export { ROOT, SEP, edgeKey, graphKey, parseEdge, scenarioNode, yearNode } from './graph';
import { ROOT, SEP, edgeKey, graphKey, parseEdge, scenarioNode, yearNode } from './graph';

export { UnionFind } from './graph';
import { UnionFind } from './graph';

// ------------------------------------------------------------------ Konfiguration

const range = (from: number, to: number): number[] => Array.from({ length: to - from + 1 }, (_, i) => from + i);

export function configProblems(input: PrivacyInput, c: ReleaseConfig): string[] {
  const p: string[] = [];
  if (!Number.isInteger(c.k) || c.k < K_MIN || c.k > K_MAX) p.push('k');
  if (!Number.isInteger(c.epsilonPp) || c.epsilonPp < 0 || c.epsilonPp > EPSILON_PP_MAX) p.push('epsilon');
  const years = input.groups.flatMap((g) => g.years.map((y) => y.year));
  const lo = Math.min(...years);
  const hi = Math.max(...years);
  if (!Number.isInteger(c.from) || !Number.isInteger(c.to) || c.from > c.to || c.from < lo || c.to > hi || c.to - c.from + 1 > RELEASE_MAX_YEARS) p.push('period');
  for (const [g, v] of Object.entries(c.views)) {
    if (v !== 'dynamic' && v !== 'fixed') p.push(`view:${g}`);
    if (v === 'fixed' && (input.mode === 'aggregate' || c.from >= c.to)) p.push(`view:${g}`);
  }
  if (c.labelMode !== 'codes' && c.labelMode !== 'labels') p.push('labels');
  return p;
}

// ------------------------------------------------------------------ Freigabe

interface Candidate {
  readonly kind: WithheldItem['kind'];
  readonly u: string;
  readonly v: string;
  readonly value: number;
  readonly from: number;
  readonly to: number;
  readonly scenario?: string;
  readonly rank: number;
}

interface YearFact {
  readonly exists: boolean;
  readonly eligible: boolean;
  readonly rpbd: Rational | null;
  readonly fp: string | null;
  readonly reason: WithheldReason | null;
}

interface GroupOutcome {
  readonly safe: SafeGroup;
  readonly report: GroupReport;
  readonly scenarios: ReadonlyMap<string, SafeScenarioGroup>;
  readonly values: readonly LedgerValue[];
  readonly nodes: readonly LedgerNode[];
  readonly protect: readonly string[];
  readonly lock: { readonly view: CohortView; readonly from?: number; readonly to?: number } | null;
  readonly warnings: readonly ReleaseWarning[];
  /** P-14/F-16a: Gruppe ist durch frühere Freigaben belastet (dauerhaft im Protokoll vermerkt). */
  readonly exposed: boolean;
}

interface Ctx {
  readonly input: PrivacyInput;
  readonly config: ReleaseConfig;
  readonly ledger: Ledger;
  readonly ledgerValues: ReadonlyMap<string, number>;
  readonly ledgerNodes: ReadonlyMap<string, string>;
  readonly codes: Readonly<Record<string, string>>;
  readonly scenarios: readonly PScenario[];
  /**
   * F-21: EIN Ableitungsgraph für das ganze Projekt mit gemeinsamer Wurzel (Knoten `${graph}|${knoten}`, Wurzel R).
   * `uf` wächst mit jeder Veröffentlichung dieser Freigabe; `ledgerUf` enthält nur frühere Freigaben (Altlastprüfung).
   */
  readonly uf: UnionFind;
  readonly ledgerUf: UnionFind;
  /** F-21: gruppenübergreifend geschützte Paare (Knoten im Projektgraphen). */
  readonly cross: readonly (readonly [string, string])[];
  /** F-21: Jahre mit nicht mehr überprüfbarer Historie (veröffentlichte Gruppen-Jahre fehlen oder wurden geändert). */
  readonly staleYears: ReadonlySet<number>;
  /** F-21a: Codes der Gruppen mit gruppenübergreifender Altlast (unabhängig von der Auswahl). */
  readonly exposedNow: ReadonlySet<string>;
}

/** Graph einer Gruppe in dieser Freigabe (gleiche Regel für ausgewählte und nicht ausgewählte Gruppen). */
function groupGraph(g: PGroup, code: string, x: Pick<Ctx, 'config' | 'ledger' | 'input'>): { view: CohortView; fixedPeriod: { from: number; to: number } | null; graph: string } {
  const view: CohortView = x.input.mode === 'aggregate' ? 'dynamic' : (own(x.config.views, g.key) ?? 'dynamic');
  const lock = own(x.ledger.views, g.key);
  const fixedPeriod = view === 'fixed' ? (lock?.view === 'fixed' ? { from: lock.from!, to: lock.to! } : { from: x.config.from, to: x.config.to }) : null;
  return { view, fixedPeriod, graph: graphKey(code, view, fixedPeriod) };
}

/**
 * F-21a: Graph, auf den sich die gruppenübergreifende Prüfung einer Gruppe bezieht – die im Protokoll gebundene
 * Kohortensicht (unabhängig von aktueller Einstellung und Auswahl), sonst die angefragte Sicht.
 */
function boundGraph(g: PGroup, code: string, x: Pick<Ctx, 'config' | 'ledger' | 'input'>): string {
  const lock = own(x.ledger.views, g.key);
  if (lock) return graphKey(code, lock.view, lock.view === 'fixed' ? { from: lock.from!, to: lock.to! } : null);
  return groupGraph(g, code, x).graph;
}

/** Knoten im Projektgraphen: die Wurzel ist allen Gruppen gemeinsam (Niveaus sind absolute Werte). */
const projectNode = (graph: string, node: string): string => (node === ROOT ? ROOT : `${graph}|${node}`);

function processGroup(g: PGroup, x: Ctx): GroupOutcome {
  const { config, ledger, input } = x;
  const code = own(x.codes, g.key)!;
  const label = config.labelMode === 'labels' ? g.label : code;
  const { view, fixedPeriod, graph } = groupGraph(g, code, x);
  const lock = own(ledger.views, g.key);
  const N = (n: string): string => projectNode(graph, n);
  const lockViolation = lock !== undefined && (lock.view !== view || (view === 'fixed' && (lock.from !== fixedPeriod!.from || lock.to !== fixedPeriod!.to)));
  const years = range(config.from, config.to);
  const k = config.k;

  // ---- Fakten je Jahr in der gewählten Sicht
  const fixed = view === 'fixed' && g.fixed !== null && g.fixed.from === fixedPeriod!.from && g.fixed.to === fixedPeriod!.to ? g.fixed : null;
  const factFor = (y: number): YearFact => {
    if (view === 'dynamic') {
      const py = g.years.find((e) => e.year === y);
      if (!py || py.rpbd === null) return { exists: false, eligible: false, rpbd: null, fp: null, reason: 'NOT_AVAILABLE' };
      if (py.n < k) return { exists: true, eligible: false, rpbd: py.rpbd, fp: py.fp, reason: 'MIN_N' };
      return { exists: true, eligible: true, rpbd: py.rpbd, fp: py.fp, reason: null };
    }
    const fy = fixed?.years.find((e) => e.year === y);
    if (fixed === null) return { exists: false, eligible: false, rpbd: null, fp: null, reason: 'FIXED_NOT_AVAILABLE' };
    if (!fy || fy.rpbd === null) return { exists: false, eligible: false, rpbd: null, fp: null, reason: 'NOT_AVAILABLE' };
    if (fixed.members < k) return { exists: true, eligible: false, rpbd: fy.rpbd, fp: fy.fp, reason: 'MIN_N' };
    return { exists: true, eligible: true, rpbd: fy.rpbd, fp: fy.fp, reason: null };
  };
  const fact = new Map<number, YearFact>(years.map((y) => [y, factFor(y)]));
  const confirmed = x.config.aggregateConfirmed.includes(g.key);
  /** Grund, aus dem Δ(a, b) nach aktuellem Stand primär geschützt bzw. nicht verfügbar ist; null = Kandidat. */
  const deltaReason = (a: number, b: number, fa: YearFact, fb: YearFact): WithheldReason | null => {
    if (!fa.exists || !fb.exists) return fa.reason === 'FIXED_NOT_AVAILABLE' ? 'FIXED_NOT_AVAILABLE' : 'NOT_AVAILABLE';
    if (!fa.eligible || !fb.eligible) return 'DEPENDENT';
    if (g.breaks.some((c) => c > a && c <= b)) return 'BREAK';
    if (input.mode === 'aggregate' && !confirmed) return 'AGGREGATE_UNCONFIRMED';
    if (view === 'dynamic' && input.mode === 'individual') {
      const pair = g.pairs?.find((p) => p.from === a && p.to === b);
      if (!pair) return 'DEPENDENT';
      if ((pair.joined >= 1 && pair.joined <= 2) || (pair.left >= 1 && pair.left <= 2)) return 'COMPOSITION';
    }
    return null;
  };

  const items: WithheldItem[] = [];
  const primary: [string, string][] = [];
  const cands: Candidate[] = [];
  const withhold = (kind: WithheldItem['kind'], from: number, to: number, reason: WithheldReason, scenario?: string): void => {
    items.push(scenario === undefined ? { kind, from, to, reason } : { kind, from, to, reason, scenario });
  };

  // ---- Niveaus
  years.forEach((y) => {
    const f = fact.get(y)!;
    const value = f.eligible ? roundPercent(f.rpbd!) : null;
    if (f.eligible && value === null) {
      withhold('level', y, y, 'VALUE_RANGE');
      primary.push([ROOT, yearNode(y)]);
    } else if (value !== null) cands.push({ kind: 'level', u: ROOT, v: yearNode(y), value, from: y, to: y, rank: 2_000_000 - y });
    else {
      withhold('level', y, y, f.reason!);
      if (f.exists) primary.push([ROOT, yearNode(y)]);
    }
  });
  // ---- Veränderungen (alle Jahrespaare)
  for (let i = 0; i < years.length; i++) {
    for (let j = i + 1; j < years.length; j++) {
      const a = years[i]!;
      const b = years[j]!;
      const fa = fact.get(a)!;
      const fb = fact.get(b)!;
      let reason = deltaReason(a, b, fa, fb);
      const value = reason === null ? roundPercent(sub(fb.rpbd!, fa.rpbd!)) : null;
      if (reason === null && value === null) reason = 'VALUE_RANGE';
      if (reason !== null) {
        withhold('delta', a, b, reason);
        if (fa.exists && fb.exists) primary.push([yearNode(a), yearNode(b)]);
      } else {
        const adjacent = j === i + 1;
        // jüngere Veränderungen zuerst (P-10: das jüngste Segment bleibt sichtbar), kürzere Intervalle vor längeren
        cands.push({ kind: 'delta', u: yearNode(a), v: yearNode(b), value: value!, from: a, to: b, rank: (adjacent ? 0 : 1_000 * (b - a)) + (2200 - b) });
      }
    }
  }
  // ---- Szenarien (nur dynamische Sicht mit Einzeldaten; Entscheidung E-N7-2: nur geeignete Szenarien)
  const scenarioFp = new Map<string, string>();
  const scenarioIds: { readonly id: string; readonly node: string; readonly bp: number }[] = [];
  if (view === 'dynamic' && input.mode === 'individual') {
    for (const s of x.scenarios) {
      const sg = s.groups.find((e) => e.groupKey === g.key);
      if (!sg || s.baselineYear < config.from || s.baselineYear > config.to) continue;
      const node = scenarioNode(s.id, s.specHash);
      scenarioIds.push({ id: s.id, node, bp: sg.bp });
      const f = fact.get(s.baselineYear)!;
      const y = s.baselineYear;
      if (!f.eligible || sg.rpbdScenario === null) {
        const reason: WithheldReason = !f.exists || sg.rpbdScenario === null ? 'NOT_AVAILABLE' : 'DEPENDENT';
        withhold('scenarioDelta', y, y, reason, s.id);
        withhold('scenarioLevel', y, y, reason, s.id);
        if (f.exists && sg.rpbdScenario !== null) primary.push([yearNode(y), node], [ROOT, node]);
        continue;
      }
      scenarioFp.set(node, sha256(`${s.specHash}|${f.fp}`));
      const dv = roundPercent(sub(sg.rpbdScenario, f.rpbd!));
      const lv = roundPercent(sg.rpbdScenario);
      if (dv === null) {
        withhold('scenarioDelta', y, y, 'VALUE_RANGE', s.id);
        primary.push([yearNode(y), node]);
      } else cands.push({ kind: 'scenarioDelta', u: yearNode(y), v: node, value: dv, from: y, to: y, scenario: s.id, rank: 3_000_000 });
      if (lv === null) {
        withhold('scenarioLevel', y, y, 'VALUE_RANGE', s.id);
        primary.push([ROOT, node]);
      } else cands.push({ kind: 'scenarioLevel', u: ROOT, v: node, value: lv, from: y, to: y, scenario: s.id, rank: 4_000_000 });
    }
  }

  // ---- Protokoll: Vorbelegung, Fingerabdrücke, Altlasten
  const uf = x.uf;
  const prefix = `${graph}|`;
  const nodeFp = (node: string): string | null => {
    if (node === ROOT) return null;
    if (node.startsWith('s:')) return scenarioFp.get(node) ?? null;
    return fact.get(Number(node.slice(2)))?.fp ?? null;
  };
  const tainted = (node: string): boolean => {
    const before = x.ledgerNodes.get(`${graph}|${node}`);
    const now = nodeFp(node);
    return before !== undefined && now !== null && before !== now;
  };
  const protectedPairs: [string, string][] = [...primary];
  for (const p of x.ledger.protected) {
    if (!p.startsWith(prefix)) continue;
    const e = parseEdge(p);
    if (e) protectedPairs.push([e.u, e.v]);
  }
  // F-16a: Altlasten unabhängig vom gewählten Freigabezeitraum prüfen – über alle Jahre, zu denen das Protokoll
  // veröffentlichte Werte dieser Gruppe enthält (nach aktuellem Datenstand primär geschützte Paare).
  const ledgerYears = new Set<number>();
  for (const [key] of x.ledgerValues) {
    if (!key.startsWith(prefix)) continue;
    const e = parseEdge(key);
    for (const n of e ? [e.u, e.v] : []) if (n.startsWith('y:')) ledgerYears.add(Number(n.slice(2)));
  }
  const allYears = [...new Set([...years, ...ledgerYears])].sort((a, b) => a - b);
  const historic = new Map<number, YearFact>(allYears.map((y) => [y, fact.get(y) ?? factFor(y)]));
  for (let i = 0; i < allYears.length; i++) {
    const a = allYears[i]!;
    const fa = historic.get(a)!;
    if (fa.exists && !fa.eligible) protectedPairs.push([ROOT, yearNode(a)]);
    for (let j = i + 1; j < allYears.length; j++) {
      const b = allYears[j]!;
      const fb = historic.get(b)!;
      if (fa.exists && fb.exists && deltaReason(a, b, fa, fb) !== null) protectedPairs.push([yearNode(a), yearNode(b)]);
    }
  }
  const warnings: ReleaseWarning[] = [];
  const compromised = new Set<string>();
  for (const [u, v] of protectedPairs) if (x.ledgerUf.connected(N(u), N(v))) compromised.add(x.ledgerUf.find(N(u)));
  // F-21: gruppenübergreifende Paare dieser Gruppe, deren beide Seiten schon durch frühere Freigaben verbunden sind
  const cross = x.cross.filter(([p, q]) => p.startsWith(prefix) || q.startsWith(prefix));
  for (const [p, q] of cross) if (x.ledgerUf.connected(p, q)) compromised.add(x.ledgerUf.find(p));
  // P-14: Die Sperre gilt dauerhaft – einmal festgestellt, wird sie im Protokoll vermerkt (ledger.exposed)
  const exposed = compromised.size > 0 || x.ledger.exposed.includes(code) || x.exposedNow.has(code);
  if (exposed) warnings.push({ kind: 'LEGACY_EXPOSURE', group: g.key });
  const changedYears = years.filter((y) => tainted(yearNode(y)));
  if (changedYears.length > 0) warnings.push({ kind: 'LEDGER_CHANGED', group: g.key, years: changedYears });

  // ---- Greedy-Freigabe
  const published = new Map<string, number>();
  const newValues: LedgerValue[] = [];
  cands.sort((a, b) => a.rank - b.rank || a.from - b.from || a.to - b.to);
  for (const c of cands) {
    if (lockViolation) {
      withhold(c.kind, c.from, c.to, 'LEDGER_VIEW', c.scenario);
      continue;
    }
    const key = edgeKey(graph, c.u, c.v);
    const prior = x.ledgerValues.get(key);
    if (prior !== undefined) {
      if (prior === c.value) published.set(key, c.value);
      else withhold(c.kind, c.from, c.to, 'LEDGER_CHANGED', c.scenario);
      continue;
    }
    if (tainted(c.u) || tainted(c.v)) {
      withhold(c.kind, c.from, c.to, 'LEDGER_CHANGED', c.scenario);
      continue;
    }
    // F-21: Jahre, deren früher veröffentlichte Gruppen-Jahre nicht mehr überprüfbar sind → für alle Gruppen nichts Neues
    if (x.staleYears.has(c.from) || x.staleYears.has(c.to)) {
      withhold(c.kind, c.from, c.to, 'HISTORY_UNVERIFIABLE', c.scenario);
      continue;
    }
    // P-14 (F-16): Macht ein früherer Stand einen geschützten Wert ableitbar, wird für die GANZE Gruppe nichts Neues
    // freigegeben – auch keine Werte außerhalb der betroffenen Komponente und keine Szenarien.
    if (exposed) {
      withhold(c.kind, c.from, c.to, 'LEDGER_EXPOSURE', c.scenario);
      continue;
    }
    if (!uf.connected(N(c.u), N(c.v))) {
      const ru = uf.find(N(c.u));
      const rv = uf.find(N(c.v));
      const joins = ([p, q]: readonly [string, string]): boolean => {
        const rp = uf.find(p);
        const rq = uf.find(q);
        return (rp === ru && rq === rv) || (rp === rv && rq === ru);
      };
      if (protectedPairs.some(([p, q]) => joins([N(p), N(q)]))) {
        withhold(c.kind, c.from, c.to, 'COMPLEMENTARY', c.scenario);
        continue;
      }
      // F-21: auch Paare anderer Gruppen – über die gemeinsame Wurzel kann jede Veröffentlichung sie verbinden
      if (x.cross.some(joins)) {
        withhold(c.kind, c.from, c.to, 'CROSS_GROUP', c.scenario);
        continue;
      }
      uf.union(N(c.u), N(c.v));
    }
    published.set(key, c.value);
    newValues.push({ key, value: c.value });
  }

  // ---- Ergebnis
  const rel = (u: string, v: string): Released => {
    const val = published.get(edgeKey(graph, u, v));
    return val === undefined ? { s: 'withheld' } : { s: 'released', v: val };
  };
  const deltas: SafeDelta[] = [];
  for (let i = 0; i < years.length; i++)
    for (let j = i + 1; j < years.length; j++) {
      const value = rel(yearNode(years[i]!), yearNode(years[j]!));
      deltas.push({ from: years[i]!, to: years[j]!, value, status: value.s === 'released' ? deltaStatus(value.v, config.epsilonPp) : null });
    }
  const scenarios = new Map<string, SafeScenarioGroup>();
  for (const s of scenarioIds) {
    const y = x.scenarios.find((e) => e.id === s.id)!.baselineYear;
    const delta = rel(yearNode(y), s.node);
    scenarios.set(s.id, { code, label, bp: s.bp, level: rel(ROOT, s.node), delta, direction: delta.s === 'released' ? scenarioDirection(delta.v) : null });
  }
  const safe: SafeGroup = {
    code,
    label,
    view,
    fixedPeriod,
    breaks: g.breaks.filter((b) => b > config.from && b <= config.to),
    levels: years.map((y) => ({ year: y, value: rel(ROOT, yearNode(y)) })),
    deltas
  };

  // ---- Protokollzugänge
  const nodes: LedgerNode[] = [];
  const nodeSeen = new Set<string>();
  for (const v of newValues) {
    const e = parseEdge(v.key)!;
    for (const n of [e.u, e.v]) {
      const fp = nodeFp(n);
      const nk = `${graph}|${n}`;
      if (fp === null || nodeSeen.has(nk) || x.ledgerNodes.has(nk)) continue;
      nodeSeen.add(nk);
      nodes.push({ key: nk, fp });
    }
  }
  // Neue geschützte Kanten nur, solange sie nicht schon durch frühere Freigaben verbunden sind (sonst: Warnung oben)
  const known = new Set(x.ledger.protected);
  const protect: string[] = [];
  for (const [u, v] of primary) {
    const key = edgeKey(graph, u, v);
    if (!known.has(key) && !uf.connected(N(u), N(v)) && !protect.includes(key)) protect.push(key);
  }
  const anyPublished = published.size > 0;
  const newLock = !lock && anyPublished ? (view === 'fixed' ? { view, from: fixedPeriod!.from, to: fixedPeriod!.to } : { view }) : null;
  const report: GroupReport = { key: g.key, code, view, published: published.size, withheld: items.length, items };
  return { safe, report, scenarios, values: newValues, nodes, protect, lock: newLock, warnings, exposed };
}

function canonical(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canonical).join(',')}]`;
  if (v !== null && typeof v === 'object') {
    return `{${Object.keys(v)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonical((v as Record<string, unknown>)[k])}`)
      .join(',')}}`;
  }
  return JSON.stringify(v);
}

/**
 * Erzeugt eine Freigabe. Reine, deterministische Funktion: gleiche Eingabe, Konfiguration und gleiches Protokoll ergeben
 * dasselbe Ergebnis. Das neue Protokoll enthält alle bisherigen Einträge unverändert plus die neu veröffentlichten Werte.
 */
export function createRelease(input: PrivacyInput, config: ReleaseConfig, ledger: Ledger): ReleaseOutcome {
  if (input.groups.length === 0 || configProblems(input, config).length > 0) return { ok: false, refused: 'CONFIG_INVALID' };
  const present = new Set(input.groups.map((g) => g.key));
  const selected = input.groupOrder.filter((k) => present.has(k) && config.groups.includes(k));
  if (selected.length === 0) return { ok: false, refused: 'NO_GROUPS' };
  if (config.labelMode === 'labels' && config.labelsConfirmed !== labelDigest(selected.map((k) => input.groups.find((g) => g.key === k)!))) return { ok: false, refused: 'LABELS_UNCONFIRMED' };
  if (ledger.basis !== null && ledger.basis !== input.basis) return { ok: false, refused: 'BASIS_LOCKED' };

  const codes = assignCodes(ledger.codes, input.groupOrder);
  const eligibleScenarios = input.scenarios.filter((s) => s.ineligible === null && config.scenarios.includes(s.id));
  // ---- F-21: Projektgraph mit gemeinsamer Wurzel, vorbelegt mit allen früheren Freigaben
  const ledgerUf = new UnionFind();
  const uf = new UnionFind();
  for (const v of ledger.values) {
    const e = parseEdge(v.key);
    if (!e) continue;
    for (const f of [ledgerUf, uf]) f.union(projectNode(e.graph, e.u), projectNode(e.graph, e.v));
  }
  const base = { input, config, ledger };
  const graphOf = new Map(input.groups.map((g) => [g.key, boundGraph(g, own(codes, g.key)!, base)]));
  const crossOf = input.cross.flatMap((c) => {
    const ga = graphOf.get(c.a[0]);
    const gb = graphOf.get(c.b[0]);
    return ga === undefined || gb === undefined ? [] : [{ keys: [c.a[0], c.b[0]] as const, pair: [projectNode(ga, yearNode(c.a[1])), projectNode(gb, yearNode(c.b[1]))] as const }];
  });
  const cross = crossOf.map((c) => c.pair);
  // F-21a: Sind beide Seiten eines gruppenübergreifenden Paares schon durch frühere Freigaben verbunden, gilt die
  // dauerhafte Sperre für BEIDE Gruppen – auch für eine Gruppe, die in dieser Freigabe nicht ausgewählt ist.
  const exposedNow = new Set<string>();
  for (const c of crossOf) if (ledgerUf.connected(c.pair[0], c.pair[1])) for (const k of c.keys) exposedNow.add(own(codes, k)!);
  // ---- F-21: nicht mehr überprüfbare Historie – ein veröffentlichtes Gruppen-Jahr fehlt im Projektbestand oder ist geändert
  const keyOfCode = new Map(Object.entries(codes).map(([k, c]) => [c, k]));
  const groupOf = new Map(input.groups.map((g) => [g.key, g]));
  const staleYears = new Set<number>();
  for (const n of ledger.nodes) {
    const bar = n.key.lastIndexOf('|');
    const graph = n.key.slice(0, bar);
    const node = n.key.slice(bar + 1);
    if (!node.startsWith('y:')) continue;
    const year = Number(node.slice(2));
    const g = groupOf.get(keyOfCode.get(graph.slice(0, graph.indexOf(SEP))) ?? '');
    const fix = /fix:(\d{4})-(\d{4})$/.exec(graph);
    const now = g === undefined ? undefined : fix ? (g.fixed !== null && g.fixed.from === Number(fix[1]) && g.fixed.to === Number(fix[2]) ? g.fixed.years.find((y) => y.year === year)?.fp : undefined) : g.years.find((y) => y.year === year)?.fp;
    if (now !== n.fp) staleYears.add(year);
  }
  const x: Ctx = {
    input,
    config,
    ledger,
    ledgerValues: new Map(ledger.values.map((v) => [v.key, v.value])),
    ledgerNodes: new Map(ledger.nodes.map((n) => [n.key, n.fp])),
    codes,
    scenarios: eligibleScenarios,
    uf,
    ledgerUf,
    cross,
    staleYears,
    exposedNow
  };
  const outcomes = selected.map((key) => processGroup(input.groups.find((g) => g.key === key)!, x));

  const scenarios: SafeScenario[] = [];
  for (const s of eligibleScenarios) {
    const groups = outcomes.flatMap((o) => (o.scenarios.has(s.id) ? [o.scenarios.get(s.id)!] : []));
    if (groups.length > 0) scenarios.push({ id: s.id, baselineYear: s.baselineYear, groups });
  }
  const groups = outcomes.map((o) => o.safe);
  const content = {
    policyId: PRIVACY_POLICY_ID,
    filterVersion: PRIVACY_FILTER_VERSION,
    mode: input.mode,
    basis: input.basis,
    k: config.k,
    epsilonPp: config.epsilonPp,
    period: { from: config.from, to: config.to },
    labelMode: config.labelMode,
    methodVersions: { core: METHOD_VERSIONS.core, cohort: METHOD_VERSIONS.cohort, aggregate: METHOD_VERSIONS.aggregate },
    groups,
    scenarios
  };
  const hash = sha256(canonical(content)).slice(0, 8);
  const last = ledger.releases[ledger.releases.length - 1];
  const unchanged = last !== undefined && last.id.endsWith(`-${hash}`);
  const seq = unchanged ? last.seq : ledger.releases.length + 1;
  const releaseId = unchanged ? last.id : `R${seq}-${hash}`;
  const published = outcomes.reduce((s, o) => s + o.report.published, 0);
  const withheld = outcomes.reduce((s, o) => s + o.report.withheld, 0);

  const warnings: ReleaseWarning[] = [];
  if (input.mode === 'individual' && input.idMode === 'perGroup') warnings.push({ kind: 'OVERLAP_UNDETECTABLE' });
  if (ledger.releases.length > 0) warnings.push({ kind: 'EARLIER_RELEASES', count: ledger.releases.length });
  if (staleYears.size > 0) warnings.push({ kind: 'HISTORY_UNVERIFIABLE', years: [...staleYears].sort((a, b) => a - b) });
  for (const o of outcomes) warnings.push(...o.warnings);

  let views = dict(Object.entries(ledger.views));
  for (let i = 0; i < selected.length; i++) {
    const l = outcomes[i]!.lock;
    if (l) views = withEntry(views, selected[i]!, l);
  }
  const exposedCodes = [...new Set([...ledger.exposed, ...selected.filter((_, i) => outcomes[i]!.exposed).map((k) => own(codes, k)!), ...exposedNow])].sort((a, b) => Number(a.slice(1)) - Number(b.slice(1)));
  const newLedger: Ledger = unchanged
    ? { ...ledger, codes, exposed: exposedCodes }
    : {
        version: ledger.version,
        codes,
        basis: input.basis,
        views,
        releases: [
          ...ledger.releases,
          { seq, id: releaseId, policyId: PRIVACY_POLICY_ID, filterVersion: PRIVACY_FILTER_VERSION, basis: input.basis, k: config.k, epsilonPp: config.epsilonPp, from: config.from, to: config.to, codes: selected.map((k) => own(codes, k)!), published, withheld }
        ],
        values: [...ledger.values, ...outcomes.flatMap((o) => o.values)],
        nodes: [...ledger.nodes, ...outcomes.flatMap((o) => o.nodes)],
        protected: [...ledger.protected, ...outcomes.flatMap((o) => o.protect)],
        migratedFrom: ledger.migratedFrom,
        exposed: exposedCodes
      };
  if (
    newLedger.releases.length > LEDGER_LIMITS.releases ||
    newLedger.values.length > LEDGER_LIMITS.values ||
    newLedger.nodes.length > LEDGER_LIMITS.nodes ||
    newLedger.protected.length > LEDGER_LIMITS.protected ||
    Object.keys(newLedger.codes).length > LEDGER_LIMITS.codes
  ) {
    return { ok: false, refused: 'LEDGER_FULL' };
  }
  const result = { ...content, releaseId, releaseSeq: seq } as unknown as PrivacySafeResult;
  return {
    ok: true,
    result,
    ledger: newLedger,
    report: {
      groups: outcomes.map((o) => o.report),
      scenariosExcluded: input.scenarios.flatMap((s) => (s.ineligible !== null ? [{ id: s.id, reason: s.ineligible }] : [])),
      warnings,
      published,
      withheld,
      unchanged
    }
  };
}
