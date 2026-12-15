/** Viewmodel: übernimmt Engine-Werte unverändert (keine eigenen Formeln), Filter, Kohorten, Aggregatmodus, Arbeitsbereich. */
import { describe, expect, it } from 'vitest';
import { demoProject } from '../../src/app/demo';
import { DEFAULT_SETTINGS, parseEpsilonPp, epsilonFromString } from '../../src/app/settings';
import { aggregateOverview, buildAnalysis, buildOverview, defaultSelection, MAX_CHART_SERIES } from '../../src/app/viewmodel';
import { clearAll, hasData, initialWorkspace, loadDemo, setAggregates, setConfirmed, setImported, startAggregate, startManual } from '../../src/app/workspace';
import { analyzeAggregates } from '../../src/engine/aggregate';
import { fixedCohort, intervalDelta } from '../../src/index';
import { commitImport, importFile } from '../../src/import/pipeline';
import { eq, rat } from '../../src/math/rational';
import { fixture, obs, project } from '../helpers/build';

function template() {
  const p = importFile(fixture('RPBD_Eingabevorlage.xlsx'), { fileName: 'RPBD_Eingabevorlage.xlsx', locale: 'de', idMode: 'perGroup' });
  const c = commitImport(null, p, 'replace');
  if (!c.ok) throw new Error('fixture');
  return c.project;
}

describe('Übersicht', () => {
  it('Referenz §10.1 (TOTAL): Werte, letzte Periode und Δ unverändert aus der Engine', () => {
    const o = buildOverview(template(), DEFAULT_SETTINGS);
    const a = o.groups[0]!;
    expect(o.years).toEqual([2025, 2026, 2027]);
    expect(eq(a.years[1]!.rpbd!, rat(13n, 10n))).toBe(true);
    expect(a.latest!.year).toBe(2027);
    expect(eq(a.latest!.rpbd!, rat(1n, 3n))).toBe(true);
    expect(a.latestDelta!.fromYear).toBe(2026);
    expect(a.latestDelta!.classification).toBe('CONVERGENCE');
    expect(a.slot).toBe(0);
    expect(o.groups[1]!.slot).toBe(1);
  });
  it('Datenqualität: Gruppen mit n < 10 werden gelistet (Hinweis, keine Freigabe)', () => {
    const o = buildOverview(template(), DEFAULT_SETTINGS);
    expect(o.quality.smallGroups.length).toBe(6);
    expect(o.quality.observations).toBe(17);
  });
  it('leeres Projekt (manuelle Erfassung) ergibt eine leere, gültige Übersicht', () => {
    const ws = startManual(initialWorkspace);
    const o = buildOverview(ws.project!, DEFAULT_SETTINGS);
    expect(o.groups).toEqual([]);
    expect(o.years).toEqual([]);
  });
});

describe('Analyse', () => {
  const p = demoProject('de');
  const o = buildOverview(p, DEFAULT_SETTINGS);
  it('Standardauswahl: alle Gruppen (≤ 6), gesamter Zeitraum, dynamisch, Original', () => {
    const s = defaultSelection(o);
    expect(s).toEqual({ groups: ['DEMO-LAB', 'DEMO-LOG', 'DEMO-SVC', 'DEMO-SWE'], fromYear: 2022, toYear: 2026, cohort: 'dynamic', indicator: 'original' });
  });
  it('Lücken bleiben Lücken (kein Wert, keine Interpolation); Δ nur für benachbarte Jahre', () => {
    const v = buildAnalysis(p, DEFAULT_SETTINGS, o, defaultSelection(o));
    const log = v.series.find((s) => s.key === 'DEMO-LOG')!;
    expect(log.points.find((x) => x.year === 2024)).toMatchObject({ status: 'missing', value: null, num: null });
    expect(log.deltas.find((d) => d.toYear === 2025)!.value).toBeNull();
    expect(log.deltas.find((d) => d.toYear === 2025)!.reasons).toContain('YEAR_GAP');
  });
  it('feste Kohorte und Intervall-Δ entsprechen fixedCohort/intervalDelta der Engine', () => {
    const s = { ...defaultSelection(o), cohort: 'fixed' as const, fromYear: 2022, toYear: 2024 };
    const v = buildAnalysis(p, DEFAULT_SETTINGS, o, s);
    const ref = fixedCohort(p, 'DEMO-LAB', 2022, 2024);
    expect(v.cohorts.find((c) => c.groupKey === 'DEMO-LAB')).toEqual(ref);
    const lab = v.series.find((x) => x.key === 'DEMO-LAB')!;
    expect(lab.points.map((x) => x.value)).toEqual(ref.years.map((y) => y.rpbd));
    // Intervall-Δ folgt der gewählten Kohorte (AP02.1, F-06): feste Kohorte → kumulative Veränderung der festen Kohorte
    const svcFixed = fixedCohort(p, 'DEMO-SVC', 2022, 2024);
    expect(v.intervals!.find((i) => i.groupKey === 'DEMO-SVC')).toMatchObject({ value: svcFixed.cumulative, perYear: svcFixed.cumulativePerYear, classification: svcFixed.cumulativeClassification, members: svcFixed.members });
    // dynamische Kohorte → intervalDelta der Engine
    const dyn = buildAnalysis(p, DEFAULT_SETTINGS, o, { ...s, cohort: 'dynamic' });
    const ref2 = intervalDelta(p, 'DEMO-SVC', 2022, 2024);
    expect(dyn.intervals!.find((i) => i.groupKey === 'DEMO-SVC')).toMatchObject({ value: ref2.value, perYear: ref2.perYear, classification: ref2.classification, missingYearsInside: ref2.missingYearsInside });
  });
  it('Quantilkontrolle zeigt RPBD_Q statt RPBD und keine Einstufung', () => {
    const v = buildAnalysis(p, DEFAULT_SETTINGS, o, { ...defaultSelection(o), indicator: 'quantile' });
    const swe = v.series.find((s) => s.key === 'DEMO-SWE')!;
    const ref = o.groups.find((g) => g.key === 'DEMO-SWE')!;
    expect(swe.points.map((x) => x.value)).toEqual(ref.years.map((y) => y.quantile));
    expect(swe.deltas.every((d) => d.classification === null)).toBe(true);
  });
  it('mehr als 6 Gruppen: Diagramm zeigt 6, Rest nur in der Tabelle; Farben bleiben je Gruppe gleich', () => {
    const many = project(Array.from({ length: 8 }, (_, g) => [obs(`G${g}`, 'a', 2025, 5000000n), obs(`G${g}`, 'b', 2025, 6000000n)]).flat());
    const om = buildOverview(many, DEFAULT_SETTINGS);
    expect(om.groups.every((g) => g.slot === null)).toBe(true);
    const sel = { ...defaultSelection(om), groups: om.groups.map((g) => g.key) };
    const v = buildAnalysis(many, DEFAULT_SETTINGS, om, sel);
    expect(v.series).toHaveLength(MAX_CHART_SERIES);
    expect(v.overflow).toEqual(['G6', 'G7']);
  });
  it('ε wirkt auf die Einstufung (Paper-Modus ε = 0)', () => {
    const strict = buildOverview(p, { ...DEFAULT_SETTINGS, epsilon: rat(0n) });
    const lab = strict.groups.find((g) => g.key === 'DEMO-LAB')!;
    expect(lab.deltas.filter((d) => d.classification === 'STABLE')).toHaveLength(0);
  });
});

describe('Aggregatmodus', () => {
  const rows = [
    { groupKey: 'A', year: 2024, basis: 'TOTAL' as const, n: 12, minCents: 4_000_000n, median2Cents: 10_000_000n, maxCents: 6_500_000n },
    { groupKey: 'A', year: 2025, basis: 'TOTAL' as const, n: 12, minCents: 4_100_000n, median2Cents: 10_400_000n, maxCents: 6_600_000n },
    { groupKey: 'A', year: 2026, basis: 'TOTAL' as const, n: 12, minCents: 6_000_000n, median2Cents: 10_400_000n, maxCents: 6_600_000n },
    { groupKey: 'A', year: 2025, basis: 'BASE' as const, n: 12, minCents: 4_000_000n, median2Cents: 9_000_000n, maxCents: 6_000_000n }
  ];
  it('Übersicht aus analyzeAggregates; Basis wird nicht gemischt; inkonsistente Zeile nicht berechenbar', () => {
    const v = aggregateOverview(rows, DEFAULT_SETTINGS);
    const ref = analyzeAggregates(rows, { basis: 'TOTAL', epsilon: rat(1n, 100n), totalPolicy: 'block', quantileMinN: 10 });
    expect(v.groups[0]!.years.map((y) => y.rpbd)).toEqual(ref[0]!.years.map((y) => y.rpbd));
    expect(v.groups[0]!.years[2]).toMatchObject({ status: 'notComputable', reasons: ['AGGREGATE_INCONSISTENT'] });
    const a = buildAnalysis(null, DEFAULT_SETTINGS, v, { groups: ['A'], fromYear: 2024, toYear: 2026, cohort: 'fixed', indicator: 'quantile' });
    expect(a.basis.cohort).toBe('aggregate');
    expect(a.adjustments).toEqual(['FIXED_NOT_IN_AGGREGATE', 'QUANTILE_NOT_IN_AGGREGATE']);
    expect(a.series[0]!.deltas.map((d) => d.toYear)).toEqual([2025, 2026]);
    expect(a.intervals).toBeNull();
  });
});

describe('Arbeitsbereich', () => {
  it('nimmt nur validierte Projekte auf; „Alles löschen“ verwirft Daten, Entwurf und Einstellungen', () => {
    let ws = loadDemo(initialWorkspace, 'de');
    expect(hasData(ws)).toBe(true);
    const bad = { ...ws.project!, observations: [...ws.project!.observations, ws.project!.observations[0]!] };
    expect(() => setImported(ws, bad, 'x.csv')).toThrow();
    expect(() => setConfirmed(ws, bad)).toThrow();
    ws = clearAll({ ...ws, settings: { ...ws.settings, basis: 'BASE' } });
    expect(ws).toMatchObject({ mode: null, project: null, aggregates: [], draft: null, source: null, settings: DEFAULT_SETTINGS });
    expect(hasData(ws)).toBe(false);
  });
  it('Aggregatzeilen werden strukturell geprüft', () => {
    const ws = startAggregate(initialWorkspace);
    expect(() => setAggregates(ws, [{ groupKey: '', year: 2025, basis: 'TOTAL', n: 2, minCents: 1n, median2Cents: 2n, maxCents: 1n }])).toThrow();
  });
});

describe('Einstellungen', () => {
  it('ε exakt aus Text in Pp (Komma/Punkt), Grenzen 0–100', () => {
    expect(parseEpsilonPp('1')).toEqual(rat(1n, 100n));
    expect(parseEpsilonPp('0,5')).toEqual(rat(1n, 200n));
    expect(parseEpsilonPp('0')).toEqual(rat(0n));
    expect(parseEpsilonPp('100')).toEqual(rat(1n));
    for (const bad of ['-1', '101', '1e2', 'abc', '', '0,00001', '1,2,3']) expect(parseEpsilonPp(bad), bad).toBeNull();
    expect(epsilonFromString('1/100')).toEqual(rat(1n, 100n));
    expect(epsilonFromString('-1/100')).toBeNull();
    expect(epsilonFromString('x')).toBeNull();
  });
});
