/**
 * Importpipeline: Datei → Vorschau (ImportPreview) → atomarer Commit (Spez. §3.5, Policy D-08).
 * `importFile` wirft nie wegen Datenfehlern; alle Befunde stehen in `issues`.
 * `commitImport` verändert nie bestehende Projekte (reine Funktion) und übernimmt nur fehlerfreie Vorschauen.
 */
import type { ImportIssue } from '../domain/codes';
import { PROJECT_SCHEMA, type GroupMeta, type IdMode, type Observation, type Project } from '../domain/types';
import { ImportError, LIMITS, issue, type Grid, type Limits } from './base';
import { parseCsv, type CsvDelimiter } from './csv';
import { findHeader, recordsFromLegacyBlocks, recordsFromLongFormat, validateRecords } from './table';
import type { NumberLocale } from './values';
import { readXlsx } from './xlsx';
import { isZip } from './zip';

export interface ImportOptions {
  readonly fileName: string;
  /** Ausdrücklich gewählte Zahlformat-Locale (E-12). */
  readonly locale: NumberLocale;
  /** ID-Modus (E-07): Vorschau schlägt ggf. 'perGroup' vor; der Nutzer bestätigt durch erneuten Aufruf. */
  readonly idMode: IdMode;
  readonly sheetName?: string;
  readonly csvDelimiter?: CsvDelimiter;
}

export type ImportFormat = 'xlsx-long' | 'xlsx-legacy-block' | 'csv-long';

export interface ImportPreview {
  readonly ok: boolean;
  readonly format: ImportFormat | null;
  readonly sheet: string | null;
  readonly sheets: readonly string[];
  readonly locale: NumberLocale;
  readonly idMode: IdMode;
  readonly observations: readonly Observation[];
  readonly groups: readonly GroupMeta[];
  readonly issues: readonly ImportIssue[];
  readonly ignoredColumns: readonly string[];
  readonly suggestions: { readonly idMode: IdMode | null; readonly locale: NumberLocale | null };
  readonly stats: { readonly records: number; readonly observations: number; readonly groups: number; readonly yearMin: number | null; readonly yearMax: number | null };
}

const OLE_SIGNATURE = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];

function failed(opts: ImportOptions, issues: ImportIssue[], extra: Partial<ImportPreview> = {}): ImportPreview {
  return {
    ok: false,
    format: null,
    sheet: null,
    sheets: [],
    locale: opts.locale,
    idMode: opts.idMode,
    observations: [],
    groups: [],
    issues,
    ignoredColumns: [],
    suggestions: { idMode: null, locale: null },
    stats: { records: 0, observations: 0, groups: 0, yearMin: null, yearMax: null },
    ...extra
  };
}

export function importFile(bytes: Uint8Array, opts: ImportOptions, limits: Limits = LIMITS): ImportPreview {
  try {
    if (bytes.length === 0) throw new ImportError('FILE_EMPTY');
    if (bytes.length > limits.fileBytes) throw new ImportError('FILE_TOO_LARGE', { limit: limits.fileBytes });
    const isCsvName = /\.(csv|txt)$/i.test(opts.fileName);
    let grid: Grid;
    let sheets: readonly string[] = [];
    const preIssues: ImportIssue[] = [];
    if (OLE_SIGNATURE.every((b, i) => bytes[i] === b)) throw new ImportError('FILE_FORMAT_LEGACY_XLS');
    if (isZip(bytes)) {
      const x = readXlsx(bytes, opts.sheetName !== undefined ? { sheetName: opts.sheetName } : {}, limits);
      grid = x.grid;
      sheets = x.sheets;
      preIssues.push(...x.issues);
    } else if (isCsvName) {
      const c = parseCsv(bytes, opts.csvDelimiter !== undefined ? { delimiter: opts.csvDelimiter } : {}, limits);
      grid = c.grid;
      preIssues.push(...c.issues);
    } else throw new ImportError('FILE_FORMAT_UNKNOWN');

    const header = findHeader(grid);
    let format: ImportFormat;
    let records;
    let ignoredColumns: readonly string[] = [];
    if (header) {
      format = grid.source === 'csv' ? 'csv-long' : 'xlsx-long';
      records = recordsFromLongFormat(grid, header.map);
      ignoredColumns = header.map.ignored;
      preIssues.push(...header.issues);
    } else {
      const legacy = grid.source === 'xlsx' ? recordsFromLegacyBlocks(grid) : null;
      if (!legacy) throw new ImportError('HEADER_NOT_FOUND');
      format = 'xlsx-legacy-block';
      records = legacy.records;
      preIssues.push(...legacy.issues);
    }
    const v = validateRecords(records, { locale: opts.locale, idMode: opts.idMode, ...(grid.sheet !== undefined ? { sheet: grid.sheet } : {}) }, limits);
    const issues = [...preIssues, ...v.issues];
    const years = v.observations.map((o) => o.year);
    return {
      ok: !issues.some((i) => i.severity === 'error'),
      format,
      sheet: grid.sheet ?? null,
      sheets,
      locale: opts.locale,
      idMode: opts.idMode,
      observations: v.observations,
      groups: v.groups,
      issues,
      ignoredColumns,
      suggestions: { idMode: v.suggestedIdMode, locale: v.suggestedLocale },
      stats: {
        records: records.length,
        observations: v.observations.length,
        groups: v.groups.length,
        yearMin: years.length ? Math.min(...years) : null,
        yearMax: years.length ? Math.max(...years) : null
      }
    };
  } catch (e) {
    if (e instanceof ImportError) return failed(opts, [e.issue]);
    // Unerwartete Fehler nie still schlucken, aber ohne Dateninhalte melden
    return failed(opts, [issue('FILE_FORMAT_UNKNOWN', 'error', { params: { internal: 1 } })]);
  }
}

export type CommitResult = { readonly ok: true; readonly project: Project } | { readonly ok: false; readonly conflicts: readonly ImportIssue[] };

/** Übernimmt eine fehlerfreie Vorschau. 'replace' ersetzt das Projekt; 'merge' führt mit Konfliktprüfung zusammen. */
export function commitImport(current: Project | null, preview: ImportPreview, mode: 'replace' | 'merge'): CommitResult {
  if (!preview.ok) return { ok: false, conflicts: preview.issues.filter((i) => i.severity === 'error') };
  if (mode === 'replace' || current === null) {
    return {
      ok: true,
      project: Object.freeze({
        schemaVersion: PROJECT_SCHEMA,
        currency: 'EUR',
        idMode: preview.idMode,
        groups: Object.freeze([...preview.groups]),
        observations: Object.freeze([...preview.observations])
      })
    };
  }
  const conflicts: ImportIssue[] = [];
  if (current.idMode !== preview.idMode) conflicts.push(issue('MERGE_CONFLICT', 'error', { params: { field: 'idMode' } }));
  const groups = new Map(current.groups.map((g) => [g.key, g]));
  for (const g of preview.groups) {
    const ex = groups.get(g.key);
    if (ex && ex.label !== g.label) conflicts.push(issue('MERGE_CONFLICT', 'error', { params: { field: 'groupLabel' } }));
    else if (!ex) groups.set(g.key, g);
  }
  const key = (o: Observation): string => `${o.groupKey}\u0000${o.employeeId}\u0000${o.year}`;
  const obs = new Map(current.observations.map((o) => [key(o), o]));
  const added: Observation[] = [];
  for (const o of preview.observations) {
    const ex = obs.get(key(o));
    if (!ex) added.push(o);
    else if (ex.baseCents !== o.baseCents || ex.allowanceCents !== o.allowanceCents) {
      conflicts.push(issue('MERGE_CONFLICT', 'error', { ...(o.source ? { row: o.source.row } : {}), params: { field: 'observation' } }));
    }
  }
  if (conflicts.length > 0) return { ok: false, conflicts };
  return {
    ok: true,
    project: Object.freeze({
      schemaVersion: PROJECT_SCHEMA,
      currency: 'EUR',
      idMode: current.idMode,
      groups: Object.freeze([...groups.values()]),
      observations: Object.freeze([...current.observations, ...added])
    })
  };
}
