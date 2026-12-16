/** Test-Hilfen für die Privacy-Schicht: kompakte Projekte, Standardkonfiguration, unabhängige Ableitbarkeitsprüfung. */
import { buildPrivacyInput, groupOrderOf, type PrivacySource } from '../../src/app/privacyInput';
import { DEFAULT_SETTINGS, type AnalysisSettings } from '../../src/app/settings';
import type { GroupMeta, Observation, Project } from '../../src/domain/types';
import { createRelease, labelDigest } from '../../src/privacy/filter';
import { emptyLedger } from '../../src/privacy/ledger';
import type { Ledger, PrivacySafeResult, ReleaseConfig, ReleaseOutcome } from '../../src/privacy/types';
import type { SavedScenario } from '../../src/app/scenarios';

export const BASE: AnalysisSettings = { ...DEFAULT_SETTINGS, basis: 'BASE' };

/** Beobachtungen einer Gruppe: je Jahr Liste [ID, Euro]. */
export function rows(group: string, years: Record<number, readonly (readonly [string, number])[]>): Observation[] {
  return Object.entries(years).flatMap(([y, list]) => list.map(([id, e]) => ({ groupKey: group, employeeId: id, year: Number(y), baseCents: BigInt(Math.round(e * 100)), allowanceCents: 0n })));
}
/** n Personen P01…Pn mit gleichmäßig verteilten Gehältern ab `start` (Schritt `step`). */
export function staff(n: number, start = 40_000, step = 2_000, prefix = 'P'): [string, number][] {
  return Array.from({ length: n }, (_, i) => [`${prefix}${String(i + 1).padStart(2, '0')}`, start + i * step] as [string, number]);
}
export function project(obs: Observation[], groups: GroupMeta[] = [], idMode: Project['idMode'] = 'global'): Project {
  const keys = new Set(groups.map((g) => g.key));
  const extra = [...new Set(obs.map((o) => o.groupKey))].filter((k) => !keys.has(k)).map((k) => ({ key: k, label: `Label ${k}` }));
  return { schemaVersion: 'RPBD-PROJECT-1', currency: 'EUR', idMode, groups: [...groups, ...extra], observations: obs };
}
export function source(p: Project, settings: AnalysisSettings = BASE, scenarios: SavedScenario[] = []): PrivacySource {
  return { mode: 'individual', project: p, aggregates: [], settings, scenarios };
}
export function config(src: PrivacySource, patch: Partial<ReleaseConfig> = {}): ReleaseConfig {
  const years = src.project ? src.project.observations.map((o) => o.year) : src.aggregates.map((r) => r.year);
  return {
    k: 10,
    epsilonPp: 1,
    from: Math.min(...years),
    to: Math.max(...years),
    groups: groupOrderOf(src),
    views: {},
    labelMode: 'codes',
    labelsConfirmed: null,
    aggregateConfirmed: [],
    scenarios: src.scenarios.map((s) => s.id),
    ...patch
  };
}
export function release(src: PrivacySource, patch: Partial<ReleaseConfig> = {}, ledger: Ledger = emptyLedger()): ReleaseOutcome {
  const c = config(src, patch);
  return createRelease(buildPrivacyInput(src, c, ledger), c, ledger);
}
/** Bestätigung genau der aktuellen Bezeichnungen aller Gruppen mit Daten (F-20). */
export function confirmed(src: PrivacySource, groups?: readonly string[]): string {
  const c = config(src, groups ? { groups: [...groups] } : {});
  const input = buildPrivacyInput(src, c, emptyLedger());
  return labelDigest(input.groupOrder.filter((k) => c.groups.includes(k)).flatMap((k) => input.groups.filter((g) => g.key === k)));
}
export function ok(o: ReleaseOutcome): Extract<ReleaseOutcome, { ok: true }> {
  if (!o.ok) throw new Error(`refused: ${o.refused}`);
  return o;
}
export const level = (r: PrivacySafeResult, code: string, year: number) => r.groups.find((g) => g.code === code)!.levels.find((l) => l.year === year)!.value;
export const delta = (r: PrivacySafeResult, code: string, from: number, to: number) => r.groups.find((g) => g.code === code)!.deltas.find((d) => d.from === from && d.to === to)!;

/**
 * Unabhängige Ableitbarkeitsprüfung (Breitensuche statt Union-Find): Sind u und v über veröffentlichte Kanten verbunden?
 */
export function connectedBfs(edges: readonly (readonly [string, string])[], u: string, v: string): boolean {
  const adj = new Map<string, string[]>();
  for (const [a, b] of edges) {
    (adj.get(a) ?? adj.set(a, []).get(a)!).push(b);
    (adj.get(b) ?? adj.set(b, []).get(b)!).push(a);
  }
  const seen = new Set([u]);
  const queue = [u];
  while (queue.length > 0) {
    const x = queue.shift()!;
    if (x === v) return true;
    for (const y of adj.get(x) ?? []) if (!seen.has(y)) (seen.add(y), queue.push(y));
  }
  return false;
}

/** Veröffentlichte Kanten einer Gruppe im Ergebnis (Niveau = R–Jahr, Δ = Jahr–Jahr, Szenario = Jahr–S bzw. R–S). */
export function publishedEdges(r: PrivacySafeResult, code: string): [string, string][] {
  const g = r.groups.find((x) => x.code === code)!;
  const e: [string, string][] = [];
  for (const l of g.levels) if (l.value.s === 'released') e.push(['R', `y:${l.year}`]);
  for (const d of g.deltas) if (d.value.s === 'released') e.push([`y:${d.from}`, `y:${d.to}`]);
  for (const s of r.scenarios)
    for (const sg of s.groups) {
      if (sg.code !== code) continue;
      if (sg.delta.s === 'released') e.push([`y:${s.baselineYear}`, `S:${s.id}`]);
      if (sg.level.s === 'released') e.push(['R', `S:${s.id}`]);
    }
  return e;
}
