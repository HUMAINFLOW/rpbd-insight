/** Projektdatei: Roundtrip, deterministische Serialisierung, strikte Ablehnung (untrusted input), zentrale Validierung. */
import { describe, expect, it } from 'vitest';
import { demoProject } from '../../src/app/demo';
import { MAX_PROJECT_FILE_BYTES, parseWorkbook, PROJECT_FILE_VERSION, serializeWorkbook, type WorkbookInput } from '../../src/app/projectFile';
import { DEFAULT_SETTINGS } from '../../src/app/settings';
import { analyze } from '../../src/engine/analyze';
import { toOptions } from '../../src/app/settings';
import { rat } from '../../src/math/rational';

const wb: WorkbookInput = { project: demoProject('de'), aggregates: [], settings: { basis: 'BASE', epsilon: rat(1n, 200n), totalPolicy: 'excludeRows' } };
const text = serializeWorkbook(wb, '0.2.0');
const mutate = (f: (j: any) => void): string => {
  const j = JSON.parse(text);
  f(j);
  return JSON.stringify(j);
};
const codes = (r: ReturnType<typeof parseWorkbook>) => (r.ok ? [] : r.issues.map((i) => i.code));

describe('Projektdatei', () => {
  it('Roundtrip: gleiche Daten, gleiche Einstellungen, gleiche Ergebnisse; erneute Serialisierung byteweise gleich', () => {
    const r = parseWorkbook(text);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.workbook.project!.observations).toEqual(wb.project!.observations);
    expect(r.workbook.project!.groups).toEqual(wb.project!.groups);
    expect(r.workbook.settings).toEqual(wb.settings);
    expect(analyze(r.workbook.project!, toOptions(r.workbook.settings))).toEqual(analyze(wb.project!, toOptions(wb.settings)));
    expect(serializeWorkbook(r.workbook, '0.2.0')).toBe(text);
    expect(Object.isFrozen(r.workbook.project!.observations)).toBe(true);
  });
  it('enthält Vertraulichkeitsvermerk, Methoden- und Formatversion, keine Zeitstempel', () => {
    const j = JSON.parse(text);
    expect(j.confidentiality).toBe('CONFIDENTIAL');
    // AP03 (N5): Formatversion 2 (Szenarien); Version 1 bleibt lesbar
    expect(j.formatVersion).toBe(PROJECT_FILE_VERSION);
    expect(PROJECT_FILE_VERSION).toBe(3);
    expect(j.methodVersions.core).toBe('RPBD-ORIGINAL-1');
    expect(text).not.toMatch(/"(savedAt|date|time|timestamp)"/i);
  });
  it('Beträge als exakte Cent-Zeichenketten; Zulage unbekannt bleibt null', () => {
    const j = JSON.parse(text);
    expect(typeof j.project.observations[0].baseCents).toBe('string');
    expect(j.project.observations.some((o: any) => o.allowanceCents === null)).toBe(true);
  });
  it('lehnt unbekannte Formatversion, fremdes Format, kaputtes JSON und Übergröße verständlich ab', () => {
    expect(codes(parseWorkbook('{'))).toEqual(['PROJECT_FILE_INVALID']);
    expect(codes(parseWorkbook('[]'))).toEqual(['PROJECT_FILE_INVALID']);
    expect(codes(parseWorkbook(mutate((j) => (j.format = 'OTHER'))))).toEqual(['PROJECT_FILE_INVALID']);
    expect(codes(parseWorkbook(mutate((j) => (j.formatVersion = 4))))).toEqual(['PROJECT_FILE_VERSION_UNSUPPORTED']);
    expect(codes(parseWorkbook(mutate((j) => (j.formatVersion = 0))))).toEqual(['PROJECT_FILE_VERSION_UNSUPPORTED']);
    expect(codes(parseWorkbook(mutate((j) => (j.methodVersions.core = 'RPBD-ORIGINAL-2'))))).toEqual(['PROJECT_FILE_VERSION_UNSUPPORTED']);
    expect(codes(parseWorkbook(mutate((j) => (j.project.schemaVersion = 'RPBD-PROJECT-0'))))).toEqual(['PROJECT_FILE_VERSION_UNSUPPORTED']);
    expect(codes(parseWorkbook(' '.repeat(MAX_PROJECT_FILE_BYTES + 1)))).toEqual(['PROJECT_FILE_TOO_LARGE']);
  });
  it('strenge Typprüfung je Feld (keine Zahl als Betrag, keine Zusatzfelder, kein Prototyp-Trick)', () => {
    const cases: [string, (j: any) => void][] = [
      ['Betrag als Zahl', (j) => (j.project.observations[0].baseCents = 5000000)],
      ['Betrag mit Dezimalpunkt', (j) => (j.project.observations[0].baseCents = '50000.5')],
      ['negativer Betrag', (j) => (j.project.observations[0].allowanceCents = '-1')],
      ['führende Null', (j) => (j.project.observations[0].baseCents = '0100')],
      ['Jahr als Text', (j) => (j.project.observations[0].year = '2024')],
      ['Zusatzfeld', (j) => (j.project.observations[0].name = 'Max Mustermann')],
      ['Zusatzfeld oben', (j) => (j.payload = 1)],
      ['__proto__', (j) => (j.project.observations[0] = JSON.parse('{"__proto__":{"x":1},"groupKey":"A","employeeId":"1","year":2024,"baseCents":"1","allowanceCents":null}'))],
      ['Einstellungen', (j) => (j.settings.epsilon = '0.01')],
      ['Gruppen kein Array', (j) => (j.project.groups = {})]
    ];
    for (const [name, f] of cases) expect(codes(parseWorkbook(mutate(f))), name).toEqual(['PROJECT_FILE_INVALID']);
  });
  it('zentrale Projektvalidierung beim Öffnen: Duplikat, globale ID in zwei Gruppen, Grundgehalt 0, Jahr außerhalb', () => {
    const dup = mutate((j) => j.project.observations.push({ ...j.project.observations[0] }));
    expect(codes(parseWorkbook(dup))).toContain('DUPLICATE_KEY');
    const multi = mutate((j) => j.project.observations.push({ ...j.project.observations[0], groupKey: 'DEMO-SWE' }));
    expect(codes(parseWorkbook(multi))).toContain('ID_MULTI_GROUP_SAME_YEAR');
    expect(codes(parseWorkbook(mutate((j) => (j.project.observations[3].baseCents = '0'))))).toContain('BASE_NON_POSITIVE');
    expect(codes(parseWorkbook(mutate((j) => (j.project.observations[3].year = 1999))))).toContain('YEAR_OUT_OF_RANGE');
    expect(codes(parseWorkbook(mutate((j) => (j.project.currency = 'USD'))))).toContain('PROJECT_INVALID');
    expect(codes(parseWorkbook(mutate((j) => (j.project.groups[0].definitionBreaks = [1800]))))).toContain('PROJECT_INVALID');
  });
  it('Aggregatzeilen: Roundtrip und Strukturprüfung', () => {
    const agg: WorkbookInput = { project: null, aggregates: [{ groupKey: 'A', year: 2025, basis: 'TOTAL', n: 12, minCents: 4000000n, median2Cents: 10000000n, maxCents: 6500000n }], settings: DEFAULT_SETTINGS };
    const t = serializeWorkbook(agg, '0.2.0');
    const r = parseWorkbook(t);
    expect(r.ok && r.workbook.aggregates).toEqual(agg.aggregates);
    const j = JSON.parse(t);
    j.aggregates.push({ ...j.aggregates[0] });
    expect(codes(parseWorkbook(JSON.stringify(j)))).toEqual(['AGGREGATE_DUPLICATE']);
    j.aggregates = [{ ...j.aggregates[0], n: 0 }];
    expect(codes(parseWorkbook(JSON.stringify(j)))).toEqual(['AGGREGATE_ROW_INVALID']);
  });
  it('Meldungen enthalten keine Beträge', () => {
    const r = parseWorkbook(mutate((j) => j.project.observations.push({ ...j.project.observations[0] })));
    expect(JSON.stringify(r)).not.toContain(JSON.parse(text).project.observations[0].baseCents);
  });
});
