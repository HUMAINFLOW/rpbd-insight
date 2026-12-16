/**
 * Eigenschaftsbasierte Prüfung der Privacy-Schicht (Policy N2.5, Prüfanforderungen 1–4):
 * zufällige Zeitreihen, Gruppengrößen, Wechselmuster, Strukturbrüche, Kohortensichten und Folgen von Freigaben mit
 * Datenänderungen dazwischen. Alle Erwartungen werden hier unabhängig aus den Rohdaten berechnet (eigene RPBD-, Median-
 * und Mengenrechnung, Breitensuche statt Union-Find).
 */
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { Observation, Project } from '../../src/domain/types';
import { deltaStatus, parseEdge } from '../../src/privacy/filter';
import { emptyLedger } from '../../src/privacy/ledger';
import { own } from '../../src/math/dict';
import type { Ledger, PrivacySafeResult, ReleaseConfig } from '../../src/privacy/types';
import { config, connectedBfs, publishedEdges, release, source } from './helpers';

const YEARS = [2021, 2022, 2023, 2024, 2025];

interface Case {
  readonly groups: { readonly key: string; readonly members: Record<number, Record<string, number>>; readonly breaks: number[] }[];
}

/** Exakte RPBD als [Zähler, Nenner] (unabhängig von src/: Median aus sortierten ganzen Cent). */
function rpbdOf(pays: number[]): [bigint, bigint] | null {
  if (pays.length < 2) return null;
  const s = [...pays].sort((a, b) => a - b).map(BigInt);
  const m2 = s.length % 2 === 1 ? 2n * s[(s.length - 1) / 2]! : s[s.length / 2 - 1]! + s[s.length / 2]!;
  return [2n * (s[s.length - 1]! - s[0]!), m2];
}
/** round(100 · a/b), halbe Werte von null weg. */
function pct(num: bigint, den: bigint): number {
  const n = 100n * num;
  const sgn = n < 0n ? -1n : 1n;
  const m = n < 0n ? -n : n;
  return Number(sgn * ((2n * m + den) / (2n * den)));
}

const caseArb: fc.Arbitrary<Case> = fc
  .record({
    nGroups: fc.integer({ min: 1, max: 3 }),
    seeds: fc.array(
      fc.record({
        core: fc.integer({ min: 4, max: 16 }),
        present: fc.array(fc.boolean(), { minLength: 5, maxLength: 5 }),
        churn: fc.array(fc.integer({ min: 0, max: 4 }), { minLength: 5, maxLength: 5 }),
        pays: fc.array(fc.integer({ min: 3_000_000, max: 9_000_000 }), { minLength: 30, maxLength: 30 }),
        drift: fc.array(fc.integer({ min: -50_000, max: 80_000 }), { minLength: 5, maxLength: 5 }),
        brk: fc.option(fc.constantFrom(2022, 2023, 2024, 2025), { nil: undefined })
      }),
      { minLength: 3, maxLength: 3 }
    )
  })
  .map(({ nGroups, seeds }) => ({
    groups: seeds.slice(0, nGroups).map((s, gi) => {
      const key = ['A', 'B', 'C'][gi]!;
      const members: Record<number, Record<string, number>> = {};
      YEARS.forEach((y, yi) => {
        if (!s.present[yi] && yi !== YEARS.length - 1) return;
        const ids = new Set<number>();
        for (let i = 0; i < s.core; i++) ids.add(i);
        // Wechsel: churn Personen ersetzen (aus dem Pool 16…29), jahresabhängig
        for (let c = 0; c < s.churn[yi]!; c++) ids.add(16 + ((yi * 3 + c) % 14));
        if (s.churn[yi]! % 2 === 1) ids.delete(0);
        const m: Record<string, number> = {};
        for (const i of ids) m[`${key}${i}`] = s.pays[i]! + s.drift[yi]! * (1 + (i % 3));
        members[y] = m;
      });
      return { key, members, breaks: s.brk ? [s.brk] : [] };
    })
  }));

function toProject(c: Case): Project {
  const obs: Observation[] = c.groups.flatMap((g) => Object.entries(g.members).flatMap(([y, m]) => Object.entries(m).map(([id, cents]) => ({ groupKey: g.key, employeeId: id, year: Number(y), baseCents: BigInt(cents), allowanceCents: 0n }))));
  return { schemaVersion: 'RPBD-PROJECT-1', currency: 'EUR', idMode: 'global', groups: c.groups.map((g) => ({ key: g.key, label: g.key, definitionBreaks: g.breaks })), observations: obs };
}

/** Unabhängige Primärschutzpaare einer Gruppe in einer Sicht (P-01, P-02, P-03, P-06). */
function primaryPairs(g: Case['groups'][number], view: 'dynamic' | 'fixed', period: { from: number; to: number }, cfg: ReleaseConfig): [string, string][] {
  const years = YEARS.filter((y) => y >= cfg.from && y <= cfg.to);
  const valueOf = (y: number): { n: number; exists: boolean; ids: Set<string> } => {
    const m = g.members[y];
    if (!m) return { n: 0, exists: false, ids: new Set() };
    if (view === 'dynamic') return { n: Object.keys(m).length, exists: Object.keys(m).length >= 2, ids: new Set(Object.keys(m)) };
    const span = YEARS.filter((yy) => yy >= period.from && yy <= period.to);
    if (span.some((yy) => !g.members[yy])) return { n: 0, exists: false, ids: new Set() };
    const fixed = Object.keys(m).filter((id) => span.every((yy) => id in g.members[yy]!));
    return { n: fixed.length, exists: fixed.length >= 2, ids: new Set(fixed) };
  };
  const out: [string, string][] = [];
  for (const y of years) {
    const v = valueOf(y);
    if (v.exists && v.n < cfg.k) out.push(['R', `y:${y}`]);
  }
  for (let i = 0; i < years.length; i++)
    for (let j = i + 1; j < years.length; j++) {
      const a = valueOf(years[i]!);
      const b = valueOf(years[j]!);
      if (!a.exists || !b.exists) continue;
      const joined = [...b.ids].filter((id) => !a.ids.has(id)).length;
      const left = [...a.ids].filter((id) => !b.ids.has(id)).length;
      const small = (x: number) => x >= 1 && x <= 2;
      if (a.n < cfg.k || b.n < cfg.k || g.breaks.some((c) => c > years[i]! && c <= years[j]!) || (view === 'dynamic' && (small(joined) || small(left)))) out.push([`y:${years[i]}`, `y:${years[j]}`]);
    }
  return out;
}

function checkRelease(c: Case, cfg: ReleaseConfig, r: PrivacySafeResult, ledger: Ledger): void {
  for (const sg of r.groups) {
    const key = Object.entries(ledger.codes).find(([, code]) => code === sg.code)![0];
    const g = c.groups.find((x) => x.key === key)!;
    const period = sg.fixedPeriod ?? { from: cfg.from, to: cfg.to };
    const edges = publishedEdges(r, sg.code);
    // (1) Einzelausgabe: kein primär unterdrückter Wert ableitbar
    for (const [u, v] of primaryPairs(g, sg.view, period, cfg)) expect(connectedBfs(edges, u, v), `${key} ${u}~${v} ableitbar`).toBe(false);
    // (4) freigegebene Werte: Mindestgröße, exakte Rundung, Einstufung aus dem gerundeten Wert
    for (const l of sg.levels) {
      if (l.value.s !== 'released') continue;
      const m = g.members[l.year]!;
      const ids = sg.view === 'dynamic' ? Object.keys(m) : Object.keys(m).filter((id) => YEARS.filter((yy) => yy >= period.from && yy <= period.to).every((yy) => id in g.members[yy]!));
      expect(ids.length).toBeGreaterThanOrEqual(cfg.k);
      const [nn, dd] = rpbdOf(ids.map((id) => m[id]!))!;
      expect(l.value.v).toBe(pct(nn, dd));
    }
    for (const d of sg.deltas) {
      if (d.value.s !== 'released') {
        expect(d.status).toBeNull();
        continue;
      }
      expect(d.status).toBe(deltaStatus(d.value.v, cfg.epsilonPp));
      expect(g.breaks.some((b) => b > d.from && b <= d.to)).toBe(false);
    }
  }
  // (2) Kombinierte Ausgaben über alle Freigaben: keine geschützte Kante im Protokoll ableitbar
  const byGraph = new Map<string, [string, string][]>();
  for (const v of ledger.values) {
    const e = parseEdge(v.key)!;
    (byGraph.get(e.graph) ?? byGraph.set(e.graph, []).get(e.graph)!).push([e.u, e.v]);
  }
  for (const p of ledger.protected) {
    const e = parseEdge(p)!;
    expect(connectedBfs(byGraph.get(e.graph) ?? [], e.u, e.v), `Protokoll: ${p}`).toBe(false);
  }
  // (3) P-11 über Freigaben: je Gruppe genau ein Graph (eine Sicht, ein Zeitraum der festen Kohorte)
  const graphsPerGroup = new Map<string, Set<string>>();
  for (const g of byGraph.keys()) {
    const grp = g.split('\u001f')[0]!;
    (graphsPerGroup.get(grp) ?? graphsPerGroup.set(grp, new Set()).get(grp)!).add(g);
  }
  for (const [grp, set] of graphsPerGroup) expect(set.size, `Sichten für ${grp}`).toBe(1);
}

function mutate(c: Case, step: number): Case {
  return {
    groups: c.groups.map((g, gi) => {
      const members: Record<number, Record<string, number>> = JSON.parse(JSON.stringify(g.members));
      const ys = Object.keys(members).map(Number);
      const y = ys[(step + gi) % ys.length]!;
      const ids = Object.keys(members[y]!);
      if (step % 3 === 0 && ids.length > 0) members[y]![ids[0]!] = members[y]![ids[0]!]! + 777_777; // Korrektur eines Gehalts
      else if (step % 3 === 1) members[y]![`${g.key}X${step}`] = 5_555_500; // zusätzliche Person
      else if (ids.length > 2) delete members[y]![ids[ids.length - 1]!]; // fehlender Datensatz
      return { ...g, members };
    })
  };
}

describe('N2.5 – Eigenschaften über zufällige Projekte und Freigabefolgen', () => {
  it('Einzelausgabe, kombinierte Ausgaben, eine Sicht je Gruppe, Rundung und Einstufung (300 Fälle, bis zu drei Freigaben)', () => {
    fc.assert(
      fc.property(
        caseArb,
        fc.array(fc.constantFrom<'dynamic' | 'fixed'>('dynamic', 'fixed'), { minLength: 3, maxLength: 3 }),
        fc.integer({ min: 1, max: 3 }),
        fc.integer({ min: 0, max: 2 }),
        fc.integer({ min: 10, max: 12 }),
        (c0, views, nReleases, eps, k) => {
          let c = c0;
          let ledger = emptyLedger();
          for (let step = 0; step < nReleases; step++) {
            const src = source(toProject(c));
            const viewMap = Object.fromEntries(c.groups.map((g, i) => [g.key, views[i]!]));
            const cfg = config(src, { views: viewMap, epsilonPp: eps, k });
            const out = release(src, { views: viewMap, epsilonPp: eps, k }, ledger);
            if (!out.ok) {
              // einzige zulässige Ablehnung: feste Kohorte bei nur einem Jahr
              expect(out.refused).toBe('CONFIG_INVALID');
              expect(cfg.from).toBe(cfg.to);
              return;
            }
            checkRelease(c, cfg, out.result, out.ledger);
            // P-14 (F-16): nach LEGACY_EXPOSURE wird für die Gruppe nichts Neues freigegeben
            const before = new Set(ledger.values.map((v) => v.key));
            for (const w of out.report.warnings) {
              if (w.kind !== 'LEGACY_EXPOSURE') continue;
              const code = own(out.ledger.codes, w.group)!;
              expect(out.ledger.values.filter((v) => !before.has(v.key) && v.key.startsWith(`${code}\u001f`)), `neue Werte trotz Altlast ${code}`).toEqual([]);
            }
            // F-16a: auch ein verkürzter Zeitraum gibt für belastete Gruppen nichts Neues frei
            if (out.ledger.exposed.length > 0 && cfg.to > cfg.from) {
              const short = release(src, { views: viewMap, epsilonPp: eps, k, from: cfg.to - 1, to: cfg.to }, out.ledger);
              if (short.ok) {
                const known = new Set(out.ledger.values.map((v) => v.key));
                for (const code of out.ledger.exposed) expect(short.ledger.values.filter((v) => !known.has(v.key) && v.key.startsWith(`${code}\u001f`)), `verkürzt ${code}`).toEqual([]);
              }
            }
            ledger = out.ledger;
            c = mutate(c, step + 1);
          }
        }
      ),
      { numRuns: 300, seed: 2504 }
    );
  });
});
