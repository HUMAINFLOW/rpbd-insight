/**
 * Privacy-Filter PRIV-FILTER-3: Regeln P-01 bis P-12 (Policy v1.4), Spez. §10.2 P01/P02/P04, Freigabeprotokoll,
 * neutrale Codes, Szenarien (E-N7-2) und Bezeichnungen (E-N7-3).
 */
import { describe, expect, it } from 'vitest';
import { buildPrivacyInput } from '../../src/app/privacyInput';
import type { SavedScenario } from '../../src/app/scenarios';
import { fingerprintOf } from '../../src/app/scenarios';
import { createRelease, deltaStatus, roundPercent } from '../../src/privacy/filter';
import { emptyLedger, assignCodes, ledgerToJson, parseLedger } from '../../src/privacy/ledger';
import { rat } from '../../src/math/rational';
import { BASE, config, confirmed, delta, level, ok, project, release, rows, source, staff } from './helpers';

const y = (n: number) => staff(n);

describe('P-12 – Rundung und Einstufung ausschließlich aus veröffentlichten Werten', () => {
  it('kaufmännisch auf ganze Prozent bzw. Prozentpunkte, halbe Werte von null weg', () => {
    expect(roundPercent(rat(1n, 200n))).toBe(1);
    expect(roundPercent(rat(-1n, 200n))).toBe(-1);
    expect(roundPercent(rat(499n, 100_000n))).toBe(0);
    expect(roundPercent(rat(1n, 3n))).toBe(33);
    expect(roundPercent(rat(8n, 5n))).toBe(160);
  });
  it('gerundetes Δ = 0 → unterhalb der Auflösung; sonst Toleranz ε als ganzzahliges Vielfaches', () => {
    expect(deltaStatus(0, 1)).toBe('BELOW_RESOLUTION');
    expect(deltaStatus(1, 1)).toBe('STABLE');
    expect(deltaStatus(-1, 1)).toBe('STABLE');
    expect(deltaStatus(2, 1)).toBe('DIVERGENCE');
    expect(deltaStatus(-2, 1)).toBe('CONVERGENCE');
    expect(deltaStatus(1, 0)).toBe('DIVERGENCE');
    expect(deltaStatus(0, 0)).toBe('BELOW_RESOLUTION');
  });
  it('Δ wird aus ungerundeten Niveaus berechnet: 30,4 % → 31,6 % ergibt 1 Pp, nicht 32 − 30 = 2 Pp', () => {
    // 2025: Spannweite 30.400 / Median 100.000 → 30,4 %; 2026: 31.600 / 100.000 → 31,6 %
    const mk = (range: number) => Array.from({ length: 11 }, (_, i) => [`P${i}`, i === 0 ? 100_000 - range / 2 : i === 10 ? 100_000 + range / 2 : 100_000] as [string, number]);
    const r = ok(release(source(project(rows('A', { 2025: mk(30_400), 2026: mk(31_600) })))));
    expect(level(r.result, 'G01', 2025)).toEqual({ s: 'released', v: 30 });
    expect(level(r.result, 'G01', 2026)).toEqual({ s: 'released', v: 32 });
    expect(delta(r.result, 'G01', 2025, 2026)).toEqual({ from: 2025, to: 2026, value: { s: 'released', v: 1 }, status: 'STABLE' });
  });
});

describe('P-01/P-02 – Mindestgröße und abhängige Werte (Spez. P01, P02)', () => {
  it('P01: n = 9 unterdrückt, n = 10 freigegeben', () => {
    const p = project([...rows('A', { 2025: y(9), 2026: y(9) }), ...rows('B', { 2025: staff(10, 40_000, 2_000, 'Q'), 2026: staff(10, 41_000, 2_000, 'Q') })]);
    const r = ok(release(source(p)));
    expect(level(r.result, 'G01', 2026)).toEqual({ s: 'withheld' });
    expect(delta(r.result, 'G01', 2025, 2026).value).toEqual({ s: 'withheld' });
    expect(level(r.result, 'G02', 2026).s).toBe('released');
    expect(r.report.groups[0]!.items.map((i) => i.reason)).toEqual(['MIN_N', 'MIN_N', 'DEPENDENT']);
  });
  it('P02: Vorjahr n = 8 → Δ unterdrückt, Endjahr n = 12 freigegeben', () => {
    const r = ok(release(source(project(rows('A', { 2025: y(8), 2026: y(12) })))));
    expect(level(r.result, 'G01', 2025)).toEqual({ s: 'withheld' });
    expect(level(r.result, 'G01', 2026).s).toBe('released');
    expect(delta(r.result, 'G01', 2025, 2026).value).toEqual({ s: 'withheld' });
  });
  it('P02: dynamisch n = 12, feste Kohorte n = 8 → alle Werte der festen Sicht unterdrückt', () => {
    const p = project(rows('A', { 2025: y(12), 2026: [...y(8), ...staff(4, 70_000, 1_000, 'N')] }));
    const r = ok(release(source(p), { views: { A: 'fixed' } }));
    const g = r.result.groups[0]!;
    expect(g.view).toBe('fixed');
    expect(g.levels.every((l) => l.value.s === 'withheld')).toBe(true);
    expect(g.deltas.every((d) => d.value.s === 'withheld')).toBe(true);
  });
  it('k ist nur nach oben konfigurierbar; k = 12 unterdrückt n = 11', () => {
    const s = source(project(rows('A', { 2026: y(11) })));
    expect(release(s, { k: 9 })).toEqual({ ok: false, refused: 'CONFIG_INVALID' });
    expect(level(ok(release(s, { k: 12 })).result, 'G01', 2026)).toEqual({ s: 'withheld' });
    expect(level(ok(release(s, { k: 11 })).result, 'G01', 2026).s).toBe('released');
  });
});

describe('P-03/P-10 – kleine Änderungen der Mitgliedschaft und Rekonstruktionsschutz', () => {
  it('Spez. P04: 12 Personen, danach 13 mit genau einem Zugang → Δ unterdrückt; älteres Niveau ergänzend unterdrückt, jüngstes sichtbar', () => {
    const r = ok(release(source(project(rows('A', { 2025: y(12), 2026: y(13) })))));
    expect(delta(r.result, 'G01', 2025, 2026).value).toEqual({ s: 'withheld' });
    expect(level(r.result, 'G01', 2025)).toEqual({ s: 'withheld' });
    expect(level(r.result, 'G01', 2026).s).toBe('released');
    const items = r.report.groups[0]!.items;
    expect(items).toContainEqual({ kind: 'delta', from: 2025, to: 2026, reason: 'COMPOSITION' });
    expect(items).toContainEqual({ kind: 'level', from: 2025, to: 2025, reason: 'COMPLEMENTARY' });
  });
  it('drei oder mehr Zu- oder Abgänge: Δ freigegeben', () => {
    const r = ok(release(source(project(rows('A', { 2025: y(12), 2026: y(15) })))));
    expect(delta(r.result, 'G01', 2025, 2026).value.s).toBe('released');
  });
  it('zwei Lücken: Segmente bleiben intern vergleichbar, Niveaus nur im jüngsten Segment, kein Δ über eine Lücke', () => {
    const base = y(14);
    const p = project(
      rows('A', {
        2022: base,
        2023: base,
        2024: [...base, ['J1', 61_000]],
        2025: [...base, ['J1', 61_000]],
        2026: [...base, ['J1', 61_000], ['J2', 52_000]]
      })
    );
    const r = ok(release(source(p))).result;
    expect([2022, 2023, 2024, 2025].map((yy) => level(r, 'G01', yy).s)).toEqual(['withheld', 'withheld', 'withheld', 'withheld']);
    expect(level(r, 'G01', 2026).s).toBe('released');
    expect(delta(r, 'G01', 2022, 2023).value.s).toBe('released');
    expect(delta(r, 'G01', 2024, 2025).value.s).toBe('released');
    for (const [a, b] of [[2023, 2024], [2022, 2024], [2025, 2026], [2024, 2026], [2022, 2026]] as const) expect(delta(r, 'G01', a, b).value.s, `${a}–${b}`).toBe('withheld');
  });
  it('P-06: Strukturbruch → Δ über den Bruch unterdrückt, älteres Niveau ergänzend unterdrückt; Bruchjahr im Ergebnis', () => {
    const p = project(rows('A', { 2025: y(12), 2026: y(12) }), [{ key: 'A', label: 'A', definitionBreaks: [2026] }]);
    const r = ok(release(source(p)));
    expect(delta(r.result, 'G01', 2025, 2026).value).toEqual({ s: 'withheld' });
    expect(level(r.result, 'G01', 2025)).toEqual({ s: 'withheld' });
    expect(r.result.groups[0]!.breaks).toEqual([2026]);
    expect(r.report.groups[0]!.items).toContainEqual({ kind: 'delta', from: 2025, to: 2026, reason: 'BREAK' });
  });
});

describe('P-07 – Aggregatmodus', () => {
  const agg = (g: string, year: number, n: number, min: number, med: number, max: number) => ({ groupKey: g, year, basis: 'BASE' as const, n, minCents: BigInt(min * 100), median2Cents: BigInt(med * 200), maxCents: BigInt(max * 100) });
  const src = { mode: 'aggregate' as const, project: null, aggregates: [agg('A', 2024, 20, 40_000, 50_000, 70_000), agg('A', 2025, 20, 41_000, 52_000, 72_000), agg('A', 2026, 9, 41_000, 52_000, 72_000)], settings: BASE, scenarios: [] };
  it('ohne Bestätigung keine Δ-Freigabe; aus mehreren Niveaus ließe sich Δ ableiten → nur das jüngste freigebbare Niveau', () => {
    const r = ok(release(src));
    expect(level(r.result, 'G01', 2025).s).toBe('released');
    expect(level(r.result, 'G01', 2024)).toEqual({ s: 'withheld' });
    expect(level(r.result, 'G01', 2026)).toEqual({ s: 'withheld' });
    expect(delta(r.result, 'G01', 2024, 2025).value).toEqual({ s: 'withheld' });
    expect(r.report.groups[0]!.items).toContainEqual({ kind: 'delta', from: 2024, to: 2025, reason: 'AGGREGATE_UNCONFIRMED' });
  });
  it('mit Bestätigung Δ freigegeben; k gilt unverändert (n = 9 bleibt unterdrückt)', () => {
    const r = ok(release(src, { aggregateConfirmed: ['A'] }));
    expect(delta(r.result, 'G01', 2024, 2025).value.s).toBe('released');
    expect(level(r.result, 'G01', 2024).s).toBe('released');
    expect(level(r.result, 'G01', 2026)).toEqual({ s: 'withheld' });
  });
  it('feste Kohorte im Aggregatmodus ist keine gültige Konfiguration', () => {
    expect(release(src, { views: { A: 'fixed' } })).toEqual({ ok: false, refused: 'CONFIG_INVALID' });
  });
});

describe('Ergebnisobjekt – keine Beträge, IDs, Freitexte, Gruppengrößen oder Gründe (P-04, P-05, A-01)', () => {
  const p = project(rows('Geheim-Team-Müller', { 2025: staff(12, 41_234, 1_111, 'ID-SECRET-'), 2026: staff(13, 41_234, 1_111, 'ID-SECRET-') }), [
    { key: 'Geheim-Team-Müller', label: 'Team Müller (vertraulich)', description: 'Beschreibung XYZ', assignmentBasis: 'Zuordnung ABC' }
  ]);
  it('Standard: neutrale Codes; nichts aus Schlüsseln, Bezeichnungen, IDs oder Beträgen im Ergebnis', () => {
    const r = ok(release(source(p)));
    const json = JSON.stringify(r.result);
    for (const s of ['Geheim', 'Müller', 'Beschreibung', 'Zuordnung', 'ID-SECRET', '41234', '4123400', '"n"', 'COMPOSITION', 'COMPLEMENTARY', 'reason']) expect(json).not.toContain(s);
    expect(r.result.groups[0]!.label).toBe('G01');
    expect(r.result.labelMode).toBe('codes');
  });
  it('Bezeichnungen nur nach ausdrücklicher Bestätigung; Beschreibung und Zuordnungsgrundlage nie', () => {
    expect(release(source(p), { labelMode: 'labels' })).toEqual({ ok: false, refused: 'LABELS_UNCONFIRMED' });
    const r = ok(release(source(p), { labelMode: 'labels', labelsConfirmed: confirmed(source(p)) }));
    expect(r.result.groups[0]!.label).toBe('Team Müller (vertraulich)');
    expect(JSON.stringify(r.result)).not.toMatch(/Beschreibung|Zuordnung|ID-SECRET/);
  });
  it('unterdrückte Werte sind „withheld“ – nie 0', () => {
    const r = ok(release(source(project(rows('A', { 2026: y(9) })))));
    expect(level(r.result, 'G01', 2026)).toEqual({ s: 'withheld' });
    expect(level(r.result, 'G01', 2026)).not.toHaveProperty('v');
  });
});

describe('Szenarien in geschützten Ausgaben (Entscheidung E-N7-2)', () => {
  const p = project(rows('A', { 2025: y(12), 2026: y(12) }));
  const scen = (id: string, rule: SavedScenario['spec']['groups'][number]['rule'], hires: SavedScenario['spec']['hires'] = []): SavedScenario => {
    const spec = { baselineYear: 2026, groups: [{ groupKey: 'A', rule }], hires };
    return { id, name: `Name ${id} geheim`, spec, baselineFingerprint: fingerprintOf(p, spec) };
  };
  const scenarios = [scen('S1', { kind: 'percent', basisPoints: 300 }), scen('S2', { kind: 'absolute', cents: 10_000n }), scen('S3', { kind: 'percent', basisPoints: 200 }, [{ id: 'H1', groupKey: 'A', baseCents: 9_000_000n, allowanceCents: 0n }])];
  it('nur Prozentregeln ohne Neueinstellungen; Betragsregel und Neueinstellung ausgeschlossen, Namen nie im Ergebnis', () => {
    const r = ok(release(source(p, BASE, scenarios)));
    expect(r.result.scenarios.map((s) => s.id)).toEqual(['S1']);
    expect(r.report.scenariosExcluded).toEqual([
      { id: 'S2', reason: 'RULE' },
      { id: 'S3', reason: 'HIRES' }
    ]);
    const sg = r.result.scenarios[0]!.groups[0]!;
    expect(sg.bp).toBe(300);
    expect(sg.delta.s).toBe('released');
    expect(sg.direction).toBe('BELOW_RESOLUTION');
    expect(JSON.stringify(r.result)).not.toContain('geheim');
  });
  it('Baseline-Jahr im älteren Segment: Szenario-Δ freigegeben, Szenario-Niveau ergänzend unterdrückt (sonst Niveau ableitbar)', () => {
    const p2 = project(rows('A', { 2026: y(12), 2027: y(13) }));
    const spec = { baselineYear: 2026, groups: [{ groupKey: 'A', rule: { kind: 'percent' as const, basisPoints: 300 } }], hires: [] };
    const r = ok(release(source(p2, BASE, [{ id: 'S1', name: 'x', spec, baselineFingerprint: fingerprintOf(p2, spec) }])));
    expect(level(r.result, 'G01', 2026)).toEqual({ s: 'withheld' });
    const sg = r.result.scenarios[0]!.groups[0]!;
    expect(sg.delta.s).toBe('released');
    expect(sg.level).toEqual({ s: 'withheld' });
  });
});

describe('Freigabeprotokoll (Entscheidung E-N7-1)', () => {
  const p = project([...rows('A', { 2025: y(12), 2026: y(12) }), ...rows('B', { 2025: staff(12, 30_000, 3_000, 'Q'), 2026: staff(12, 30_000, 3_000, 'Q') })]);
  it('gleiche Daten und Konfiguration → inhaltlich unveränderte Freigabe, gleiche ID, Protokoll ohne neue Einträge', () => {
    const r1 = ok(release(source(p)));
    const r2 = ok(release(source(p), {}, r1.ledger));
    expect(r2.result.releaseId).toBe(r1.result.releaseId);
    expect(r2.report.unchanged).toBe(true);
    expect(r2.ledger.releases).toHaveLength(1);
    expect(r1.result.releaseId).toMatch(/^R1-[0-9a-f]{8}$/);
  });
  it('geänderte Daten eines veröffentlichten Jahres → keine neuen Werte für dieses Jahr (Differenzangriff)', () => {
    const r1 = ok(release(source(p)));
    const changed = project([...rows('A', { 2025: y(12), 2026: [...y(11), ['P12', 99_000]] }), ...rows('B', { 2025: staff(12, 30_000, 3_000, 'Q'), 2026: staff(12, 30_000, 3_000, 'Q') })]);
    const r2 = ok(release(source(changed), {}, r1.ledger));
    expect(level(r2.result, 'G01', 2026)).toEqual({ s: 'withheld' });
    expect(delta(r2.result, 'G01', 2025, 2026).value).toEqual({ s: 'withheld' });
    expect(level(r2.result, 'G01', 2025)).toEqual(level(r1.result, 'G01', 2025));
    expect(r2.report.warnings).toContainEqual({ kind: 'LEDGER_CHANGED', group: 'A', years: [2026] });
    expect(r2.result.releaseId).toMatch(/^R2-/);
  });
  it('neues Jahr mit einem Zugang: frühere Niveaus bleiben veröffentlicht, deshalb wird das neue Jahr isoliert', () => {
    const r1 = ok(release(source(p), { groups: ['A'] }));
    const next = project([...rows('A', { 2025: y(12), 2026: y(12), 2027: y(13) })]);
    const r2 = ok(release(source(next), { groups: ['A'] }, r1.ledger));
    expect(level(r2.result, 'G01', 2026).s).toBe('released');
    expect(level(r2.result, 'G01', 2027)).toEqual({ s: 'withheld' });
    expect(delta(r2.result, 'G01', 2026, 2027).value).toEqual({ s: 'withheld' });
    expect(delta(r2.result, 'G01', 2025, 2027).value).toEqual({ s: 'withheld' });
  });
  it('Entgeltbasis ist mit der ersten Freigabe festgelegt', () => {
    const r1 = ok(release(source(p)));
    expect(release(source(p, { ...BASE, basis: 'TOTAL' }), {}, r1.ledger)).toEqual({ ok: false, refused: 'BASIS_LOCKED' });
  });
  it('Kohortensicht je Gruppe festgelegt (P-11 über Freigaben): späterer Wechsel → Werte der Gruppe unterdrückt', () => {
    const r1 = ok(release(source(p)));
    const r2 = ok(release(source(p), { views: { A: 'fixed' } }, r1.ledger));
    expect(r2.result.groups[0]!.levels.every((l) => l.value.s === 'withheld')).toBe(true);
    expect(r2.report.groups[0]!.items.every((i) => i.reason === 'LEDGER_VIEW')).toBe(true);
    expect(r2.result.groups[1]!.levels.some((l) => l.value.s === 'released')).toBe(true);
  });
  it('neutrale Codes bleiben stabil; neue Gruppen erhalten die nächste freie Nummer', () => {
    expect(assignCodes({}, ['A', 'B'])).toEqual({ A: 'G01', B: 'G02' });
    expect(assignCodes({ A: 'G01', B: 'G02' }, ['C', 'A'])).toEqual({ A: 'G01', B: 'G02', C: 'G03' });
    const r1 = ok(release(source(p), { groups: ['B'] }));
    expect(r1.result.groups[0]!.code).toBe('G02');
  });
  it('Protokoll übersteht Serialisierung und strikte Prüfung; manipulierte Einträge werden abgewiesen', () => {
    const r1 = ok(release(source(p)));
    const json = JSON.parse(JSON.stringify(ledgerToJson(r1.ledger))) as Record<string, unknown>;
    const back = parseLedger(json, 4);
    expect(back.ok && back.ledger).toEqual(r1.ledger);
    expect(parseLedger({ ...json, codes: { A: 'G01', B: 'G01' } }, 4).ok).toBe(false);
    expect(parseLedger({ ...json, values: [{ key: r1.ledger.values[0]!.key, value: 1.5 }] }, 4).ok).toBe(false);
  });
});

describe('Konfiguration und Determinismus', () => {
  const p = project(rows('A', { 2025: y(12), 2026: y(12) }));
  it('ungültige Konfigurationen werden abgewiesen', () => {
    for (const patch of [{ epsilonPp: 0.5 }, { epsilonPp: -1 }, { from: 2027 }, { from: 2026, to: 2025 }, { k: 10.5 }]) expect(release(source(p), patch).ok, JSON.stringify(patch)).toBe(false);
    expect(release(source(p), { groups: [] })).toEqual({ ok: false, refused: 'NO_GROUPS' });
  });
  it('gleiche Eingabe → byte-identisches Ergebnis', () => {
    const c = config(source(p));
    const a = createRelease(buildPrivacyInput(source(p), c, emptyLedger()), c, emptyLedger());
    const b = createRelease(buildPrivacyInput(source(p), c, emptyLedger()), c, emptyLedger());
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });
});
