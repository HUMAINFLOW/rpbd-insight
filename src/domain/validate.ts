/**
 * Zentrale Projektvalidierung (AP01.1, F-02; Auflage für AP02).
 * EINE Funktion prüft alle Projektinvarianten – für Dateiimport, Zusammenführen, manuelle Erfassung,
 * das Öffnen gespeicherter Projektdateien und jeden direkten Engine-Aufruf.
 */
import type { ImportCode, ImportIssue } from './codes';
import { PROJECT_LIMITS } from './limits';
import { PROJECT_SCHEMA, YEAR_MAX, YEAR_MIN, type Project } from './types';

/** Obergrenze für Beträge: 10^12 € = 10^14 Cent. */
export const MAX_AMOUNT_CENTS = 10n ** 14n;
export const MAX_GROUP_KEY_CHARS = PROJECT_LIMITS.groupKeyChars;
export const MAX_ID_CHARS = PROJECT_LIMITS.idChars;
const CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f]/;
/**
 * Einzelne (ungepaarte) UTF-16-Surrogate: kein gültiger Text, beim Speichern nicht verlustfrei darstellbar (F-07).
 * Bewusst als Schleife über Zeichencodes: ein Regex mit Surrogat-Escapes könnte beim Minifizieren als echte Zeichen
 * geschrieben werden, die in UTF-8 nicht darstellbar sind.
 */
export function hasLoneSurrogate(s: string): boolean {
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c >= 0xd800 && c <= 0xdbff) {
      const d = s.charCodeAt(i + 1);
      if (d >= 0xdc00 && d <= 0xdfff) {
        i++;
        continue;
      }
      return true;
    }
    if (c >= 0xdc00 && c <= 0xdfff) return true;
  }
  return false;
}

export const isValidYear = (y: unknown): y is number => typeof y === 'number' && Number.isInteger(y) && y >= YEAR_MIN && y <= YEAR_MAX;
/** Zulässiger Text: Zeichenkette ohne Steuerzeichen und einzelne Surrogate, höchstens `max` Zeichen. */
export const isCleanText = (s: unknown, max: number): s is string => typeof s === 'string' && s.length <= max && !CONTROL.test(s) && !hasLoneSurrogate(s);
const isText = (s: unknown, max: number): s is string => isCleanText(s, max) && s.trim() !== '';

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
  // Projektgrenzen (F-07): gelten für jeden Eingangsweg; jeder gültige Zustand ist speicher- und wieder öffnungsfähig
  if (p.observations.length > PROJECT_LIMITS.observations) {
    v('ROW_LIMIT_EXCEEDED', { params: { limit: PROJECT_LIMITS.observations } });
    return out;
  }
  if (p.groups.length > PROJECT_LIMITS.groups) {
    v('GROUP_LIMIT_EXCEEDED', { params: { limit: PROJECT_LIMITS.groups } });
    return out;
  }

  // Gruppen
  const groupKeys = new Set<string>();
  p.groups.forEach((g, index) => {
    if (!isText(g?.key, MAX_GROUP_KEY_CHARS) || !isText(g?.label, MAX_GROUP_KEY_CHARS)) v('GROUP_INVALID', { index });
    else if (groupKeys.has(g.key)) v('GROUP_ID_LABEL_CONFLICT', { index, params: { field: 'duplicateGroupKey' } });
    else groupKeys.add(g.key);
    if (g?.description !== undefined && !isCleanText(g.description, PROJECT_LIMITS.groupTextChars)) v('PROJECT_INVALID', { index, params: { field: 'description' } });
    if (g?.assignmentBasis !== undefined && !isCleanText(g.assignmentBasis, PROJECT_LIMITS.groupTextChars)) v('PROJECT_INVALID', { index, params: { field: 'assignmentBasis' } });
    const br = g?.definitionBreaks;
    if (br !== undefined && (!Array.isArray(br) || br.length > PROJECT_LIMITS.definitionBreaks || br.some((y) => !isValidYear(y)) || new Set(br).size !== br.length)) {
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
  // Gruppenzahl über Metadaten UND Beobachtungen (die Analyse kennt beide Quellen)
  const allGroups = new Set(groupKeys);
  for (const o of p.observations) if (typeof o?.groupKey === 'string') allGroups.add(o.groupKey);
  if (allGroups.size > PROJECT_LIMITS.groups) v('GROUP_LIMIT_EXCEEDED', { params: { limit: PROJECT_LIMITS.groups } });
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
