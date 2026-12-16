/**
 * Tabellenexporte (AP04, Spez. §7.3): CSV und XLSX, ohne Formeln und gegen Formula Injection gesichert.
 *  - CSV: UTF-8 mit BOM, Semikolon, CRLF, RFC-4180-Maskierung. Textzellen, die mit =, +, -, @, Tab oder CR beginnen,
 *    erhalten ein vorangestelltes Apostroph (OWASP); reine Zahlen bleiben Zahlen.
 *  - XLSX: minimale Arbeitsmappe (Inhaltsverzeichnis, Beziehungen, Mappe, Blätter, Stile) mit Inline-Text und Zahlen,
 *    ohne Formeln, ohne docProps (keine Autoren-, Zeit- oder Programmangaben), feste Zeitstempel im ZIP – gleiche
 *    Tabelle ergibt byteweise gleiche Datei. Textzellen werden wie im CSV neutralisiert (Schutz auch nach „Speichern als CSV“).
 */
import { zipSync } from 'fflate';
import { utf8 } from '../math/sha256';

export type CellValue = string | number;
export interface Sheet {
  readonly name: string;
  readonly rows: readonly (readonly CellValue[])[];
}

const DANGEROUS = /^[=+\-@\t\r]/;
const NUMBER_TEXT = /^-?\d+(?:[.,]\d+)?$/;

/** Neutralisiert eine Textzelle gegen Formelauswertung; Zahlen in Textform bleiben unverändert. */
export function neutralize(s: string): string {
  return DANGEROUS.test(s) && !NUMBER_TEXT.test(s) ? `'${s}` : s;
}

export function toCsv(rows: readonly (readonly CellValue[])[]): string {
  const cell = (v: CellValue): string => {
    const s = typeof v === 'number' ? String(v) : neutralize(v);
    return /[";\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return '﻿' + rows.map((r) => r.map(cell).join(';')).join('\r\n') + '\r\n';
}

// ------------------------------------------------------------------ XLSX

const enc = (s: string): Uint8Array => utf8(s);
const xml = (s: string): string =>
  s
    // in XML 1.0 unzulässige Zeichen entfernen
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f￾￿]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

function colName(c: number): string {
  let s = '';
  let n = c + 1;
  while (n > 0) {
    s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

/** Blattname nach Excel-Regeln: höchstens 31 Zeichen, ohne : \ / ? * [ ]. */
export function sheetName(name: string, index: number): string {
  const s = name.replace(/[:\\/?*[\]]/g, ' ').trim().slice(0, 31);
  return s === '' ? `Sheet${index + 1}` : s;
}

function sheetXml(rows: readonly (readonly CellValue[])[]): string {
  const body = rows
    .map((r, ri) => {
      const cells = r
        .map((v, ci) => {
          const ref = `${colName(ci)}${ri + 1}`;
          if (typeof v === 'number' && Number.isFinite(v)) return `<c r="${ref}"${ri === 0 ? ' s="1"' : ''}><v>${String(v)}</v></c>`;
          return `<c r="${ref}" t="inlineStr"${ri === 0 ? ' s="1"' : ''}><is><t xml:space="preserve">${xml(neutralize(String(v)))}</t></is></c>`;
        })
        .join('');
      return `<row r="${ri + 1}">${cells}</row>`;
    })
    .join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${body}</sheetData></worksheet>`;
}

/** Fester Zeitstempel im ZIP (1.1.2026, 12:00 UTC; fflate kodiert ihn in lokaler Zeit) – keine echte Erstellungszeit. */
const MTIME = Date.UTC(2026, 0, 1, 12, 0, 0);

export function toXlsx(sheets: readonly Sheet[]): Uint8Array {
  const names = sheets.map((s, i) => sheetName(s.name, i));
  const files: Record<string, Uint8Array> = {
    '[Content_Types].xml': enc(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets
        .map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`)
        .join('')}</Types>`
    ),
    '_rels/.rels': enc(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`
    ),
    'xl/workbook.xml': enc(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${names
        .map((n, i) => `<sheet name="${xml(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`)
        .join('')}</sheets></workbook>`
    ),
    'xl/_rels/workbook.xml.rels': enc(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets
        .map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`)
        .join('')}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`
    ),
    'xl/styles.xml': enc(
      `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="11"/><name val="Arial"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs></styleSheet>`
    )
  };
  sheets.forEach((s, i) => (files[`xl/worksheets/sheet${i + 1}.xml`] = enc(sheetXml(s.rows))));
  const zip: Record<string, [Uint8Array, { mtime: number; level: 6 }]> = {};
  for (const [k, v] of Object.entries(files)) zip[k] = [v, { mtime: MTIME, level: 6 }];
  return zipSync(zip, { mtime: MTIME });
}
