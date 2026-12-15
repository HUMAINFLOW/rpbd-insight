/**
 * Übernahme eines Imports nur nach ausdrücklicher Bestätigung von Zahlformat und ID-Modus (E-07, E-12; AP02.1).
 * Die Bestätigung muss genau die Einstellungen nennen, mit denen die Vorschau erzeugt wurde. Jede Änderung von Datei,
 * Zahlformat, ID-Modus oder Tabellenblatt erzeugt eine neue Vorschau und verlangt eine neue Bestätigung.
 */
import type { IdMode, Project } from '../domain/types';
import { commitImport, type CommitResult, type ImportPreview } from '../import/pipeline';
import type { NumberLocale } from '../import/values';

export interface ImportConfirmation {
  readonly locale: NumberLocale;
  readonly idMode: IdMode;
}

export function commitConfirmed(current: Project | null, preview: ImportPreview, mode: 'replace' | 'merge', confirmation: ImportConfirmation | null): CommitResult {
  if (confirmation === null || confirmation.locale !== preview.locale || confirmation.idMode !== preview.idMode) {
    return { ok: false, conflicts: [{ code: 'IMPORT_NOT_CONFIRMED', severity: 'error' }] };
  }
  return commitImport(current, preview, mode);
}
