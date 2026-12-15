/**
 * Zentrale Projektvalidierung (AP01.1, F-02; Auflage für AP02).
 * EINE Funktion prüft alle Projektinvarianten – für Dateiimport, Zusammenführen, manuelle Erfassung,
 * das Öffnen gespeicherter Projektdateien und jeden direkten Engine-Aufruf.
 */
import type { ImportCode, ImportIssue } from './codes';
import { PROJECT_SCHEMA, YEAR_MAX, YEAR_MIN, type Project } from './types';

/** Obergrenze für Beträge: 10^12 € = 10^14 Cent. */
export const MAX_AMOUNT_CENTS = 10n ** 14n;
export const MAX_GROUP_KEY_CHARS = 120;
export const MAX_ID_CHARS = 64;
const CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f]/;

export const isValidYear = (y: unknown): y is number => typeof y === 'number' && Number.isInteger(y) && y >= YEAR_MIN && y <= YEAR_MAX;
const isText = (s: unknown, max: number): s is string => typeof s === 'string' && s.trim() !== '' && s.length <= max && !CONTROL.test(s);

export interface ProjectViolation extends ImportIssue {
  /** Index der betroffenen Beobachtung bzw. Gruppe, falls zuordenbar. */
  readonly index?: number;
}

/** Liefert alle Verstöße (leer = gültig). Wirft nie. Meldungen enthalten keine Beträge. */
export function validateProject(p: Project): ProjectViolation[] {
  const out: ProjectViolation[] = [];
  const v = (code: ImportCode, extra: Partial<ProjectViolation> = {}): void => {
    out.push({ code, severity: 'error', ...extra });
  };
  if (p === null || typeof p !== 'object') return [{ code: 'PROJECT_INVALID', severity: 'error', params: { field: 'project' } }];
  if (p.schemaVersion !== PROJECT_SCHEMA) v('PROJECT_INVALID', { params: { field: 'schemaVersion' } });
  if (p.currency !== 'EUR') v('PROJECT_INVALID', { params: { field: 'currency' } });
  if (p.idMode !== 'global' && p.idMode !== 'perGroup') v('PROJECT_INVALID', { params: { field: 'idMode' } });
  if (!Array.isArray(p.groups) || !Array.isArray(p.observations)) {
    v('PROJECT_INVALID', { params: { field: 'collections' } });
    return out;
  }

  // Gruppen
  const groupKeys = new Set<string>();
  p.groups.forEach((g, index) => {
    if (!isText(g?.key, MAX_GROUP_KEY_CHARS) || !isText(g?.label, MAX_GROUP_KEY_CHARS)) v('GROUP_INVALID', { index });
    else if (groupKeys.has(g.key)) v('GROUP_ID_LABEL_CONFLICT', { index, params: { field: 'duplicateGroupKey' } });
    else groupKeys.add(g.key);
    const br = g?.definitionBreaks;
    if (br !== undefined && (!Array.isArray(br) || br.some((y) => !isValidYear(y)) || new Set(br).size !== br.length)) {
      v('PROJECT_INVALID', { index, params: { field: 'definitionBreaks' } });
    }
  });

  // Beobachtungen
  const keyGroupIdYear = new Set<string>();
  const idYearGroup = new Map<string, string>();
  p.observations.forEach((o, index) => {
    if (o === null || typeof o !== 'object') return v('PROJECT_INVALID', { index, params: { field: 'observation' } });
    let ok = true;
    if (!isText(o.groupKey, MAX_GROUP_KEY_CHARS)) (ok = false), v('GROUP_INVALID', { index });
    if (!isText(o.employeeId, MAX_ID_CHARS)) (ok = false), v('ID_INVALID', { index });
    if (!isValidYear(o.year)) (ok = false), v('YEAR_OUT_OF_RANGE', { index, params: { min: YEAR_MIN, max: YEAR_MAX } });
    if (typeof o.baseCents !== 'bigint' || o.baseCents <= 0n) (ok = false), v('BASE_NON_POSITIVE', { index });
    else if (o.baseCents > MAX_AMOUNT_CENTS) (ok = false), v('AMOUNT_OUT_OF_RANGE', { index });
    if (o.allowanceCents !== null) {
      if (typeof o.allowanceCents !== 'bigint' || o.allowanceCents < 0n) (ok = false), v('ALLOWANCE_NEGATIVE', { index });
      else if (o.allowanceCents > MAX_AMOUNT_CENTS) (ok = false), v('AMOUNT_OUT_OF_RANGE', { index });
    }
    if (!ok) return;
    const k = `${o.groupKey}\u0000${o.employeeId}\u0000${o.year}`;
    if (keyGroupIdYear.has(k)) v('DUPLICATE_KEY', { index });
    keyGroupIdYear.add(k);
    if (p.idMode === 'global') {
      const iy = `${o.employeeId}\u0000${o.year}`;
      const g = idYearGroup.get(iy);
      if (g !== undefined && g !== o.groupKey) v('ID_MULTI_GROUP_SAME_YEAR', { index });
      else if (g === undefined) idYearGroup.set(iy, o.groupKey);
    }
  });
  return out;
}

export class ProjectValidationError extends Error {
  constructor(readonly violations: readonly ProjectViolation[]) {
    super(`project invalid: ${violations.length} violation(s)`);
  }
}

/** Für Engine-Eingänge: wirft, statt mit verletzten Invarianten still zu rechnen. */
export function assertValidProject(p: Project): void {
  const v = validateProject(p);
  if (v.length > 0) throw new ProjectValidationError(v);
}
