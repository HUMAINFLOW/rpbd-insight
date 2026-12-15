/**
 * Sicherheit des eigenen XLSX-Lesers (Nachtrag N1.3 Nr. 2, ADR-0002):
 * tatsächliche Entpackgrößen, fehlerhafte/manipulierte Archive, XML ohne DTD/Entitäten,
 * externe Referenzen, nicht unterstützte Zelltypen, Makros.
 */
import { describe, expect, it } from 'vitest';
import { ImportError, LIMITS, cellAt } from '../../src/import/base';
import { crc32, extractEntry, readZip } from '../../src/import/zip';
import { scanXml } from '../../src/import/xml';
import { readXlsx } from '../../src/import/xlsx';
import { importFile } from '../../src/import/pipeline';
import { buildXlsx, enc, entry, eocdOffset, sheetXml, STYLES, wr16, wr32, xlsxLong, zip } from '../helpers/build';

const codeOf = (fn: () => unknown): string => {
  try {
    fn();
    return 'OK';
  } catch (e) {
    if (e instanceof ImportError) return e.issue.code;
    throw e;
  }
};
const importCodes = (bytes: Uint8Array, name = 'x.xlsx') => importFile(bytes, { fileName: name, locale: 'de', idMode: 'perGroup' }).issues.map((i) => i.code);

describe('ZIP – Grundfunktion', () => {
  it('CRC-32 Referenzwert', () => expect(crc32(enc('123456789'))).toBe(0xcbf43926));
  it('liest stored und deflate', () => {
    for (const level of [0, 6] as const) {
      const z = readZip(zip({ 'a.txt': 'hallo', 'b/c.xml': '<x/>' }, level));
      expect(new TextDecoder().decode(extractEntry(z, 'a.txt', { remaining: 1000 }))).toBe('hallo');
      expect([...z.entries.keys()]).toEqual(['a.txt', 'b/c.xml']);
    }
  });
});

describe('ZIP – Entpackgrenzen zählen tatsächliche Bytes (Zip-Bombe)', () => {
  const bomb = zip({ 'bomb.bin': new Uint8Array(60 * 1024 * 1024) }, 9); // 60 MiB Nullen → wenige KiB komprimiert
  it('komprimierte Bombe ist klein, Entpacken bricht beim Limit ab', () => {
    expect(bomb.length).toBeLessThan(200_000);
    const z = readZip(bomb);
    const t0 = performance.now();
    expect(codeOf(() => extractEntry(z, 'bomb.bin', { remaining: LIMITS.totalUncompressedBytes }))).toBe('ZIP_ENTRY_TOO_LARGE');
    expect(performance.now() - t0).toBeLessThan(5000);
  });
  it('gefälschte, kleine Größenangabe im Zentralverzeichnis schützt NICHT vor dem Limit', () => {
    const b = bomb.slice();
    wr32(b, entry(b, 'bomb.bin').cdOffset + 24, 100); // angeblich 100 Byte
    expect(codeOf(() => extractEntry(readZip(b), 'bomb.bin', { remaining: LIMITS.totalUncompressedBytes }))).toBe('ZIP_ENTRY_TOO_LARGE');
  });
  it('gefälschte Größe unterhalb des Limits wird als Manipulation erkannt', () => {
    const b = zip({ 'a.bin': new Uint8Array(5000) });
    wr32(b, entry(b, 'a.bin').cdOffset + 24, 100);
    expect(codeOf(() => extractEntry(readZip(b), 'a.bin', { remaining: 1e6 }))).toBe('ZIP_SIZE_MISMATCH');
  });
  it('Budget gilt über alle Teile hinweg', () => {
    const z = readZip(zip({ 'a.bin': new Uint8Array(600), 'b.bin': new Uint8Array(600) }));
    const budget = { remaining: 1000 };
    extractEntry(z, 'a.bin', budget);
    expect(codeOf(() => extractEntry(z, 'b.bin', budget))).toBe('ZIP_ENTRY_TOO_LARGE');
  });
  it('XLSX mit Bomben-Tabellenblatt wird über die Pipeline sicher abgewiesen', () => {
    const big = '<?xml version="1.0"?><worksheet><sheetData>' + ' '.repeat(55 * 1024 * 1024) + '</sheetData></worksheet>';
    const x = buildXlsx({ sheets: [{ name: 'Daten', xml: big }] });
    expect(x.length).toBeLessThan(LIMITS.fileBytes);
    expect(importCodes(x)).toEqual(['ZIP_ENTRY_TOO_LARGE']);
  });
});

describe('ZIP – fehlerhafte und manipulierte Archive', () => {
  const base = (): Uint8Array => zip({ 'a.txt': 'hallo welt', 'b.txt': 'zweiter teil' });
  it('CRC-Fehler', () => {
    const b = base();
    wr32(b, entry(b, 'a.txt').cdOffset + 16, 0x12345678);
    expect(codeOf(() => extractEntry(readZip(b), 'a.txt', { remaining: 1e6 }))).toBe('ZIP_CRC_MISMATCH');
  });
  it('Verschlüsselung, unbekannte Methode, ZIP64, mehrteilig', () => {
    let b = base();
    wr16(b, entry(b, 'a.txt').cdOffset + 8, 1);
    expect(codeOf(() => readZip(b))).toBe('ZIP_ENCRYPTED');
    b = base();
    wr16(b, entry(b, 'a.txt').cdOffset + 10, 12);
    expect(codeOf(() => readZip(b))).toBe('ZIP_UNSUPPORTED_METHOD');
    b = base();
    wr16(b, eocdOffset(b) + 10, 0xffff);
    expect(codeOf(() => readZip(b))).toBe('ZIP64_UNSUPPORTED');
    b = base();
    wr16(b, eocdOffset(b) + 4, 1);
    expect(codeOf(() => readZip(b))).toBe('ZIP_MULTIDISK_UNSUPPORTED');
  });
  it('lokaler Kopf widerspricht dem Zentralverzeichnis', () => {
    const b = base();
    const e = entry(b, 'b.txt');
    b[e.localOffset + 30] = 'x'.charCodeAt(0);
    expect(codeOf(() => readZip(b))).toBe('ZIP_HEADER_MISMATCH');
  });
  it('doppelte Teilnamen (Parser-Differenz-Angriff)', () => {
    const b = base();
    const e = entry(b, 'b.txt');
    b[e.cdOffset + 46] = 'a'.charCodeAt(0);
    b[e.localOffset + 30] = 'a'.charCodeAt(0);
    expect(codeOf(() => readZip(b))).toBe('ZIP_DUPLICATE_ENTRY');
  });
  it('abgeschnittene Datei, beschädigte Deflate-Daten, zu viele Einträge', () => {
    const b = base();
    expect(codeOf(() => readZip(b.subarray(0, b.length - 30)))).toBe('ZIP_CORRUPT');
    const d = zip({ 'a.txt': 'x'.repeat(5000) + 'y'.repeat(5000) });
    const e = entry(d, 'a.txt');
    for (let i = 0; i < 8; i++) d[e.localOffset + 40 + i] = 0xff;
    expect(['ZIP_CORRUPT', 'ZIP_CRC_MISMATCH', 'ZIP_SIZE_MISMATCH']).toContain(codeOf(() => extractEntry(readZip(d), 'a.txt', { remaining: 1e6 })));
    const many = zip(Object.fromEntries(Array.from({ length: 5 }, (_, i) => [`f${i}`, 'x'])));
    expect(codeOf(() => readZip(many, { ...LIMITS, zipEntries: 3 }))).toBe('ZIP_TOO_MANY_ENTRIES');
  });
  it('Dateigröße über 10 MiB wird vor jeder Verarbeitung abgewiesen', () => {
    expect(importCodes(new Uint8Array(LIMITS.fileBytes + 1))).toEqual(['FILE_TOO_LARGE']);
  });
  it('altes .xls/verschlüsselte Datei (OLE) und Unbekanntes', () => {
    const ole = new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, 0, 0]);
    expect(importCodes(ole)).toEqual(['FILE_FORMAT_LEGACY_XLS']);
    expect(importCodes(enc('hallo'), 'x.xlsx')).toEqual(['FILE_FORMAT_UNKNOWN']);
  });
});

describe('XML – keine DTD, keine Entitäten, Wohlgeformtheit', () => {
  const scan = (x: string) => codeOf(() => scanXml(x, {}));
  it('Billion Laughs und externe Entitäten (XXE) werden vor jeder Auswertung abgewiesen', () => {
    expect(scan('<?xml version="1.0"?><!DOCTYPE lolz [<!ENTITY lol "lol"><!ENTITY lol2 "&lol;&lol;">]><a>&lol2;</a>')).toBe('XML_DTD_NOT_ALLOWED');
    expect(scan('<?xml version="1.0"?><!DOCTYPE a [<!ENTITY x SYSTEM "file:///etc/passwd">]><a>&x;</a>')).toBe('XML_DTD_NOT_ALLOWED');
  });
  it('unbekannte Entität, ungültige Zeichenreferenz', () => {
    expect(scan('<a>&nbsp;</a>')).toBe('XML_ENTITY_UNKNOWN');
    expect(scan('<a>&#0;</a>')).toBe('XML_MALFORMED');
    let t = '';
    scanXml('<a x="&lt;&#65;&#x42;">&amp;<![CDATA[<c>]]></a>', { open: (_n, a) => (t += a.x), text: (s) => (t += s) });
    expect(t).toBe('<AB&<c>');
  });
  it('Wohlgeformtheit, doppelte Attribute, zwei Wurzeln, Tiefe', () => {
    expect(scan('<a><b></a></b>')).toBe('XML_MALFORMED');
    expect(scan('<a x="1" x="2"/>')).toBe('XML_MALFORMED');
    expect(scan('<a/><b/>')).toBe('XML_MALFORMED');
    expect(scan('<a>')).toBe('XML_MALFORMED');
    expect(scan('text<a/>')).toBe('XML_MALFORMED');
    expect(scan('<a>'.repeat(65) + '</a>'.repeat(65))).toBe('XML_TOO_DEEP');
    expect(scan('<?xml version="1.0" encoding="ISO-8859-1"?><a/>')).toBe('XML_ENCODING_UNSUPPORTED');
  });
  it('DTD im Tabellenblatt einer XLSX wird über die Pipeline abgewiesen', () => {
    const x = buildXlsx({ sheets: [{ name: 'Daten', xml: '<?xml version="1.0"?><!DOCTYPE w [<!ENTITY e "x">]><worksheet/>' }] });
    expect(importCodes(x)).toEqual(['XML_DTD_NOT_ALLOWED']);
  });
  it('UTF-16-kodierte Teile werden abgewiesen', () => {
    const utf16 = new Uint8Array([0xff, 0xfe, 0x3c, 0x00, 0x61, 0x00, 0x2f, 0x00, 0x3e, 0x00]);
    const x = buildXlsx({ sheets: [{ name: 'Daten', xml: 'x' }], extraParts: { 'xl/worksheets/sheet1.xml': utf16 } });
    expect(importCodes(x)).toEqual(['XML_ENCODING_UNSUPPORTED']);
  });
});

describe('XLSX – Umfang und sichere Behandlung', () => {
  const row = (base: unknown, allowance: unknown = 0) => ['G', 'P1', 2026, base, allowance] as never[];
  it('Formelzellen, Fehlerwerte, Wahrheitswerte, Datum und unbekannte Typen in Betragsspalten → Fehler, nie ausgewertet', () => {
    const cases: [unknown, string][] = [
      [{ f: 'SUM(A1:A2)', v: '50000' }, 'CELL_FORMULA'],
      [{ raw: '<c r="D2"><f t="shared" si="0"/><v>50000</v></c>' }, 'CELL_FORMULA'],
      [{ t: 'e', v: '#DIV/0!' }, 'CELL_ERROR'],
      [{ t: 'b', v: '1' }, 'CELL_BOOLEAN'],
      [{ t: 'd', v: '2026-01-01' }, 'CELL_DATE'],
      [{ v: '46000', s: 1 }, 'CELL_DATE'],
      [{ v: '46000', s: 3 }, 'CELL_DATE'],
      [{ t: 'zz', v: '1' }, 'CELL_UNSUPPORTED_TYPE']
    ];
    for (const [cell, code] of cases) {
      const codes = importCodes(xlsxLong([row(cell)], { styles: STYLES }));
      expect(codes, JSON.stringify(cell)).toContain(code);
    }
  });
  it('Inline-Strings, gemeinsame Zeichenketten mit Rich Text/Phonetik und _xHHHH_-Escapes', () => {
    const ss = `<?xml version="1.0"?><sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><si><t>Gruppe</t></si><si><r><t>Team </t></r><r><t>Nord</t></r><rPh><t>ignoriert</t></rPh></si><si><t>MA_x0031_</t></si></sst>`;
    const xml = sheetXml([
      [{ t: 's', v: '0' }, 'Mitarbeiter-ID', 'Jahr', 'Grundgehalt p.a.', 'Zulagen p.a.'],
      [{ t: 's', v: '1' }, { t: 's', v: '2' }, 2026, 50000, 0]
    ]);
    const r = readXlsx(buildXlsx({ sheets: [{ name: 'Daten', xml }], sharedStrings: ss }));
    expect(cellAt(r.grid, 1, 0)).toEqual({ kind: 'text', text: 'Team Nord' });
    expect(cellAt(r.grid, 1, 1)).toEqual({ kind: 'text', text: 'MA1' });
  });
  it('externe Verknüpfungen und Beziehungen werden ignoriert und gemeldet, nie abgerufen', () => {
    const x = xlsxLong([row(50000), ['G', 'P2', 2026, 60000, 0] as never[]], {
      workbookExtra: '<externalReferences><externalReference r:id="rIdX"/></externalReferences>',
      relsExtra: '<Relationship Id="rIdX" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/externalLinkPath" Target="https://example.invalid/x.xlsx" TargetMode="External"/>'
    });
    const p = importFile(x, { fileName: 'x.xlsx', locale: 'de', idMode: 'perGroup' });
    expect(p.ok).toBe(true);
    expect(p.issues.map((i) => i.code)).toEqual(expect.arrayContaining(['XLSX_EXTERNAL_LINKS_IGNORED', 'XLSX_EXTERNAL_RELATIONSHIP_IGNORED']));
  });
  it('Makro-Arbeitsmappen werden abgewiesen', () => {
    const ct = '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Override PartName="/xl/workbook.xml" ContentType="application/vnd.ms-excel.sheet.macroEnabled.main+xml"/></Types>';
    expect(importCodes(xlsxLong([row(1)], { contentTypes: ct }))).toEqual(['XLSX_MACRO_WORKBOOK']);
    expect(importCodes(xlsxLong([row(1)], { extraParts: { 'xl/vbaProject.bin': new Uint8Array(10) } }))).toEqual(['XLSX_MACRO_WORKBOOK']);
  });
  it('fehlende Pflichtteile, ungültige Zellbezüge, Blattauswahl', () => {
    expect(importCodes(xlsxLong([row(1)], { omit: ['xl/workbook.xml'] }))).toEqual(['XLSX_PART_MISSING']);
    expect(importCodes(buildXlsx({ sheets: [{ name: 'Daten', xml: '<worksheet><sheetData><row r="1"><c r="1A"><v>1</v></c></row></sheetData></worksheet>' }] }))).toEqual(['XLSX_CELL_REF_INVALID']);
    expect(importCodes(buildXlsx({ sheets: [] }))).toEqual(['XLSX_NO_SHEETS']);
    const two = buildXlsx({ sheets: [{ name: 'Info', xml: sheetXml([['x']]) }, { name: 'Daten', xml: sheetXml([['Gruppe', 'Mitarbeiter-ID', 'Jahr', 'Grundgehalt'], ['G', 'a', 2026, 1000], ['G', 'b', 2026, 2000]]) }] });
    const p = importFile(two, { fileName: 'x.xlsx', locale: 'de', idMode: 'perGroup' });
    expect(p.sheet).toBe('Daten');
    expect(p.sheets).toEqual(['Info', 'Daten']);
    expect(importFile(two, { fileName: 'x.xlsx', locale: 'de', idMode: 'perGroup', sheetName: 'Fehlt' }).issues.map((i) => i.code)).toEqual(['XLSX_SHEET_NOT_FOUND']);
  });
  it('ID als Zahl mit Format "000" → "001" mit Hinweis; Gleitkomma-Artefakt transparent', () => {
    const x = xlsxLong([['G', { v: '1', s: 2 }, 2026, { v: '57999.999999999993' }, 0] as never[], ['G', 'P2', 2026, 60000, 0] as never[]], { styles: STYLES });
    const p = importFile(x, { fileName: 'x.xlsx', locale: 'de', idMode: 'perGroup' });
    expect(p.ok).toBe(true);
    expect(p.observations.find((o) => o.employeeId === '001')?.baseCents).toBe(5800000n);
    expect(p.issues.map((i) => i.code)).toEqual(expect.arrayContaining(['ID_NUMERIC_CELL', 'CELL_FLOAT_ARTIFACT_ROUNDED']));
  });
});
