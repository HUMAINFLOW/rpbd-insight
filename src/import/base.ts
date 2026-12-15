/**
 * Gemeinsame Grundlagen der Importschicht: Limits (E-13), Fehlerklasse, Zellmodell, Textdekodierung.
 */
import type { ImportCode, ImportIssue, Severity } from '../domain/codes';
import { PROJECT_LIMITS } from '../domain/limits';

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
  /** Höchstzahl gespeicherter, nicht leerer Zellen (bzw. gemeinsamer Zeichenketten) je Import (AP01.1, F-04). */
  readonly cells: number;
  /** Anzeigelimit für Meldungen JE SCHWEREGRAD; die Zählung bleibt davon unberührt (AP01.1, F-01). */
  readonly issues: number;
}
export const LIMITS: Limits = Object.freeze({
  fileBytes: 10 * 1024 * 1024,
  totalUncompressedBytes: 50 * 1024 * 1024,
  dataRows: PROJECT_LIMITS.observations,
  zipEntries: 2_000,
  xmlDepth: 64,
  xmlAttributes: 64,
  csvColumns: 256,
  cellTextChars: 32_767,
  cells: 1_000_000,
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

/** Dünn besetzte Zeile: nur nicht leere Zellen, Schlüssel = nullbasierte Spalte (AP01.1, F-04). */
export type SparseRow = ReadonlyMap<number, Cell>;

export interface Grid {
  readonly source: 'xlsx' | 'csv';
  readonly sheet?: string;
  /** rows[r] enthält nur belegte Zellen; r nullbasiert; `rowNumbers[r]` ist die 1-basierte Quellzeile. */
  readonly rows: readonly SparseRow[];
  readonly rowNumbers: readonly number[];
}

export const cellAt = (g: Grid, r: number, c: number): Cell => g.rows[r]?.get(c) ?? EMPTY;

/** Belegte Zellen einer Zeile, aufsteigend nach Spalte. */
export function rowEntries(g: Grid, r: number): [number, Cell][] {
  const row = g.rows[r];
  return row ? [...row.entries()].sort((a, b) => a[0] - b[0]) : [];
}

export const isBlank = (c: Cell): boolean => c.kind === 'empty' || (c.kind === 'text' && c.text.trim() === '');
export const rowIsBlank = (g: Grid, r: number): boolean => rowEntries(g, r).every(([, c]) => isBlank(c));

/**
 * Sammelt Meldungen. Gezählt wird JEDE Meldung; gespeichert werden je Schweregrad höchstens `cap`
 * (Warnungen können Fehler also nicht verdrängen). Die Freigabe hängt ausschließlich an `counts.error`.
 */
export class IssueCollector {
  private readonly stored: ImportIssue[] = [];
  private readonly storedBy: Record<Severity, number> = { error: 0, warning: 0, info: 0 };
  readonly counts: Record<Severity, number> = { error: 0, warning: 0, info: 0 };
  constructor(private readonly cap: number) {}
  add(i: ImportIssue): void {
    this.counts[i.severity]++;
    if (this.storedBy[i.severity] < this.cap) {
      this.storedBy[i.severity]++;
      this.stored.push(i);
    }
  }
  addAll(list: readonly ImportIssue[]): void {
    for (const i of list) this.add(i);
  }
  get errorCount(): number {
    return this.counts.error;
  }
  /** Gespeicherte Meldungen in Fundreihenfolge, bei Kürzung ergänzt um ISSUES_TRUNCATED mit den vollständigen Zahlen. */
  issues(): ImportIssue[] {
    const dropped = this.counts.error + this.counts.warning + this.counts.info - this.stored.length;
    if (dropped === 0) return [...this.stored];
    return [
      ...this.stored,
      { code: 'ISSUES_TRUNCATED', severity: 'warning', params: { errors: this.counts.error, warnings: this.counts.warning, infos: this.counts.info, notShown: dropped } }
    ];
  }
}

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
