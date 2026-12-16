/**
 * AP04 – Projektdatei Version 3 mit Freigabekonfiguration und Freigabeprotokoll (Entscheidung E-N7-1):
 * Roundtrip, strenge Prüfung beim Öffnen, Freigabe nach dem Öffnen unverändert, Grenzen (F-07-Grundsatz).
 */
import { describe, expect, it } from 'vitest';
import { parseWorkbook, serializeWorkbook } from '../../src/app/projectFile';
import { makeRelease, protectedResult, releaseStatus, resetLedger, setReleaseConfig } from '../../src/app/release';
import { DEFAULT_SETTINGS } from '../../src/app/settings';
import { initialWorkspace, loadDemo, setConfirmed, setOpened, setSettings, type Workspace } from '../../src/app/workspace';
import { LEDGER_LIMITS, MAX_PROJECT_FILE_BYTES, PROJECT_LIMITS } from '../../src/domain/limits';
import type { GroupMeta, Project } from '../../src/domain/types';
import type { Ledger } from '../../src/privacy/types';

const released = (ws: Workspace): Workspace => {
  const r = makeRelease(ws);
  if (!r.ok) throw new Error(r.refused);
  return r.ws;
};
const save = (ws: Workspace) => serializeWorkbook({ project: ws.project, aggregates: ws.aggregates, settings: ws.settings, scenarios: ws.scenarios, privacy: { ledger: ws.privacy.ledger, config: ws.privacy.config } }, 'test');

describe('Freigabe im Arbeitsbereich und in der Projektdatei', () => {
  const demo = loadDemo(initialWorkspace, 'de');
  it('Freigabe erzeugen → aktuell; Datenänderung, Einstellungs- oder Konfigurationsänderung → veraltet, geschützte Ausgaben gesperrt', () => {
    const ws = released(demo);
    expect(releaseStatus(ws).status).toBe('current');
    expect(protectedResult(ws)).not.toBeNull();
    const edited = setConfirmed(ws, { ...ws.project!, observations: ws.project!.observations.slice(1) });
    expect(releaseStatus(edited).status).toBe('outdated');
    expect(protectedResult(edited)).toBeNull();
    expect(releaseStatus(setSettings(ws, { ...ws.settings, basis: 'BASE' })).status).toBe('outdated');
    expect(releaseStatus(setReleaseConfig(ws, { k: 11 })).status).toBe('outdated');
    // Analyse-ε berührt die Freigabe nicht (eigene Toleranz im Kommunikationsmodus)
    expect(releaseStatus(setSettings(ws, { ...ws.settings, epsilon: { n: 2n, d: 100n } })).status).toBe('current');
  });
  it('Roundtrip byteweise gleich; nach dem Öffnen ergibt dieselbe Konfiguration dieselbe Freigabe-ID ohne neuen Protokolleintrag', () => {
    const ws = released(setReleaseConfig(demo, { k: 12 }));
    const text = save(ws);
    const r = parseWorkbook(text);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(serializeWorkbook(r.workbook, 'test')).toBe(text);
    expect(r.workbook.privacy!.ledger).toEqual(ws.privacy.ledger);
    const opened = setOpened(initialWorkspace, r.workbook, 'x.json');
    expect(releaseStatus(opened).status).toBe('none');
    const again = released(opened);
    expect(again.privacy.current!.result.releaseId).toBe(ws.privacy.current!.result.releaseId);
    expect(again.privacy.ledger.releases).toHaveLength(1);
  });
  it('beschädigtes Protokoll oder unbekannte Gruppe in der Konfiguration → Datei abgewiesen (kein stiller Schutzverlust)', () => {
    const text = save(released(demo));
    const mutate = (f: (j: any) => void): string => {
      const j = JSON.parse(text);
      f(j);
      return JSON.stringify(j);
    };
    const field = (t: string): string => {
      const r = parseWorkbook(t);
      return r.ok ? 'ok' : `${r.issues[0]!.code}:${String(r.issues[0]!.params?.field ?? '')}`;
    };
    expect(field(mutate((j) => (j.privacy.ledger.values[0].value = 'x')))).toBe('PROJECT_FILE_INVALID:privacyLedger');
    expect(field(mutate((j) => (j.privacy.ledger.protected = ['nicht gültig'])))).toBe('PROJECT_FILE_INVALID:privacyLedger');
    expect(field(mutate((j) => (j.privacy.ledger.basis = null)))).toBe('PROJECT_FILE_INVALID:privacyLedger');
    expect(field(mutate((j) => (j.privacy.ledger.codes['Unbekannt'] = 'G99')))).toBe('PROJECT_FILE_INVALID:privacyLedger');
    expect(field(mutate((j) => (j.privacy.config.k = 9)))).toBe('PROJECT_FILE_INVALID:privacyConfig');
    expect(field(mutate((j) => (j.privacy.config.groups = ['Unbekannt'])))).toBe('PROJECT_FILE_INVALID:privacyConfig');
    expect(field(mutate((j) => (j.privacy.extra = 1)))).toBe('PROJECT_FILE_INVALID:privacy');
    expect(field(mutate((j) => (j.formatVersion = 2)))).toBe('PROJECT_FILE_INVALID:keys');
  });
  it('Protokoll zurücksetzen: nur ausdrücklich; neutrale Codes bleiben stabil; „Alles löschen“ verwirft alles', () => {
    const ws = released(demo);
    const reset = resetLedger(ws);
    expect(reset.privacy.ledger.releases).toEqual([]);
    expect(reset.privacy.ledger.values).toEqual([]);
    expect(reset.privacy.ledger.codes).toEqual(ws.privacy.ledger.codes);
    expect(reset.privacy.current).toBeNull();
  });
  it('Demodaten: alle Gruppen mit stabilen Codes G01–G04 in Projektreihenfolge', () => {
    const ws = released(demo);
    expect(Object.values(ws.privacy.ledger.codes)).toEqual(['G01', 'G02', 'G03', 'G04']);
    expect(ws.privacy.current!.result.groups.map((g) => g.code)).toEqual(['G01', 'G02', 'G03', 'G04']);
  });
});

describe('Projektgrenzen inkl. Freigabeprotokoll (F-07-Grundsatz, N7)', () => {
  it('Protokoll an allen Grenzen (Codes, Sichten, Freigaben, Werte, Knoten, geschützte Kanten) passt unter die Dateigrenze und öffnet vollständig', () => {
    const L = PROJECT_LIMITS;
    const fill = (n: number, tag: string, ch: string) => (ch.repeat(n) + tag).slice(-n);
    const groups: GroupMeta[] = Array.from({ length: L.groups }, (_, g) => ({ key: fill(L.groupKeyChars, String(g), '€'), label: fill(L.groupKeyChars, String(g), '"') }));
    const project: Project = {
      schemaVersion: 'RPBD-PROJECT-1',
      currency: 'EUR',
      idMode: 'global',
      groups,
      observations: groups.map((g, i) => ({ groupKey: g.key, employeeId: `P${i}`, year: 2026, baseCents: 10n ** 14n, allowanceCents: null }))
    };
    const code = (i: number) => `G${String(i + 1).padStart(4, '0')}`;
    const ledger: Ledger = {
      version: 1,
      codes: Object.fromEntries(groups.map((g, i) => [g.key, code(i)])),
      basis: 'TOTAL',
      views: Object.fromEntries(groups.map((g) => [g.key, { view: 'fixed', from: 2090, to: 2100 }])),
      releases: Array.from({ length: LEDGER_LIMITS.releases }, (_, i) => ({ seq: i + 1, id: `R${i + 1}-ffffffff`, policyId: 'PRIV-POLICY-1.2', filterVersion: 'PRIV-FILTER-1', basis: 'TOTAL' as const, k: 1000, epsilonPp: 100, from: 2091, to: 2100, codes: groups.map((_, g) => code(g)), published: LEDGER_LIMITS.values, withheld: LEDGER_LIMITS.values })),
      values: Array.from({ length: LEDGER_LIMITS.values }, (_, i) => ({ key: `${code(i % L.groups)}\u001ffix:2090-2100|s:S9999:ffffffffffff~y:${2000 + Math.floor(i / L.groups)}`, value: -1_000_000_000 })),
      nodes: Array.from({ length: LEDGER_LIMITS.nodes }, (_, i) => ({ key: `${code(i % L.groups)}\u001ffix:2090-2100|s:S${1000 + Math.floor(i / L.groups)}:ffffffffffff`, fp: 'f'.repeat(64) })),
      protected: Array.from({ length: LEDGER_LIMITS.protected }, (_, i) => `${code(i % L.groups)}\u001ffix:2090-2100|s:S9998:ffffffffffff~y:${2000 + Math.floor(i / L.groups)}`)
    };
    const config = { k: 1000, epsilonPp: 100, from: 2091, to: 2100, groups: groups.map((g) => g.key), views: Object.fromEntries(groups.map((g) => [g.key, 'fixed' as const])), labelMode: 'labels' as const, labelsConfirmed: true, aggregateConfirmed: groups.map((g) => g.key), scenarios: [] };
    const text = serializeWorkbook({ project, aggregates: [], settings: DEFAULT_SETTINGS, privacy: { ledger, config } }, '0.4.0');
    const bytes = Buffer.byteLength(text, 'utf8');
    expect(bytes).toBeLessThanOrEqual(MAX_PROJECT_FILE_BYTES);
    const r = parseWorkbook(text);
    expect(r.ok ? 'ok' : JSON.stringify(r.issues[0])).toBe('ok');
    if (!r.ok) return;
    expect(r.workbook.privacy!.ledger.values).toHaveLength(LEDGER_LIMITS.values);
    expect(serializeWorkbook(r.workbook, '0.4.0')).toBe(text);
  }, 180_000);
});

