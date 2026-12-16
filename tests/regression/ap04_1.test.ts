/**
 * AP04.1 (Nachtrag N8): Regressionstests der Befunde F-15 bis F-20. Reproduktion am Ausgangsstand 31a2b77:
 * out/repro_ap04_1_before_31a2b77.txt (tools/repro-ap04_1.ts); nachher: out/repro_ap04_1_after.txt.
 */
import { describe, expect, it } from 'vitest';
import { analystView, buildAnalystDoc, rawDataSheet } from '../../src/app/analystReport';
import { parseWorkbook, serializeWorkbook, type Workbook } from '../../src/app/projectFile';
import { confirmLabels, labelsConfirmedNow, makeRelease, releaseConfig, setReleaseConfig } from '../../src/app/release';
import { deleteScenario, fingerprintOf, type SavedScenario } from '../../src/app/scenarios';
import { DEFAULT_SETTINGS } from '../../src/app/settings';
import { initialWorkspace, setImported, setOpened, startImport, type Workspace } from '../../src/app/workspace';
import type { GroupMeta, Observation, Project } from '../../src/domain/types';
import { exactCell, renderDoc, tableCells, type DocBlock } from '../../src/export/doc';
import { toCsv } from '../../src/export/table';
import { dict, own } from '../../src/math/dict';
import { rat } from '../../src/math/rational';
import { roundPercent } from '../../src/privacy/filter';
import { assignCodes, ledgerDigest } from '../../src/privacy/ledger';
import { RELEASE_VALUE_MAX, type Ledger } from '../../src/privacy/types';
import { buildPrompt } from '../../src/protected/prompt';
import { defaultSelection } from '../../src/protected/report';
import { makeLocalizer, promptLocalizer } from '../../src/ui/localizer';
import { ok, release, source } from '../privacy/helpers';

const obs = (group: string, year: number, list: readonly (readonly [string, number])[]): Observation[] =>
  list.map(([id, e]) => ({ groupKey: group, employeeId: id, year, baseCents: BigInt(Math.round(e * 100)), allowanceCents: 0n }));
const ten = (prefix: string, top = 60_000): [string, number][] => Array.from({ length: 10 }, (_, i) => [`${prefix}${i + 1}`, i === 9 ? top : 40_000 + i * 1000] as [string, number]);
const proj = (o: Observation[], groups: GroupMeta[]): Project => ({ schemaVersion: 'RPBD-PROJECT-1', currency: 'EUR', idMode: 'global', groups, observations: o });
const ws0 = (p: Project): Workspace => ({ ...setImported(startImport(initialWorkspace), p, 'synthetisch.csv'), settings: { ...DEFAULT_SETTINGS, basis: 'BASE' } });
const rel = (ws: Workspace): Workspace => {
  const r = makeRelease(ws);
  if (!r.ok) throw new Error(`refused ${r.refused}`);
  return r.ws;
};
const save = (ws: Workspace): string =>
  serializeWorkbook({ project: ws.project, aggregates: ws.aggregates, settings: ws.settings, scenarios: ws.scenarios, privacy: { ledger: ws.privacy.ledger, config: ws.privacy.config } }, 'test');
const open = (text: string): Workbook => {
  const r = parseWorkbook(text);
  if (!r.ok) throw new Error(JSON.stringify(r.issues[0]));
  return r.workbook;
};
const problem = (text: string): string => {
  const r = parseWorkbook(text);
  return r.ok ? 'ok' : `${r.issues[0]!.code}:${String(r.issues[0]!.params?.field ?? '')}:${String(r.issues[0]!.params?.part ?? '')}`;
};
const twoYears = proj([...obs('A', 2024, ten('P')), ...obs('A', 2025, ten('P', 61_000))], [{ key: 'A', label: 'A' }]);

describe('F-15 – Integrität des Freigabeprotokolls', () => {
  const ws = rel(ws0(twoYears));
  const text = save(ws);
  const mutate = (f: (j: any) => void): string => {
    const j = JSON.parse(text);
    f(j);
    return JSON.stringify(j);
  };
  /** Datei mit geändertem Protokoll und NEU berechneter Prüfsumme: prüft die semantischen Regeln allein. */
  const semantic = (f: (l: any) => void): string =>
    mutate((j) => {
      f(j.privacy.ledger);
      const l = j.privacy.ledger;
      const ledger: Ledger = { ...l, codes: dict(Object.entries(l.codes)), views: dict(Object.entries(l.views)) };
      l.digest = ledgerDigest(ledger);
    });

  it('unverändert: Version 4 öffnet; Prüfsumme und Migrationsvermerk sind Teil der Datei', () => {
    const j = JSON.parse(text);
    expect(j.formatVersion).toBe(4);
    expect(j.privacy.ledger.digest).toMatch(/^[0-9a-f]{64}$/);
    expect(j.privacy.ledger.migratedFrom).toBeNull();
    expect(problem(text)).toBe('ok');
  });
  it('Privacy-Objekt fehlt oder ist unvollständig → abgewiesen (kein stilles leeres Protokoll)', () => {
    expect(problem(mutate((j) => delete j.privacy))).toBe('PROJECT_FILE_INVALID:privacy:');
    expect(problem(mutate((j) => delete j.privacy.ledger))).toBe('PROJECT_FILE_INVALID:privacy:');
    expect(problem(mutate((j) => (j.privacy = null)))).toBe('PROJECT_FILE_INVALID:privacy:');
    expect(problem(mutate((j) => delete j.privacy.ledger.nodes))).toBe('PROJECT_FILE_INVALID:privacyLedger:keys');
  });
  it('fehlende Einträge in views, nodes oder values → Prüfsumme weicht ab', () => {
    expect(problem(mutate((j) => (j.privacy.ledger.views = {})))).toMatch(/privacyLedger:(values|digest)/);
    expect(problem(mutate((j) => (j.privacy.ledger.nodes = [])))).toBe('PROJECT_FILE_INVALID:privacyLedger:nodes');
    expect(problem(mutate((j) => j.privacy.ledger.values.pop()))).toMatch(/privacyLedger:(nodes|digest)/);
    expect(problem(mutate((j) => (j.privacy.ledger.values[0].value += 1)))).toBe('PROJECT_FILE_INVALID:privacyLedger:digest');
  });
  it('semantische Prüfung auch bei neu berechneter Prüfsumme: Graph, Sicht, Knoten, Kennungen, Basis, Jahre', () => {
    expect(problem(semantic((l) => (l.views = {})))).toBe('PROJECT_FILE_INVALID:privacyLedger:values');
    expect(problem(semantic((l) => (l.nodes = [])))).toBe('PROJECT_FILE_INVALID:privacyLedger:nodes');
    expect(problem(semantic((l) => l.nodes.push({ key: l.nodes[0].key.replace(/y:\d{4}$/, 'y:2030'), fp: 'f'.repeat(64) })))).toBe('PROJECT_FILE_INVALID:privacyLedger:nodes');
    expect(problem(semantic((l) => (l.views.A = { view: 'fixed', from: 2024, to: 2025 })))).toBe('PROJECT_FILE_INVALID:privacyLedger:values');
    expect(problem(semantic((l) => (l.releases[0].id = 'R2-00000000')))).toBe('PROJECT_FILE_INVALID:privacyLedger:releases');
    expect(problem(semantic((l) => (l.releases[0].basis = 'TOTAL')))).toBe('PROJECT_FILE_INVALID:privacyLedger:releases');
    expect(problem(semantic((l) => (l.values[0].key = l.values[0].key.replace(/y:2024/, 'y:1999'))))).toBe('PROJECT_FILE_INVALID:privacyLedger:values');
    expect(problem(semantic((l) => l.values.push({ ...l.values[0] })))).toBe('PROJECT_FILE_INVALID:privacyLedger:values');
    expect(problem(semantic((l) => (l.codes = { A: 'G01', B: 'G01' })))).toBe('PROJECT_FILE_INVALID:privacyLedger:codes');
    // geschützte Kante, die über veröffentlichte Werte verbunden ist
    expect(problem(semantic((l) => l.protected.push(l.values[0].key.replace(/\|.*$/, '|R~y:2024').replace('R~y:2024', 'R~y:2024'))))).toMatch(/privacyLedger:protected/);
  });
  it('Versionen 1 und 2 bleiben lesbar; das leere Protokoll trägt den Migrationsvermerk, auch nach Speichern und Öffnen', () => {
    for (const v of [1, 2] as const) {
      const j = JSON.parse(text);
      j.formatVersion = v;
      delete j.privacy;
      if (v === 1) delete j.scenarios;
      const wb = open(JSON.stringify(j));
      expect(wb.privacy!.ledger.migratedFrom).toBe(v);
      const opened = setOpened(initialWorkspace, wb, 'alt.json');
      expect(opened.privacy.ledger.migratedFrom).toBe(v);
      expect(open(save(opened)).privacy!.ledger.migratedFrom).toBe(v);
    }
  });
  it('Version 3 (AP04) bleibt lesbar und wird gleich streng geprüft; eine Bezeichnungsbestätigung gilt nicht weiter', () => {
    const j = JSON.parse(text);
    j.formatVersion = 3;
    j.privacy.ledger.version = 1;
    delete j.privacy.ledger.migratedFrom;
    delete j.privacy.ledger.digest;
    delete j.privacy.ledger.exposed;
    j.privacy.config = { ...releaseConfig(ws), labelMode: 'labels', labelsConfirmed: true, views: {} };
    const wb = open(JSON.stringify(j));
    expect(wb.privacy!.config!.labelsConfirmed).toBeNull();
    expect(wb.privacy!.ledger.values).toEqual(ws.privacy.ledger.values);
    j.privacy.ledger.nodes = [];
    expect(problem(JSON.stringify(j))).toBe('PROJECT_FILE_INVALID:privacyLedger:nodes');
  });
});

describe('F-16 – gruppenweite Sperre bei LEGACY_EXPOSURE (P-14)', () => {
  const nine = (y: number, top: number): Observation[] => obs('A', y, [...Array.from({ length: 9 }, (_, i) => [`P${i + 1}`, 40_000] as [string, number]), ['P10', top]]);
  const p1 = proj([...nine(2024, 60_000), ...nine(2025, 60_000)], [{ key: 'A', label: 'A' }]);
  const p2 = proj([...nine(2024, 60_000), ...nine(2025, 70_000), ...nine(2026, 70_000), ...nine(2027, 72_000)], [{ key: 'A', label: 'A', definitionBreaks: [2025] }]);
  it('Reproduktionsfall: nach der Warnung wird für Gruppe A nichts Neues freigegeben – auch nicht Δ 2026–2027 oder Niveaus 2026/2027', () => {
    const first = ok(release(source(p1)));
    const second = ok(release(source(p2), { from: 2024, to: 2027 }, first.ledger));
    expect(second.report.warnings.map((w) => w.kind)).toContain('LEGACY_EXPOSURE');
    const g = second.result.groups[0]!;
    const before = new Set(first.ledger.values.map((v) => v.key));
    expect(second.ledger.values.filter((v) => !before.has(v.key))).toEqual([]);
    expect(g.deltas.find((d) => d.from === 2026 && d.to === 2027)!.value).toEqual({ s: 'withheld' });
    expect(g.levels.filter((l) => l.year >= 2026).map((l) => l.value.s)).toEqual(['withheld', 'withheld']);
    expect(second.report.groups[0]!.items.filter((i) => i.from >= 2026).every((i) => i.reason === 'LEDGER_EXPOSURE')).toBe(true);
  });
  it('auch Szenarien der betroffenen Gruppe werden nicht freigegeben', () => {
    const spec = { baselineYear: 2027, groups: [{ groupKey: 'A', rule: { kind: 'percent' as const, basisPoints: 200 } }], hires: [] };
    const s: SavedScenario = { id: 'S1', name: 'x', spec, baselineFingerprint: fingerprintOf(p2, spec) };
    const first = ok(release(source(p1)));
    const second = ok(release(source(p2, undefined, [s]), { from: 2024, to: 2027 }, first.ledger));
    const sg = second.result.scenarios[0]?.groups[0];
    expect(sg === undefined || (sg.delta.s === 'withheld' && sg.level.s === 'withheld')).toBe(true);
  });
  it('andere Gruppen bleiben unberührt', () => {
    const other = (y: number) => obs('B', y, ten('Q'));
    const q1 = proj([...p1.observations, ...other(2024), ...other(2025)], [...p1.groups, { key: 'B', label: 'B' }]);
    const q2 = proj([...p2.observations, ...other(2024), ...other(2025), ...other(2026), ...other(2027)], [...p2.groups, { key: 'B', label: 'B' }]);
    const second = ok(release(source(q2), { from: 2024, to: 2027 }, ok(release(source(q1))).ledger));
    expect(second.result.groups[1]!.levels.filter((l) => l.value.s === 'released').length).toBeGreaterThan(0);
  });
});

describe('F-16a – Sperre unabhängig vom Freigabezeitraum und über Projektstände', () => {
  const nine = (y: number, top: number): Observation[] => obs('A', y, [...Array.from({ length: 9 }, (_, i) => [`P${i + 1}`, 40_000] as [string, number]), ['P10', top]]);
  const p1 = proj([...nine(2024, 60_000), ...nine(2025, 60_000)], [{ key: 'A', label: 'A' }]);
  const p2 = proj([...nine(2024, 60_000), ...nine(2025, 70_000), ...nine(2026, 70_000), ...nine(2027, 72_000)], [{ key: 'A', label: 'A', definitionBreaks: [2025] }]);
  const newFor = (before: Ledger, after: Ledger, code = 'G01'): string[] => {
    const old = new Set(before.values.map((v) => v.key));
    return after.values.filter((v) => !old.has(v.key) && v.key.startsWith(`${code}\u001f`)).map((v) => v.key);
  };
  it('Reproduktionsfall: nach LEGACY_EXPOSURE (2024–2027) auch für 2026–2027 nichts Neues; Vermerk im Protokoll', () => {
    const r1 = ok(release(source(p1)));
    const r2 = ok(release(source(p2), { from: 2024, to: 2027 }, r1.ledger));
    expect(r2.ledger.exposed).toEqual(['G01']);
    const r3 = ok(release(source(p2), { from: 2026, to: 2027 }, r2.ledger));
    expect(r3.report.warnings.map((w) => w.kind)).toContain('LEGACY_EXPOSURE');
    expect(newFor(r2.ledger, r3.ledger)).toEqual([]);
    const g = r3.result.groups[0]!;
    expect(g.deltas[0]).toMatchObject({ from: 2026, to: 2027, value: { s: 'withheld' } });
    expect(g.levels.map((l) => l.value.s)).toEqual(['withheld', 'withheld']);
    expect(r3.report.groups[0]!.items.every((i) => i.reason === 'LEDGER_EXPOSURE')).toBe(true);
  });
  it('erstmalige Freigabe nur für 2026–2027: die Altlast aus 2024/2025 wird trotzdem erkannt', () => {
    const r1 = ok(release(source(p1)));
    const r = ok(release(source(p2), { from: 2026, to: 2027 }, r1.ledger));
    expect(r.report.warnings.map((w) => w.kind)).toContain('LEGACY_EXPOSURE');
    expect(newFor(r1.ledger, r.ledger)).toEqual([]);
    expect(r.ledger.exposed).toEqual(['G01']);
  });
  it('über gespeicherte Projektstände: Vermerk übersteht Speichern und Öffnen und bleibt, auch wenn der Grund später entfällt', () => {
    let ws = rel(ws0(p1));
    ws = rel(setReleaseConfig(setImported(ws, p2, 'x.csv'), { from: 2024, to: 2027 }));
    const wb = open(save(ws));
    expect(wb.privacy!.ledger.exposed).toEqual(['G01']);
    // Strukturbruch entfernt: Δ 2024–2025 wäre nicht mehr primär geschützt – die Sperre bleibt trotzdem
    const p3 = proj([...p2.observations], [{ key: 'A', label: 'A' }]);
    const reopened = setImported(setOpened(initialWorkspace, wb, 'x.json'), p3, 'y.csv');
    for (const period of [{ from: 2026, to: 2027 }, { from: 2024, to: 2027 }, { from: 2027, to: 2027 }]) {
      const r = makeRelease(setReleaseConfig(reopened, period));
      expect(r.ok).toBe(true);
      if (!r.ok) continue;
      expect(newFor(reopened.privacy.ledger, r.ws.privacy.ledger), `${period.from}–${period.to}`).toEqual([]);
      expect(r.ws.privacy.current!.report.warnings.map((w) => w.kind)).toContain('LEGACY_EXPOSURE');
    }
  });
  it('Protokoll Version 2 (AP04.1) bleibt lesbar; ein unbekannter Code im Vermerk wird abgewiesen', () => {
    const ws = rel(setReleaseConfig(setImported(rel(ws0(p1)), p2, 'x.csv'), { from: 2024, to: 2027 }));
    const text = save(ws);
    const j = JSON.parse(text);
    expect(problem(JSON.stringify({ ...j, privacy: { ...j.privacy, ledger: { ...j.privacy.ledger, exposed: ['G07'] } } }))).toMatch(/privacyLedger:(exposed|digest)/);
    const v2 = JSON.parse(text);
    v2.privacy.ledger.version = 2;
    delete v2.privacy.ledger.exposed;
    const l = v2.privacy.ledger;
    v2.privacy.ledger.digest = ledgerDigest({ ...l, codes: dict(Object.entries(l.codes)), views: dict(Object.entries(l.views)), exposed: [] }, 2);
    const wb = open(JSON.stringify(v2));
    expect(wb.privacy!.ledger.exposed).toEqual([]);
    // ohne Vermerk wird die Altlast aus den Daten erneut erkannt – auch für einen verkürzten Zeitraum
    const r = makeRelease(setReleaseConfig(setOpened(initialWorkspace, wb, 'x.json'), { from: 2026, to: 2027 }));
    expect(r.ok && r.ws.privacy.ledger.exposed).toEqual(['G01']);
  });
  it('andere Gruppen sind von der Sperre nicht betroffen', () => {
    const other = (y: number) => obs('B', y, ten('Q'));
    const q1 = proj([...p1.observations, ...other(2024), ...other(2025)], [...p1.groups, { key: 'B', label: 'B' }]);
    const q2 = proj([...p2.observations, ...other(2024), ...other(2025), ...other(2026), ...other(2027)], [...p2.groups, { key: 'B', label: 'B' }]);
    const r2 = ok(release(source(q2), { from: 2024, to: 2027 }, ok(release(source(q1))).ledger));
    const r3 = ok(release(source(q2), { from: 2026, to: 2027 }, r2.ledger));
    expect(r3.ledger.exposed).toEqual(['G01']);
    expect(r3.result.groups[1]!.levels.map((l) => l.value.s)).toEqual(['released', 'released']);
    expect(r3.result.groups[1]!.deltas[0]!.value.s).toBe('released');
  });
});

describe('F-17 – Projektänderungen und Freigabehistorie', () => {
  const p = proj([...obs('A', 2025, ten('P')), ...obs('A', 2026, ten('P', 61_000))], [{ key: 'A', label: 'A' }]);
  const spec = { baselineYear: 2026, groups: [{ groupKey: 'A', rule: { kind: 'percent' as const, basisPoints: 300 } }], hires: [] };
  const s: SavedScenario = { id: 'S1', name: 'Szenario', spec, baselineFingerprint: fingerprintOf(p, spec) };
  it('freigegebenes Szenario gelöscht: Speichern und Öffnen funktionieren; Konfiguration bereinigt, Protokoll behält die Werte', () => {
    let ws = rel({ ...ws0(p), scenarios: [s] });
    ws = setReleaseConfig(ws, {});
    const values = ws.privacy.ledger.values.length;
    ws = deleteScenario(ws, 'S1');
    const wb = open(save(ws));
    expect(wb.privacy!.config!.scenarios).toEqual([]);
    expect(wb.privacy!.ledger.values).toHaveLength(values);
    expect(wb.privacy!.ledger.values.some((v) => v.key.includes('|s:S1:'))).toBe(true);
  });
  it('Daten durch andere Gruppen ersetzt: Datei öffnet; historische Gruppe behält ihren Code, neue Gruppe erhält einen neuen', () => {
    let ws = setReleaseConfig(rel(ws0(p)), {});
    ws = setImported(ws, proj([...obs('B', 2025, ten('Q')), ...obs('B', 2026, ten('Q', 61_000))], [{ key: 'B', label: 'B' }]), 'andere.csv');
    const wb = open(save(ws));
    expect(own(wb.privacy!.ledger.codes, 'A')).toBe('G01');
    // neue Gruppen werden nicht stillschweigend in eine gespeicherte Auswahl übernommen
    expect(wb.privacy!.config!.groups).toEqual([]);
    const again = rel(setReleaseConfig(setOpened(initialWorkspace, wb, 'x.json'), { groups: ['B'] }));
    expect(again.privacy.current!.result.groups.map((g) => g.code)).toEqual(['G02']);
    expect(open(save(again)).privacy!.ledger.releases).toHaveLength(2);
  });
  it('Gruppe gelöscht und mit gleichem Schlüssel wieder angelegt: gleicher Code, Protokoll prüft gegen die frühere Freigabe', () => {
    let ws = rel(ws0(p));
    ws = setImported(ws, proj(obs('B', 2026, ten('Q')), [{ key: 'B', label: 'B' }]), 'ohne-a.csv');
    ws = setImported(ws, proj([...obs('A', 2025, ten('P')), ...obs('A', 2026, ten('P', 65_000))], [{ key: 'A', label: 'A' }]), 'mit-a.csv');
    const r = makeRelease(setReleaseConfig(ws, { groups: ['A'] }));
    expect(r.ok && r.ws.privacy.current!.result.groups[0]!.code).toBe('G01');
    expect(r.ok && r.ws.privacy.current!.report.warnings.map((w) => w.kind)).toContain('LEDGER_CHANGED');
  });
});

describe('F-18 – Gruppenschlüssel wie constructor, toString, __proto__', () => {
  const keys = ['constructor', 'toString', '__proto__', 'hasOwnProperty', 'valueOf'];
  const p = proj(keys.flatMap((k, i) => [...obs(k, 2025, ten(`P${i}x`)), ...obs(k, 2026, ten(`P${i}x`, 61_000))]), keys.map((k) => ({ key: k, label: `Gruppe ${k}` })));
  it('Codes, Sichten, Freigabe, Bezeichnungen und Projektdatei behandeln die Schlüssel als Daten', () => {
    const codes = assignCodes(dict(), keys);
    expect(keys.map((k) => own(codes, k))).toEqual(['G01', 'G02', 'G03', 'G04', 'G05']);
    expect(own(dict<string>(), 'constructor')).toBeUndefined();
    let ws = setReleaseConfig(ws0(p), { views: dict([['__proto__', 'fixed']]) });
    ws = rel(confirmLabels(setReleaseConfig(ws, { labelMode: 'labels' })));
    const res = ws.privacy.current!.result;
    expect(res.groups.map((g) => g.code)).toEqual(['G01', 'G02', 'G03', 'G04', 'G05']);
    expect(res.groups.map((g) => g.label)).toEqual(keys.map((k) => `Gruppe ${k}`));
    expect(res.groups[2]!.view).toBe('fixed');
    const wb = open(save(ws));
    expect(keys.map((k) => own(wb.privacy!.ledger.codes, k))).toEqual(['G01', 'G02', 'G03', 'G04', 'G05']);
    expect(own(wb.privacy!.ledger.views, '__proto__')?.view).toBe('fixed');
    expect(own(wb.privacy!.config!.views, '__proto__')).toBe('fixed');
    expect(Object.getPrototypeOf({})).toBe(Object.prototype);
    const again = makeRelease(setOpened(initialWorkspace, wb, 'x.json'));
    expect(again.ok && again.ws.privacy.current!.report.unchanged).toBe(true);
  });
});

describe('F-19 – numerische Grenzwerte', () => {
  const nineCents = (top: number): [string, number][] => [...Array.from({ length: 9 }, (_, i) => [`P${i + 1}`, 0.01] as [string, number]), ['P10', top]];
  it('9 × 0,01 € und 1 × 1.000.000 €: RPBD 9.999.999.900 % wird freigegeben, gespeichert und wieder geöffnet', () => {
    const ws = rel(ws0(proj([...obs('A', 2025, nineCents(1_000_000)), ...obs('A', 2026, nineCents(1_000_000))], [{ key: 'A', label: 'A' }])));
    expect(ws.privacy.current!.result.groups[0]!.levels.map((l) => l.value)).toEqual([{ s: 'released', v: 9_999_999_900 }, { s: 'released', v: 9_999_999_900 }]);
    const wb = open(save(ws));
    expect(wb.privacy!.ledger.values.map((v) => v.value)).toContain(9_999_999_900);
  });
  it('nicht exakt darstellbare Werte werden nicht gerundet oder begrenzt, sondern mit VALUE_RANGE zurückgehalten', () => {
    expect(roundPercent(rat(BigInt(RELEASE_VALUE_MAX), 100n))).toBe(RELEASE_VALUE_MAX);
    expect(roundPercent(rat(BigInt(RELEASE_VALUE_MAX) + 1n, 100n))).toBeNull();
    const ws = rel(ws0(proj(obs('A', 2026, nineCents(999_999_999_999.99)), [{ key: 'A', label: 'A' }])));
    expect(ws.privacy.current!.result.groups[0]!.levels[0]!.value).toEqual({ s: 'withheld' });
    expect(ws.privacy.current!.report.groups[0]!.items.map((i) => i.reason)).toEqual(['VALUE_RANGE']);
    // konservativ: der zurückgehaltene Wert wird wie jeder unterdrückte Wert geschützt (nie ableitbar)
    expect(open(save(ws)).privacy!.ledger.protected).toEqual(['G01\u001fdyn|R~y:2026']);
  });
  it('vertrauliche Exporte: Beträge und Kennzahlen exakt; nicht exakt darstellbare Zahlen als exakter Text', () => {
    expect(exactCell('12.50')).toBe(12.5);
    expect(exactCell('-0.00')).toBe(0);
    expect(exactCell('999999999999.99')).toBe(999_999_999_999.99);
    expect(exactCell('3333333333333266.67')).toBe('3333333333333266.67');
    // Median 3 Cent, Spannweite 999.999.999.999,98 € → RPBD = 3.333.333.333.333.266,67 % (nicht als Gleitkommazahl darstellbar)
    const list: [string, number][] = [...Array.from({ length: 4 }, (_, i) => [`P${i}`, 0.01] as [string, number]), ...Array.from({ length: 5 }, (_, i) => [`Q${i}`, 0.03] as [string, number]), ['T', 999_999_999_999.99]];
    const ws = ws0(proj(obs('A', 2026, list), [{ key: 'A', label: 'A' }]));
    expect(rawDataSheet(ws, 'V', ['g', 'id', 'y', 'b', 'a'], 'R').rows.at(-1)![3]).toBe(999_999_999_999.99);
    const de = makeLocalizer('de');
    const doc = buildAnalystDoc(ws, analystView(ws)!);
    const table = doc.blocks.find((b): b is Extract<DocBlock, { t: 'table' }> => b.t === 'table')!;
    expect(toCsv(tableCells(table, de).rows)).toContain('3333333333333266.67');
    expect(JSON.stringify(renderDoc(doc, de))).toContain('3.333.333.333.333.266,67');
  });
});

describe('F-20 – Bestätigung gebunden an die freigegebenen Bezeichnungen', () => {
  const p = proj([...obs('A', 2025, ten('P')), ...obs('A', 2026, ten('P', 61_000))], [{ key: 'A', label: 'Team Nord' }]);
  it('Umbenennung oder neue Gruppe → Bestätigung ungültig, Freigabe abgelehnt; erneute Bestätigung → Freigabe', () => {
    let ws = rel(confirmLabels(setReleaseConfig(ws0(p), { labelMode: 'labels' })));
    expect(ws.privacy.current!.result.groups[0]!.label).toBe('Team Nord');
    ws = setImported(ws, { ...p, groups: [{ key: 'A', label: 'Team Nord – Frau M.' }] }, 'umbenannt.csv');
    expect(labelsConfirmedNow(ws)).toBe(false);
    expect(makeRelease(ws)).toMatchObject({ ok: false, refused: 'LABELS_UNCONFIRMED' });
    ws = rel(confirmLabels(ws));
    expect(ws.privacy.current!.result.groups[0]!.label).toBe('Team Nord – Frau M.');
    const added = setReleaseConfig(setImported(ws, proj([...p.observations, ...obs('B', 2026, ten('Q'))], [...p.groups, { key: 'B', label: 'Team Süd' }]), 'neu.csv'), { groups: ['A', 'B'] });
    expect(labelsConfirmedNow(added)).toBe(false);
    expect(makeRelease(added)).toMatchObject({ ok: false, refused: 'LABELS_UNCONFIRMED' });
  });
  it('Bestätigung übersteht Speichern und Öffnen nur für dieselben Bezeichnungen; der Prompt bleibt bei Codes', () => {
    const ws = rel(confirmLabels(setReleaseConfig(ws0(p), { labelMode: 'labels' })));
    const opened = setOpened(initialWorkspace, open(save(ws)), 'x.json');
    expect(labelsConfirmedNow(opened)).toBe(true);
    const r = ws.privacy.current!.result;
    const prompt = buildPrompt(r, { selection: defaultSelection(r), answerLang: 'de', includeSeries: true }, promptLocalizer('de'));
    expect(prompt).not.toContain('Team Nord');
    expect(prompt).toContain('G01');
  });
});
