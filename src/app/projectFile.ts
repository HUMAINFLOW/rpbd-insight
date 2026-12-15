/**
 * Lokale Projektdatei (Spez. §5.3, Policy S-02, Nachtrag N2 Auflage AP02).
 *  - Speichern nur auf ausdrückliche Aktion; die Datei kann vertrauliche Einzeldaten enthalten.
 *  - Beträge als Cent-Zeichenketten (BigInt), deterministische Serialisierung ohne Zeitstempel.
 *  - Öffnen: Datei ist untrusted input. Größen- und Zeilengrenzen, strenge Typprüfung je Feld,
 *    unbekannte Formatversionen werden verständlich abgelehnt, danach die zentrale Projektvalidierung.
 */
import type { ImportCode, ImportIssue } from '../domain/codes';
import { MAX_PROJECT_FILE_BYTES, PROJECT_LIMITS } from '../domain/limits';
import { METHOD_VERSIONS, PROJECT_SCHEMA, type GroupMeta, type IdMode, type Observation, type Project } from '../domain/types';
import { validateProject } from '../domain/validate';
import { toFractionString } from '../math/rational';
import { validateAggregates, type AggregateRow } from './aggregates';
import { JsonError, parseStrictJson } from './json';
import { DEFAULT_SETTINGS, epsilonFromString, type AnalysisSettings } from './settings';

export const PROJECT_FILE_FORMAT = 'RPBD-INSIGHT-PROJECT-FILE' as const;
export const PROJECT_FILE_VERSION = 1 as const;
/**
 * Größengrenze beim Öffnen (Bytes; Zeichenzahl ≤ Bytezahl). Aus den zentralen Projektgrenzen hergeleitet (F-07):
 * jeder Zustand innerhalb der Grenzen lässt sich speichern und vollständig wieder öffnen.
 */
export { MAX_PROJECT_FILE_BYTES };

export interface Workbook {
  readonly project: Project | null;
  readonly aggregates: readonly AggregateRow[];
  readonly settings: AnalysisSettings;
}

export type ProjectFileResult =
  | { readonly ok: true; readonly workbook: Workbook }
  | { readonly ok: false; readonly issues: readonly (ImportIssue & { index?: number })[] };

const CENTS = /^(0|[1-9][0-9]{0,15})$/;
const fail = (code: ImportCode, params?: Record<string, string | number>): ProjectFileResult => ({
  ok: false,
  issues: [{ code, severity: 'error', ...(params ? { params } : {}) }]
});

/** Serialisiert deterministisch (gleiche Daten → gleiche Bytes). */
export function serializeWorkbook(wb: Workbook, appVersion: string): string {
  const p = wb.project;
  const file = {
    format: PROJECT_FILE_FORMAT,
    formatVersion: PROJECT_FILE_VERSION,
    app: { name: 'RPBD INSIGHT', version: appVersion },
    confidentiality: 'CONFIDENTIAL',
    methodVersions: METHOD_VERSIONS,
    settings: { basis: wb.settings.basis, epsilon: toFractionString(wb.settings.epsilon), totalPolicy: wb.settings.totalPolicy },
    project:
      p === null
        ? null
        : {
            schemaVersion: p.schemaVersion,
            currency: p.currency,
            idMode: p.idMode,
            groups: p.groups.map((g) => ({
              key: g.key,
              label: g.label,
              ...(g.description !== undefined ? { description: g.description } : {}),
              ...(g.assignmentBasis !== undefined ? { assignmentBasis: g.assignmentBasis } : {}),
              ...(g.definitionBreaks !== undefined ? { definitionBreaks: [...g.definitionBreaks] } : {})
            })),
            observations: p.observations.map((o) => ({
              groupKey: o.groupKey,
              employeeId: o.employeeId,
              year: o.year,
              baseCents: o.baseCents.toString(),
              allowanceCents: o.allowanceCents === null ? null : o.allowanceCents.toString()
            }))
          },
    aggregates: wb.aggregates.map((a) => ({
      groupKey: a.groupKey,
      year: a.year,
      basis: a.basis,
      n: a.n,
      minCents: a.minCents.toString(),
      median2Cents: a.median2Cents.toString(),
      maxCents: a.maxCents.toString()
    }))
  };
  return JSON.stringify(file, null, 1) + '\n';
}

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const onlyKeys = (o: Record<string, unknown>, allowed: readonly string[]): boolean => Object.keys(o).every((k) => allowed.includes(k));
const optString = (x: unknown): x is string | undefined => x === undefined || typeof x === 'string';

function cents(x: unknown): bigint | null {
  return typeof x === 'string' && CENTS.test(x) ? BigInt(x) : null;
}

/**
 * Öffnet eine Projektdatei. Wirft nie (F-08): Syntaxfehler, doppelte Schlüssel, falsche Typen und unerwartete Fehler
 * ergeben strukturierte Meldungen. Werte aus der Datei werden nie in Zeichenketten umgewandelt (kein toString/valueOf).
 */
export function parseWorkbook(text: string): ProjectFileResult {
  try {
    return parseWorkbookUnsafe(text);
  } catch {
    return fail('PROJECT_FILE_INVALID', { field: 'unexpected' });
  }
}

function parseWorkbookUnsafe(text: string): ProjectFileResult {
  if (typeof text !== 'string') return fail('PROJECT_FILE_INVALID', { field: 'json' });
  if (text.length > MAX_PROJECT_FILE_BYTES) return fail('PROJECT_FILE_TOO_LARGE', { limit: MAX_PROJECT_FILE_BYTES });
  let raw: unknown;
  try {
    raw = parseStrictJson(text);
  } catch (e) {
    const field = e instanceof JsonError ? (e.kind === 'duplicateKey' ? 'duplicateKey' : e.kind === 'depth' ? 'depth' : 'json') : 'json';
    return fail('PROJECT_FILE_INVALID', { field });
  }
  if (!isObj(raw) || raw.format !== PROJECT_FILE_FORMAT) return fail('PROJECT_FILE_INVALID', { field: 'format' });
  if (raw.formatVersion !== PROJECT_FILE_VERSION) {
    return fail('PROJECT_FILE_VERSION_UNSUPPORTED', typeof raw.formatVersion === 'number' ? { version: raw.formatVersion } : { field: 'formatVersion' });
  }
  if (!onlyKeys(raw, ['format', 'formatVersion', 'app', 'confidentiality', 'methodVersions', 'settings', 'project', 'aggregates'])) {
    return fail('PROJECT_FILE_INVALID', { field: 'keys' });
  }
  // Methodenversionen müssen exakt passen: neue Versionen werden nicht still umgedeutet
  const mv = raw.methodVersions;
  if (!isObj(mv) || Object.entries(METHOD_VERSIONS).some(([k, v]) => mv[k] !== v) || Object.keys(mv).length !== Object.keys(METHOD_VERSIONS).length) {
    return fail('PROJECT_FILE_VERSION_UNSUPPORTED', { field: 'methodVersions' });
  }

  // Einstellungen
  let settings: AnalysisSettings = DEFAULT_SETTINGS;
  if (raw.settings !== undefined) {
    const s = raw.settings;
    if (!isObj(s) || !onlyKeys(s, ['basis', 'epsilon', 'totalPolicy'])) return fail('PROJECT_FILE_INVALID', { field: 'settings' });
    const eps = typeof s.epsilon === 'string' ? epsilonFromString(s.epsilon) : null;
    if ((s.basis !== 'BASE' && s.basis !== 'TOTAL') || eps === null || (s.totalPolicy !== 'block' && s.totalPolicy !== 'excludeRows')) {
      return fail('PROJECT_FILE_INVALID', { field: 'settings' });
    }
    settings = { basis: s.basis, epsilon: eps, totalPolicy: s.totalPolicy };
  }

  // Projekt
  let project: Project | null = null;
  if (raw.project !== null && raw.project !== undefined) {
    const p = raw.project;
    if (!isObj(p) || !onlyKeys(p, ['schemaVersion', 'currency', 'idMode', 'groups', 'observations'])) return fail('PROJECT_FILE_INVALID', { field: 'project' });
    if (p.schemaVersion !== PROJECT_SCHEMA) return fail('PROJECT_FILE_VERSION_UNSUPPORTED', { field: 'schemaVersion' });
    if (!Array.isArray(p.groups) || !Array.isArray(p.observations)) return fail('PROJECT_FILE_INVALID', { field: 'collections' });
    // Dieselben Grenzen wie validateProject, hier vorab gegen übergroße Dateien (F-07)
    if (p.observations.length > PROJECT_LIMITS.observations) return fail('ROW_LIMIT_EXCEEDED', { limit: PROJECT_LIMITS.observations });
    if (p.groups.length > PROJECT_LIMITS.groups) return fail('GROUP_LIMIT_EXCEEDED', { limit: PROJECT_LIMITS.groups });
    const groups: GroupMeta[] = [];
    for (const [i, g] of p.groups.entries()) {
      if (
        !isObj(g) ||
        !onlyKeys(g, ['key', 'label', 'description', 'assignmentBasis', 'definitionBreaks']) ||
        typeof g.key !== 'string' ||
        typeof g.label !== 'string' ||
        !optString(g.description) ||
        !optString(g.assignmentBasis) ||
        (g.definitionBreaks !== undefined && (!Array.isArray(g.definitionBreaks) || g.definitionBreaks.length > PROJECT_LIMITS.definitionBreaks || g.definitionBreaks.some((y) => typeof y !== 'number')))
      ) {
        return { ok: false, issues: [{ code: 'PROJECT_FILE_INVALID', severity: 'error', index: i, params: { field: 'group' } }] };
      }
      groups.push({
        key: g.key,
        label: g.label,
        ...(g.description !== undefined ? { description: g.description } : {}),
        ...(g.assignmentBasis !== undefined ? { assignmentBasis: g.assignmentBasis } : {}),
        ...(g.definitionBreaks !== undefined ? { definitionBreaks: Object.freeze([...(g.definitionBreaks as number[])]) } : {})
      });
    }
    const observations: Observation[] = [];
    for (const [i, o] of p.observations.entries()) {
      if (!isObj(o) || !onlyKeys(o, ['groupKey', 'employeeId', 'year', 'baseCents', 'allowanceCents'])) {
        return { ok: false, issues: [{ code: 'PROJECT_FILE_INVALID', severity: 'error', index: i, params: { field: 'observation' } }] };
      }
      const base = cents(o.baseCents);
      const allowance = o.allowanceCents === null ? null : cents(o.allowanceCents);
      if (typeof o.groupKey !== 'string' || typeof o.employeeId !== 'string' || typeof o.year !== 'number' || base === null || (o.allowanceCents !== null && allowance === null)) {
        return { ok: false, issues: [{ code: 'PROJECT_FILE_INVALID', severity: 'error', index: i, params: { field: 'observation' } }] };
      }
      observations.push(Object.freeze({ groupKey: o.groupKey, employeeId: o.employeeId, year: o.year, baseCents: base, allowanceCents: allowance }));
    }
    const candidate: Project = { schemaVersion: PROJECT_SCHEMA, currency: p.currency as 'EUR', idMode: p.idMode as IdMode, groups, observations };
    // Zentrale Projektvalidierung (Policy D-13): gleiche Invarianten wie Import, Merge und manuelle Erfassung
    const violations = validateProject(candidate);
    if (violations.length > 0) return { ok: false, issues: violations };
    project = Object.freeze({ ...candidate, groups: Object.freeze(groups.map((g) => Object.freeze(g))), observations: Object.freeze(observations) });
  }

  // Aggregate
  const aggregates: AggregateRow[] = [];
  if (raw.aggregates !== undefined) {
    if (!Array.isArray(raw.aggregates)) return fail('PROJECT_FILE_INVALID', { field: 'aggregates' });
    if (raw.aggregates.length > PROJECT_LIMITS.aggregateRows) return fail('ROW_LIMIT_EXCEEDED', { limit: PROJECT_LIMITS.aggregateRows });
    for (const [i, a] of raw.aggregates.entries()) {
      const mn = isObj(a) ? cents(a.minCents) : null;
      const md2 = isObj(a) ? cents(a.median2Cents) : null;
      const mx = isObj(a) ? cents(a.maxCents) : null;
      if (
        !isObj(a) ||
        !onlyKeys(a, ['groupKey', 'year', 'basis', 'n', 'minCents', 'median2Cents', 'maxCents']) ||
        typeof a.groupKey !== 'string' ||
        typeof a.year !== 'number' ||
        (a.basis !== 'BASE' && a.basis !== 'TOTAL') ||
        typeof a.n !== 'number' ||
        mn === null ||
        md2 === null ||
        mx === null
      ) {
        return { ok: false, issues: [{ code: 'PROJECT_FILE_INVALID', severity: 'error', index: i, params: { field: 'aggregate' } }] };
      }
      aggregates.push(Object.freeze({ groupKey: a.groupKey, year: a.year, basis: a.basis, n: a.n, minCents: mn, median2Cents: md2, maxCents: mx }));
    }
    const av = validateAggregates(aggregates);
    if (av.length > 0) return { ok: false, issues: av };
  }
  if (project === null && aggregates.length === 0) return fail('PROJECT_FILE_INVALID', { field: 'empty' });
  return { ok: true, workbook: { project, aggregates: Object.freeze(aggregates), settings } };
}
