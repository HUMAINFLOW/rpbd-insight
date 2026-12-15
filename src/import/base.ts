/**
 * Gemeinsame Grundlagen der Importschicht: Limits (E-13), Fehlerklasse, Zellmodell, Textdekodierung.
 */
import type { ImportCode, ImportIssue, Severity } from '../domain/codes';

/** Importlimits (Nachtrag N1, E-13). MiB = 1024·1024 Byte. */
export interface Limits {
  readonly fileBytes: number;
  readonly totalUncompressedBytes: number;
  readonly dataRows: number;
  readonly zipEntries: number;
  readonly xmlDepth: number;
  readonly xmlAttributes: number;
  readonly csvColumns: number;
  readonly cellTextChars: number;
  readonly issues: number;
}
export const LIMITS: Limits = Object.freeze({
  fileBytes: 10 * 1024 * 1024,
  totalUncompressedBytes: 50 * 1024 * 1024,
  dataRows: 50_000,
  zipEntries: 2_000,
  xmlDepth: 64,
  xmlAttributes: 64,
  csvColumns: 256,
  cellTextChars: 32_767,
  issues: 1_000
});

/** Abbruchfehler mit strukturiertem Issue (wird an der Pipeline-Grenze in ein Issue übersetzt). */
export class ImportError extends Error {
  readonly issue: ImportIssue;
  constructor(code: ImportCode, params?: Record<string, string | number>, extra?: Partial<ImportIssue>) {
    super(code);
    this.issue = { code, severity: 'error', ...(params ? { params } : {}), ...extra };
  }
}

export function issue(code: ImportCode, severity: Severity, extra: Omit<ImportIssue, 'code' | 'severity'> = {}): ImportIssue {
  return { code, severity, ...extra };
}

/** Zellmodell, gemeinsam für XLSX und CSV. */
export type Cell =
  | { readonly kind: 'empty' }
  | { readonly kind: 'text'; readonly text: string }
  /** XLSX-Zahl: `raw` ist die gespeicherte Dezimaldarstellung (locale-unabhängig). */
  | { readonly kind: 'number'; readonly raw: string; readonly isDate: boolean; readonly formatCode: string | null }
  | { readonly kind: 'formula' }
  | { readonly kind: 'error' }
  | { readonly kind: 'boolean' }
  | { readonly kind: 'unsupported'; readonly type: string };

export const EMPTY: Cell = Object.freeze({ kind: 'empty' });

export interface Grid {
  readonly source: 'xlsx' | 'csv';
  readonly sheet?: string;
  /** rows[r][c]; r, c nullbasiert; `rowNumbers[r]` ist die 1-basierte Quellzeile. */
  readonly rows: readonly (readonly Cell[])[];
  readonly rowNumbers: readonly number[];
}

export const cellAt = (g: Grid, r: number, c: number): Cell => g.rows[r]?.[c] ?? EMPTY;

export function columnName(c: number): string {
  let s = '';
  let n = c + 1;
  while (n > 0) {
    const m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

interface StrictDecoder {
  decode(input: Uint8Array): string;
}
type DecoderCtor = new (label: string, opts: { fatal: boolean; ignoreBOM: boolean }) => StrictDecoder;

/** Strikte UTF-8-Dekodierung (Standard-API in Browsern und Node). Wirft bei ungültigen Bytes. */
export function decodeUtf8Strict(bytes: Uint8Array): string {
  const Ctor = (globalThis as unknown as { TextDecoder: DecoderCtor }).TextDecoder;
  let b = bytes;
  if (b.length >= 3 && b[0] === 0xef && b[1] === 0xbb && b[2] === 0xbf) b = b.subarray(3);
  return new Ctor('utf-8', { fatal: true, ignoreBOM: true }).decode(b);
}

export const hasUtf16Bom = (b: Uint8Array): boolean =>
  b.length >= 2 && ((b[0] === 0xfe && b[1] === 0xff) || (b[0] === 0xff && b[1] === 0xfe));

/** Steuerzeichen außer Tab/LF/CR. */
export const CONTROL_CHARS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f]/;
