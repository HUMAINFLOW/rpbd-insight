/**
 * Test-Hilfen: deterministische XLSX/ZIP-Erzeugung (fflate.zipSync mit fester Zeit) und gezielte Manipulation.
 */
import { readFileSync } from 'node:fs';
import { zipSync, type Zippable } from 'fflate';
import type { Observation, Project } from '../../src/domain/types';

export const enc = (s: string): Uint8Array => new TextEncoder().encode(s);
export const fixture = (name: string): Uint8Array => new Uint8Array(readFileSync(new URL(`../fixtures/${name}`, import.meta.url)));

const MTIME = new Date(Date.UTC(2026, 0, 1));
export function zip(files: Record<string, Uint8Array | string>, level: 0 | 1 | 6 | 9 = 6): Uint8Array {
  const z: Zippable = {};
  for (const [k, v] of Object.entries(files)) z[k] = [typeof v === 'string' ? enc(v) : v, { level, mtime: MTIME }];
  return zipSync(z, { mtime: MTIME });
}

export type CellSpec = string | number | null | { t?: string; s?: number; f?: string; v?: string; is?: string; raw?: string };

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const colName = (c: number): string => {
  let s = '';
  let n = c + 1;
  while (n > 0) {
    s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
};

export function sheetXml(rows: CellSpec[][]): string {
  const body = rows
    .map((row, r) => {
      const cells = row
        .map((c, ci) => {
          if (c === null) return '';
          const ref = `${colName(ci)}${r + 1}`;
          if (typeof c === 'string') return `<c r="${ref}" t="inlineStr"><is><t>${esc(c)}</t></is></c>`;
          if (typeof c === 'number') return `<c r="${ref}"><v>${c}</v></c>`;
          if (c.raw !== undefined) return c.raw;
          const t = c.t ? ` t="${c.t}"` : '';
          const s = c.s !== undefined ? ` s="${c.s}"` : '';
          const f = c.f !== undefined ? `<f>${esc(c.f)}</f>` : '';
          const v = c.v !== undefined ? `<v>${esc(c.v)}</v>` : '';
          const is = c.is !== undefined ? `<is><t>${esc(c.is)}</t></is>` : '';
          return `<c r="${ref}"${t}${s}>${f}${v}${is}</c>`;
        })
        .join('');
      return `<row r="${r + 1}">${cells}</row>`;
    })
    .join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${body}</sheetData></worksheet>`;
}

export interface XlsxSpec {
  sheets?: { name: string; xml: string; state?: string }[];
  sharedStrings?: string;
  styles?: string;
  contentTypes?: string;
  workbookExtra?: string;
  relsExtra?: string;
  extraParts?: Record<string, Uint8Array | string>;
  omit?: string[];
}

const NS_R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const REL_WS = `${NS_R}/worksheet`;

export function buildXlsx(spec: XlsxSpec): Uint8Array {
  const sheets = spec.sheets ?? [];
  const files: Record<string, Uint8Array | string> = {
    '[Content_Types].xml':
      spec.contentTypes ??
      `<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/></Types>`,
    '_rels/.rels': `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${NS_R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${NS_R}"><sheets>${sheets
      .map((s, i) => `<sheet name="${esc(s.name)}" sheetId="${i + 1}"${s.state ? ` state="${s.state}"` : ''} r:id="rId${i + 1}"/>`)
      .join('')}</sheets>${spec.workbookExtra ?? ''}</workbook>`,
    'xl/_rels/workbook.xml.rels': `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets
      .map((_, i) => `<Relationship Id="rId${i + 1}" Type="${REL_WS}" Target="worksheets/sheet${i + 1}.xml"/>`)
      .join('')}${spec.sharedStrings ? `<Relationship Id="rIdSS" Type="${NS_R}/sharedStrings" Target="sharedStrings.xml"/>` : ''}${spec.styles ? `<Relationship Id="rIdST" Type="${NS_R}/styles" Target="styles.xml"/>` : ''}${spec.relsExtra ?? ''}</Relationships>`
  };
  sheets.forEach((s, i) => (files[`xl/worksheets/sheet${i + 1}.xml`] = s.xml));
  if (spec.sharedStrings) files['xl/sharedStrings.xml'] = spec.sharedStrings;
  if (spec.styles) files['xl/styles.xml'] = spec.styles;
  Object.assign(files, spec.extraParts ?? {});
  for (const o of spec.omit ?? []) delete files[o];
  return zip(files);
}

/** Langformat-Blatt mit Kopfzeile. */
export const longSheet = (rows: CellSpec[][]): string =>
  sheetXml([['Gruppe', 'Mitarbeiter-ID', 'Jahr', 'Grundgehalt p.a.', 'Zulagen p.a.'], ...rows]);
export const xlsxLong = (rows: CellSpec[][], extra: Omit<XlsxSpec, 'sheets'> = {}): Uint8Array =>
  buildXlsx({ ...extra, sheets: [{ name: 'Daten', xml: longSheet(rows) }] });

/** Stile: Index 0 = Standard, 1 = Datum (numFmtId 14), 2 = "000", 3 = eigenes Datumsformat. */
export const STYLES = `<?xml version="1.0" encoding="UTF-8"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="2"><numFmt numFmtId="164" formatCode="000"/><numFmt numFmtId="165" formatCode="dd/mm/yyyy;@"/></numFmts><cellXfs count="4"><xf numFmtId="0"/><xf numFmtId="14"/><xf numFmtId="164"/><xf numFmtId="165"/></cellXfs></styleSheet>`;

// ---------- ZIP-Manipulation (für Sicherheitstests)

export interface CdEntry {
  name: string;
  cdOffset: number;
  localOffset: number;
}
const rd16 = (b: Uint8Array, o: number): number => b[o]! | (b[o + 1]! << 8);
const rd32 = (b: Uint8Array, o: number): number => (b[o]! | (b[o + 1]! << 8) | (b[o + 2]! << 16) | (b[o + 3]! << 24)) >>> 0;
export const wr16 = (b: Uint8Array, o: number, v: number): void => {
  b[o] = v & 0xff;
  b[o + 1] = (v >>> 8) & 0xff;
};
export const wr32 = (b: Uint8Array, o: number, v: number): void => {
  for (let i = 0; i < 4; i++) b[o + i] = (v >>> (8 * i)) & 0xff;
};

export function eocdOffset(b: Uint8Array): number {
  for (let i = b.length - 22; i >= 0; i--) if (rd32(b, i) === 0x06054b50) return i;
  throw new Error('no eocd');
}
export function centralEntries(b: Uint8Array): CdEntry[] {
  const e = eocdOffset(b);
  const n = rd16(b, e + 10);
  let p = rd32(b, e + 16);
  const out: CdEntry[] = [];
  for (let i = 0; i < n; i++) {
    const nlen = rd16(b, p + 28);
    const xlen = rd16(b, p + 30);
    const clen = rd16(b, p + 32);
    out.push({ name: new TextDecoder().decode(b.subarray(p + 46, p + 46 + nlen)), cdOffset: p, localOffset: rd32(b, p + 42) });
    p += 46 + nlen + xlen + clen;
  }
  return out;
}
export const entry = (b: Uint8Array, name: string): CdEntry => {
  const e = centralEntries(b).find((x) => x.name === name);
  if (!e) throw new Error('entry ' + name);
  return e;
};

// ---------- Projekt-Fixtures

export function obs(groupKey: string, employeeId: string, year: number, base: number | bigint, allowance: number | bigint | null = 0): Observation {
  const c = (x: number | bigint): bigint => (typeof x === 'bigint' ? x : BigInt(Math.round(x * 100)));
  return { groupKey, employeeId, year, baseCents: c(base), allowanceCents: allowance === null ? null : c(allowance) };
}
export function project(observations: Observation[], extra: Partial<Project> = {}): Project {
  return { schemaVersion: 'RPBD-PROJECT-1', currency: 'EUR', idMode: 'perGroup', groups: [], observations, ...extra };
}

/** Tiefes Einfrieren, um Mutationen in Tests sichtbar zu machen. */
export function deepFreeze<T>(o: T): T {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) {
    Object.freeze(o);
    for (const v of Object.values(o as Record<string, unknown>)) deepFreeze(v);
  }
  return o;
}

/** PAPER-1: Logara (2026), Tabellen 3–4 (Gesamt = Gehalt + geldwerter Vorteil; „–“ als 0). */
export const PAPER_1: Observation[] = [
  obs('A', '1', 2023, 70000), obs('A', '2', 2023, 50000),
  obs('A', '1', 2024, 77000), obs('A', '2', 2024, 55000), obs('A', '3', 2024, 53000, 5000),
  obs('A', '1', 2025, 80000), obs('A', '2', 2025, 60000), obs('A', '3', 2025, 55000, 5000),
  obs('B', '4', 2023, 55000), obs('B', '5', 2023, 58500), obs('B', '6', 2023, 62000),
  obs('B', '4', 2024, 57000), obs('B', '5', 2024, 59000), obs('B', '6', 2024, 62000),
  obs('B', '4', 2025, 60000, 2000), obs('B', '5', 2025, 60000, 2000), obs('B', '6', 2025, 63000, 2000)
];
