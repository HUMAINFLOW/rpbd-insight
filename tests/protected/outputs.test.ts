/**
 * Weitere Fälle geschützter und vertraulicher Ausgaben (AP04): Szenarien, feste Kohorte, Aggregatmodus, einzelnes Jahr,
 * Auswahlbegrenzung, Analystenbericht und Rohdatenexport, Konfiguration der Freigabe im Arbeitsbereich.
 */
import { describe, expect, it } from 'vitest';
import { analystView, buildAnalystDoc, rawDataSheet } from '../../src/app/analystReport';
import { defaultConfig, defaultEpsilonPp, makeRelease, releaseConfig, setReleaseConfig } from '../../src/app/release';
import { fingerprintOf, type SavedScenario } from '../../src/app/scenarios';
import { initialWorkspace, loadDemo, setAggregates, startAggregate } from '../../src/app/workspace';
import { renderDoc } from '../../src/export/doc';
import { interpretProtected } from '../../src/protected/insight';
import { buildPrompt } from '../../src/protected/prompt';
import { ALL_CONTENTS, buildProtectedDoc, clampSelection, defaultSelection } from '../../src/protected/report';
import { makeLocalizer, promptLocalizer } from '../../src/ui/localizer';
import { BASE, ok, project, release, rows, source, staff } from '../privacy/helpers';

const de = makeLocalizer('de');
const en = makeLocalizer('en');

describe('Szenarien in geschützten Ausgaben', () => {
  const p = project(rows('A', { 2025: staff(12), 2026: staff(12) }));
  const scen = (id: string, bp: number): SavedScenario => {
    const spec = { baselineYear: 2026, groups: [{ groupKey: 'A', rule: bp === 0 ? ({ kind: 'none' } as const) : ({ kind: 'percent', basisPoints: bp } as const) }], hires: [] };
    return { id, name: id, spec, baselineFingerprint: fingerprintOf(p, spec) };
  };
  const r = ok(release(source(p, { ...BASE, basis: 'TOTAL' }, [scen('S1', 300), scen('S2', 0)]))).result;
  it('Interpretation, Bericht und Prompt nennen Szenarien hypothetisch, mit Prozentregel und Richtung', () => {
    const i = interpretProtected(r, defaultSelection(r));
    expect(i.scenarios.map((s) => s.rule)).toEqual(['P-SCEN', 'P-SCEN']);
    expect(i.notes.map((n) => n.key)).toContain('protected.note.scenarios');
    const doc = renderDoc(buildProtectedDoc(r, defaultSelection(r), ALL_CONTENTS, de, 'report'), de);
    const json = JSON.stringify(doc);
    expect(json).toContain('Hypothetische Szenarien');
    expect(json).toContain('+3');
    const prompt = buildPrompt(r, { selection: defaultSelection(r), answerLang: 'en', includeSeries: false }, promptLocalizer('en'));
    expect(prompt).toContain('Scenarios (hypothetical, not actual results):');
    expect(prompt).toContain('S1, group G01: percentage rule +3% on base pay');
  });
  it('Szenarien abgewählt → keine Szenarioaussagen', () => {
    const i = interpretProtected(r, { ...defaultSelection(r), scenarios: [] });
    expect(i.scenarios).toEqual([]);
    expect(i.notes.map((n) => n.key)).not.toContain('protected.note.scenarios');
  });
  it('Szenario mit nicht freigegebener Baseline → „nicht freigegeben“ in Interpretation und Prompt', () => {
    const p2 = project(rows('A', { 2026: staff(9) }));
    const spec = { baselineYear: 2026, groups: [{ groupKey: 'A', rule: { kind: 'percent' as const, basisPoints: 100 } }], hires: [] };
    const r2 = ok(release(source(p2, BASE, [{ id: 'S1', name: 'x', spec, baselineFingerprint: fingerprintOf(p2, spec) }]))).result;
    expect(interpretProtected(r2, defaultSelection(r2)).scenarios.map((s) => s.rule)).toEqual(['P-SCEN-NA']);
    expect(buildPrompt(r2, { selection: defaultSelection(r2), answerLang: 'de', includeSeries: true }, promptLocalizer('de'))).toContain('S1, Gruppe G01: nicht freigegeben');
  });
});

describe('Feste Kohorte, Aggregatmodus, einzelnes Jahr', () => {
  it('feste Kohorte: Erklärung ohne Zusammensetzung, Einschränkung „nur durchgehend beobachtete Personen“', () => {
    const p = project(rows('A', { 2025: staff(12), 2026: [...staff(11), ['P12', 99_000], ['N1', 70_000]] }));
    const r = ok(release(source(p), { views: { A: 'fixed' } })).result;
    const rules = interpretProtected(r, defaultSelection(r)).groups[0]!.statements.map((s) => s.rule);
    expect(rules).toEqual(['P-LEVELS', 'P-DELTA', 'P-REL-UP', 'P-EXP-FIXED', 'P-LIM-FIXED']);
    expect(buildPrompt(r, { selection: defaultSelection(r), answerLang: 'de', includeSeries: false }, promptLocalizer('de'))).toContain('Gruppe G01 (feste Kohorte 2025–2026)');
    expect(JSON.stringify(renderDoc(buildProtectedDoc(r, defaultSelection(r), ALL_CONTENTS, en, 'communication'), en))).toContain('fixed cohort 2025–2026');
  });
  it('Aggregatmodus mit Bestätigung: Erklärung ohne Kohortenprüfung, Methodenversion Aggregat', () => {
    const agg = (year: number, med: number) => ({ groupKey: 'A', year, basis: 'BASE' as const, n: 20, minCents: 4_000_000n, median2Cents: BigInt(med * 200), maxCents: 7_000_000n });
    const src = { mode: 'aggregate' as const, project: null, aggregates: [agg(2025, 50_000), agg(2026, 60_000)], settings: BASE, scenarios: [] };
    const r = ok(release(src, { aggregateConfirmed: ['A'] })).result;
    const rules = interpretProtected(r, defaultSelection(r)).groups[0]!.statements.map((s) => s.rule);
    expect(rules).toEqual(['P-LEVELS', 'P-DELTA', 'P-REL-DOWN', 'P-EXP-AGG', 'P-LIM-AGG']);
    expect(buildPrompt(r, { selection: defaultSelection(r), answerLang: 'de', includeSeries: true }, promptLocalizer('de'))).toContain('RPBD-ORIGINAL-1, RPBD-AGGREGATE-1');
  });
  it('einzelnes Jahr: nur Niveau; Auswahl wird auf den Freigabezeitraum begrenzt', () => {
    const r = ok(release(source(project(rows('A', { 2025: staff(12), 2026: staff(12) }))))).result;
    const sel = clampSelection(r, { groups: ['G01', 'G99'], from: 2030, to: 2031, scenarios: ['S9'] });
    expect(sel).toEqual({ groups: ['G01'], from: 2026, to: 2026, scenarios: [] });
    expect(interpretProtected(r, sel).groups[0]!.statements.map((s) => s.rule)).toEqual(['P-LEVEL']);
    const doc = renderDoc(buildProtectedDoc(r, sel, ALL_CONTENTS, de, 'report'), de);
    expect(doc.blocks.filter((b) => b.t === 'chart')).toHaveLength(1);
    expect(buildPrompt(r, { selection: sel, answerLang: 'de', includeSeries: false }, promptLocalizer('de'))).toContain('RPBD je Jahr: 2026:');
  });
  it('mehr als sechs Gruppen: Liniendiagramm begrenzt, Hinweis im Bericht', () => {
    const obs = Array.from({ length: 7 }, (_, i) => rows(`G${i}`, { 2025: staff(12, 40_000 + i * 1000, 2000, `P${i}x`), 2026: staff(12, 41_000 + i * 1000, 2000, `P${i}x`) })).flat();
    const r = ok(release(source(project(obs)))).result;
    const doc = buildProtectedDoc(r, defaultSelection(r), ALL_CONTENTS, de, 'report');
    expect(doc.blocks.some((b) => b.t === 'p' && b.text.key === 'protected.chart.limited')).toBe(true);
  });
});

describe('Vertrauliche Analystenausgaben', () => {
  it('Analystenbericht: vertraulich gekennzeichnet, ungerundete Werte, kein Freigabebezug', () => {
    const ws = loadDemo(initialWorkspace, 'de');
    const view = analystView(ws)!;
    const doc = buildAnalystDoc(ws, view);
    expect(doc.kind).toBe('analyst');
    expect(doc.blocks[0]).toMatchObject({ t: 'banner', tone: 'confidential' });
    const text = JSON.stringify(renderDoc(doc, de));
    expect(text).toContain('Vertraulich');
    expect(text).toMatch(/\d+,\d\d %/);
    expect(text).toContain('€');
  });
  it('Rohdaten: erste Zeile Vertraulichkeitsvermerk, dann Kopf und eine Zeile je Beobachtung bzw. Aggregatzeile', () => {
    const ws = loadDemo(initialWorkspace, 'de');
    const s = rawDataSheet(ws, 'VERTRAULICH', ['a', 'b', 'c', 'd', 'e'], 'Rohdaten');
    expect(s.rows[0]).toEqual(['VERTRAULICH']);
    expect(s.rows.length).toBe(2 + ws.project!.observations.length);
    const agg = setAggregates(startAggregate(initialWorkspace), [{ groupKey: 'A', year: 2026, basis: 'TOTAL', n: 12, minCents: 4_000_000n, median2Cents: 10_000_000n, maxCents: 7_000_000n }]);
    expect(rawDataSheet(agg, 'V', ['x'], 'R').rows[2]).toEqual(['A', 'TOTAL', 2026, 12, 40000, 50000, 70000]);
    expect(analystView(agg)).not.toBeNull();
  });
});

describe('Freigabekonfiguration im Arbeitsbereich', () => {
  it('Standard: alle Gruppen, Zeitraum höchstens zehn Jahre, Toleranz auf ganze Pp aufgerundet, Codes', () => {
    const ws = loadDemo(initialWorkspace, 'de');
    const c = defaultConfig(ws);
    expect(c).toMatchObject({ k: 10, epsilonPp: 1, from: 2022, to: 2026, labelMode: 'codes', labelsConfirmed: false });
    expect(c.groups).toHaveLength(4);
    expect(defaultEpsilonPp({ ...ws, settings: { ...ws.settings, epsilon: { n: 3n, d: 200n } } })).toBe(2);
  });
  it('gespeicherte Konfiguration wird um entfernte Gruppen und Szenarien bereinigt', () => {
    const ws = setReleaseConfig(loadDemo(initialWorkspace, 'de'), { groups: ['DEMO-SVC', 'WEG'], scenarios: ['S7'], views: { WEG: 'fixed' }, aggregateConfirmed: ['WEG'] });
    const c = releaseConfig(ws);
    expect(c.groups).toEqual(['DEMO-SVC']);
    expect(c.scenarios).toEqual([]);
    expect(c.views).toEqual({});
    expect(makeRelease(ws).ok).toBe(true);
  });
});
