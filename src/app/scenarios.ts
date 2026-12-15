/**
 * Szenarien im Arbeitsbereich (AP03, Nachtrag N5): Entwurf, explizites Speichern und Verwerfen, Bearbeiten,
 * erneutes Beziehen auf aktuelle Ist-Daten, Löschen. Reine Zustandsübergänge; Projekt, Historie und Quelldaten
 * werden nie verändert (`project`, `source` und `revision` bleiben bei jeder Szenarioaktion identisch).
 *
 * Baseline-Bindung: Jedes Szenario (auch der Entwurf) trägt die Prüfsumme der Ist-Daten, auf die es sich bezieht.
 * Weicht sie von den aktuellen Daten ab, ist der Status „baselineChanged“: Ergebnisse werden nicht gezeigt, bis der
 * Anwender das Szenario ausdrücklich auf die aktuellen Daten bezieht oder es verwirft.
 */
import type { ImportIssue } from '../domain/codes';
import { PROJECT_LIMITS } from '../domain/limits';
import type { AnalysisOptions, Project } from '../domain/types';
import { parseAmountText, type NumberLocale } from '../import/values';
import { parseInputCents, parseInputPercentBp, type InputNumberFormat } from './numberInput';
import { baselineFingerprint } from '../simulate/fingerprint';
import { nextFreeId, SCENARIO_ID_PATTERN } from '../simulate/ids';
import { simulate } from '../simulate/simulate';
import type { AdjustmentRule, HypotheticalHire, ScenarioSpec, SimulationResult } from '../simulate/types';
import { baselineAvailable, baselineYears, validateScenario, validateScenarioName, type ScenarioIssue } from '../simulate/validate';
import type { Workspace } from './workspace';

/** Als Baseline wählbare Ist-Jahre und Ergebnistypen (für die Oberfläche; die UI greift nur über src/app zu). */
export { baselineYears };
export type { AdjustmentRule, GroupSimulation, ScenarioSpec, SimulationResult } from '../simulate/types';

export interface SavedScenario {
  /** Projektinterne Kennung (S1, S2, …). */
  readonly id: string;
  readonly name: string;
  readonly spec: ScenarioSpec;
  /** SHA-256 der Baseline-Daten beim Speichern (siehe src/simulate/fingerprint.ts). */
  readonly baselineFingerprint: string;
}

export interface ScenarioDraft {
  /** Kennung des gespeicherten Szenarios, das bearbeitet wird; null = neues Szenario. */
  readonly editingId: string | null;
  readonly name: string;
  readonly spec: ScenarioSpec;
  readonly baselineFingerprint: string;
}

export type ScenarioStatus = 'current' | 'baselineChanged';

export const SCENARIO_ID = SCENARIO_ID_PATTERN;

export const fingerprintOf = (project: Project, spec: ScenarioSpec): string =>
  baselineFingerprint(
    project,
    spec.baselineYear,
    spec.groups.map((g) => g.groupKey)
  );

/**
 * Status gegenüber den aktuellen Ist-Daten: Baseline-Jahr und Gruppen vorhanden UND unveränderte Prüfsumme.
 * Eingabefehler (z. B. noch keine Gruppe gewählt) sind kein Baseline-Wechsel, sondern Validierungsmeldungen.
 */
export function scenarioStatus(project: Project | null, s: { readonly spec: ScenarioSpec; readonly baselineFingerprint: string }): ScenarioStatus {
  if (project === null || !baselineAvailable(project, s.spec)) return 'baselineChanged';
  return fingerprintOf(project, s.spec) === s.baselineFingerprint ? 'current' : 'baselineChanged';
}

const canSimulate = (ws: Workspace): ws is Workspace & { project: Project } => ws.mode === 'individual' && ws.project !== null && ws.project.observations.length > 0;

/** Neuer Entwurf: jüngstes Ist-Jahr, noch keine Gruppe ausgewählt (Auswahl ist ausdrücklich). */
export function newScenarioDraft(ws: Workspace, name: string): Workspace {
  if (!canSimulate(ws)) return ws;
  const years = baselineYears(ws.project);
  const spec: ScenarioSpec = { baselineYear: years[years.length - 1]!, groups: [], hires: [] };
  return { ...ws, scenarioDraft: { editingId: null, name, spec, baselineFingerprint: fingerprintOf(ws.project, spec) } };
}

/**
 * Entwurf ändern. Die Prüfsumme wird dabei auf die AKTUELLEN Daten bezogen: Der Anwender sieht bei jeder Bearbeitung
 * die Daten, auf die er sich bezieht. Ein veralteter Entwurf muss erst ausdrücklich neu bezogen werden.
 */
export function updateScenarioDraft(ws: Workspace, patch: Partial<Pick<ScenarioDraft, 'name' | 'spec'>>): Workspace {
  const d = ws.scenarioDraft;
  if (!d || !canSimulate(ws) || scenarioStatus(ws.project, d) === 'baselineChanged') return ws;
  const spec = patch.spec ?? d.spec;
  return { ...ws, scenarioDraft: { ...d, ...patch, spec, baselineFingerprint: fingerprintOf(ws.project, spec) } };
}

/** Explizites Verwerfen des Entwurfs (S04): Daten, Historie, Quelle und gespeicherte Szenarien bleiben unverändert. */
export const discardScenarioDraft = (ws: Workspace): Workspace => ({ ...ws, scenarioDraft: null });

/** Neue Szenariokennung: kollisionsfrei und stets im zulässigen Format S1–S9999 (F-12). */
export const nextScenarioId = (saved: readonly Pick<SavedScenario, 'id'>[]): string => nextFreeId('S', saved.map((s) => s.id));

export type SaveResult = { readonly ok: true; readonly ws: Workspace; readonly id: string } | { readonly ok: false; readonly issues: readonly ScenarioIssue[] };

/** Explizites Speichern: vollständige Prüfung, aktuelle Baseline, Grenzen. */
export function saveScenarioDraft(ws: Workspace): SaveResult {
  const d = ws.scenarioDraft;
  if (!d || !canSimulate(ws)) return { ok: false, issues: [{ code: 'SCENARIO_INVALID', severity: 'error', params: { field: 'draft' } }] };
  const issues = [...validateScenarioName(d.name), ...validateScenario(ws.project, d.spec)];
  if (issues.length > 0) return { ok: false, issues };
  if (scenarioStatus(ws.project, d) !== 'current') return { ok: false, issues: [{ code: 'SCENARIO_BASELINE_CHANGED', severity: 'error' }] };
  const editing = d.editingId !== null && ws.scenarios.some((s) => s.id === d.editingId);
  if (!editing && ws.scenarios.length >= PROJECT_LIMITS.scenarios) return { ok: false, issues: [{ code: 'SCENARIO_LIMIT_EXCEEDED', severity: 'error', params: { limit: PROJECT_LIMITS.scenarios, field: 'scenarios' } }] };
  const id = editing ? d.editingId! : nextScenarioId(ws.scenarios);
  const saved: SavedScenario = Object.freeze({ id, name: d.name.trim(), spec: d.spec, baselineFingerprint: d.baselineFingerprint });
  const scenarios = editing ? ws.scenarios.map((s) => (s.id === id ? saved : s)) : [...ws.scenarios, saved];
  return { ok: true, id, ws: { ...ws, scenarios: Object.freeze(scenarios), scenarioDraft: null } };
}

/** Gespeichertes Szenario als Entwurf bearbeiten (nur bei unveränderter Baseline). */
export function editScenario(ws: Workspace, id: string): Workspace {
  const s = ws.scenarios.find((x) => x.id === id);
  if (!s || !canSimulate(ws) || scenarioStatus(ws.project, s) !== 'current') return ws;
  return { ...ws, scenarioDraft: { editingId: s.id, name: s.name, spec: s.spec, baselineFingerprint: s.baselineFingerprint } };
}

/**
 * Ausdrücklich auf die aktuellen Ist-Daten beziehen: erzeugt einen Entwurf mit neuer Prüfsumme. Das gespeicherte
 * Szenario bleibt unverändert, bis der Entwurf gespeichert wird. Nicht mehr vorhandene Gruppen und deren
 * Neueinstellungen werden aus dem Entwurf entfernt und sind dort sichtbar; ein fehlendes Jahr muss neu gewählt werden.
 */
export function rebaseScenario(ws: Workspace, id: string | null): Workspace {
  if (!canSimulate(ws)) return ws;
  const src = id === null ? ws.scenarioDraft : ws.scenarios.find((x) => x.id === id);
  if (!src) return ws;
  const known = new Set<string>([...ws.project.groups.map((g) => g.key), ...ws.project.observations.map((o) => o.groupKey)]);
  const years = baselineYears(ws.project);
  const groups = src.spec.groups.filter((g) => known.has(g.groupKey));
  const keep = new Set(groups.map((g) => g.groupKey));
  const spec: ScenarioSpec = {
    baselineYear: years.includes(src.spec.baselineYear) ? src.spec.baselineYear : years[years.length - 1]!,
    groups,
    hires: src.spec.hires.filter((h) => keep.has(h.groupKey))
  };
  const editingId = id === null ? (ws.scenarioDraft?.editingId ?? null) : id;
  return { ...ws, scenarioDraft: { editingId, name: src.name, spec, baselineFingerprint: fingerprintOf(ws.project, spec) } };
}

export const deleteScenario = (ws: Workspace, id: string): Workspace => ({
  ...ws,
  scenarios: Object.freeze(ws.scenarios.filter((s) => s.id !== id)),
  scenarioDraft: ws.scenarioDraft?.editingId === id ? null : ws.scenarioDraft
});

/** Ergebnis für ein gültiges Szenario mit aktueller Baseline; sonst null (keine Ergebnisse auf veralteter Grundlage). */
export function scenarioResult(project: Project | null, s: { readonly spec: ScenarioSpec; readonly baselineFingerprint: string }, opts: AnalysisOptions): SimulationResult | null {
  if (project === null || scenarioStatus(project, s) !== 'current' || validateScenario(project, s.spec).length > 0) return null;
  return simulate(project, s.spec, opts);
}

// ---------- Eingaben der Oberfläche (keine Rechenlogik: nur Text → exakte Werte)

/**
 * Prozent mit höchstens zwei Nachkommastellen → Basispunkte (1 bp = 0,01 %). `fmt`: Zahlenformat der Oberfläche
 * (F-11); eine Importlocale (de/en) wird wie bisher akzeptiert.
 */
export function parsePercentText(text: string, fmt: NumberLocale | InputNumberFormat): number | null {
  const r = parseInputPercentBp(text, typeof fmt === 'string' ? LOCALE_FORMATS[fmt] : fmt);
  return r.ok ? r.value : null;
}

/** Betrag in Euro → Cent; leer → null (unbekannt, nie 0). */
export function parseEuroText(text: string, fmt: NumberLocale | InputNumberFormat): { readonly ok: true; readonly cents: bigint | null } | { readonly ok: false; readonly issue: ImportIssue } {
  if (text.trim() === '') return { ok: true, cents: null };
  const r = typeof fmt === 'string' ? parseAmountText(text, fmt) : parseInputCents(text, fmt);
  return r.ok ? { ok: true, cents: r.value } : { ok: false, issue: { code: r.code, severity: 'error' } };
}

/** Importlocale → gleichwertiges Eingabeformat (nur für Aufrufer, die noch eine Locale übergeben). */
const LOCALE_FORMATS: Readonly<Record<NumberLocale, InputNumberFormat>> = { de: { decimal: ',', groups: ['.'] }, en: { decimal: '.', groups: [','] } };

/** Neue Kennung einer Neueinstellung: kollisionsfrei und stets im zulässigen Format H1–H9999 (F-12). */
export const nextHireId = (hires: readonly Pick<HypotheticalHire, 'id'>[]): string => nextFreeId('H', hires.map((h) => h.id));

/** Inhaltliche Gleichheit zweier Szenarien (F-11: Formular und Entwurf im Arbeitsbereich stimmen überein). */
export function specEquals(a: ScenarioSpec, b: ScenarioSpec): boolean {
  return (
    a.baselineYear === b.baselineYear &&
    a.groups.length === b.groups.length &&
    a.groups.every((g, i) => g.groupKey === b.groups[i]!.groupKey && ruleEquals(g.rule, b.groups[i]!.rule)) &&
    a.hires.length === b.hires.length &&
    a.hires.every((h, i) => {
      const o = b.hires[i]!;
      return h.id === o.id && h.groupKey === o.groupKey && h.baseCents === o.baseCents && h.allowanceCents === o.allowanceCents;
    })
  );
}

export const ruleEquals = (a: AdjustmentRule, b: AdjustmentRule): boolean =>
  a.kind === b.kind && (a.kind !== 'percent' || a.basisPoints === (b as typeof a).basisPoints) && (a.kind !== 'absolute' || a.cents === (b as typeof a).cents);
