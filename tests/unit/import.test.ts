/** Importvalidierung und atomarer Commit: Spez. §3.2, §3.5, Tests I01–I05, Policy D-01…D-11, E-07, E-12. */
import { describe, expect, it } from 'vitest';
import { commitImport, importFile, type ImportOptions } from '../../src/import/pipeline';
import { analyze } from '../../src/engine/analyze';
import { LIMITS } from '../../src/import/base';
import { deepFreeze, enc, xlsxLong } from '../helpers/build';

const H = 'Gruppe;Mitarbeiter-ID;Jahr;Grundgehalt p.a.;Zulagen p.a.';
const csv = (body: string, o: Partial<ImportOptions> = {}) => importFile(enc(`${H}\n${body}`), { fileName: 'daten.csv', locale: 'de', idMode: 'perGroup', ...o });
const codes = (p: ReturnType<typeof csv>) => p.issues.map((i) => i.code);

describe('Pflichtfelder und Beträge (D-01 … D-03, I03)', () => {
  it('gültige CSV wird vollständig übernommen', () => {
    const p = csv('A;001;2026;"55.000,00";0\nA;002;2026;60.000;\n');
    expect(p.ok).toBe(true);
    expect(p.format).toBe('csv-long');
    expect(p.observations.map((o) => [o.employeeId, o.baseCents, o.allowanceCents])).toEqual([['001', 5500000n, 0n], ['002', 6000000n, null]]);
    expect(codes(p)).toEqual(['ALLOWANCE_UNKNOWN']); // leer = unbekannt, nicht 0
  });
  it('I03: 0- oder negatives Grundgehalt, negative Zulage, fehlendes Grundgehalt, ungültiges Jahr', () => {
    const p = csv('A;1;2026;0;0\nA;2;2026;-5.000;0\nA;3;2026;50.000;-1\nA;4;2026;;100\nA;5;2026abc;50.000;0\nA;6;1999;50.000;0\n;7;2026;1.000;0\nA;;2026;1.000;0\n');
    expect(p.ok).toBe(false);
    expect(p.observations).toEqual([]);
    expect(p.issues.map((i) => [i.row, i.code])).toEqual([
      [2, 'BASE_NON_POSITIVE'],
      [3, 'BASE_NON_POSITIVE'],
      [4, 'ALLOWANCE_NEGATIVE'],
      [5, 'BASE_MISSING'],
      [6, 'YEAR_INVALID'],
      [7, 'YEAR_OUT_OF_RANGE'],
      [8, 'GROUP_MISSING'],
      [9, 'ID_MISSING']
    ]);
  });
  it('Fehlermeldungen enthalten Zeile und Spalte, aber keine Gehaltswerte', () => {
    const p = csv('A;1;2026;12,345;0\n');
    const i = p.issues[0]!;
    expect(i).toMatchObject({ code: 'AMOUNT_AMBIGUOUS', row: 2, column: 'D', params: { validIn: 'en' } });
    expect(JSON.stringify(p.issues)).not.toContain('12,345');
  });
  it('ungewöhnliche Beträge werden markiert, nicht verändert', () => {
    const p = csv('A;1;2026;500;0\nA;2;2026;60.000;0\n');
    expect(p.ok).toBe(true);
    expect(codes(p)).toEqual(['AMOUNT_IMPLAUSIBLE']);
    expect(p.observations[0]!.baseCents).toBe(50000n);
  });
});

describe('I01: doppelte Schlüssel – Fehler statt stillem Überschreiben', () => {
  it('Gruppe/ID/Jahr doppelt → DUPLICATE_KEY mit Verweis auf die erste Zeile', () => {
    const p = csv('A;MA1;2026;50.000;0\nA;MA2;2026;60.000;0\nA;MA1;2026;90.000;0\n');
    expect(p.ok).toBe(false);
    expect(p.issues).toContainEqual(expect.objectContaining({ code: 'DUPLICATE_KEY', row: 4, params: { firstRow: 2 } }));
    expect(p.observations.find((o) => o.employeeId === 'MA1')!.baseCents).toBe(5000000n); // erster Wert bleibt, kein Commit möglich
    expect(commitImport(null, p, 'replace').ok).toBe(false);
  });
});

describe('I02 / E-12: Locale ausdrücklich, Mehrdeutigkeit abgewiesen, Vorschlag aus dem Inhalt', () => {
  it('„1.234“ ist in de 1.234 €, in en mehrdeutig', () => {
    expect(csv('A;1;2026;1.234;0\nA;2;2026;2.000;0\n').observations[0]!.baseCents).toBe(123400n);
    expect(codes(csv('A;1;2026;1.234;0\n', { locale: 'en' }))).toContain('AMOUNT_AMBIGUOUS');
  });
  it('Vorschlag de/en und Konflikt bei gemischten Formaten', () => {
    expect(csv('A;1;2026;"55.000,50";0\n').suggestions.locale).toBe('de');
    expect(csv('A;1;2026;"55,000.50";0\n', { locale: 'en' }).suggestions.locale).toBe('en');
    expect(codes(csv('A;1;2026;"55.000,50";0\nA;2;2026;"55,000.50";0\n'))).toContain('LOCALE_CONFLICT');
  });
});

describe('E-07: ID-Modus', () => {
  const body = 'A;MA1;2026;50.000;0\nA;MA2;2026;60.000;0\nB;MA1;2026;55.000;0\nB;MA2;2026;65.000;0\n';
  it('global: gleiche ID in zwei Gruppen im selben Jahr → Konflikt + Vorschlag „je Gruppe“', () => {
    const p = csv(body, { idMode: 'global' });
    expect(p.ok).toBe(false);
    expect(codes(p).filter((c) => c === 'ID_MULTI_GROUP_SAME_YEAR')).toHaveLength(2);
    expect(p.suggestions.idMode).toBe('perGroup');
  });
  it('nach Bestätigung „je Gruppe“ fehlerfrei', () => {
    const p = csv(body, { idMode: 'perGroup' });
    expect(p.ok).toBe(true);
    expect(p.idMode).toBe('perGroup');
  });
  it('global: Gruppenwechsel über Jahre wird als Hinweis ausgewiesen', () => {
    const p = csv('A;P1;2025;50.000;0\nA;P2;2025;60.000;0\nB;P1;2026;50.000;0\nA;P2;2026;60.000;0\n', { idMode: 'global' });
    expect(p.ok).toBe(true);
    expect(p.issues).toContainEqual(expect.objectContaining({ code: 'ID_GROUP_CHANGE', params: { count: 1 } }));
  });
});

describe('Kopfzeile, Spalten, Gruppen', () => {
  it('englische Kopfzeile, Gruppen-ID-Spalte, nicht benötigte Spalten ignoriert und nicht gespeichert (D-07)', () => {
    const p = importFile(enc('Group,Group ID,Employee ID,Year,Base salary,Allowances,Name,Gender\nTeam A,G1,1,2026,"50,000.00",0,Erika Muster,f\nTeam A,G1,2,2026,60000,0,Max Muster,m\n'), {
      fileName: 'x.csv',
      locale: 'en',
      idMode: 'perGroup'
    });
    expect(p.ok).toBe(true);
    expect(p.ignoredColumns).toEqual(['Name', 'Gender']);
    expect(p.groups).toEqual([{ key: 'G1', label: 'Team A' }]);
    expect(JSON.stringify(p.observations, (_k, v) => (typeof v === 'bigint' ? v.toString() : v))).not.toMatch(/Erika|Max|"f"|"m"/);
  });
  it('gleiche Gruppen-ID mit unterschiedlichen Bezeichnungen ist ein Fehler; Groß-/Kleinschreibung wird gewarnt', () => {
    const p = importFile(enc('Gruppe;Gruppen-ID;Mitarbeiter-ID;Jahr;Grundgehalt\nTeam A;G1;1;2026;1000\nTeam B;G1;2;2026;2000\n'), { fileName: 'x.csv', locale: 'de', idMode: 'perGroup' });
    expect(codes(p)).toContain('GROUP_ID_LABEL_CONFLICT');
    expect(codes(csv('Team A;1;2026;1.000;0\nteam a;2;2026;2.000;0\n'))).toContain('GROUP_NEAR_DUPLICATE');
  });
  it('fehlende Zulagenspalte: alle Zulagen unbekannt → TOTAL blockiert, BASE möglich', () => {
    const p = importFile(enc('Gruppe;Mitarbeiter-ID;Jahr;Grundgehalt\nA;1;2026;50.000\nA;2;2026;60.000\n'), { fileName: 'x.csv', locale: 'de', idMode: 'perGroup' });
    expect(p.ok).toBe(true);
    const c = commitImport(null, p, 'replace');
    if (!c.ok) throw new Error();
    expect(analyze(c.project).groups[0]!.years[0]!.reasons).toEqual(['MISSING_COMPONENT']);
    expect(analyze(c.project, { ...analyze(c.project).options, epsilon: { n: 1n, d: 100n }, basis: 'BASE', totalPolicy: 'block', quantileMinN: 10 }).groups[0]!.years[0]!.rpbd).not.toBeNull();
  });
  it('keine Kopfzeile → HEADER_NOT_FOUND; doppelte Spalte → HEADER_DUPLICATE', () => {
    expect(codes(importFile(enc('a;b;c\n1;2;3\n'), { fileName: 'x.csv', locale: 'de', idMode: 'perGroup' }))).toEqual(['HEADER_NOT_FOUND']);
    expect(codes(importFile(enc('Gruppe;Jahr;Mitarbeiter-ID;Grundgehalt;Gehalt\nA;2026;1;1;1\n'), { fileName: 'x.csv', locale: 'de', idMode: 'perGroup' }))).toEqual(['HEADER_DUPLICATE']);
  });
  it('Zeilenlimit (E-13) wird durchgesetzt', () => {
    const rows = Array.from({ length: 30 }, (_, i) => `A;${i};2026;1.000;0`).join('\n');
    const p = importFile(enc(`${H}\n${rows}\n`), { fileName: 'x.csv', locale: 'de', idMode: 'perGroup' }, { ...LIMITS, dataRows: 20 });
    expect(codes(p)).toEqual(['ROW_LIMIT_EXCEEDED']);
  });
});

describe('I04: atomarer Commit, Ersetzen und Zusammenführen', () => {
  const p1 = csv('A;1;2025;50.000;0\nA;2;2025;60.000;0\n');
  const c1 = commitImport(null, p1, 'replace');
  if (!c1.ok) throw new Error('setup');
  const project = deepFreeze(c1.project);
  it('fehlerhafte Vorschau wird nie übernommen; bestehendes Projekt unverändert', () => {
    const bad = csv('A;1;2026;x;0\n');
    const before = JSON.stringify(project, (_k, v) => (typeof v === 'bigint' ? v.toString() : v));
    expect(commitImport(project, bad, 'merge').ok).toBe(false);
    expect(JSON.stringify(project, (_k, v) => (typeof v === 'bigint' ? v.toString() : v))).toBe(before);
  });
  it('Zusammenführen ergänzt neue Beobachtungen, identische werden nicht verdoppelt', () => {
    const p2 = csv('A;1;2025;50.000;0\nA;1;2026;51.000;0\nA;2;2026;61.000;0\n');
    const c = commitImport(project, p2, 'merge');
    expect(c.ok && c.project.observations.length).toBe(4);
  });
  it('widersprüchliche Werte beim Zusammenführen → Konfliktliste, kein Teil-Commit', () => {
    const p3 = csv('A;1;2025;55.000;0\nA;3;2025;70.000;0\n');
    const c = commitImport(project, p3, 'merge');
    expect(c.ok).toBe(false);
    if (!c.ok) expect(c.conflicts).toEqual([expect.objectContaining({ code: 'MERGE_CONFLICT', row: 2 })]);
  });
  it('unterschiedlicher ID-Modus ist ein Konflikt', () => {
    const c = commitImport(project, csv('A;9;2025;50.000;0\n', { idMode: 'global' }), 'merge');
    expect(c.ok).toBe(false);
  });
});

describe('XLSX-Langformat Ende-zu-Ende', () => {
  it('Import und Analyse aus einer erzeugten XLSX', () => {
    const p = importFile(xlsxLong([['A', 'P1', 2026, 50000, 0], ['A', 'P2', 2026, 70000, 0]] as never[][]), { fileName: 'x.xlsx', locale: 'de', idMode: 'perGroup' });
    expect(p.ok).toBe(true);
    const c = commitImport(null, p, 'replace');
    expect(c.ok && analyze(c.project).groups[0]!.years[0]!.rpbd).toEqual({ n: 1n, d: 3n });
  });
});
