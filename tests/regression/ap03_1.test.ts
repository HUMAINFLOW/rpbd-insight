/**
 * AP03.1 – Regressionstests der Vorabkorrekturen F-10 bis F-12 (Nachtrag N6).
 * Vorher (Stand 23cc59b): F-10 Sprachwechsel lud die Demodaten neu und verwarf Szenarien und Entwurf;
 * F-11 Eingaben, Berechnung und gespeichertes Szenario liefen nach Sprachwechsel auseinander;
 * F-12 nach S9999 entstand S10000 (Datei danach nicht mehr zu öffnen), analog H10000.
 */
import { describe, expect, it } from 'vitest';
import { demoProject } from '../../src/app/demo';
import { newDraft } from '../../src/app/editor';
import { newScenarioDraft, saveScenarioDraft, scenarioStatus, updateScenarioDraft } from '../../src/app/scenarios';
import { initialWorkspace, loadDemo, relabelDemo, setDraft, setSettings, type Workspace } from '../../src/app/workspace';
import type { ScenarioSpec } from '../../src/simulate/types';

const SPEC: ScenarioSpec = { baselineYear: 2026, groups: [{ groupKey: 'DEMO-SVC', rule: { kind: 'percent', basisPoints: 300 } }], hires: [] };

describe('F-10 – Sprachwechsel verwirft weder Szenarien noch Entwürfe, Ist-Daten oder Einstellungen', () => {
  it('Szenario gespeichert, zweiter Entwurf offen, Basis geändert → nach Sprachwechsel alles identisch, nur Gruppentexte übersetzt', () => {
    let ws: Workspace = loadDemo(initialWorkspace, 'de');
    const r = saveScenarioDraft(updateScenarioDraft(newScenarioDraft(ws, 'Tarifrunde'), { spec: SPEC }));
    if (!r.ok) throw new Error('save');
    ws = updateScenarioDraft(newScenarioDraft(r.ws, 'Offen'), { spec: { ...SPEC, groups: [{ groupKey: 'DEMO-LAB', rule: { kind: 'absolute', cents: 100_000n } }] } });
    ws = setSettings(ws, { ...ws.settings, basis: 'BASE' });
    const en = relabelDemo(ws, 'en');
    expect(en.scenarios).toBe(ws.scenarios);
    expect(en.scenarioDraft).toBe(ws.scenarioDraft);
    expect(en.settings).toBe(ws.settings);
    expect(en.source).toBe(ws.source);
    expect(en.revision).toBe(ws.revision);
    expect(en.project!.observations).toBe(ws.project!.observations);
    expect(en.project!.groups.map((g) => g.key)).toEqual(ws.project!.groups.map((g) => g.key));
    expect(en.project!.groups.map((g) => g.definitionBreaks)).toEqual(ws.project!.groups.map((g) => g.definitionBreaks));
    expect(en.project!.groups.find((g) => g.key === 'DEMO-SVC')!.label).toBe('Customer service');
    expect(en.project!.groups).toEqual(demoProject('en').groups);
    // Baseline-Bindung bleibt gültig (Bezeichnungen gehören nicht zur Baseline)
    expect(scenarioStatus(en.project, en.scenarios[0]!)).toBe('current');
    expect(scenarioStatus(en.project, en.scenarioDraft!)).toBe('current');
    // Rückweg: wieder die deutschen Texte, alles andere unverändert
    const de = relabelDemo(en, 'de');
    expect(de.project!.groups).toEqual(ws.project!.groups);
    expect(de.scenarios).toBe(ws.scenarios);
  });
  it('bearbeitete Demodaten, offener Datenentwurf oder andere Quellen: Arbeitsbereich bleibt unverändert', () => {
    const ws = loadDemo(initialWorkspace, 'de');
    const modified = { ...ws, source: { kind: 'demo' as const, modified: true } };
    expect(relabelDemo(modified, 'en')).toBe(modified);
    const withDraft = setDraft(ws, newDraft(ws.project!));
    expect(relabelDemo(withDraft, 'en')).toBe(withDraft);
    expect(relabelDemo(initialWorkspace, 'en')).toBe(initialWorkspace);
    const file = { ...ws, source: { kind: 'file' as const, name: 'x.json' } };
    expect(relabelDemo(file, 'en')).toBe(file);
  });
});
