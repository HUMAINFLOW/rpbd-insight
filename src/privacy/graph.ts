/**
 * Ableitungsgraph (P-10, N2.5): Kennungen von Graphen, Knoten und Kanten. Gemeinsam genutzt von Filter und Protokollprüfung.
 */
import type { CohortView } from './types';

export const SEP = '\u001f';
export const ROOT = 'R';
export const yearNode = (y: number): string => `y:${y}`;
export const scenarioNode = (id: string, specHash: string): string => `s:${id}:${specHash.slice(0, 12)}`;
/** Graph je Gruppe (neutraler Code, kompakt im Protokoll) und Sicht; die feste Kohorte trägt ihren Zeitraum. */
export function graphKey(code: string, view: CohortView, fixed: { readonly from: number; readonly to: number } | null): string {
  return view === 'dynamic' || fixed === null ? `${code}${SEP}dyn` : `${code}${SEP}fix:${fixed.from}-${fixed.to}`;
}
export function edgeKey(graph: string, u: string, v: string): string {
  const [a, b] = u < v ? [u, v] : [v, u];
  return `${graph}|${a}~${b}`;
}
/** Zerlegt eine Kantenkennung in Graph und Endpunkte (für Protokoll und unabhängige Prüfungen). */
export function parseEdge(key: string): { readonly graph: string; readonly u: string; readonly v: string } | null {
  const bar = key.lastIndexOf('|');
  if (bar < 0) return null;
  const pair = key.slice(bar + 1).split('~');
  if (pair.length !== 2 || pair[0] === '' || pair[1] === '') return null;
  return { graph: key.slice(0, bar), u: pair[0]!, v: pair[1]! };
}


/** Code der Gruppe einer Graph-, Knoten- oder Kantenkennung (`${code}\u001f${sicht}|…`). */
export function graphGroup(key: string): string {
  const i = key.indexOf(SEP);
  return i < 0 ? '' : key.slice(0, i);
}

/** Union-Find mit Pfadkompression; Knoten entstehen beim ersten Zugriff. */
export class UnionFind {
  private readonly parent = new Map<string, string>();
  find(x: string): string {
    let r = x;
    for (;;) {
      const p = this.parent.get(r);
      if (p === undefined || p === r) break;
      r = p;
    }
    let c = x;
    while (c !== r) {
      const p = this.parent.get(c)!;
      this.parent.set(c, r);
      c = p;
    }
    return r;
  }
  union(a: string, b: string): void {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra !== rb) this.parent.set(ra < rb ? rb : ra, ra < rb ? ra : rb);
  }
  connected(a: string, b: string): boolean {
    return this.find(a) === this.find(b);
  }
}
