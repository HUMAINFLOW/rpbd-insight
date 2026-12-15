/**
 * Zentrale Szenariovalidierung (AP03, Nachtrag N5). EINE Funktion für Entwurf, Speichern und Projektdatei.
 * Wirft nie; Meldungen enthalten keine Beträge. Ein gültiges Szenario ist berechenbar, speicher- und wieder öffnungsfähig.
 */
import type { ImportCode, ImportIssue } from '../domain/codes';
import { PROJECT_LIMITS, SCENARIO_RULE_LIMITS } from '../domain/limits';
import type { Project } from '../domain/types';
import { isCleanText, MAX_AMOUNT_CENTS } from '../domain/validate';
import type { AdjustmentRule, ScenarioSpec } from './types';

export interface ScenarioIssue extends ImportIssue {
  /** Index der betroffenen Gruppe bzw. Neueinstellung. */
  readonly index?: number;
}

const HIRE_ID = /^H[1-9][0-9]{0,3}$/;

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

export function validateScenario(project: Project, spec: ScenarioSpec): ScenarioIssue[] {
  const out: ScenarioIssue[] = [];
  const v = (code: ImportCode, extra: Partial<ScenarioIssue> = {}): void => {
    out.push({ code, severity: 'error', ...extra });
  };
  if (spec === null || typeof spec !== 'object' || !Array.isArray(spec.groups) || !Array.isArray(spec.hires)) return [{ code: 'SCENARIO_INVALID', severity: 'error', params: { field: 'scenario' } }];
  if (!baselineYears(project).includes(spec.baselineYear)) v('SCENARIO_YEAR_INVALID');
  if (spec.groups.length === 0) v('SCENARIO_GROUPS_EMPTY');
  if (spec.groups.length > PROJECT_LIMITS.groups) return [...out, { code: 'SCENARIO_LIMIT_EXCEEDED', severity: 'error', params: { limit: PROJECT_LIMITS.groups, field: 'groups' } }];
  if (spec.hires.length > PROJECT_LIMITS.hiresPerScenario) return [...out, { code: 'SCENARIO_LIMIT_EXCEEDED', severity: 'error', params: { limit: PROJECT_LIMITS.hiresPerScenario, field: 'hires' } }];

  const known = new Set<string>([...project.groups.map((g) => g.key), ...project.observations.map((o) => o.groupKey)]);
  const rules = new Map<string, AdjustmentRule>();
  spec.groups.forEach((g, index) => {
    if (g === null || typeof g !== 'object' || typeof g.groupKey !== 'string') return v('SCENARIO_INVALID', { index, params: { field: 'group' } });
    if (!known.has(g.groupKey)) return v('SCENARIO_GROUP_UNKNOWN', { index });
    // Höchstens eine allgemeine Anpassung je Gruppe (Spez. §6.1 Nr. 5)
    if (rules.has(g.groupKey)) return v('SCENARIO_GROUP_DUPLICATE', { index });
    if (!isRule(g.rule)) return v('SCENARIO_RULE_INVALID', { index });
    rules.set(g.groupKey, g.rule);
  });

  const ids = new Set<string>();
  spec.hires.forEach((h, index) => {
    if (h === null || typeof h !== 'object') return v('SCENARIO_HIRE_INVALID', { index, params: { field: 'hire' } });
    if (typeof h.id !== 'string' || !HIRE_ID.test(h.id) || ids.has(h.id)) v('SCENARIO_HIRE_INVALID', { index, params: { field: 'id' } });
    else ids.add(h.id);
    if (typeof h.groupKey !== 'string' || !rules.has(h.groupKey)) v('SCENARIO_HIRE_GROUP_NOT_SELECTED', { index });
    if (typeof h.baseCents !== 'bigint' || h.baseCents <= 0n) v('SCENARIO_HIRE_INVALID', { index, params: { field: 'base' } });
    else if (h.baseCents > MAX_AMOUNT_CENTS) v('SCENARIO_AMOUNT_OUT_OF_RANGE', { index });
    if (h.allowanceCents !== null && (typeof h.allowanceCents !== 'bigint' || h.allowanceCents < 0n)) v('SCENARIO_HIRE_INVALID', { index, params: { field: 'allowance' } });
    else if (h.allowanceCents !== null && h.allowanceCents > MAX_AMOUNT_CENTS) v('SCENARIO_AMOUNT_OUT_OF_RANGE', { index });
  });

  // Angepasste Beträge bleiben im zulässigen Betragsbereich der zentralen Validierung
  if (out.length === 0) {
    for (const o of project.observations) {
      if (o.year !== spec.baselineYear) continue;
      const r = rules.get(o.groupKey);
      if (r && applyRule(o.baseCents, r) > MAX_AMOUNT_CENTS) {
        v('SCENARIO_AMOUNT_OUT_OF_RANGE', { params: { field: 'adjustment' } });
        break;
      }
    }
  }
  return out;
}

export class ScenarioValidationError extends Error {
  constructor(readonly issues: readonly ScenarioIssue[]) {
    super(`scenario invalid: ${issues.length} issue(s)`);
  }
}
