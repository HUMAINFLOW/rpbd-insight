/**
 * AP01.1 – Regressionstests zu den Befunden der unabhängigen Gegenprüfung (Nachtrag N2).
 * Jeder Test bildet das gemeldete Szenario nach und muss am Stand e4d4b20 fehlschlagen
 * (siehe docs/AP01_1_Pruefbericht.md, Abschnitt Reproduktion).
 */
import { unzipSync, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { analyze, DEFAULT_OPTIONS, intervalDelta } from '../../src/engine/analyze';
import { fixedCohort } from '../../src/engine/cohort';
import { checkAggregate } from '../../src/engine/aggregate';
import { ProjectValidationError, validateProject } from '../../src/domain/validate';
import { LIMITS } from '../../src/import/base';
import { parseCsv } from '../../src/import/csv';
import { commitImport, importFile, type ImportPreview } from '../../src/import/pipeline';
import { readXlsx } from '../../src/import/xlsx';
import type { Project } from '../../src/domain/types';
import { buildXlsx, enc, fixture, obs, project, sheetXml } from '../helpers/build';

const H = 'Gruppe;Mitarbeiter-ID;Jahr;Grundgehalt p.a.;Zulagen p.a.\n';
const csv = (body: string, idMode: 'perGroup' | 'global' = 'perGroup') => importFile(enc(H + body), { fileName: 'x.csv', locale: 'de', idMode });
const codes = (p: { issues: readonly { code: string }[] }) => p.issues.map((i) => i.code);

/** Original-Eingabevorlage mit verändertem Tabellenblatt (Zeile 2 ist der erste Datensatz). */
function templateWith(edit: (sheet: string) => string): Uint8Array {
  const z = unzipSync(fixture('RPBD_Eingabevorlage.xlsx'));
  const sheet = new TextDecoder().decode(z['xl/worksheets/sheet1.xml']);
  return zipSync({ ...z, 'xl/worksheets/sheet1.xml': enc(edit(sheet)) });
}
const ROW2 = /<row r="2"[^>]*>[\s\S]*?<\/row>/;
const injectRow2 = (xml: string) => (sheet: string) => sheet.replace(ROW2, (r) => r.replace('</row>', `${xml}</row>`));
const xlsxImport = (bytes: Uint8Array) => importFile(bytes, { fileName: 'x.xlsx', locale: 'de', idMode: 'perGroup' });

describe('F-01 – Fehlererfassung unabhängig vom Meldungslimit', () => {
  it('Szenario der Gegenprüfung: 1.000 Warnungen, danach negatives Grundgehalt → kein ok, kein Commit', () => {
    const rows = Array.from({ length: 1000 }, (_, i) => `A;P${i};2026;500;0`).join('\n') + '\nA;NEG;2026;-5000;0\n';
    const p = csv(rows);
    expect(p.ok).toBe(false);
    expect(p.counts).toEqual({ error: 1, warning: 1000, info: 0 });
    expect(p.issues).toContainEqual(expect.objectContaining({ code: 'BASE_NON_POSITIVE', row: 1002 }));
    expect(commitImport(null, p, 'replace').ok).toBe(false);
  });
  it('Warnungen über dem Limit verdrängen keinen Fehler; Kürzung wird mit vollständigen Zahlen gemeldet', () => {
    const rows = Array.from({ length: 1500 }, (_, i) => `A;P${i};2026;500;0`).join('\n') + '\nA;NEG;2026;0;0\n';
    const p = csv(rows);
    expect(p.ok).toBe(false);
    expect(p.counts.warning).toBe(1500);
    expect(p.issues.filter((i) => i.code === 'AMOUNT_IMPLAUSIBLE')).toHaveLength(LIMITS.issues);
    expect(p.issues).toContainEqual(expect.objectContaining({ code: 'BASE_NON_POSITIVE' }));
    expect(p.issues).toContainEqual(expect.objectContaining({ code: 'ISSUES_TRUNCATED', params: { errors: 1, warnings: 1500, infos: 0, notShown: 500 } }));
  });
  it('mehr Fehler als das Anzeigelimit: Zählung vollständig, Anzeige gekürzt, keine Freigabe', () => {
    const rows = Array.from({ length: 1500 }, (_, i) => `A;P${i};2026;-1;0`).join('\n') + '\n';
    const p = csv(rows);
    expect(p.counts.error).toBe(1500);
    expect(p.issues.filter((i) => i.severity === 'error')).toHaveLength(LIMITS.issues);
    expect(p.ok).toBe(false);
  });
  it('Commit verweigert eine Vorschau, deren Fehlerzahl > 0 ist, auch wenn ok manipuliert wurde', () => {
    const p = csv('A;1;2026;50.000;0\nA;2;2026;-1;0\n');
    const forged: ImportPreview = { ...p, ok: true, issues: [] };
    const c = commitImport(null, forged, 'replace');
    expect(c.ok).toBe(false);
    if (!c.ok) expect(c.conflicts.map((x) => x.code)).toEqual(['IMPORT_INCONSISTENT']);
  });
  it('Commit verweigert eine manipulierte Vorschau mit ungültiger Beobachtung (zentrale Validierung)', () => {
    const p = csv('A;1;2026;50.000;0\n');
    const forged: ImportPreview = { ...p, observations: [...p.observations, { ...p.observations[0]!, employeeId: '2', baseCents: -1n }] };
    const c = commitImport(null, forged, 'replace');
    expect(c.ok).toBe(false);
    if (!c.ok) expect(c.conflicts.map((x) => x.code)).toEqual(['BASE_NON_POSITIVE']);
  });
});

describe('F-02 – Projektinvarianten auch nach dem Zusammenführen', () => {
  it('Szenario der Gegenprüfung: A/MA1/2026 + B/MA1/2026 im globalen Modus → Merge abgewiesen', () => {
    const a = csv('A;MA1;2026;50.000;0\nA;MA2;2026;60.000;0\n', 'global');
    const b = csv('B;MA1;2026;55.000;0\nB;MA3;2026;65.000;0\n', 'global');
    expect(a.ok && b.ok).toBe(true);
    const ca = commitImport(null, a, 'replace');
    if (!ca.ok) throw new Error('setup');
    const m = commitImport(ca.project, b, 'merge');
    expect(m.ok).toBe(false);
    if (!m.ok) expect(m.conflicts.map((x) => x.code)).toEqual(['ID_MULTI_GROUP_SAME_YEAR']);
  });
  it('im Modus „IDs je Gruppe“ ist derselbe Merge zulässig', () => {
    const ca = commitImport(null, csv('A;MA1;2026;50.000;0\n'), 'replace');
    if (!ca.ok) throw new Error('setup');
    expect(commitImport(ca.project, csv('B;MA1;2026;55.000;0\n'), 'merge').ok).toBe(true);
  });
  it('validateProject erkennt jede Invariantenverletzung', () => {
    const ok = project([obs('A', '1', 2026, 50000), obs('A', '2', 2026, 60000)]);
    expect(validateProject(ok)).toEqual([]);
    const cases: [Partial<Project>, string][] = [
      [{ schemaVersion: 'X' as never }, 'PROJECT_INVALID'],
      [{ currency: 'USD' as never }, 'PROJECT_INVALID'],
      [{ idMode: 'x' as never }, 'PROJECT_INVALID'],
      [{ groups: [{ key: 'A', label: 'A' }, { key: 'A', label: 'B' }] }, 'GROUP_ID_LABEL_CONFLICT'],
      [{ groups: [{ key: 'A', label: 'A', definitionBreaks: [1999] }] }, 'PROJECT_INVALID'],
      [{ groups: [{ key: '', label: 'A' }] }, 'GROUP_INVALID'],
      [{ observations: [obs('', '1', 2026, 1000)] }, 'GROUP_INVALID'],
      [{ observations: [obs('A', 'a\u0007', 2026, 1000)] }, 'ID_INVALID'],
      [{ observations: [obs('A', '1', 1999, 1000)] }, 'YEAR_OUT_OF_RANGE'],
      [{ observations: [obs('A', '1', 2026.5, 1000)] }, 'YEAR_OUT_OF_RANGE'],
      [{ observations: [{ ...obs('A', '1', 2026, 1000), baseCents: 0n }] }, 'BASE_NON_POSITIVE'],
      [{ observations: [obs('A', '1', 2026, 1000, -1)] }, 'ALLOWANCE_NEGATIVE'],
      [{ observations: [{ ...obs('A', '1', 2026, 1000), baseCents: 10n ** 14n + 1n }] }, 'AMOUNT_OUT_OF_RANGE'],
      [{ observations: [obs('A', '1', 2026, 1000), obs('A', '1', 2026, 2000)] }, 'DUPLICATE_KEY'],
      [{ idMode: 'global', observations: [obs('A', '1', 2026, 1000), obs('B', '1', 2026, 2000)] }, 'ID_MULTI_GROUP_SAME_YEAR']
    ];
    for (const [patch, code] of cases) expect(validateProject({ ...ok, ...patch }).map((v) => v.code), code).toContain(code);
  });
  it('Engine rechnet nie auf ungültigen Projekten (z. B. doppelte Person würde doppelt zählen)', () => {
    const dup = project([obs('G', '1', 2026, 50000), obs('G', '1', 2026, 90000), obs('G', '2', 2026, 60000)]);
    expect(() => analyze(dup)).toThrow(ProjectValidationError);
    expect(() => intervalDelta(dup, 'G', 2025, 2026)).toThrow(ProjectValidationError);
    expect(() => fixedCohort(dup, 'G', 2025, 2026)).toThrow(ProjectValidationError);
  });
});

describe('F-03 – doppelte und widersprüchliche Zelladressen', () => {
  it('Szenario der Gegenprüfung: zusätzliche Zelle D2 mit abweichendem Gehalt → Import abgewiesen', () => {
    const p = xlsxImport(templateWith(injectRow2('<c r="D2"><v>999999</v></c>')));
    expect(p.ok).toBe(false);
    expect(codes(p)).toEqual(['XLSX_DUPLICATE_CELL']);
    expect(p.observations).toEqual([]);
  });
  it('auch eine doppelte leere (nur formatierte) Zelle ist eine doppelte Adresse', () => {
    expect(codes(xlsxImport(templateWith(injectRow2('<c r="E2" s="1"/>'))))).toEqual(['XLSX_DUPLICATE_CELL']);
  });
  it('implizite Adresse (ohne r) kollidiert mit expliziter Adresse', () => {
    const xml = '<worksheet><sheetData><row r="1"><c r="A1"><v>1</v></c><c><v>2</v></c><c r="B1"><v>3</v></c></row></sheetData></worksheet>';
    expect(codes(xlsxImport(buildXlsx({ sheets: [{ name: 'Daten', xml }] })))).toEqual(['XLSX_DUPLICATE_CELL']);
  });
  it('doppelte Zeile, absteigende Zeilen und Zelle außerhalb ihrer Zeile werden abgewiesen', () => {
    const dupRow = templateWith((s) => s.replace(ROW2, (r) => r + r.replace(/<c r="[A-Z]+2"/g, (m) => m)));
    expect(codes(xlsxImport(dupRow))).toEqual(['XLSX_DUPLICATE_CELL']);
    const desc = '<worksheet><sheetData><row r="2"><c r="A2"><v>1</v></c></row><row r="1"><c r="A1"><v>1</v></c></row></sheetData></worksheet>';
    expect(codes(xlsxImport(buildXlsx({ sheets: [{ name: 'Daten', xml: desc }] })))).toEqual(['XLSX_CELL_REF_INVALID']);
    expect(codes(xlsxImport(templateWith(injectRow2('<c r="F3"><v>1</v></c>'))))).toEqual(['XLSX_CELL_REF_INVALID']);
  });
  it('eindeutige, aber nicht sortierte Zellen einer Zeile bleiben zulässig', () => {
    const xml = sheetXml([['Gruppe', 'Mitarbeiter-ID', 'Jahr', 'Grundgehalt']]).replace('<sheetData>', '<sheetData>').replace(
      '</sheetData>',
      '<row r="2"><c r="D2"><v>50000</v></c><c r="A2" t="inlineStr"><is><t>G</t></is></c><c r="B2" t="inlineStr"><is><t>1</t></is></c><c r="C2"><v>2026</v></c></row></sheetData>'
    );
    const p = xlsxImport(buildXlsx({ sheets: [{ name: 'Daten', xml }] }));
    expect(p.ok).toBe(true);
    expect(p.observations[0]!.baseCents).toBe(5000000n);
  });
});

describe('F-04 – keine Speicherverstärkung durch dünn belegte Tabellen', () => {
  it('Szenario der Gegenprüfung: zusätzliche Zelle XFD2 → Zeile bleibt dünn besetzt, Wert offen als ignoriert gemeldet', () => {
    const bytes = templateWith(injectRow2('<c r="XFD2"><v>1</v></c>'));
    const r = readXlsx(bytes);
    expect(r.grid.rows[1]!.size).toBe(6); // 5 Datenzellen + XFD2, keine 16.384er-Zeile
    const p = xlsxImport(bytes);
    expect(p.ok).toBe(true);
    expect(p.issues).toContainEqual(expect.objectContaining({ code: 'COLUMN_IGNORED', column: 'XFD', row: 2, params: { reason: 'noHeader' } }));
  });
  it('20.000 Zeilen mit je einer Zelle in Spalte XFD: linearer Speicher, schnelle Verarbeitung', () => {
    const rows = Array.from({ length: 20000 }, (_, i) => `<row r="${i + 1}"><c r="XFD${i + 1}"><v>1</v></c></row>`).join('');
    const bytes = buildXlsx({ sheets: [{ name: 'Daten', xml: `<worksheet><sheetData>${rows}</sheetData></worksheet>` }] });
    const t0 = performance.now();
    const r = readXlsx(bytes);
    expect(performance.now() - t0).toBeLessThan(3000);
    expect(r.grid.rows.reduce((n, row) => n + row.size, 0)).toBe(20000); // vorher 20.000 × 16.384 = 327 Mio. Einträge
  });
  it('Zellgrenze für Tabellenzellen, gemeinsame Zeichenketten und CSV', () => {
    const lim = { ...LIMITS, cells: 100 };
    const many = Array.from({ length: 30 }, (_, r) => Array.from({ length: 5 }, () => 1));
    expect(() => readXlsx(buildXlsx({ sheets: [{ name: 'Daten', xml: sheetXml(many) }] }), {}, lim)).toThrow('CELL_LIMIT_EXCEEDED');
    const ss = `<sst>${'<si><t>x</t></si>'.repeat(101)}</sst>`;
    expect(() => readXlsx(buildXlsx({ sheets: [{ name: 'Daten', xml: sheetXml([[1]]) }], sharedStrings: ss }), {}, lim)).toThrow('CELL_LIMIT_EXCEEDED');
    const text = H + Array.from({ length: 30 }, (_, i) => `A;${i};2026;1;0`).join('\n');
    expect(() => parseCsv(enc(text), {}, lim)).toThrow('CELL_LIMIT_EXCEEDED');
    expect(LIMITS.cells).toBe(1_000_000);
  });
});

describe('Jahresgrenzen bei direkten Engine-Aufrufen (Auflage AP02)', () => {
  const p = project([obs('G', '1', 2025, 50000), obs('G', '2', 2025, 60000), obs('G', '1', 2026, 50000), obs('G', '2', 2026, 70000)]);
  it.each([
    [2000, 2000 + 5_000_000],
    [-1e9, 1e9],
    [Number.NaN, 2026],
    [2025, Number.POSITIVE_INFINITY],
    [2025.5, 2026],
    [1999, 2026],
    [2025, 2101]
  ])('intervalDelta und fixedCohort(%s, %s) → INTERVAL_INVALID ohne Schleife', (a, b) => {
    const t0 = performance.now();
    expect(intervalDelta(p, 'G', a, b).reasons).toEqual(['INTERVAL_INVALID']);
    expect(fixedCohort(p, 'G', a, b).reasons).toEqual(['INTERVAL_INVALID']);
    expect(performance.now() - t0).toBeLessThan(50);
  });
  it('gültige Grenzen 2000–2100 bleiben nutzbar', () => {
    expect(intervalDelta(p, 'G', 2025, 2026).value).not.toBeNull();
    expect(fixedCohort(p, 'G', 2000, 2100).reasons).toEqual(['COHORT_NOT_COMPARABLE', 'YEAR_GAP']);
  });
  it('Aggregatmodus: Jahr außerhalb des Bereichs ist ungültig', () => {
    const a = { groupKey: 'G', year: 1999, basis: 'TOTAL' as const, n: 3, minCents: 1000n, maxCents: 3000n, median2Cents: 4000n };
    expect(checkAggregate(a).reasons).toEqual(['INVALID_VALUE']);
    expect(checkAggregate({ ...a, year: 2026 }).ok).toBe(true);
  });
  it('analyze verwendet DEFAULT_OPTIONS unverändert', () => {
    expect(analyze(p, DEFAULT_OPTIONS).groups).toHaveLength(1);
  });
});
