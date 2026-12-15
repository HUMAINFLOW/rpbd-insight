/**
 * XLSX-Datenleser (Nachtrag N1, E-03 A; ADR-0002). Liest ausschließlich Zellinhalte eines Tabellenblatts.
 *
 * Unterstützter Umfang: Transitional OOXML (.xlsx), Zelltypen n, s, inlineStr, str (ohne Formel);
 * gemeinsame Zeichenketten inkl. Rich Text; Zahlformate nur zur Datumserkennung und für reine Null-Formate bei IDs.
 * Sicher behandelt (nie ausgeführt/gefolgt): Formeln → Zellart 'formula'; Fehlerwerte; Wahrheitswerte; Datumszellen;
 * externe Verknüpfungen und externe Beziehungen (nur Hinweis); Makro-Arbeitsmappen (abgelehnt).
 */
import type { ImportIssue } from '../domain/codes';
import { ImportError, LIMITS, issue, type Cell, type Grid, type Limits } from './base';
import { extractEntry, readZip, type InflateBudget, type ZipArchive } from './zip';
import { attrLocal, decodeXmlBytes, localName, scanXml } from './xml';

export interface XlsxResult {
  readonly grid: Grid;
  readonly sheets: readonly string[];
  readonly issues: readonly ImportIssue[];
}

/** Obergrenze für Formatvorlagen (Excel selbst erlaubt rund 64.000 Zellformate). */
const MAX_STYLES = 65_536;

const BUILTIN_DATE_FORMATS = new Set([14, 15, 16, 17, 18, 19, 20, 21, 22, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 45, 46, 47, 50, 51, 52, 53, 54, 55, 56, 57, 58]);

/** Erkennt Datums-/Zeitformate in benutzerdefinierten Formatcodes. */
export function isDateFormatCode(code: string): boolean {
  const stripped = code
    .replace(/"[^"]*"/g, '') // Literale
    .replace(/\\./g, '') // maskierte Zeichen
    .replace(/_.|\*./g, '') // Abstands-/Füllzeichen
    .replace(/\[(?!h\]|hh\]|m\]|mm\]|s\]|ss\])[^\]]*\]/gi, ''); // [Red], [$-407] usw., aber [h] behalten
  if (/^general$/i.test(stripped.trim())) return false;
  return /[dmyhs]/i.test(stripped.replace(/e[+-]/gi, ''));
}

function readPart(zip: ZipArchive, path: string, budget: InflateBudget): string | null {
  if (!zip.entries.has(path)) return null;
  return decodeXmlBytes(extractEntry(zip, path, budget));
}

function resolveTarget(baseDir: string, target: string): string {
  if (target.startsWith('/')) return target.slice(1);
  const parts = (baseDir + target).split('/');
  const out: string[] = [];
  for (const p of parts) {
    if (p === '..') out.pop();
    else if (p !== '.' && p !== '') out.push(p);
  }
  return out.join('/');
}

interface Rel {
  readonly id: string;
  readonly type: string;
  readonly target: string;
  readonly external: boolean;
}

function parseRels(xml: string): Rel[] {
  const rels: Rel[] = [];
  scanXml(xml, {
    open(name, a) {
      if (localName(name) !== 'Relationship') return;
      rels.push({ id: a.Id ?? '', type: a.Type ?? '', target: a.Target ?? '', external: (a.TargetMode ?? '') === 'External' });
    }
  });
  return rels;
}

/** Zellbezug "AB12" → [zeile, spalte] nullbasiert. */
export function parseCellRef(ref: string): [number, number] | null {
  const m = /^([A-Z]{1,3})([1-9][0-9]{0,6})$/.exec(ref);
  if (!m) return null;
  let c = 0;
  for (const ch of m[1]!) c = c * 26 + (ch.charCodeAt(0) - 64);
  const r = Number(m[2]);
  if (c > 16384 || r > 1048576) return null;
  return [r - 1, c - 1];
}

/** Excel kodiert Steuerzeichen in Zeichenketten als _xHHHH_. */
const unescapeXstring = (s: string): string => s.replace(/_x([0-9A-Fa-f]{4})_/g, (_, h: string) => String.fromCharCode(parseInt(h, 16)));

export function readXlsx(bytes: Uint8Array, opts: { sheetName?: string } = {}, limits: Limits = LIMITS): XlsxResult {
  const issues: ImportIssue[] = [];
  const zip = readZip(bytes, limits);
  const budget: InflateBudget = { remaining: limits.totalUncompressedBytes };

  // Makro-Arbeitsmappen ablehnen
  const ct = readPart(zip, '[Content_Types].xml', budget);
  if (ct === null) throw new ImportError('XLSX_PART_MISSING', { part: '[Content_Types].xml' });
  if (/macroEnabled/i.test(ct) || [...zip.entries.keys()].some((n) => /vbaProject\.bin$/i.test(n))) {
    throw new ImportError('XLSX_MACRO_WORKBOOK');
  }

  // Hauptdokument über _rels/.rels finden
  let wbPath = 'xl/workbook.xml';
  const rootRels = readPart(zip, '_rels/.rels', budget);
  if (rootRels) {
    const r = parseRels(rootRels).find((x) => /\/officeDocument$/.test(x.type) && !x.external);
    if (r) wbPath = resolveTarget('', r.target);
  }
  const wbXml = readPart(zip, wbPath, budget);
  if (wbXml === null) throw new ImportError('XLSX_PART_MISSING', { part: wbPath });
  const wbDir = wbPath.includes('/') ? wbPath.slice(0, wbPath.lastIndexOf('/') + 1) : '';
  const wbRelsPath = `${wbDir}_rels/${wbPath.slice(wbDir.length)}.rels`;

  const sheets: { name: string; rid: string; hidden: boolean }[] = [];
  let externalRefs = 0;
  scanXml(wbXml, {
    open(name, a) {
      const ln = localName(name);
      if (ln === 'sheet') sheets.push({ name: a.name ?? '', rid: attrLocal(a, 'id') ?? '', hidden: (a.state ?? 'visible') !== 'visible' });
      if (ln === 'externalReference') externalRefs++;
    }
  });
  if (externalRefs > 0) issues.push(issue('XLSX_EXTERNAL_LINKS_IGNORED', 'warning', { params: { count: externalRefs } }));

  const relsXml = readPart(zip, wbRelsPath, budget);
  if (relsXml === null) throw new ImportError('XLSX_PART_MISSING', { part: wbRelsPath });
  const rels = parseRels(relsXml);
  const externalRels = rels.filter((r) => r.external).length;
  if (externalRels > 0) issues.push(issue('XLSX_EXTERNAL_RELATIONSHIP_IGNORED', 'info', { params: { count: externalRels } }));
  const relById = new Map(rels.map((r) => [r.id, r]));

  const worksheets = sheets.filter((s) => {
    const r = relById.get(s.rid);
    return r !== undefined && !r.external && /\/worksheet$/.test(r.type);
  });
  if (worksheets.length === 0) throw new ImportError('XLSX_NO_SHEETS');
  let chosen = opts.sheetName !== undefined ? worksheets.find((s) => s.name === opts.sheetName) : undefined;
  if (opts.sheetName !== undefined && !chosen) throw new ImportError('XLSX_SHEET_NOT_FOUND', { sheet: opts.sheetName });
  chosen ??= worksheets.find((s) => s.name.toLowerCase() === 'daten') ?? worksheets.find((s) => !s.hidden) ?? worksheets[0]!;
  const sheetPath = resolveTarget(wbDir, relById.get(chosen.rid)!.target);

  // Gemeinsame Zeichenketten
  const shared: string[] = [];
  const ssRel = rels.find((r) => /\/sharedStrings$/.test(r.type) && !r.external);
  const ssXml = readPart(zip, ssRel ? resolveTarget(wbDir, ssRel.target) : `${wbDir}sharedStrings.xml`, budget);
  if (ssXml !== null) {
    let inSi = false;
    let inT = false;
    let phonetic = 0;
    let buf = '';
    let siElements = 0;
    // Jedes <si>-Element belegt genau einen Index (F-05). Der Scanner ruft bei <si/> erst open (self = true)
    // und dann close auf; der Eintrag entsteht deshalb ausschließlich in close – für <si/> und <si>…</si> gleich.
    scanXml(ssXml, {
      open(name, _a, self) {
        const ln = localName(name);
        if (ln === 'si') {
          // <si> ist in OOXML nicht verschachtelt; ein verschachteltes <si> würde Indizes verschieben
          if (inSi) throw new ImportError('XML_MALFORMED');
          inSi = true;
          buf = '';
          siElements++;
          // Gemeinsame Zeichenketten zählen gegen die Zellgrenze (keine Speicherverstärkung, F-04)
          if (siElements > limits.cells) throw new ImportError('CELL_LIMIT_EXCEEDED', { limit: limits.cells });
        } else if (ln === 'rPh') phonetic++;
        else if (ln === 't' && inSi && phonetic === 0 && !self) inT = true;
      },
      close(name) {
        const ln = localName(name);
        if (ln === 'si') {
          shared.push(unescapeXstring(buf));
          inSi = false;
          inT = false;
        } else if (ln === 'rPh') phonetic--;
        else if (ln === 't') inT = false;
      },
      text(t) {
        if (inT) buf += t;
      }
    });
    // Invariante: genau ein Index je <si>-Element
    if (shared.length !== siElements) throw new ImportError('XML_MALFORMED');
  }

  // Formatvorlagen: Index → (isDate, formatCode)
  const styles: { isDate: boolean; code: string | null }[] = [];
  const stRel = rels.find((r) => /\/styles$/.test(r.type) && !r.external);
  const stXml = readPart(zip, stRel ? resolveTarget(wbDir, stRel.target) : `${wbDir}styles.xml`, budget);
  if (stXml !== null) {
    const custom = new Map<number, string>();
    let inCellXfs = false;
    const xfIds: number[] = [];
    scanXml(stXml, {
      open(name, a, self) {
        const ln = localName(name);
        if (ln === 'numFmt') custom.set(Number(a.numFmtId), a.formatCode ?? '');
        else if (ln === 'cellXfs' && !self) inCellXfs = true;
        else if (ln === 'xf' && inCellXfs) xfIds.push(Number(a.numFmtId ?? '0'));
        if (custom.size + xfIds.length > MAX_STYLES) throw new ImportError('CELL_LIMIT_EXCEEDED', { limit: MAX_STYLES });
      },
      close(name) {
        if (localName(name) === 'cellXfs') inCellXfs = false;
      }
    });
    for (const id of xfIds) {
      const code = custom.get(id) ?? null;
      styles.push({ isDate: code !== null ? isDateFormatCode(code) : BUILTIN_DATE_FORMATS.has(id), code: code ?? (id === 0 ? null : `builtin:${id}`) });
    }
  }

  // Tabellenblatt
  const sheetXml = readPart(zip, sheetPath, budget);
  if (sheetXml === null) throw new ImportError('XLSX_PART_MISSING', { part: sheetPath });
  const rowsMap = new Map<number, Map<number, Cell>>();
  let curRow = -1;
  let lastRow = -1;
  let nextCol = 0;
  let storedCells = 0;
  /** Alle Spaltenadressen der aktuellen Zeile, auch leere Zellen: Doppelte werden erkannt (F-03). */
  let seenCols = new Set<number>();
  let cell: { r: number; c: number; t: string; s: number; f: boolean; v: string | null; is: string | null } | null = null;
  let inV = false;
  let inIs = false;
  let inIsT = false;
  let isPhonetic = 0;
  scanXml(sheetXml, {
    open(name, a, self) {
      const ln = localName(name);
      if (ln === 'row') {
        const rn = a.r !== undefined ? Number(a.r) : curRow + 2;
        if (!Number.isInteger(rn) || rn < 1 || rn > 1048576) throw new ImportError('XLSX_CELL_REF_INVALID');
        // Zeilen müssen streng aufsteigen (OOXML); gleiche Zeilennummer = doppelte Adresse (F-03)
        if (rn - 1 === lastRow) throw new ImportError('XLSX_DUPLICATE_CELL', { row: rn });
        if (rn - 1 < lastRow) throw new ImportError('XLSX_CELL_REF_INVALID', { row: rn });
        curRow = lastRow = rn - 1;
        nextCol = 0;
        seenCols = new Set();
        if (rowsMap.size > limits.dataRows + 50) throw new ImportError('ROW_LIMIT_EXCEEDED', { limit: limits.dataRows });
      } else if (ln === 'c') {
        let r = curRow;
        let c = nextCol;
        if (a.r !== undefined) {
          const ref = parseCellRef(a.r);
          if (!ref) throw new ImportError('XLSX_CELL_REF_INVALID');
          [r, c] = ref;
        }
        // Zelle muss in ihrer Zeile stehen; jede Adresse nur einmal (F-03)
        if (r < 0 || r !== curRow) throw new ImportError('XLSX_CELL_REF_INVALID', { cell: a.r ?? '' });
        if (seenCols.has(c)) throw new ImportError('XLSX_DUPLICATE_CELL', { cell: a.r ?? `${r + 1}:${c + 1}` });
        seenCols.add(c);
        nextCol = c + 1;
        cell = { r, c, t: a.t ?? 'n', s: a.s !== undefined ? Number(a.s) : 0, f: false, v: null, is: null };
        if (self) finishCell();
      } else if (cell) {
        if (ln === 'f') cell.f = true;
        else if (ln === 'v' && !self) {
          inV = true;
          cell.v = '';
        } else if (ln === 'is') {
          inIs = true;
          cell.is = '';
        } else if (ln === 'rPh') isPhonetic++; // symmetrisch zu close: jedes rPh zählt, auch außerhalb von <is>
        else if (ln === 't' && inIs && isPhonetic === 0 && !self) inIsT = true;
      }
    },
    close(name) {
      const ln = localName(name);
      if (ln === 'c') finishCell();
      else if (ln === 'v') inV = false;
      else if (ln === 'is') inIs = false;
      else if (ln === 'rPh') isPhonetic--;
      else if (ln === 't') inIsT = false;
    },
    text(t) {
      if (!cell) return;
      if (inV) cell.v += t;
      else if (inIsT) cell.is += t;
    }
  });

  function finishCell(): void {
    if (!cell) return;
    const { r, c, t, s, f, v, is } = cell;
    cell = null;
    let out: Cell;
    if (f) out = { kind: 'formula' };
    else if (t === 's') {
      const idx = v === null ? NaN : Number(v);
      if (!Number.isInteger(idx) || idx < 0 || idx >= shared.length) throw new ImportError('XML_MALFORMED');
      out = { kind: 'text', text: shared[idx]! };
    } else if (t === 'inlineStr') out = { kind: 'text', text: unescapeXstring(is ?? '') };
    else if (t === 'str') out = { kind: 'text', text: unescapeXstring(v ?? '') };
    else if (t === 'b') out = { kind: 'boolean' };
    else if (t === 'e') out = { kind: 'error' };
    else if (t === 'd') out = { kind: 'unsupported', type: 'd' };
    else if (t === 'n') {
      if (v === null || v.trim() === '') out = { kind: 'empty' };
      else {
        const st = styles[s];
        out = { kind: 'number', raw: v.trim(), isDate: st?.isDate ?? false, formatCode: st?.code ?? null };
      }
    } else out = { kind: 'unsupported', type: t.slice(0, 8) };
    if (out.kind === 'text' && out.text.length > limits.cellTextChars) throw new ImportError('XML_TOO_LARGE');
    if (out.kind === 'empty') return;
    if (++storedCells > limits.cells) throw new ImportError('CELL_LIMIT_EXCEEDED', { limit: limits.cells });
    let row = rowsMap.get(r);
    if (!row) rowsMap.set(r, (row = new Map()));
    row.set(c, out);
  }

  // Durchgängig dünn besetzt: keine Expansion auf die Zeilenbreite (F-04)
  const rowIdx = [...rowsMap.keys()].sort((a, b) => a - b);
  const rows = rowIdx.map((r) => rowsMap.get(r)!);
  const rowNumbers = rowIdx.map((r) => r + 1);
  return { grid: { source: 'xlsx', sheet: chosen.name, rows, rowNumbers }, sheets: worksheets.map((s) => s.name), issues };
}
