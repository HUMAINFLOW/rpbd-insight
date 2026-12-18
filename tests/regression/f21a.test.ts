/**
 * F-21a (Gegenprüfung AP04.1, Nachtrag N9): Die gruppenübergreifende Prüfung verwendet die historisch gebundene
 * Kohortensicht. Reproduktion am Ausgangsstand 7b612e0: out/repro_f21a_before_7b612e0.txt (tools/repro-f21a.ts).
 */
import { describe, expect, it } from 'vitest';
import { parseWorkbook, serializeWorkbook } from '../../src/app/projectFile';
import { buildPrivacyInput } from '../../src/app/privacyInput';
import { makeRelease, releaseConfig, setReleaseConfig } from '../../src/app/release';
import { DEFAULT_SETTINGS } from '../../src/app/settings';
import { initialWorkspace, setImported, setOpened, startImport, type Workspace } from '../../src/app/workspace';
import type { Observation, Project } from '../../src/domain/types';

const nine = (g: string, y: number, top: number, ids = Array.from({ length: 10 }, (_, i) => `P${i + 1}`)): Observation[] =>
  ids.map((id, i) => ({ groupKey: g, employeeId: id, year: y, baseCents: BigInt((i === ids.length - 1 ? top : 40_000 + i) * 100), allowanceCents: 0n }));
const proj = (o: Observation[]): Project => ({ schemaVersion: 'RPBD-PROJECT-1', currency: 'EUR', idMode: 'global', groups: [{ key: 'A', label: 'A' }, { key: 'B', label: 'B' }], observations: o });
const start = (p: Project): Workspace => ({ ...setImported(startImport(initialWorkspace), p, 'synthetisch.csv'), settings: { ...DEFAULT_SETTINGS, basis: 'BASE' } });
const rel = (ws: Workspace, patch: Parameters<typeof setReleaseConfig>[1]): Workspace => {
  const r = makeRelease(setReleaseConfig(ws, patch));
  if (!r.ok) throw new Error(r.refused);
  return r.ws;
};
const level = (ws: Workspace, code: string, year: number) => ws.privacy.current!.result.groups.find((g) => g.code === code)!.levels.find((l) => l.year === year)!.value;
const reopen = (ws: Workspace): Workspace => {
  const r = parseWorkbook(serializeWorkbook({ project: ws.project, aggregates: [], settings: ws.settings, scenarios: [], privacy: { ledger: ws.privacy.ledger, config: ws.privacy.config } }, 'test'));
  if (!r.ok) throw new Error('nicht geöffnet');
  return setOpened(initialWorkspace, r.workbook, 'x.json');
};
const p = proj([...nine('A', 2024, 60_000), ...nine('A', 2025, 60_000), ...nine('B', 2026, 70_000)]);
const B_ONLY = { from: 2025, to: 2026, groups: ['B'] };

describe('F-21a – gebundene Kohortensicht nicht ausgewählter Gruppen', () => {
  it('A fest gebunden, danach als dynamisch konfiguriert: B 2026 bleibt zurückgehalten (CROSS_GROUP)', () => {
    const ws = rel(start(p), { from: 2024, to: 2025, groups: ['A'], views: { A: 'fixed' } });
    for (const views of [{ A: 'fixed' as const }, { A: 'dynamic' as const }, {}]) {
      const r = rel(ws, { ...B_ONLY, views });
      expect(level(r, 'G02', 2026), JSON.stringify(views)).toEqual({ s: 'withheld' });
      expect(r.privacy.current!.report.groups[0]!.items.map((i) => i.reason)).toContain('CROSS_GROUP');
    }
  });
  it('Gegenrichtung: A dynamisch gebunden, danach als fest konfiguriert: B 2026 bleibt zurückgehalten', () => {
    const ws = rel(start(p), { from: 2024, to: 2025, groups: ['A'], views: {} });
    const r = rel(ws, { ...B_ONLY, views: { A: 'fixed' } });
    expect(level(r, 'G02', 2026)).toEqual({ s: 'withheld' });
  });
  it('über Speichern und Öffnen, mit geänderter Einstellung und abgewählter Gruppe', () => {
    const ws = reopen(rel(start(p), { from: 2024, to: 2025, groups: ['A'], views: { A: 'fixed' } }));
    expect(level(rel(ws, { ...B_ONLY, views: { A: 'dynamic' } }), 'G02', 2026)).toEqual({ s: 'withheld' });
    expect(level(rel(reopen(ws), { ...B_ONLY, views: {} }), 'G02', 2026)).toEqual({ s: 'withheld' });
  });
  it('Personenmengen und Graphknoten auf derselben Grundlage: gebundene feste Kohorte unabhängig von der Einstellung', () => {
    const ws = rel(start(p), { from: 2024, to: 2025, groups: ['A'], views: { A: 'fixed' } });
    const cross = (views: Record<string, 'fixed' | 'dynamic'>) => {
      const w = setReleaseConfig(ws, { ...B_ONLY, views });
      return buildPrivacyInput(w, releaseConfig(w), w.privacy.ledger).cross;
    };
    expect(cross({ A: 'dynamic' })).toEqual(cross({ A: 'fixed' }));
    expect(cross({})).toEqual([{ a: ['A', 2024], b: ['B', 2026] }, { a: ['A', 2025], b: ['B', 2026] }]);
  });
});

describe('F-21a – historische Exposition sperrt beide Gruppen, auch wenn nur eine ausgewählt ist', () => {
  const q = Array.from({ length: 12 }, (_, i) => `Q${i + 1}`);
  const before = proj([...nine('A', 2025, 60_000), ...nine('B', 2026, 70_000, q)]);
  // B 2026 besteht danach aus den zehn Personen aus A 2025 und einer weiteren (Differenz 1 < k)
  const after = proj([...nine('A', 2025, 60_000), ...nine('A', 2026, 61_000, Array.from({ length: 10 }, (_, i) => `R${i + 1}`)), ...nine('B', 2026, 70_000, [...Array.from({ length: 10 }, (_, i) => `P${i + 1}`), 'Q1'])]);
  it('Altlast über die gemeinsame Wurzel: Vermerk für A und B; danach gibt keine der beiden Gruppen Neues frei', () => {
    let ws = rel(start(before), { from: 2025, to: 2026, groups: ['A', 'B'] });
    expect(level(ws, 'G01', 2025).s).toBe('released');
    expect(level(ws, 'G02', 2026).s).toBe('released');
    ws = rel(setImported(ws, after, 'neu.csv'), { from: 2025, to: 2026, groups: ['B'] });
    expect(ws.privacy.ledger.exposed).toEqual(['G01', 'G02']);
    const known = new Set(ws.privacy.ledger.values.map((v) => v.key));
    const onlyA = rel(reopen(ws), { from: 2025, to: 2026, groups: ['A'] });
    expect(onlyA.privacy.current!.report.warnings.map((w) => w.kind)).toContain('LEGACY_EXPOSURE');
    expect(onlyA.privacy.ledger.values.filter((v) => !known.has(v.key))).toEqual([]);
    expect(level(onlyA, 'G01', 2026)).toEqual({ s: 'withheld' });
  });
});
