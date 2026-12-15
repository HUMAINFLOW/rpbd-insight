/**
 * Zentrale Szenariovalidierung (AP03, Nachtrag N5). EINE Funktion für Entwurf, Speichern und Projektdatei.
 * Wirft nie; Meldungen enthalten keine Beträge. Ein gültiges Szenario ist berechenbar, speicher- und wieder öffnungsfähig.
 */
import type { ImportCode, ImportIssue } from '../domain/codes';
import { PROJECT_LIMITS, SCENARIO_RULE_LIMITS } from '../domain/limits';
import type { Project } from '../domain/types';
import { isCleanText, isValidYear, MAX_AMOUNT_CENTS } from '../domain/validate';
import { HIRE_ID_PATTERN } from './ids';
import type { AdjustmentRule, ScenarioSpec } from './types';

export interface ScenarioIssue extends ImportIssue {
  /** Index der betroffenen Gruppe bzw. Neueinstellung. */
  readonly index?: number;
}

const HIRE_ID = HIRE_ID_PATTERN;

const isRule = (r: unknown): r is AdjustmentRule => {
  if (r === null || typeof r !== 'object') return false;
  const x = r as { kind?: unknown; basisPoints?: unknown; cents?: unknown };
  if (x.kind === 'none') return true;
  if (x.kind === 'percent') return typeof x.basisPoints === 'number' && Number.isInteger(x.basisPoints) && x.basisPoints >= 1 && x.basisPoints <= SCENARIO_RULE_LIMITS.maxBasisPoints;
  if (x.kind === 'absolute') return typeof x.cents === 'bigint' && x.cents >= 1n && x.cents <= SCENARIO_RULE_LIMITS.maxAbsoluteCents;
  return false;
};

/** Grundgehalt nach Regel (Rechenregel N5: je Person, Rundung auf ganze Cent kaufmännisch, d. h. halb weg von null). */
export function applyRule(baseCents: bigint, rule: AdjustmentRule): bigint {
  if (rule.kind === 'none') return baseCents;
  if (rule.kind === 'absolute') return baseCents + rule.cents;
  const q = baseCents * BigInt(10_000 + rule.basisPoints);
  const whole = q / 10_000n;
  const rest = q % 10_000n;
  return rest * 2n >= 10_000n ? whole + 1n : whole;
}

/** Ist-Jahre, die als Baseline wählbar sind: Jahre mit mindestens einer Beobachtung. */
export const baselineYears = (project: Project): number[] => [...new Set(project.observations.map((o) => o.year))].sort((a, b) => a - b);

export function validateScenarioName(name: unknown): ScenarioIssue[] {
  return isCleanText(name, PROJECT_LIMITS.scenarioNameChars) && name.trim() !== '' ? [] : [{ code: 'SCENARIO_NAME_INVALID', severity: 'error', params: { limit: PROJECT_LIMITS.scenarioNameChars } }];
}

/**
 * Strukturprüfung ohne Projektbezug: Typen, Grenzen, Regeln, Kennungen, Beträge der Neueinstellungen.
 * Gilt für Entwurf, Speichern UND Öffnen der Projektdatei.
 */
export function validateScenarioStructure(spec: ScenarioSpec): ScenarioIssue[] {
  const out: ScenarioIssue[] = [];
  const v = (code: ImportCode, extra: Partial<ScenarioIssue> = {}): void => {
    out.push({ code, severity: 'error', ...extra });
  };
  if (spec === null || typeof spec !== 'object' || !Array.isArray(spec.groups) || !Array.isArray(spec.hires)) return [{ code: 'SCENARIO_INVALID', severity: 'error', params: { field: 'scenario' } }];
  if (!isValidYear(spec.baselineYear)) v('SCENARIO_YEAR_INVALID');
  if (spec.groups.length === 0) v('SCENARIO_GROUPS_EMPTY');
  if (spec.groups.length > PROJECT_LIMITS.groups) return [...out, { code: 'SCENARIO_LIMIT_EXCEEDED', severity: 'error', params: { limit: PROJECT_LIMITS.groups, field: 'groups' } }];
  if (spec.hires.length > PROJECT_LIMITS.hiresPerScenario) return [...out, { code: 'SCENARIO_LIMIT_EXCEEDED', severity: 'error', params: { limit: PROJECT_LIMITS.hiresPerScenario, field: 'hires' } }];

  const selected = new Set<string>();
  spec.groups.forEach((g, index) => {
    if (g === null || typeof g !== 'object' || !isCleanText(g.groupKey, PROJECT_LIMITS.groupKeyChars) || g.groupKey.trim() === '') return v('SCENARIO_INVALID', { index, params: { field: 'group' } });
    // Höchstens eine allgemeine Anpassung je Gruppe (Spez. §6.1 Nr. 5)
    if (selected.has(g.groupKey)) return v('SCENARIO_GROUP_DUPLICATE', { index });
    if (!isRule(g.rule)) return v('SCENARIO_RULE_INVALID', { index });
    selected.add(g.groupKey);
  });

  const ids = new Set<string>();
  spec.hires.forEach((h, index) => {
    if (h === null || typeof h !== 'object') return v('SCENARIO_HIRE_INVALID', { index, params: { field: 'hire' } });
    if (typeof h.id !== 'string' || !HIRE_ID.test(h.id) || ids.has(h.id)) v('SCENARIO_HIRE_INVALID', { index, params: { field: 'id' } });
    else ids.add(h.id);
    if (typeof h.groupKey !== 'string' || !selected.has(h.groupKey)) v('SCENARIO_HIRE_GROUP_NOT_SELECTED', { index });
    if (typeof h.baseCents !== 'bigint' || h.baseCents <= 0n) v('SCENARIO_HIRE_INVALID', { index, params: { field: 'base' } });
    else if (h.baseCents > MAX_AMOUNT_CENTS) v('SCENARIO_AMOUNT_OUT_OF_RANGE', { index });
    if (h.allowanceCents !== null && (typeof h.allowanceCents !== 'bigint' || h.allowanceCents < 0n)) v('SCENARIO_HIRE_INVALID', { index, params: { field: 'allowance' } });
    else if (h.allowanceCents !== null && h.allowanceCents > MAX_AMOUNT_CENTS) v('SCENARIO_AMOUNT_OUT_OF_RANGE', { index });
  });
  return out;
}

/** Baseline vorhanden: Jahr mit Beobachtungen und alle gewählten Gruppen im Projekt bekannt. */
export function baselineAvailable(project: Project, spec: ScenarioSpec): boolean {
  if (!baselineYears(project).includes(spec.baselineYear)) return false;
  const known = new Set<string>([...project.groups.map((g) => g.key), ...project.observations.map((o) => o.groupKey)]);
  return spec.groups.every((g) => known.has(g.groupKey));
}

/** Datenbezug: Baseline-Jahr vorhanden, Gruppen bekannt, angepasste Beträge im zulässigen Bereich. */
export function validateScenarioAgainst(project: Project, spec: ScenarioSpec): ScenarioIssue[] {
  const out: ScenarioIssue[] = [];
  if (!baselineYears(project).includes(spec.baselineYear)) out.push({ code: 'SCENARIO_YEAR_INVALID', severity: 'error' });
  const known = new Set<string>([...project.groups.map((g) => g.key), ...project.observations.map((o) => o.groupKey)]);
  spec.groups.forEach((g, index) => {
    if (!known.has(g.groupKey)) out.push({ code: 'SCENARIO_GROUP_UNKNOWN', severity: 'error', index });
  });
  if (out.length > 0) return out;
  const rules = new Map(spec.groups.map((g) => [g.groupKey, g.rule]));
  for (const o of project.observations) {
    if (o.year !== spec.baselineYear) continue;
    const r = rules.get(o.groupKey);
    if (r && applyRule(o.baseCents, r) > MAX_AMOUNT_CENTS) return [{ code: 'SCENARIO_AMOUNT_OUT_OF_RANGE', severity: 'error', params: { field: 'adjustment' } }];
  }
  return out;
}

/** Vollständige Prüfung: Struktur, dann Datenbezug. Leer = berechenbar und speicherbar. */
export function validateScenario(project: Project, spec: ScenarioSpec): ScenarioIssue[] {
  const s = validateScenarioStructure(spec);
  return s.length > 0 ? s : validateScenarioAgainst(project, spec);
}

export class ScenarioValidationError extends Error {
  constructor(readonly issues: readonly ScenarioIssue[]) {
    super(`scenario invalid: ${issues.length} issue(s)`);
  }
}
