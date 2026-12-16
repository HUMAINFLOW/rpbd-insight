/**
 * F-21 (Nachtrag N8.5/N8.7, Stufe 1, Schwelle k): gruppenübergreifende Überschneidungen. Reproduktion am Ausgangsstand
 * 6bdbf4a: out/repro_ap04_1_before_31a2b77.txt bzw. tools/repro-ap04_1.ts (Abschnitt F-21).
 */
import { describe, expect, it } from 'vitest';
import { parseWorkbook, serializeWorkbook } from '../../src/app/projectFile';
import { buildPrivacyInput } from '../../src/app/privacyInput';
import { makeRelease, setReleaseConfig } from '../../src/app/release';
import { DEFAULT_SETTINGS } from '../../src/app/settings';
import { initialWorkspace, setImported, startImport, type Workspace } from '../../src/app/workspace';
import type { GroupMeta, Observation, Project } from '../../src/domain/types';
import { emptyLedger } from '../../src/privacy/ledger';
import { config, source } from '../privacy/helpers';

const obs = (group: string, year: number, ids: readonly string[], base = 40_000): Observation[] =>
  ids.map((id, i) => ({ groupKey: group, employeeId: id, year, baseCents: BigInt((base + i * 1_500) * 100), allowanceCents: 0n }));
const ids = (prefix: string, n: number, from = 1): string[] => Array.from({ length: n }, (_, i) => `${prefix}${from + i}`);
const proj = (o: Observation[], keys: string[], idMode: Project['idMode'] = 'global'): Project => ({ schemaVersion: 'RPBD-PROJECT-1', currency: 'EUR', idMode, groups: keys.map((key): GroupMeta => ({ key, label: key })), observations: o });
const ws0 = (p: Project): Workspace => ({ ...setImported(startImport(initialWorkspace), p, 'synthetisch.csv'), settings: { ...DEFAULT_SETTINGS, basis: 'BASE' } });
const rel = (ws: Workspace, patch = {}): Workspace => {
  const r = makeRelease(setReleaseConfig(ws, patch));
  if (!r.ok) throw new Error(r.refused);
  return r.ws;
};
const level = (ws: Workspace, code: string, year: number) => ws.privacy.current!.result.groups.find((g) => g.code === code)?.levels.find((l) => l.year === year)?.value;
const reasons = (ws: Workspace, code: string) => ws.privacy.current!.report.groups.find((g) => g.code === code)!.items.map((i) => i.reason);
const P = ids('P', 10);

describe('F-21 – Stufe 1: Personenmengen verschiedener Gruppen (globale IDs)', () => {
  it('Reproduktionsfall: zehn Personen von A (2025) nach B (2026), dazu zehn weitere – Differenz 10 ≥ k, B 2026 bleibt freigegeben', () => {
    const p1 = proj([...obs('A', 2025, P), ...obs('B', 2025, ids('Q', 10))], ['A', 'B']);
    const p2 = proj([...p1.observations, ...obs('B', 2026, [...P, ...ids('Q', 10)])], ['A', 'B']);
    expect(buildPrivacyInput(source(p2), config(source(p2)), emptyLedger()).cross).toEqual([]);
    const ws = rel(setImported(rel(ws0(p1)), p2, 'x.csv'), { from: 2025, to: 2026 });
    expect(level(ws, 'G02', 2026)).toMatchObject({ s: 'released' });
  });
  it('nahezu gleiche Personen (Differenz 2 < k): nach Freigabe von A 2025 wird B 2026 zurückgehalten (CROSS_GROUP)', () => {
    const p1 = proj(obs('A', 2025, P), ['A', 'B']);
    const p2 = proj([...p1.observations, ...obs('B', 2026, [...P, 'Q1', 'Q2'], 41_000)], ['A', 'B']);
    expect(buildPrivacyInput(source(p2), config(source(p2)), emptyLedger()).cross).toEqual([{ a: ['A', 2025], b: ['B', 2026] }]);
    const ws = rel(setImported(rel(ws0(p1)), p2, 'x.csv'), { from: 2025, to: 2026 });
    expect(level(ws, 'G01', 2025)).toMatchObject({ s: 'released' });
    expect(level(ws, 'G02', 2026)).toEqual({ s: 'withheld' });
    expect(reasons(ws, 'G02')).toContain('CROSS_GROUP');
  });
  it('identische Personengruppe unter anderer Gruppenkennung (Umbenennung zwischen Jahren): nicht beide Niveaus', () => {
    const p = proj([...obs('A', 2025, P), ...obs('B', 2026, P, 42_000)], ['A', 'B']);
    const ws = rel(ws0(p), { from: 2025, to: 2026 });
    const both = [level(ws, 'G01', 2025), level(ws, 'G02', 2026)].map((v) => v?.s);
    expect(both).toEqual(['released', 'withheld']);
    // und über Projektstände: erst A allein freigegeben, danach B mit denselben Personen
    const ws2 = rel(setImported(rel(ws0(proj(obs('A', 2025, P), ['A']))), p, 'y.csv'), { from: 2025, to: 2026, groups: ['A', 'B'] });
    expect(level(ws2, 'G02', 2026)).toEqual({ s: 'withheld' });
  });
  it('innerhalb einer Freigabe: von zwei nahezu gleichen Gruppen-Jahren ist höchstens eines ableitbar; die Datei bleibt gültig', () => {
    const p = proj([...obs('A', 2025, P), ...obs('B', 2026, [...P, 'Q1'], 41_000), ...obs('A', 2026, ids('R', 10))], ['A', 'B']);
    const ws = rel(ws0(p), { from: 2025, to: 2026 });
    const a25 = level(ws, 'G01', 2025)!.s;
    const b26 = level(ws, 'G02', 2026)!.s;
    expect(a25 === 'released' && b26 === 'released').toBe(false);
    const text = serializeWorkbook({ project: ws.project, aggregates: [], settings: ws.settings, scenarios: [], privacy: { ledger: ws.privacy.ledger, config: ws.privacy.config } }, 'test');
    expect(parseWorkbook(text).ok).toBe(true);
  });
});

describe('F-21 – nicht mehr überprüfbare Historie: konservativ für das ganze Jahr', () => {
  it('Neuzuordnung im selben Jahr über Projektstände (zwei Personen von A nach B): 2025 für alle Gruppen gesperrt', () => {
    const p1 = proj([...obs('A', 2025, ids('P', 12)), ...obs('B', 2025, ids('Q', 12))], ['A', 'B', 'C']);
    const ws1 = rel(ws0(p1));
    const p2 = proj([...obs('A', 2025, ids('P', 10)), ...obs('B', 2025, [...ids('Q', 12), 'P11', 'P12']), ...obs('C', 2025, ids('S', 12))], ['A', 'B', 'C']);
    const ws2 = rel(setImported(ws1, p2, 'x.csv'), { groups: ['A', 'B', 'C'] });
    expect(ws2.privacy.current!.report.warnings).toContainEqual({ kind: 'HISTORY_UNVERIFIABLE', years: [2025] });
    expect(level(ws2, 'G03', 2025)).toEqual({ s: 'withheld' });
    expect(reasons(ws2, 'G03')).toEqual(['HISTORY_UNVERIFIABLE']);
  });
  it('Gruppe entfernt, dieselben Personen unter neuer Kennung im selben Jahr: nicht überprüfbar → zurückgehalten', () => {
    const ws1 = rel(ws0(proj(obs('A', 2025, P), ['A'])));
    const ws2 = rel(setImported(ws1, proj(obs('N', 2025, P), ['N']), 'x.csv'), { groups: ['N'] });
    expect(level(ws2, 'G02', 2025)).toEqual({ s: 'withheld' });
    expect(reasons(ws2, 'G02')).toEqual(['HISTORY_UNVERIFIABLE']);
  });
  it('unveränderte Historie: keine Sperre; andere Jahre bleiben frei', () => {
    const p1 = proj(obs('A', 2025, P), ['A', 'B']);
    const p2 = proj([...p1.observations, ...obs('B', 2026, ids('Q', 12))], ['A', 'B']);
    const ws = rel(setImported(rel(ws0(p1)), p2, 'x.csv'), { from: 2025, to: 2026 });
    expect(ws.privacy.current!.report.warnings.map((w) => w.kind)).not.toContain('HISTORY_UNVERIFIABLE');
    expect(level(ws, 'G02', 2026)).toMatchObject({ s: 'released' });
  });
});

describe('F-21 – Grenzen', () => {
  it('gruppenbezogene IDs: Überschneidungen nicht erkennbar – keine Paare, Warnung OVERLAP_UNDETECTABLE', () => {
    const p = proj([...obs('A', 2025, P), ...obs('B', 2026, P)], ['A', 'B'], 'perGroup');
    expect(buildPrivacyInput(source(p), config(source(p)), emptyLedger()).cross).toEqual([]);
    const ws = rel(ws0(p), { from: 2025, to: 2026 });
    expect(ws.privacy.current!.report.warnings.map((w) => w.kind)).toContain('OVERLAP_UNDETECTABLE');
  });
});
