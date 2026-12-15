/**
 * Manuelle Erfassung und Bearbeitung (Spez. §5.1 „Daten“, Nachtrag N2 Auflage AP02):
 * Änderungen werden als Entwurf gesammelt, sind einzeln nachvollziehbar und rücknehmbar und werden erst
 * nach Bestätigung übernommen – und nur, wenn das Ergebnis die zentrale Projektvalidierung besteht.
 * Alle Funktionen sind rein: das Basisprojekt wird nie verändert.
 */
import type { ImportCode } from '../domain/codes';
import { PROJECT_SCHEMA, type GroupMeta, type IdMode, type Observation, type Project } from '../domain/types';
import { isValidYear, MAX_GROUP_KEY_CHARS, MAX_ID_CHARS, validateProject, type ProjectViolation } from '../domain/validate';
import { parseAmountText, type NumberLocale } from '../import/values';
import { parseInputCents, type InputNumberFormat } from './numberInput';

export type Change =
  | { readonly kind: 'add'; readonly id: number; readonly obs: Observation }
  | { readonly kind: 'update'; readonly id: number; readonly index: number; readonly before: Observation; readonly after: Observation }
  | { readonly kind: 'remove'; readonly id: number; readonly index: number; readonly before: Observation }
  | { readonly kind: 'group'; readonly id: number; readonly key: string; readonly before: GroupMeta | null; readonly after: GroupMeta };

export interface Draft {
  readonly base: Project;
  readonly changes: readonly Change[];
  readonly nextId: number;
}

export const emptyProject = (idMode: IdMode = 'global'): Project =>
  Object.freeze({ schemaVersion: PROJECT_SCHEMA, currency: 'EUR', idMode, groups: Object.freeze([]), observations: Object.freeze([]) });

export const newDraft = (base: Project): Draft => ({ base, changes: [], nextId: 1 });

const without = (d: Draft, pred: (c: Change) => boolean): Change[] => d.changes.filter((c) => !pred(c));

/** Neue Beobachtung. Eine unbekannte Gruppe erhält automatisch Metadaten (Bezeichnung = Schlüssel). */
export function addObservation(d: Draft, obs: Observation): Draft {
  let changes = [...d.changes, { kind: 'add' as const, id: d.nextId, obs }];
  let nextId = d.nextId + 1;
  const known = currentGroups(d).some((g) => g.key === obs.groupKey);
  if (!known) {
    changes = [...changes, { kind: 'group', id: nextId, key: obs.groupKey, before: null, after: { key: obs.groupKey, label: obs.groupKey } }];
    nextId++;
  }
  return { ...d, changes, nextId };
}

/** Bearbeitet eine Beobachtung des Basisprojekts (index) – mehrfaches Bearbeiten ergibt genau eine Änderung. */
export function updateObservation(d: Draft, index: number, after: Observation): Draft {
  const before = d.base.observations[index];
  if (!before) return d;
  const rest = without(d, (c) => (c.kind === 'update' || c.kind === 'remove') && c.index === index);
  if (sameObs(before, after)) return { ...d, changes: rest };
  return { ...d, changes: [...rest, { kind: 'update', id: d.nextId, index, before, after }], nextId: d.nextId + 1 };
}

/** Ändert eine im Entwurf hinzugefügte Beobachtung. */
export function updateAdded(d: Draft, changeId: number, obs: Observation): Draft {
  return { ...d, changes: d.changes.map((c) => (c.kind === 'add' && c.id === changeId ? { ...c, obs } : c)) };
}

export function removeObservation(d: Draft, index: number): Draft {
  const before = d.base.observations[index];
  if (!before) return d;
  const rest = without(d, (c) => (c.kind === 'update' || c.kind === 'remove') && c.index === index);
  return { ...d, changes: [...rest, { kind: 'remove', id: d.nextId, index, before }], nextId: d.nextId + 1 };
}

/** Gruppenmetadaten anlegen oder ändern (Bezeichnung, Beschreibung, Zuordnungsgrundlage, Strukturbrüche). */
export function setGroup(d: Draft, meta: GroupMeta): Draft {
  const baseMeta = d.base.groups.find((g) => g.key === meta.key) ?? null;
  const rest = without(d, (c) => c.kind === 'group' && c.key === meta.key);
  if (baseMeta && sameGroup(baseMeta, meta)) return { ...d, changes: rest };
  return { ...d, changes: [...rest, { kind: 'group', id: d.nextId, key: meta.key, before: baseMeta, after: meta }], nextId: d.nextId + 1 };
}

/** Nimmt eine einzelne Änderung zurück. */
export const revertChange = (d: Draft, changeId: number): Draft => ({ ...d, changes: without(d, (c) => c.id === changeId) });

export function currentGroups(d: Draft): GroupMeta[] {
  const map = new Map(d.base.groups.map((g) => [g.key, g]));
  for (const c of d.changes) if (c.kind === 'group') map.set(c.key, c.after);
  return [...map.values()];
}

/** Ergebnisprojekt des Entwurfs (neue Arrays, Basis unverändert). */
export function applyDraft(d: Draft): Project {
  const removed = new Set<number>();
  const updated = new Map<number, Observation>();
  const added: Observation[] = [];
  for (const c of d.changes) {
    if (c.kind === 'remove') removed.add(c.index);
    else if (c.kind === 'update') updated.set(c.index, c.after);
    else if (c.kind === 'add') added.push(c.obs);
  }
  const observations = d.base.observations.flatMap((o, i) => (removed.has(i) ? [] : [updated.get(i) ?? o])).concat(added);
  return { ...d.base, groups: currentGroups(d), observations };
}

export type ConfirmResult = { readonly ok: true; readonly project: Project } | { readonly ok: false; readonly violations: readonly ProjectViolation[] };

/** Übernimmt den Entwurf nur, wenn das Ergebnis alle Projektinvarianten erfüllt (Policy D-13). */
export function confirmDraft(d: Draft): ConfirmResult {
  const p = applyDraft(d);
  const violations = validateProject(p);
  if (violations.length > 0) return { ok: false, violations };
  return {
    ok: true,
    project: Object.freeze({ ...p, groups: Object.freeze(p.groups.map((g) => Object.freeze({ ...g }))), observations: Object.freeze(p.observations.map((o) => Object.freeze({ ...o }))) })
  };
}

const sameObs = (a: Observation, b: Observation): boolean =>
  a.groupKey === b.groupKey && a.employeeId === b.employeeId && a.year === b.year && a.baseCents === b.baseCents && a.allowanceCents === b.allowanceCents;
const sameGroup = (a: GroupMeta, b: GroupMeta): boolean =>
  a.label === b.label &&
  (a.description ?? '') === (b.description ?? '') &&
  (a.assignmentBasis ?? '') === (b.assignmentBasis ?? '') &&
  JSON.stringify(a.definitionBreaks ?? []) === JSON.stringify(b.definitionBreaks ?? []);

// ---------------------------------------------------------------------------------------------
// Eingabeformular: Textfelder → Beobachtung, mit feldgenauen Codes (keine Beträge in Meldungen)

export interface ObservationForm {
  readonly groupKey: string;
  readonly employeeId: string;
  readonly year: string;
  readonly base: string;
  /** Leer = Zulagen unbekannt; "0" = echte Null (Policy D-03). */
  readonly allowance: string;
}
export type FieldErrors = Partial<Record<keyof ObservationForm, ImportCode>>;

/**
 * `locale` ist entweder eine Importlocale (de/en, wie bisher) oder – in der Oberfläche seit AP03.1 – das Zahlenformat
 * der Oberflächensprache (F-11). Mit einem Format gilt der strenge Eingabeparser aus `numberInput.ts`.
 */
export function parseObservationForm(f: ObservationForm, locale: NumberLocale | InputNumberFormat): { ok: true; obs: Observation } | { ok: false; errors: FieldErrors } {
  const amount = (text: string): { ok: true; value: bigint } | { ok: false; code: ImportCode } => {
    const r = typeof locale === 'string' ? parseAmountText(text, locale) : parseInputCents(text, locale);
    return r.ok ? { ok: true, value: r.value } : { ok: false, code: r.code };
  };
  const errors: FieldErrors = {};
  const groupKey = f.groupKey.trim();
  const employeeId = f.employeeId.trim();
  if (groupKey === '') errors.groupKey = 'GROUP_MISSING';
  else if (groupKey.length > MAX_GROUP_KEY_CHARS) errors.groupKey = 'GROUP_INVALID';
  if (employeeId === '') errors.employeeId = 'ID_MISSING';
  else if (employeeId.length > MAX_ID_CHARS) errors.employeeId = 'ID_INVALID';
  const yearText = f.year.trim();
  const year = /^\d{4}$/.test(yearText) ? Number(yearText) : NaN;
  if (!/^\d{4}$/.test(yearText)) errors.year = 'YEAR_INVALID';
  else if (!isValidYear(year)) errors.year = 'YEAR_OUT_OF_RANGE';
  let baseCents: bigint | null = null;
  if (f.base.trim() === '') errors.base = 'BASE_MISSING';
  else {
    const b = amount(f.base);
    if (!b.ok) errors.base = b.code;
    else if (b.value <= 0n) errors.base = 'BASE_NON_POSITIVE';
    else baseCents = b.value;
  }
  let allowanceCents: bigint | null = null;
  if (f.allowance.trim() !== '') {
    const a = amount(f.allowance);
    if (!a.ok) errors.allowance = a.code;
    else if (a.value < 0n) errors.allowance = 'ALLOWANCE_NEGATIVE';
    else allowanceCents = a.value;
  }
  if (Object.keys(errors).length > 0 || baseCents === null) return { ok: false, errors };
  return { ok: true, obs: { groupKey, employeeId, year, baseCents, allowanceCents } };
}
