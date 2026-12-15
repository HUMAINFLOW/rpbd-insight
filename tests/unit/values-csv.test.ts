/** Zahlformat (E-12, I02), Jahre, IDs und CSV nach RFC 4180 (I05). */
import { describe, expect, it } from 'vitest';
import { parseAmountText, parseIdCell, parseXlsxNumber, parseYearCell, localeEvidence } from '../../src/import/values';
import { detectDelimiter, parseCsv } from '../../src/import/csv';
import { ImportError, cellAt } from '../../src/import/base';
import { enc } from '../helpers/build';

const ok = (r: ReturnType<typeof parseAmountText>) => (r.ok ? r.value : r.code);

describe('Beträge mit ausdrücklicher Locale (E-12)', () => {
  it.each([
    ['55.000', 'de', 5500000n],
    ['55.000,50', 'de', 5500050n],
    ['1 234,56', 'de', 123456n],
    ['1 234,56', 'de', 123456n],
    ['55000', 'de', 5500000n],
    ['€ 55.000', 'de', 5500000n],
    ['55.000 EUR', 'de', 5500000n],
    ['-5,00', 'de', -500n],
    ['55,000.50', 'en', 5500050n],
    ['55.5', 'en', 5550n],
    ['007', 'en', 700n]
  ] as const)('%s (%s) → %s Cent', (s, l, v) => expect(ok(parseAmountText(s, l))).toBe(v));

  it.each([
    ['1.234', 'en', 'AMOUNT_AMBIGUOUS'], // in de wäre es 1234
    ['1,234', 'de', 'AMOUNT_AMBIGUOUS'], // in en wäre es 1234
    ['55.5', 'de', 'AMOUNT_INVALID'],
    ['1,23,456', 'en', 'AMOUNT_INVALID'],
    ['1.234,5678', 'de', 'AMOUNT_TOO_MANY_DECIMALS'],
    ['1.234 567,00', 'de', 'AMOUNT_INVALID'], // gemischte Gruppentrenner
    ['1e5', 'en', 'AMOUNT_INVALID'],
    ['$ 100', 'en', 'CURRENCY_NOT_SUPPORTED'],
    ['100 CHF', 'de', 'CURRENCY_NOT_SUPPORTED'],
    ['', 'de', 'AMOUNT_INVALID'],
    ['10000000000000,00', 'de', 'AMOUNT_OUT_OF_RANGE']
  ] as const)('%s (%s) → %s', (s, l, code) => expect(ok(parseAmountText(s, l))).toBe(code));

  it('Locale-Hinweise für den Vorschlag', () => {
    expect(localeEvidence('55.000,50')).toEqual({ de: true, en: false });
    expect(localeEvidence('55,000.50')).toEqual({ de: false, en: true });
    expect(localeEvidence('55000')).toEqual({ de: true, en: true });
  });
});

describe('XLSX-Zahlen (locale-unabhängig)', () => {
  it.each([
    ['55000', 5500000n],
    ['1.2E+5', 12000000n],
    ['0.5', 50n],
    ['-3', -300n]
  ] as const)('%s → %s Cent', (raw, v) => expect(parseXlsxNumber(raw)).toEqual({ ok: true, value: v }));
  it('binäres Gleitkomma-Artefakt wird transparent gerundet', () => {
    expect(parseXlsxNumber('57999.999999999993')).toEqual({ ok: true, value: 5800000n, note: 'CELL_FLOAT_ARTIFACT_ROUNDED' });
  });
  it('echte dritte Nachkommastelle ist ein Fehler, keine stille Rundung', () => {
    expect(parseXlsxNumber('55000.555')).toEqual({ ok: false, code: 'AMOUNT_TOO_MANY_DECIMALS' });
    expect(parseXlsxNumber('1E-3')).toEqual({ ok: false, code: 'AMOUNT_TOO_MANY_DECIMALS' });
    expect(parseXlsxNumber('abc')).toEqual({ ok: false, code: 'AMOUNT_INVALID' });
  });
});

describe('Jahre und IDs', () => {
  it('Jahr: vierstellig, 2000–2100, keine Teilinterpretation', () => {
    expect(parseYearCell({ kind: 'text', text: ' 2026 ' })).toEqual({ ok: true, value: 2026 });
    expect(parseYearCell({ kind: 'number', raw: '2026', isDate: false, formatCode: null })).toEqual({ ok: true, value: 2026 });
    expect(parseYearCell({ kind: 'text', text: '2026abc' })).toMatchObject({ ok: false, code: 'YEAR_INVALID' });
    expect(parseYearCell({ kind: 'number', raw: '2026.5', isDate: false, formatCode: null })).toMatchObject({ ok: false, code: 'YEAR_INVALID' });
    expect(parseYearCell({ kind: 'text', text: '1999' })).toMatchObject({ ok: false, code: 'YEAR_OUT_OF_RANGE' });
    expect(parseYearCell({ kind: 'number', raw: '46000', isDate: true, formatCode: 'builtin:14' })).toMatchObject({ ok: false, code: 'CELL_DATE' });
  });
  it('ID bleibt Text; „001“ als Text unverändert; Zahlzelle mit Format 000 → „001“ mit Hinweis', () => {
    expect(parseIdCell({ kind: 'text', text: '001' })).toEqual({ ok: true, value: '001' });
    expect(parseIdCell({ kind: 'number', raw: '1', isDate: false, formatCode: '000' })).toEqual({ ok: true, value: '001', note: 'ID_NUMERIC_CELL' });
    expect(parseIdCell({ kind: 'number', raw: '1', isDate: false, formatCode: null })).toEqual({ ok: true, value: '1', note: 'ID_NUMERIC_CELL' });
    expect(parseIdCell({ kind: 'number', raw: '1.5', isDate: false, formatCode: null })).toMatchObject({ ok: false, code: 'ID_INVALID' });
    expect(parseIdCell({ kind: 'text', text: 'Max Mustermann' })).toEqual({ ok: true, value: 'Max Mustermann', note: 'ID_LOOKS_LIKE_NAME' });
    expect(parseIdCell({ kind: 'text', text: 'a\u0007b' })).toMatchObject({ ok: false, code: 'ID_INVALID' });
    expect(parseIdCell({ kind: 'empty' })).toMatchObject({ ok: false, code: 'ID_MISSING' });
  });
});

describe('CSV nach RFC 4180', () => {
  const H = 'Gruppe;Mitarbeiter-ID;Jahr;Grundgehalt p.a.;Zulagen p.a.';
  it('Semikolon, BOM, CRLF, verdoppelte Anführungszeichen', () => {
    const r = parseCsv(enc('﻿' + H + '\r\n"Team ""A""";001;2026;"55.000,00";0\r\n'));
    expect(r.delimiter).toBe(';');
    expect(cellAt(r.grid, 1, 0)).toEqual({ kind: 'text', text: 'Team "A"' });
    expect(cellAt(r.grid, 1, 1)).toEqual({ kind: 'text', text: '001' });
    expect(r.grid.rowNumbers).toEqual([1, 2]);
  });
  it('I05: Zeilenumbruch innerhalb von Anführungszeichen bleibt Teil des Feldes; Zeilennummern stimmen', () => {
    const r = parseCsv(enc(`${H}\n"Team\nNord";MA1;2026;50000;0\n"Team\nNord";MA2;2026;60000;0\n`));
    expect(r.grid.rows).toHaveLength(3);
    expect(cellAt(r.grid, 1, 0)).toEqual({ kind: 'text', text: 'Team\nNord' });
    expect(r.grid.rowNumbers).toEqual([1, 2, 4]);
  });
  it('Komma-Trenner werden erkannt; unklare Trenner abgelehnt', () => {
    expect(detectDelimiter('a,b,c\n1,2,3')).toBe(',');
    expect(() => detectDelimiter('a;b,c')).toThrow(ImportError);
    expect(() => detectDelimiter('abc')).toThrow(ImportError);
  });
  it('fehlerhafte Dateien werden mit Code abgewiesen', () => {
    const code = (s: string | Uint8Array): string => {
      try {
        parseCsv(typeof s === 'string' ? enc(s) : s);
        return 'OK';
      } catch (e) {
        return (e as ImportError).issue.code;
      }
    };
    expect(code(`${H}\n"offen;MA1;2026;1;0\n`)).toBe('CSV_UNTERMINATED_QUOTE');
    expect(code(`${H}\n"A"x;MA1;2026;1;0\n`)).toBe('CSV_MALFORMED_QUOTE');
    expect(code(`${H}\nA;MA1;2026\n`)).toBe('CSV_RAGGED_ROW');
    expect(code(`${H}\nA;MA1;2026;1;0;9\n`)).toBe('CSV_RAGGED_ROW');
    expect(code(`${H}\nA;MA1;2026;1;0;\n`)).toBe('OK'); // überzähliges leeres Feld ist zulässig
    expect(code(new Uint8Array([0xff, 0xfe, 0x41, 0x00]))).toBe('CSV_INVALID_UTF8');
    expect(code(new Uint8Array([0x41, 0x3b, 0xc3, 0x28]))).toBe('CSV_INVALID_UTF8');
    expect(code(new Uint8Array(0))).toBe('FILE_EMPTY');
  });
});
