/**
 * AP03 – Szenarien im Arbeitsbereich und in der Projektdatei (Nachtrag N5):
 * S04 auf Arbeitsbereichsebene, explizites Speichern/Verwerfen, Baseline-Bindung bei Änderung der Ist-Daten,
 * Projektdatei Version 2 (Version 1 lesbar), strenge Prüfung, Roundtrip an allen Grenzen.
 */
import { describe, expect, it } from 'vitest';
import { demoProject } from '../../src/app/demo';
import { addObservation, confirmDraft, newDraft, removeObservation } from '../../src/app/editor';
import { parseWorkbook, serializeWorkbook } from '../../src/app/projectFile';
import {
  deleteScenario,
  discardScenarioDraft,
  editScenario,
  fingerprintOf,
  newScenarioDraft,
  parseEuroText,
  parsePercentText,
  rebaseScenario,
  saveScenarioDraft,
  scenarioResult,
  scenarioStatus,
  updateScenarioDraft,
  type SavedScenario
} from '../../src/app/scenarios';
import { DEFAULT_SETTINGS, toOptions } from '../../src/app/settings';
import { clearAll, initialWorkspace, loadDemo, setAggregates, setConfirmed, setOpened, startAggregate, type Workspace } from '../../src/app/workspace';
import { MAX_PROJECT_FILE_BYTES, PROJECT_LIMITS } from '../../src/domain/limits';
import { PROJECT_SCHEMA, type GroupMeta, type Observation, type Project } from '../../src/domain/types';
import type { ScenarioSpec } from '../../src/simulate/types';

const ser = (x: unknown): string => JSON.stringify(x, (_k, v) => (typeof v === 'bigint' ? `${v}n` : v));
const demo = (): Workspace => loadDemo(initialWorkspace, 'de');
const SPEC: ScenarioSpec = {
  baselineYear: 2026,
  groups: [
    { groupKey: 'DEMO-SVC', rule: { kind: 'percent', basisPoints: 300 } },
    { groupKey: 'DEMO-LOG', rule: { kind: 'absolute', cents: 150_000n } }
  ],
  hires: [{ id: 'H1', groupKey: 'DEMO-SVC', baseCents: 4_100_000n, allowanceCents: null }]
};
const draftWith = (ws: Workspace, spec: ScenarioSpec = SPEC, name = 'Tarifrunde 2026'): Workspace => updateScenarioDraft(newScenarioDraft(ws, name), { spec });
const saved = (ws: Workspace): { ws: Workspace; id: string } => {
  const r = saveScenarioDraft(ws);
  if (!r.ok) throw new Error(ser(r.issues));
  return { ws: r.ws, id: r.id };
};
/** Ändert eine Ist-Beobachtung über den regulären Bearbeitungsweg (Entwurf → Bestätigen). */
function editActual(ws: Workspace, pick: (o: Observation) => boolean, change: 'remove' | 'add'): Workspace {
  const p = ws.project!;
  const index = p.observations.findIndex(pick);
  let d = newDraft(p);
  d = change === 'remove' ? removeObservation(d, index) : addObservation(d, { groupKey: 'DEMO-SVC', employeeId: 'NEU-1', year: 2026, baseCents: 4_000_000n, allowanceCents: 0n });
  const r = confirmDraft(d);
  if (!r.ok) throw new Error('confirm failed');
  return setConfirmed(ws, r.project);
}

/** Datei einer älteren Formatversion aus einer aktuellen: entfernt die später hinzugekommenen Felder. */
function asVersion(text: string, v: 1 | 2): string {
  const j = JSON.parse(text);
  j.formatVersion = v;
  delete j.privacy;
  if (v === 1) delete j.scenarios;
  return JSON.stringify(j, null, 1) + '\n';
}

describe('S04 – Szenario verwerfen: Baseline, Historie und Quelldaten unverändert (Arbeitsbereich)', () => {
  it('Entwurf anlegen, ändern, verwerfen → Projekt (Objekt), Quelle, Revision, gespeicherte Szenarien identisch', () => {
    const ws0 = demo();
    const before = ser(ws0.project);
    const ws1 = draftWith(ws0);
    expect(ws1.scenarioDraft).not.toBeNull();
    const ws2 = discardScenarioDraft(ws1);
    expect(ws2.scenarioDraft).toBeNull();
    expect(ws2.project).toBe(ws0.project);
    expect(ws2.source).toBe(ws0.source);
    expect(ws2.revision).toBe(ws0.revision);
    expect(ws2.scenarios).toEqual([]);
    expect(ser(ws2.project)).toBe(before);
  });
  it('Speichern verändert die Ist-Daten nicht; Szenariobeobachtungen erscheinen nie in der Ist-Zeitreihe', () => {
    const ws0 = demo();
    const { ws } = saved(draftWith(ws0));
    expect(ws.project).toBe(ws0.project);
    expect(ws.revision).toBe(ws0.revision);
    expect(ws.project!.observations.some((o) => o.employeeId.startsWith('hyp:'))).toBe(false);
    expect(ws.project!.observations.length).toBe(ws0.project!.observations.length);
  });
  it('Verwerfen einer Bearbeitung lässt das gespeicherte Szenario unverändert', () => {
    const { ws, id } = saved(draftWith(demo()));
    const s0 = ws.scenarios[0]!;
    const edited = updateScenarioDraft(editScenario(ws, id), { name: 'geändert', spec: { ...SPEC, hires: [] } });
    expect(edited.scenarioDraft!.editingId).toBe(id);
    const back = discardScenarioDraft(edited);
    expect(back.scenarios[0]).toBe(s0);
  });
});

describe('Explizites Speichern', () => {
  it('neue Kennungen S1, S2; Bearbeiten ersetzt; Löschen; Name und Grenzen geprüft', () => {
    let { ws } = saved(draftWith(demo(), SPEC, 'A'));
    ({ ws } = saved(draftWith(ws, SPEC, 'B')));
    expect(ws.scenarios.map((s) => s.id)).toEqual(['S1', 'S2']);
    const e = saveScenarioDraft(updateScenarioDraft(editScenario(ws, 'S1'), { name: 'A2' }));
    expect(e.ok && e.ws.scenarios.map((s) => `${s.id}:${s.name}`)).toEqual(['S1:A2', 'S2:B']);
    expect(deleteScenario(ws, 'S1').scenarios.map((s) => s.id)).toEqual(['S2']);
    const noName = saveScenarioDraft(draftWith(ws, SPEC, '   '));
    expect(!noName.ok && noName.issues.map((i) => i.code)).toEqual(['SCENARIO_NAME_INVALID']);
    const empty = saveScenarioDraft(newScenarioDraft(ws, 'leer'));
    expect(!empty.ok && empty.issues.map((i) => i.code)).toEqual(['SCENARIO_GROUPS_EMPTY']);
    let full = ws;
    for (let i = full.scenarios.length; i < PROJECT_LIMITS.scenarios; i++) full = saved(draftWith(full, SPEC, `X${i}`)).ws;
    expect(full.scenarios.length).toBe(PROJECT_LIMITS.scenarios);
    const over = saveScenarioDraft(draftWith(full, SPEC, 'zu viel'));
    expect(!over.ok && over.issues.map((i) => i.code)).toEqual(['SCENARIO_LIMIT_EXCEEDED']);
    // Bearbeiten bleibt an der Grenze möglich
    expect(saveScenarioDraft(updateScenarioDraft(editScenario(full, 'S1'), { name: 'ok' })).ok).toBe(true);
  });
  it('Aggregatmodus: kein Szenarioentwurf (keine Individualsimulation aus Aggregatdaten)', () => {
    const ws = setAggregates(startAggregate(initialWorkspace), [{ groupKey: 'A', year: 2025, basis: 'TOTAL', n: 12, minCents: 4_000_000n, median2Cents: 10_000_000n, maxCents: 6_500_000n }]);
    expect(newScenarioDraft(ws, 'x')).toBe(ws);
  });
});

describe('Baseline-Bindung bei Änderung der Ist-Daten (Abnahme AP02.1 §3.4)', () => {
  it('Änderung im Baseline-Jahr einer Szenariogruppe → „baselineChanged“, keine Ergebnisse, kein Bearbeiten ohne erneutes Beziehen', () => {
    const { ws, id } = saved(draftWith(demo()));
    expect(scenarioStatus(ws.project, ws.scenarios[0]!)).toBe('current');
    expect(scenarioResult(ws.project, ws.scenarios[0]!, toOptions(ws.settings))).not.toBeNull();
    const changed = editActual(ws, (o) => o.groupKey === 'DEMO-SVC' && o.year === 2026, 'remove');
    const s = changed.scenarios[0]!;
    expect(s).toBe(ws.scenarios[0]); // gespeichertes Szenario selbst unverändert
    expect(scenarioStatus(changed.project, s)).toBe('baselineChanged');
    expect(scenarioResult(changed.project, s, toOptions(changed.settings))).toBeNull();
    expect(editScenario(changed, id)).toBe(changed);
    // ausdrücklich neu beziehen → Entwurf mit neuer Prüfsumme; erst Speichern ersetzt
    const rebased = rebaseScenario(changed, id);
    expect(rebased.scenarioDraft!.baselineFingerprint).toBe(fingerprintOf(changed.project!, SPEC));
    expect(rebased.scenarioDraft!.baselineFingerprint).not.toBe(s.baselineFingerprint);
    expect(rebased.scenarios[0]).toBe(s);
    const r = saveScenarioDraft(rebased);
    expect(r.ok && scenarioStatus(r.ws.project, r.ws.scenarios[0]!)).toBe('current');
    expect(r.ok && r.ws.scenarios.map((x) => x.id)).toEqual([id]);
  });
  it('Änderung in einem anderen Jahr oder einer anderen Gruppe → Szenario bleibt aktuell', () => {
    const { ws } = saved(draftWith(demo()));
    const other = editActual(ws, (o) => o.groupKey === 'DEMO-SVC' && o.year === 2024, 'remove');
    expect(scenarioStatus(other.project, other.scenarios[0]!)).toBe('current');
    const otherGroup = editActual(ws, (o) => o.groupKey === 'DEMO-LAB' && o.year === 2026, 'remove');
    expect(scenarioStatus(otherGroup.project, otherGroup.scenarios[0]!)).toBe('current');
  });
  it('Hinzugekommene Ist-Beobachtung im Baseline-Jahr → veraltet', () => {
    const { ws } = saved(draftWith(demo()));
    const added = editActual(ws, () => true, 'add');
    expect(scenarioStatus(added.project, added.scenarios[0]!)).toBe('baselineChanged');
  });
  it('Offener Entwurf wird bei Datenänderung ebenfalls gesperrt, bis er neu bezogen wird', () => {
    const ws = draftWith(demo());
    const changed = editActual(ws, (o) => o.groupKey === 'DEMO-LOG' && o.year === 2026, 'remove');
    expect(scenarioStatus(changed.project, changed.scenarioDraft!)).toBe('baselineChanged');
    expect(updateScenarioDraft(changed, { name: 'x' })).toBe(changed);
    const blocked = saveScenarioDraft(changed);
    expect(!blocked.ok && blocked.issues.map((i) => i.code)).toEqual(['SCENARIO_BASELINE_CHANGED']);
    const rebased = rebaseScenario(changed, null);
    expect(scenarioStatus(rebased.project, rebased.scenarioDraft!)).toBe('current');
  });
  it('Neue Daten (Demo neu laden) verwerfen Szenarien und Entwurf; „Alles löschen“ ebenso', () => {
    const { ws } = saved(draftWith(demo()));
    const reloaded = loadDemo(draftWith(ws), 'de');
    expect(reloaded.scenarios).toEqual([]);
    expect(reloaded.scenarioDraft).toBeNull();
    const cleared = clearAll(draftWith(ws));
    expect(cleared.scenarios).toEqual([]);
    expect(cleared.scenarioDraft).toBeNull();
    expect(cleared.project).toBeNull();
  });
});

describe('Projektdatei Version 2 mit Szenarien', () => {
  const first = saved(draftWith(demo(), SPEC, 'Tarifrunde „A“ – 3 %')).ws;
  const ws = saved(draftWith(first, { ...SPEC, groups: [{ groupKey: 'DEMO-LAB', rule: { kind: 'none' } }], hires: [] }, 'Nur Laborgruppe')).ws;
  const text = serializeWorkbook({ project: ws.project, aggregates: [], settings: DEFAULT_SETTINGS, scenarios: ws.scenarios }, '0.3.0');

  it('Roundtrip byteweise gleich; Szenarien vollständig, hypothetisch gekennzeichnet, nach dem Öffnen aktuell', () => {
    const r = parseWorkbook(text);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(ser(r.workbook.scenarios)).toBe(ser(ws.scenarios));
    expect(serializeWorkbook(r.workbook, '0.3.0')).toBe(text);
    const j = JSON.parse(text);
    expect(j.formatVersion).toBe(4);
    expect(j.scenarios.every((s: { hypothetical: boolean }) => s.hypothetical === true)).toBe(true);
    const opened = setOpened(initialWorkspace, r.workbook, 'x.json');
    for (const s of opened.scenarios) expect(scenarioStatus(opened.project, s)).toBe('current');
    expect(ser(scenarioResult(opened.project, opened.scenarios[0]!, toOptions(opened.settings)))).toBe(ser(scenarioResult(ws.project, ws.scenarios[0]!, toOptions(ws.settings))));
  });

  it('Version 1 (AP02-Format) bleibt lesbar – ohne Szenarien; Version 1 mit Szenarien wird abgewiesen', () => {
    const v1 = asVersion(serializeWorkbook({ project: ws.project, aggregates: [], settings: DEFAULT_SETTINGS }, '0.2.1'), 1);
    const r = parseWorkbook(v1);
    expect(r.ok && r.workbook.scenarios).toEqual([]);
    const bad = parseWorkbook(text.replace('"formatVersion": 4', '"formatVersion": 1'));
    expect(!bad.ok && bad.issues[0]!.code).toBe('PROJECT_FILE_INVALID');
  });

  it('strenge Prüfung der Szenarien: jede Abweichung wird kontrolliert abgewiesen', () => {
    const mutate = (f: (j: any) => void): string => {
      const j = JSON.parse(text);
      f(j);
      return JSON.stringify(j);
    };
    const field = (t: string): string => {
      const r = parseWorkbook(t);
      return r.ok ? 'ok' : `${r.issues[0]!.code}:${String(r.issues[0]!.params?.field ?? '')}`;
    };
    expect(field(mutate((j) => (j.scenarios[1].id = 'S1')))).toBe('PROJECT_FILE_INVALID:scenarioId');
    expect(field(mutate((j) => (j.scenarios[0].id = 'X1')))).toBe('PROJECT_FILE_INVALID:scenarioId');
    expect(field(mutate((j) => (j.scenarios[0].hypothetical = false)))).toBe('PROJECT_FILE_INVALID:scenario');
    expect(field(mutate((j) => (j.scenarios[0].baselineFingerprint = 'abc')))).toBe('PROJECT_FILE_INVALID:scenario');
    expect(field(mutate((j) => (j.scenarios[0].extra = 1)))).toBe('PROJECT_FILE_INVALID:scenario');
    expect(field(mutate((j) => (j.scenarios[0].name = '')))).toBe('PROJECT_FILE_INVALID:scenarioName');
    expect(field(mutate((j) => (j.scenarios[0].name = { toString: 0 })))).toBe('PROJECT_FILE_INVALID:scenarioName');
    expect(field(mutate((j) => (j.scenarios[0].groups[0].rule.basisPoints = -300)))).toBe('SCENARIO_RULE_INVALID:');
    expect(field(mutate((j) => (j.scenarios[0].groups[0].rule.basisPoints = '300')))).toBe('PROJECT_FILE_INVALID:scenarioGroup');
    expect(field(mutate((j) => (j.scenarios[0].groups[0].rule.extra = 1)))).toBe('PROJECT_FILE_INVALID:scenarioGroup');
    expect(field(mutate((j) => (j.scenarios[0].groups[1].rule.cents = '-5')))).toBe('PROJECT_FILE_INVALID:scenarioGroup');
    expect(field(mutate((j) => j.scenarios[0].groups.push(j.scenarios[0].groups[0])))).toBe('SCENARIO_GROUP_DUPLICATE:');
    expect(field(mutate((j) => (j.scenarios[0].hires[0].allowanceCents = 'x')))).toBe('PROJECT_FILE_INVALID:scenarioHire');
    expect(field(mutate((j) => (j.scenarios[0].hires[0].groupKey = 'DEMO-LAB')))).toBe('SCENARIO_HIRE_GROUP_NOT_SELECTED:');
    expect(field(mutate((j) => (j.scenarios[0].hires[0].baseCents = '0')))).toBe('SCENARIO_HIRE_INVALID:base');
    expect(field(mutate((j) => (j.scenarios = Array.from({ length: 21 }, (_, i) => ({ ...j.scenarios[0], id: `S${i + 1}` })))))).toBe('SCENARIO_LIMIT_EXCEEDED:scenarios');
    expect(field(mutate((j) => (j.scenarios = {})))).toBe('PROJECT_FILE_INVALID:scenarios');
    expect(field(text.replace('"hypothetical": true', '"hypothetical": true, "hypothetical": true'))).toBe('PROJECT_FILE_INVALID:duplicateKey');
    // Aggregatdatei mit Szenarien
    expect(
      field(
        mutate((j) => {
          j.project = null;
          j.aggregates = [{ groupKey: 'A', year: 2025, basis: 'TOTAL', n: 12, minCents: '4000000', median2Cents: '10000000', maxCents: '6500000' }];
        })
      )
    ).toBe('SCENARIO_AGGREGATE_MODE:');
  });

  it('Szenario mit veralteter Baseline (auch unbekannte Gruppe, fehlendes Jahr) lässt sich speichern und wieder öffnen – markiert', () => {
    const j = JSON.parse(text);
    j.scenarios[0].baselineFingerprint = '0'.repeat(64);
    j.scenarios[1].groups[0].groupKey = 'GONE';
    const stale = parseWorkbook(JSON.stringify(j));
    expect(stale.ok).toBe(true);
    if (!stale.ok) return;
    const opened = setOpened(initialWorkspace, stale.workbook, 'x.json');
    expect(opened.scenarios.map((s) => scenarioStatus(opened.project, s))).toEqual(['baselineChanged', 'baselineChanged']);
    const again = parseWorkbook(serializeWorkbook(stale.workbook, '0.3.0'));
    expect(again.ok).toBe(true);
    // Neu beziehen entfernt die nicht mehr vorhandene Gruppe sichtbar aus dem Entwurf
    const rb = rebaseScenario(opened, 'S2');
    expect(rb.scenarioDraft!.spec.groups).toEqual([]);
  });
});

describe('Projektgrenzen inkl. Szenarien (F-07-Grundsatz, N5)', () => {
  it('ungünstigster Zustand an ALLEN Grenzen einschließlich 20 Szenarien × 1.000 Gruppen × 200 Neueinstellungen passt unter die Dateigrenze und öffnet vollständig', () => {
    const L = PROJECT_LIMITS;
    const fill = (n: number, tag: string, ch: string) => (ch.repeat(n) + tag).slice(-n);
    const groups: GroupMeta[] = Array.from({ length: L.groups }, (_, g) => ({
      key: fill(L.groupKeyChars, String(g), '€'),
      label: fill(L.groupKeyChars, String(g), '"'),
      description: fill(L.groupTextChars, String(g), '€'),
      assignmentBasis: fill(L.groupTextChars, String(g), '€'),
      definitionBreaks: Array.from({ length: L.definitionBreaks }, (_, i) => 2000 + i)
    }));
    const observations: Observation[] = Array.from({ length: L.observations }, (_, i) => ({
      groupKey: groups[i % L.groups]!.key,
      employeeId: fill(L.idChars, String(i), '€'),
      year: 2000 + (i % 101),
      baseCents: 10n ** 14n,
      allowanceCents: 10n ** 14n
    }));
    const project: Project = { schemaVersion: PROJECT_SCHEMA, currency: 'EUR', idMode: 'global', groups, observations };
    const spec: ScenarioSpec = {
      baselineYear: 2100,
      groups: groups.map((g, i) => ({ groupKey: g.key, rule: i % 2 === 0 ? { kind: 'absolute', cents: 100_000_000n } : { kind: 'percent', basisPoints: 10_000 } })),
      hires: Array.from({ length: L.hiresPerScenario }, (_, i) => ({ id: `H${i + 1}`, groupKey: groups[i]!.key, baseCents: 10n ** 14n, allowanceCents: 10n ** 14n }))
    };
    const scenarios: SavedScenario[] = Array.from({ length: L.scenarios }, (_, i) => ({ id: `S${i + 1}`, name: fill(L.scenarioNameChars, String(i), '€'), spec, baselineFingerprint: 'f'.repeat(64) }));
    const aggregates = Array.from({ length: L.aggregateRows }, (_, i) => ({
      groupKey: fill(L.groupKeyChars, String(i % L.aggregateGroups), '€'),
      year: 2000 + Math.floor(i / L.aggregateGroups),
      basis: 'TOTAL' as const,
      n: L.aggregateN,
      minCents: 10n ** 14n,
      median2Cents: 2n * 10n ** 14n,
      maxCents: 10n ** 14n
    }));
    const text = serializeWorkbook({ project, aggregates, settings: DEFAULT_SETTINGS, scenarios }, '0.3.0');
    const bytes = Buffer.byteLength(text, 'utf8');
    expect(bytes).toBeLessThanOrEqual(MAX_PROJECT_FILE_BYTES);
    // AP04 (N7): Grenze enthält das Freigabeprotokoll an seinen Grenzen; AP04.1 (N8): Codes und Sichten auch historischer
    // Gruppen (höchstens 9.999). Prüfung in tests/regression/ap04_projectfile.test.ts
    expect(MAX_PROJECT_FILE_BYTES).toBe(142 * 1_048_576);
    const r = parseWorkbook(text);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.workbook.scenarios.length).toBe(L.scenarios);
    expect(r.workbook.scenarios[19]!.spec.groups.length).toBe(L.groups);
    expect(r.workbook.scenarios[19]!.spec.hires.length).toBe(L.hiresPerScenario);
    expect(serializeWorkbook(r.workbook, '0.3.0')).toBe(text);
  }, 180_000);
});

describe('Eingaben der Simulationsoberfläche (Text → exakte Werte)', () => {
  it('Prozent mit höchstens zwei Nachkommastellen im Format der Oberfläche', () => {
    expect(parsePercentText('3', 'de')).toBe(300);
    expect(parsePercentText('2,5', 'de')).toBe(250);
    expect(parsePercentText('2,75 %', 'de')).toBe(275);
    expect(parsePercentText('2.75', 'en')).toBe(275);
    expect(parsePercentText('100', 'en')).toBe(10000);
    expect(parsePercentText('2.5', 'de')).toBeNull();
    expect(parsePercentText('2,555', 'de')).toBeNull();
    expect(parsePercentText('-3', 'de')).toBeNull();
    expect(parsePercentText('', 'de')).toBeNull();
  });
  it('Beträge: leer = unbekannt (null), nie 0; Format der Oberfläche', () => {
    expect(parseEuroText('', 'de')).toEqual({ ok: true, cents: null });
    expect(parseEuroText('0', 'de')).toEqual({ ok: true, cents: 0n });
    expect(parseEuroText('1.500,50 €', 'de')).toEqual({ ok: true, cents: 150_050n });
    expect(parseEuroText('€1,500.50', 'en')).toEqual({ ok: true, cents: 150_050n });
    expect(parseEuroText('1,5,0', 'de').ok).toBe(false);
  });
});
