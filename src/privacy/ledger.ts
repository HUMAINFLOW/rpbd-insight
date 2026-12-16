/**
 * Freigabeprotokoll (Entscheidung E-N7-1): Was einmal veröffentlicht wurde, bleibt veröffentlicht. Das Protokoll wird
 * mit der Projektdatei gespeichert und bei jeder neuen Freigabe als Teil EINES Ableitungsgraphen geprüft.
 * Diese Datei enthält nur reine Funktionen: leeres Protokoll, Codevergabe und strikte Prüfung beim Öffnen (untrusted input).
 */
import { LEDGER_KEY_CHARS } from '../domain/limits';
import type { Basis } from '../domain/types';
import { LEDGER_LIMITS, LEDGER_VERSION, type CohortView, type Ledger, type LedgerNode, type LedgerRelease, type LedgerValue } from './types';

export const emptyLedger = (): Ledger => ({ version: LEDGER_VERSION, codes: {}, basis: null, views: {}, releases: [], values: [], nodes: [], protected: [] });

const codeNumber = (c: string): number => Number(c.slice(1));
export const formatCode = (n: number): string => `G${String(n).padStart(2, '0')}`;

/** Vergibt neutrale Codes in Projektreihenfolge; vorhandene Codes bleiben, freie Nummern werden nie wiederverwendet. */
export function assignCodes(existing: Readonly<Record<string, string>>, order: readonly string[]): Record<string, string> {
  const out: Record<string, string> = { ...existing };
  let next = Object.values(existing).reduce((m, c) => Math.max(m, codeNumber(c)), 0) + 1;
  for (const key of order) if (!(key in out)) out[key] = formatCode(next++);
  return out;
}

// ------------------------------------------------------------------ Prüfung beim Öffnen einer Projektdatei

/** Höchstzahl unterdrückter Werte je Freigabe: Gruppen × (Niveaus + Jahrespaare + Szenariowerte). */
const MAX_WITHHELD = 2_000 * (10 + 45 + 40);
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isInt = (v: unknown, min: number, max: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;
const isStr = (v: unknown, max = 400): v is string => typeof v === 'string' && v.length > 0 && v.length <= max;
const CODE = /^G\d{2,4}$/;
const FP = /^[0-9a-f]{64}$/;
const BASES: readonly Basis[] = ['BASE', 'TOTAL'];
/** Größter Betrag eines veröffentlichten Werts (ganze Prozent bzw. Pp; RPBD ist nach oben nicht begrenzt). */
const VALUE_MAX = 1_000_000_000;
const KEY_CHARS = LEDGER_KEY_CHARS;
const GRAPH = String.raw`G\d{2,4}\u001f(?:dyn|fix:\d{4}-\d{4})`;
const NODE_ID = String.raw`(?:R|y:\d{4}|s:S\d{1,4}:[0-9a-f]{12})`;
const EDGE = new RegExp(`^${GRAPH}\\|${NODE_ID}~${NODE_ID}$`);
const NODE = new RegExp(`^${GRAPH}\\|${NODE_ID}$`);
const VIEWS: readonly CohortView[] = ['dynamic', 'fixed'];

/** Strikte Prüfung eines gelesenen Protokolls; liefert null bei jeder Abweichung (Datei wird dann abgewiesen). */
export function parseLedger(raw: unknown, groupKeys: ReadonlySet<string>): Ledger | null {
  if (!isObj(raw) || raw.version !== LEDGER_VERSION) return null;
  const { codes, basis, views, releases, values, nodes } = raw;
  const prot = raw.protected;
  if (!isObj(codes) || !isObj(views) || !Array.isArray(releases) || !Array.isArray(values) || !Array.isArray(nodes) || !Array.isArray(prot)) return null;
  if (releases.length > LEDGER_LIMITS.releases || values.length > LEDGER_LIMITS.values || nodes.length > LEDGER_LIMITS.nodes || prot.length > LEDGER_LIMITS.protected) return null;
  if (basis !== null && !BASES.includes(basis as Basis)) return null;
  const outCodes: Record<string, string> = {};
  const seen = new Set<string>();
  for (const [k, c] of Object.entries(codes)) {
    if (!groupKeys.has(k) || typeof c !== 'string' || !CODE.test(c) || seen.has(c)) return null;
    seen.add(c);
    outCodes[k] = c;
  }
  const outViews: Record<string, { view: CohortView; from?: number; to?: number }> = {};
  for (const [k, v] of Object.entries(views)) {
    if (!groupKeys.has(k) || !isObj(v) || !VIEWS.includes(v.view as CohortView)) return null;
    if (v.view === 'fixed') {
      if (!isInt(v.from, 2000, 2100) || !isInt(v.to, 2000, 2100) || v.from >= v.to) return null;
      outViews[k] = { view: 'fixed', from: v.from, to: v.to };
    } else outViews[k] = { view: 'dynamic' };
  }
  const outReleases: LedgerRelease[] = [];
  for (const r of releases) {
    if (!isObj(r)) return null;
    if (!isInt(r.seq, 1, 1_000_000) || !isStr(r.id, 40) || !isStr(r.policyId, 40) || !isStr(r.filterVersion, 40)) return null;
    if (!BASES.includes(r.basis as Basis) || !isInt(r.k, 10, 1000) || !isInt(r.epsilonPp, 0, 100) || !isInt(r.from, 2000, 2100) || !isInt(r.to, 2000, 2100)) return null;
    if (!Array.isArray(r.codes) || !r.codes.every((c) => typeof c === 'string' && CODE.test(c)) || !isInt(r.published, 0, LEDGER_LIMITS.values) || !isInt(r.withheld, 0, MAX_WITHHELD)) return null;
    outReleases.push({ seq: r.seq, id: r.id, policyId: r.policyId, filterVersion: r.filterVersion, basis: r.basis as Basis, k: r.k, epsilonPp: r.epsilonPp, from: r.from, to: r.to, codes: r.codes as string[], published: r.published, withheld: r.withheld });
  }
  if (outReleases.some((r, i) => r.seq !== i + 1)) return null;
  const outValues: LedgerValue[] = [];
  const valueKeys = new Set<string>();
  for (const v of values) {
    if (!isObj(v) || !isStr(v.key, KEY_CHARS) || !isInt(v.value, -VALUE_MAX, VALUE_MAX) || valueKeys.has(v.key) || !EDGE.test(v.key)) return null;
    if (!seen.has(graphGroup(v.key))) return null;
    valueKeys.add(v.key);
    outValues.push({ key: v.key, value: v.value });
  }
  const outNodes: LedgerNode[] = [];
  for (const n of nodes) {
    if (!isObj(n) || !isStr(n.key, KEY_CHARS) || typeof n.fp !== 'string' || !FP.test(n.fp) || !NODE.test(n.key)) return null;
    if (!seen.has(graphGroup(n.key))) return null;
    outNodes.push({ key: n.key, fp: n.fp });
  }
  const outProt: string[] = [];
  for (const p of prot) {
    if (!isStr(p, KEY_CHARS) || !EDGE.test(p) || !seen.has(graphGroup(p))) return null;
    outProt.push(p);
  }
  if ((outReleases.length > 0) !== (basis !== null)) return null;
  return { version: LEDGER_VERSION, codes: outCodes, basis: (basis as Basis | null) ?? null, views: outViews, releases: outReleases, values: outValues, nodes: outNodes, protected: outProt };
}

/** Code der Gruppe einer Graph-, Knoten- oder Kantenkennung (`${code}\u001f${sicht}|…`). */
export function graphGroup(key: string): string {
  const i = key.indexOf('\u001f');
  return i < 0 ? '' : key.slice(0, i);
}
