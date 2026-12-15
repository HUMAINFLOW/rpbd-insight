/**
 * CSV-Leser nach RFC 4180 (Spez. §3.5): UTF-8 mit/ohne BOM, Trennzeichen ; , oder Tab,
 * Anführungszeichen mit verdoppeltem "" als Escape, Zeilenumbrüche innerhalb von Anführungszeichen.
 * Alle Zellen sind Text; Zahlen werden erst mit ausdrücklich gewählter Locale interpretiert.
 */
import type { ImportIssue } from '../domain/codes';
import { ImportError, LIMITS, decodeUtf8Strict, hasUtf16Bom, type Cell, type Grid, type Limits, type SparseRow } from './base';

export type CsvDelimiter = ';' | ',' | '\t';

export interface CsvResult {
  readonly grid: Grid;
  readonly delimiter: CsvDelimiter;
  readonly issues: readonly ImportIssue[];
}

/** Ermittelt das Trennzeichen aus der ersten nicht leeren Zeile (außerhalb von Anführungszeichen). */
export function detectDelimiter(text: string): CsvDelimiter {
  let inQ = false;
  const counts: Record<CsvDelimiter, number> = { ';': 0, ',': 0, '\t': 0 };
  let sawContent = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (ch === '"') inQ = !inQ;
    else if (!inQ && (ch === '\n' || ch === '\r')) {
      if (sawContent) break;
    } else if (!inQ && (ch === ';' || ch === ',' || ch === '\t')) {
      counts[ch]++;
      sawContent = true;
    } else if (ch.trim() !== '') sawContent = true;
  }
  const sorted = (Object.entries(counts) as [CsvDelimiter, number][]).sort((a, b) => b[1] - a[1]);
  if (sorted[0]![1] === 0 || sorted[0]![1] === sorted[1]![1]) throw new ImportError('CSV_DELIMITER_UNCLEAR');
  return sorted[0]![0];
}

export function parseCsv(bytes: Uint8Array, opts: { delimiter?: CsvDelimiter } = {}, limits: Limits = LIMITS): CsvResult {
  if (bytes.length === 0) throw new ImportError('FILE_EMPTY');
  if (bytes.length > limits.fileBytes) throw new ImportError('FILE_TOO_LARGE', { limit: limits.fileBytes });
  if (hasUtf16Bom(bytes)) throw new ImportError('CSV_INVALID_UTF8');
  let text: string;
  try {
    text = decodeUtf8Strict(bytes);
  } catch {
    throw new ImportError('CSV_INVALID_UTF8');
  }
  const delimiter = opts.delimiter ?? detectDelimiter(text);
  const rows: string[][] = [];
  const rowNumbers: number[] = [];
  let field = '';
  let row: string[] = [];
  let line = 1;
  let rowStart = 1;
  let i = 0;
  let quoted = false; // aktuelles Feld begann mit "
  let afterQuote = false; // schließendes " gesehen, nur Trennzeichen/Zeilenende erlaubt
  const pushRow = (): void => {
    row.push(field);
    field = '';
    if (!(row.length === 1 && row[0] === '')) {
      if (row.length > limits.csvColumns) throw new ImportError('CSV_RAGGED_ROW', undefined, { row: rowStart });
      rows.push(row);
      rowNumbers.push(rowStart);
      if (rows.length > limits.dataRows + 1) throw new ImportError('ROW_LIMIT_EXCEEDED', { limit: limits.dataRows });
    }
    row = [];
  };
  while (i < text.length) {
    const ch = text[i]!;
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 2;
          continue;
        }
        quoted = false;
        afterQuote = true;
        i++;
        continue;
      }
      if (ch === '\n') line++;
      if (ch === '\r' && text[i + 1] !== '\n') line++;
      field += ch;
      if (field.length > limits.cellTextChars) throw new ImportError('XML_TOO_LARGE');
      i++;
      continue;
    }
    if (ch === delimiter) {
      row.push(field);
      field = '';
      afterQuote = false;
      i++;
      continue;
    }
    if (ch === '\r' || ch === '\n') {
      pushRow();
      afterQuote = false;
      i += ch === '\r' && text[i + 1] === '\n' ? 2 : 1;
      line++;
      rowStart = line;
      continue;
    }
    if (afterQuote) throw new ImportError('CSV_MALFORMED_QUOTE', undefined, { row: rowStart });
    if (ch === '"' && field === '') {
      quoted = true;
      i++;
      continue;
    }
    field += ch;
    i++;
  }
  if (quoted) throw new ImportError('CSV_UNTERMINATED_QUOTE', undefined, { row: rowStart });
  if (field !== '' || row.length > 0) pushRow();

  // Gleiche Spaltenzahl wie die Kopfzeile; überzählige Felder nur, wenn leer
  const width = rows[0]?.length ?? 0;
  let stored = 0;
  const cells: SparseRow[] = rows.map((r, idx) => {
    if (r.length < width || r.slice(width).some((x) => x.trim() !== '')) {
      throw new ImportError('CSV_RAGGED_ROW', undefined, { row: rowNumbers[idx]! });
    }
    // dünn besetzt wie bei XLSX: nur belegte Felder, mit Zellgrenze (F-04)
    const m = new Map<number, Cell>();
    for (let c = 0; c < width; c++) {
      const x = r[c]!;
      if (x === '') continue;
      if (++stored > limits.cells) throw new ImportError('CELL_LIMIT_EXCEEDED', { limit: limits.cells });
      m.set(c, { kind: 'text', text: x });
    }
    return m;
  });
  return { grid: { source: 'csv', rows: cells, rowNumbers }, delimiter, issues: [] };
}
