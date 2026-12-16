/**
 * Freigabeprotokoll (Entscheidung E-N7-1): Was einmal veröffentlicht wurde, bleibt veröffentlicht. Das Protokoll wird
 * mit der Projektdatei gespeichert und bei jeder neuen Freigabe als Teil EINES Ableitungsgraphen geprüft.
 * Diese Datei enthält nur reine Funktionen: leeres Protokoll, Codevergabe, Prüfsumme und strikte Prüfung beim Öffnen.
 *
 * Prüfung beim Öffnen (F-15, Nachtrag N8): Struktur, eindeutige Kennungen, Graphbeziehungen, Kohorten- und
 * Basisbindung, zulässige Jahre und Werte sowie eine Prüfsumme über den gesamten Inhalt. Die Prüfsumme erkennt
 * Beschädigungen und unvollständige Protokolle; sie ist kein Manipulationsschutz (sie lässt sich neu berechnen).
 */
import { LEDGER_KEY_CHARS, LEDGER_LIMITS } from '../domain/limits';
import { YEAR_MAX, YEAR_MIN, type Basis } from '../domain/types';
import { dict, hasOwn } from '../math/dict';
import { sha256 } from '../math/sha256';
import { ROOT, UnionFind, edgeKey, graphGroup, parseEdge } from './graph';
import { LEDGER_VERSION, RELEASE_MAX_YEARS, RELEASE_VALUE_MAX, type CohortView, type Ledger, type LedgerNode, type LedgerRelease, type LedgerValue } from './types';

export { graphGroup } from './graph';

export const emptyLedger = (migratedFrom: number | null = null): Ledger => ({
  version: LEDGER_VERSION,
  codes: dict<string>(),
  basis: null,
  views: dict(),
  releases: [],
  values: [],
  nodes: [],
  protected: [],
  migratedFrom,
  exposed: []
});

const codeNumber = (c: string): number => Number(c.slice(1));
export const formatCode = (n: number): string => `G${String(n).padStart(2, '0')}`;
const define = <T>(o: Record<string, T>, k: string, v: T): void => void Object.defineProperty(o, k, { value: v, enumerable: true, writable: true, configurable: true });

/** Vergibt neutrale Codes in Projektreihenfolge; vorhandene Codes bleiben, freie Nummern werden nie wiederverwendet. */
export function assignCodes(existing: Readonly<Record<string, string>>, order: readonly string[]): Record<string, string> {
  const out = dict(Object.entries(existing));
  let next = Object.values(existing).reduce((m, c) => Math.max(m, codeNumber(c)), 0) + 1;
  for (const key of order) if (!hasOwn(out, key)) define(out, key, formatCode(next++));
  return out;
}

/**
 * SHA-256 über die kanonische Darstellung des Protokollinhalts (ohne Prüfsumme). `version` 2 (AP04.1) kennt den
 * Vermerk belasteter Gruppen noch nicht; ihre Prüfsumme wird ohne ihn berechnet.
 */
export function ledgerDigest(l: Ledger, version: number = l.version): string {
  const sorted = <T>(o: Readonly<Record<string, T>>): [string, T][] => Object.entries(o).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return sha256(
    JSON.stringify([
      version,
      sorted(l.codes),
      l.basis,
      sorted(l.views).map(([k, v]) => [k, v.view, v.from ?? null, v.to ?? null]),
      l.releases.map((r) => [r.seq, r.id, r.policyId, r.filterVersion, r.basis, r.k, r.epsilonPp, r.from, r.to, r.codes, r.published, r.withheld]),
      l.values.map((v) => [v.key, v.value]),
      l.nodes.map((n) => [n.key, n.fp]),
      l.protected,
      l.migratedFrom,
      ...(version >= 3 ? [l.exposed] : [])
    ])
  );
}

// ------------------------------------------------------------------ Prüfung beim Öffnen einer Projektdatei

/** Höchstzahl unterdrückter Werte je Freigabe: Gruppen × (Niveaus + Jahrespaare + Szenariowerte). */
const MAX_WITHHELD = 2_000 * (10 + 45 + 40);
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isInt = (v: unknown, min: number, max: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;
const isStr = (v: unknown, max = 400): v is string => typeof v === 'string' && v.length > 0 && v.length <= max;
const exactKeys = (o: Record<string, unknown>, keys: readonly string[]): boolean => Object.keys(o).length === keys.length && keys.every((k) => hasOwn(o, k));
const CODE = /^G\d{2,4}$/;
const FP = /^[0-9a-f]{64}$/;
const BASES: readonly Basis[] = ['BASE', 'TOTAL'];
const VIEWS: readonly CohortView[] = ['dynamic', 'fixed'];
const GRAPH = /^(G\d{2,4})\u001f(?:dyn|fix:(\d{4})-(\d{4}))$/;
const YEAR_NODE = /^y:(\d{4})$/;
const SCEN_NODE = /^s:S\d{1,4}:[0-9a-f]{12}$/;
const RELEASE_ID = /^R(\d{1,6})-[0-9a-f]{8}$/;
const RELEASE_KEYS = ['seq', 'id', 'policyId', 'filterVersion', 'basis', 'k', 'epsilonPp', 'from', 'to', 'codes', 'published', 'withheld'];

export type LedgerParse = { readonly ok: true; readonly ledger: Ledger } | { readonly ok: false; readonly problem: string };

/**
 * Strikte Prüfung eines gelesenen Protokolls. `fileVersion` ist die Formatversion der Projektdatei: 4 verlangt
 * Protokollversion 2 mit Migrationsvermerk und passender Prüfsumme; 3 (AP04) liefert Protokollversion 1 ohne beides
 * und wird semantisch gleich streng geprüft. Ergebnis: das Protokoll (als Version 2) oder der erste gefundene Mangel.
 */
export function parseLedger(raw: unknown, fileVersion: 3 | 4): LedgerParse {
  const bad = (problem: string): LedgerParse => ({ ok: false, problem });
  if (!isObj(raw)) return bad('ledger');
  const v4 = fileVersion === 4;
  // Formatversion 4: Protokollversion 3 (mit Vermerk belasteter Gruppen) oder 2 (AP04.1); Formatversion 3: Version 1
  const lv = raw.version;
  if (v4 ? lv !== LEDGER_VERSION && lv !== 2 : lv !== 1) return bad('version');
  if (!exactKeys(raw, ['version', 'codes', 'basis', 'views', 'releases', 'values', 'nodes', 'protected', ...(v4 ? ['migratedFrom', 'digest'] : []), ...(lv === LEDGER_VERSION ? ['exposed'] : [])])) return bad('keys');
  const { codes, basis, views, releases, values, nodes } = raw;
  const prot = raw.protected;
  if (!isObj(codes) || !isObj(views) || !Array.isArray(releases) || !Array.isArray(values) || !Array.isArray(nodes) || !Array.isArray(prot)) return bad('structure');
  if (releases.length > LEDGER_LIMITS.releases || values.length > LEDGER_LIMITS.values || nodes.length > LEDGER_LIMITS.nodes || prot.length > LEDGER_LIMITS.protected) return bad('limits');
  if (Object.keys(codes).length > LEDGER_LIMITS.codes) return bad('limits');
  if (basis !== null && !BASES.includes(basis as Basis)) return bad('basis');
  const migratedFrom = v4 ? raw.migratedFrom : null;
  if (migratedFrom !== null && migratedFrom !== 1 && migratedFrom !== 2) return bad('migratedFrom');

  // ---- Codes: eindeutig; Schlüssel auch historischer Gruppen (F-17), als Daten (F-18)
  const outCodes = dict<string>();
  const keyOfCode = new Map<string, string>();
  for (const [k, c] of Object.entries(codes)) {
    if (k.length === 0 || typeof c !== 'string' || !CODE.test(c) || keyOfCode.has(c)) return bad('codes');
    keyOfCode.set(c, k);
    define(outCodes, k, c);
  }
  // ---- Kohortensichten: nur für Gruppen mit Code
  const outViews = dict<{ view: CohortView; from?: number; to?: number }>();
  for (const [k, v] of Object.entries(views)) {
    if (!hasOwn(outCodes, k) || !isObj(v)) return bad('views');
    if (v.view === 'fixed') {
      if (!exactKeys(v, ['view', 'from', 'to']) || !isInt(v.from, YEAR_MIN, YEAR_MAX) || !isInt(v.to, YEAR_MIN, YEAR_MAX) || v.from >= v.to) return bad('views');
      define(outViews, k, { view: 'fixed', from: v.from, to: v.to });
    } else if (v.view === 'dynamic' && exactKeys(v, ['view'])) define(outViews, k, { view: 'dynamic' });
    else return bad('views');
  }
  // ---- Freigaben: fortlaufend, Kennung passend, Basis gebunden, Zeitraum und Codes zulässig
  const outReleases: LedgerRelease[] = [];
  for (const r of releases) {
    if (!isObj(r) || !exactKeys(r, RELEASE_KEYS)) return bad('releases');
    const m = typeof r.id === 'string' ? RELEASE_ID.exec(r.id) : null;
    if (r.seq !== outReleases.length + 1 || m === null || Number(m[1]) !== r.seq) return bad('releases');
    if (!isStr(r.policyId, 40) || !isStr(r.filterVersion, 40) || r.basis !== basis) return bad('releases');
    if (!isInt(r.k, 10, 1000) || !isInt(r.epsilonPp, 0, 100) || !isInt(r.from, YEAR_MIN, YEAR_MAX) || !isInt(r.to, YEAR_MIN, YEAR_MAX) || r.from > r.to || r.to - r.from + 1 > RELEASE_MAX_YEARS) return bad('releases');
    if (!Array.isArray(r.codes) || !r.codes.every((c) => typeof c === 'string' && keyOfCode.has(c)) || new Set(r.codes).size !== r.codes.length) return bad('releases');
    if (!isInt(r.published, 0, LEDGER_LIMITS.values) || !isInt(r.withheld, 0, MAX_WITHHELD)) return bad('releases');
    outReleases.push({ seq: r.seq as number, id: r.id as string, policyId: r.policyId, filterVersion: r.filterVersion, basis: r.basis as Basis, k: r.k, epsilonPp: r.epsilonPp, from: r.from, to: r.to, codes: r.codes as string[], published: r.published, withheld: r.withheld });
  }
  if ((outReleases.length > 0) !== (basis !== null)) return bad('basis');

  // ---- Graph: Gruppe, Sicht und Knoten einer Kennung passen zur gebundenen Kohortensicht
  // Veröffentlichte Werte und Knoten liegen im Graphen der gebundenen Sicht; geschützte Kanten auch in Graphen
  // früherer Sichten, solange die Gruppe dort nichts veröffentlicht hatte (die Sicht wird erst mit Werten gebunden).
  const graphOk = (graph: string, bound = true): boolean => {
    const g = GRAPH.exec(graph);
    if (!g) return false;
    const key = keyOfCode.get(g[1]!);
    if (key === undefined) return false;
    if (!bound) return true;
    if (!hasOwn(outViews, key)) return false;
    const lock = outViews[key]!;
    return g[2] === undefined ? lock.view === 'dynamic' : lock.view === 'fixed' && lock.from === Number(g[2]) && lock.to === Number(g[3]);
  };
  const nodeOk = (graph: string, node: string): boolean => {
    const g = GRAPH.exec(graph)!;
    if (node === ROOT) return true;
    const y = YEAR_NODE.exec(node);
    if (y) {
      const year = Number(y[1]);
      return year >= YEAR_MIN && year <= YEAR_MAX && (g[2] === undefined || (year >= Number(g[2]) && year <= Number(g[3])));
    }
    return g[2] === undefined && SCEN_NODE.test(node);
  };
  const edgeOk = (key: unknown, bound = true): key is string => {
    if (!isStr(key, LEDGER_KEY_CHARS)) return false;
    const e = parseEdge(key);
    if (e === null || e.u === e.v || !graphOk(e.graph, bound) || !nodeOk(e.graph, e.u) || !nodeOk(e.graph, e.v) || edgeKey(e.graph, e.u, e.v) !== key) return false;
    return !(e.u.startsWith('s:') && e.v.startsWith('s:'));
  };

  // ---- Werte: eindeutig, exakt darstellbar (F-19)
  const outValues: LedgerValue[] = [];
  const valueKeys = new Set<string>();
  const endpoints = new Set<string>();
  const codesWithValues = new Set<string>();
  const uf = new UnionFind();
  for (const v of values) {
    if (!isObj(v) || !exactKeys(v, ['key', 'value']) || !edgeOk(v.key) || valueKeys.has(v.key)) return bad('values');
    if (typeof v.value !== 'number' || !Number.isSafeInteger(v.value) || Math.abs(v.value) > RELEASE_VALUE_MAX) return bad('values');
    const e = parseEdge(v.key)!;
    valueKeys.add(v.key);
    codesWithValues.add(graphGroup(v.key));
    for (const n of [e.u, e.v]) if (n !== ROOT) endpoints.add(`${e.graph}|${n}`);
    uf.union(`${e.graph}|${e.u}`, `${e.graph}|${e.v}`);
    outValues.push({ key: v.key, value: v.value });
  }
  // Eine Kohortensicht wird nur mit veröffentlichten Werten gebunden – und umgekehrt (P-11 über Freigaben)
  for (const k of Object.keys(outViews)) if (!codesWithValues.has(outCodes[k]!)) return bad('views');

  // ---- Knoten: genau die Endpunkte veröffentlichter Werte (ohne Wurzel), je mit Fingerabdruck
  const outNodes: LedgerNode[] = [];
  const nodeKeys = new Set<string>();
  for (const n of nodes) {
    if (!isObj(n) || !exactKeys(n, ['key', 'fp']) || !isStr(n.key, LEDGER_KEY_CHARS) || typeof n.fp !== 'string' || !FP.test(n.fp) || nodeKeys.has(n.key) || !endpoints.has(n.key)) return bad('nodes');
    nodeKeys.add(n.key);
    outNodes.push({ key: n.key, fp: n.fp });
  }
  if (nodeKeys.size !== endpoints.size) return bad('nodes');

  // ---- Geschützte Kanten: eindeutig, nie veröffentlicht, über veröffentlichte Werte nicht verbunden
  const outProt: string[] = [];
  const protSeen = new Set<string>();
  for (const p of prot) {
    if (!edgeOk(p, false) || protSeen.has(p) || valueKeys.has(p)) return bad('protected');
    const e = parseEdge(p)!;
    if (uf.connected(`${e.graph}|${e.u}`, `${e.graph}|${e.v}`)) return bad('protected');
    protSeen.add(p);
    outProt.push(p);
  }
  if (outReleases.length === 0 && (outValues.length > 0 || outProt.length > 0 || Object.keys(outViews).length > 0)) return bad('releases');
  // Knoten in Graphen ohne gebundene Sicht kann es nicht geben (oben über endpoints geprüft)

  // ---- Belastete Gruppen (P-14, F-16a): eindeutige, vergebene Codes; nur nach einer Freigabe
  const exposed = lv === LEDGER_VERSION ? raw.exposed : [];
  if (!Array.isArray(exposed) || !exposed.every((c) => typeof c === 'string' && keyOfCode.has(c)) || new Set(exposed).size !== exposed.length) return bad('exposed');
  if (exposed.length > 0 && outReleases.length === 0) return bad('exposed');

  const ledger: Ledger = { version: LEDGER_VERSION, codes: outCodes, basis: (basis as Basis | null) ?? null, views: outViews, releases: outReleases, values: outValues, nodes: outNodes, protected: outProt, migratedFrom: migratedFrom as number | null, exposed: exposed as string[] };
  if (v4 && raw.digest !== ledgerDigest(ledger, lv as number)) return bad('digest');
  return { ok: true, ledger };
}

/** Darstellung für die Projektdatei (Formatversion 4), mit Prüfsumme. */
export function ledgerToJson(l: Ledger): unknown {
  return {
    version: l.version,
    codes: Object.fromEntries(Object.entries(l.codes)),
    basis: l.basis,
    views: Object.fromEntries(Object.entries(l.views).map(([k, v]) => [k, v.view === 'fixed' ? { view: v.view, from: v.from, to: v.to } : { view: v.view }])),
    releases: l.releases.map((r) => ({ ...r, codes: [...r.codes] })),
    values: l.values.map((v) => ({ key: v.key, value: v.value })),
    nodes: l.nodes.map((n) => ({ key: n.key, fp: n.fp })),
    protected: [...l.protected],
    migratedFrom: l.migratedFrom,
    exposed: [...l.exposed],
    digest: ledgerDigest(l)
  };
}
