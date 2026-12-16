/**
 * Arbeitsbereich (Projektzustand nur im Arbeitsspeicher, Spez. §5.3, Policy S-01).
 * Reine Zustandsübergänge; die Oberfläche hält genau ein Workspace-Objekt. Jede Datenänderung erhöht `revision`.
 * Alle Wege, auf denen Daten in den Arbeitsbereich gelangen, liefern bereits validierte Projekte:
 * Import (commitImport), Projektdatei (parseWorkbook), manuelle Erfassung (confirmDraft), Demodaten (demoProject).
 */
import type { IdMode, Project } from '../domain/types';
import { validateProject } from '../domain/validate';
import { validateAggregates, type AggregateRow } from './aggregates';
import { demoGroupTexts, demoProject, type DemoLang } from './demo';
import { emptyProject, newDraft, type Draft } from './editor';
import type { Workbook } from './projectFile';
import { initialPrivacy, type PrivacyState } from './release';
import type { SavedScenario, ScenarioDraft } from './scenarios';
import { DEFAULT_SETTINGS, type AnalysisSettings } from './settings';

export type SourceKind = 'demo' | 'import' | 'manual' | 'file' | 'aggregate';
export interface Source {
  readonly kind: SourceKind;
  readonly name?: string;
  /** true, sobald Daten im Arbeitsbereich bearbeitet wurden (z. B. Demodaten nach Änderung). */
  readonly modified?: boolean;
}

export interface Workspace {
  readonly mode: 'individual' | 'aggregate' | null;
  readonly project: Project | null;
  readonly aggregates: readonly AggregateRow[];
  readonly source: Source | null;
  readonly settings: AnalysisSettings;
  /** Offener Bearbeitungsentwurf (nur Einzeldaten). */
  readonly draft: Draft | null;
  /** Gespeicherte Szenarien (AP03); hypothetisch, nie Teil der Ist-Daten. */
  readonly scenarios: readonly SavedScenario[];
  /** Offener Szenarioentwurf; wird nur ausdrücklich gespeichert oder verworfen. */
  readonly scenarioDraft: ScenarioDraft | null;
  /** Freigabe (AP04): Freigabeprotokoll, Konfiguration und aktuelle Freigabe; gehört zum Projekt. */
  readonly privacy: PrivacyState;
  readonly revision: number;
}

export const initialWorkspace: Workspace = Object.freeze({ mode: null, project: null, aggregates: [], source: null, settings: DEFAULT_SETTINGS, draft: null, scenarios: [], scenarioDraft: null, privacy: initialPrivacy, revision: 0 });

/** Wirft, wenn ein Projekt die Invarianten verletzt: Der Arbeitsbereich nimmt nur validierte Projekte auf. */
function guard(p: Project): Project {
  if (validateProject(p).length > 0) throw new Error('workspace: invalid project rejected');
  return p;
}

export const loadDemo = (ws: Workspace, lang: DemoLang): Workspace => ({
  ...initialWorkspace,
  mode: 'individual',
  project: guard(demoProject(lang)),
  source: { kind: 'demo' },
  revision: ws.revision + 1
});

export function startManual(ws: Workspace, idMode: IdMode = 'global'): Workspace {
  const project = emptyProject(idMode);
  return { ...initialWorkspace, mode: 'individual', project, source: { kind: 'manual' }, draft: newDraft(project), revision: ws.revision + 1 };
}

/** Leerer Arbeitsbereich für Einzeldaten, bevor eine Datei importiert oder geöffnet wird. */
export const startImport = (ws: Workspace): Workspace => ({ ...initialWorkspace, mode: 'individual', revision: ws.revision + 1 });

export const startAggregate = (ws: Workspace): Workspace => ({ ...initialWorkspace, mode: 'aggregate', source: { kind: 'aggregate' }, revision: ws.revision + 1 });

export const setImported = (ws: Workspace, project: Project, fileName: string): Workspace => ({
  ...ws,
  mode: 'individual',
  project: guard(project),
  aggregates: [],
  source: { kind: 'import', name: fileName },
  draft: null,
  revision: ws.revision + 1
});

export function setOpened(ws: Workspace, wb: Workbook, fileName: string): Workspace {
  if (validateAggregates(wb.aggregates).length > 0) throw new Error('workspace: invalid aggregates rejected');
  return {
    ...initialWorkspace,
    mode: wb.project ? 'individual' : 'aggregate',
    project: wb.project ? guard(wb.project) : null,
    aggregates: wb.aggregates,
    settings: wb.settings,
    scenarios: wb.scenarios,
    privacy: wb.privacy ? { ledger: wb.privacy.ledger, config: wb.privacy.config, current: null } : initialPrivacy,
    source: { kind: 'file', name: fileName },
    revision: ws.revision + 1
  };
}

export const setSettings = (ws: Workspace, settings: AnalysisSettings): Workspace => ({ ...ws, settings });

/**
 * Sprachwechsel bei unveränderten Demodaten (F-10, Nachtrag N6): Es werden ausschließlich die synthetischen
 * Gruppentexte (Bezeichnung, Beschreibung, Zuordnungsgrundlage) in der neuen Sprache gesetzt. Beobachtungen
 * (dasselbe Objekt), Gruppenschlüssel, Strukturbrüche, Einstellungen, gespeicherte Szenarien, Szenarioentwurf,
 * Quelle und Revision bleiben unverändert. In jedem anderen Fall bleibt der Arbeitsbereich unverändert.
 */
export function relabelDemo(ws: Workspace, lang: DemoLang): Workspace {
  const p = ws.project;
  if (ws.mode !== 'individual' || p === null || ws.source?.kind !== 'demo' || ws.source.modified || ws.draft !== null) return ws;
  const texts = demoGroupTexts(lang);
  if (p.groups.some((g) => !texts.has(g.key))) return ws;
  const groups = Object.freeze(p.groups.map((g) => Object.freeze({ ...g, ...texts.get(g.key)! })));
  return { ...ws, project: Object.freeze({ ...p, groups }) };
}
export const setDraft = (ws: Workspace, draft: Draft | null): Workspace => ({ ...ws, draft });
export const setConfirmed = (ws: Workspace, project: Project): Workspace => ({
  ...ws,
  project: guard(project),
  draft: null,
  source: ws.source ? { ...ws.source, modified: true } : { kind: 'manual' },
  revision: ws.revision + 1
});

export function setAggregates(ws: Workspace, rows: readonly AggregateRow[]): Workspace {
  if (validateAggregates(rows).length > 0) throw new Error('workspace: invalid aggregates rejected');
  return { ...ws, aggregates: Object.freeze([...rows]), revision: ws.revision + 1 };
}

/**
 * „Alles löschen“: verwirft Daten, Entwurf, Szenarien, abgeleitete Ergebnisse, Einstellungen, Freigabe, Freigabeprotokoll
 * und Prompt-Kontext im Arbeitsspeicher (S-05). Bereits weitergegebene Berichte und Prompts sind nicht rückholbar.
 */
export const clearAll = (ws: Workspace): Workspace => ({ ...initialWorkspace, revision: ws.revision + 1 });

export const hasData = (ws: Workspace): boolean => (ws.mode === 'individual' && ws.project !== null && ws.project.observations.length > 0) || (ws.mode === 'aggregate' && ws.aggregates.length > 0);
