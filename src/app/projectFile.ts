/**
 * Lokale Projektdatei (Spez. §5.3, Policy S-02, Nachtrag N2 Auflage AP02).
 *  - Speichern nur auf ausdrückliche Aktion; die Datei kann vertrauliche Einzeldaten enthalten.
 *  - Beträge als Cent-Zeichenketten (BigInt), deterministische Serialisierung ohne Zeitstempel.
 *  - Öffnen: Datei ist untrusted input. Größen- und Zeilengrenzen, strenge Typprüfung je Feld,
 *    unbekannte Formatversionen werden verständlich abgelehnt, danach die zentrale Projektvalidierung.
 *  - Formatversion 2 (AP03, Nachtrag N5): zusätzlich gespeicherte Szenarien mit Baseline-Prüfsumme. Version 1 bleibt
 *    lesbar (ohne Szenarien). Szenarien werden beim Öffnen strukturell streng geprüft; ob ihre Baseline noch zu den
 *    Daten passt, entscheidet die Prüfsumme – abweichende Szenarien werden geöffnet und sichtbar als veraltet markiert.
 *  - Formatversion 3 (AP04, Nachtrag N7, Entscheidung E-N7-1): zusätzlich Freigabekonfiguration und Freigabeprotokoll
 *    (veröffentlichte gerundete Werte, Datenfingerabdrücke, geschützte Kanten, neutrale Codes). Das Protokoll wird beim
 *    Öffnen streng geprüft; ein beschädigtes Protokoll führt zur Ablehnung der Datei, nie zu stillem Verlust des Schutzes.
 *    Versionen 1 und 2 bleiben lesbar (leeres Protokoll).
 */
import type { ImportCode, ImportIssue } from '../domain/codes';
import { MAX_PROJECT_FILE_BYTES, PROJECT_LIMITS } from '../domain/limits';
import { METHOD_VERSIONS, PROJECT_SCHEMA, type GroupMeta, type IdMode, type Observation, type Project } from '../domain/types';
import { validateProject } from '../domain/validate';
import { toFractionString } from '../math/rational';
import { validateAggregates, type AggregateRow } from './aggregates';
import { JsonError, parseStrictJson } from './json';
import { SCENARIO_ID, type SavedScenario } from './scenarios';
import type { AdjustmentRule, HypotheticalHire, ScenarioGroup, ScenarioSpec } from '../simulate/types';
import { validateScenarioName, validateScenarioStructure } from '../simulate/validate';
import { DEFAULT_SETTINGS, epsilonFromString, type AnalysisSettings } from './settings';
import { emptyLedger, ledgerToJson, parseLedger } from '../privacy/ledger';
import { sanitizeConfig } from './release';
import { dict } from '../math/dict';
import { EPSILON_PP_MAX, K_MAX, K_MIN, type Ledger, type ReleaseConfig } from '../privacy/types';

export const PROJECT_FILE_FORMAT = 'RPBD-INSIGHT-PROJECT-FILE' as const;
/** 4 seit AP04.1: Freigabeprotokoll mit Prüfsumme und Migrationsvermerk, Bestätigung gebunden an Bezeichnungen (Nachtrag N8). */
export const PROJECT_FILE_VERSION = 4 as const;
/** Lesbare Formatversionen: 1 (AP01–AP02.1, ohne Szenarien), 2 (AP03, Szenarien) und 3 (ab AP04, Freigabeprotokoll). */
export const READABLE_FILE_VERSIONS: readonly number[] = [1, 2, 3, 4];
/**
 * Größengrenze beim Öffnen (Bytes; Zeichenzahl ≤ Bytezahl). Aus den zentralen Projektgrenzen hergeleitet (F-07):
 * jeder Zustand innerhalb der Grenzen lässt sich speichern und vollständig wieder öffnen.
 */
export { MAX_PROJECT_FILE_BYTES };

export interface Workbook {
  readonly project: Project | null;
  readonly aggregates: readonly AggregateRow[];
  readonly settings: AnalysisSettings;
  readonly scenarios: readonly SavedScenario[];
  /** Freigabekonfiguration und -protokoll (ab Version 3); fehlt bei älteren Dateien. */
  readonly privacy?: { readonly ledger: Ledger; readonly config: ReleaseConfig | null };
}

export type ProjectFileResult =
  | { readonly ok: true; readonly workbook: Workbook }
  | { readonly ok: false; readonly issues: readonly (ImportIssue & { index?: number })[] };

const CENTS = /^(0|[1-9][0-9]{0,15})$/;
const fail = (code: ImportCode, params?: Record<string, string | number>): ProjectFileResult => ({
  ok: false,
  issues: [{ code, severity: 'error', ...(params ? { params } : {}) }]
});

/** Eingabe für das Speichern; Szenarien und Freigabedaten optional (ohne Angabe: keine bzw. leeres Protokoll). */
export type WorkbookInput = Omit<Workbook, 'scenarios'> & { readonly scenarios?: readonly SavedScenario[] };

/** Serialisiert deterministisch (gleiche Daten → gleiche Bytes). */
export function serializeWorkbook(input: WorkbookInput, appVersion: string): string {
  const wb: Workbook = { ...input, scenarios: input.scenarios ?? [] };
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
    })),
    scenarios: wb.scenarios.map((s) => ({
      id: s.id,
      name: s.name,
      hypothetical: true,
      baselineYear: s.spec.baselineYear,
      baselineFingerprint: s.baselineFingerprint,
      groups: s.spec.groups.map((g) => ({ groupKey: g.groupKey, rule: ruleOut(g.rule) })),
      hires: s.spec.hires.map((h) => ({ id: h.id, groupKey: h.groupKey, baseCents: h.baseCents.toString(), allowanceCents: h.allowanceCents === null ? null : h.allowanceCents.toString() }))
    })),
    privacy: { config: configOut(activeConfig(wb)), ledger: ledgerToJson(wb.privacy?.ledger ?? emptyLedger()) }
  };
  return JSON.stringify(file, null, 1) + '\n';
}

/** Gruppenschlüssel eines Projektstands (Metadaten, Beobachtungen, Aggregatzeilen). */
const groupKeysOf = (project: Project | null, aggregates: readonly AggregateRow[]): Set<string> =>
  new Set<string>([...(project?.groups.map((g) => g.key) ?? []), ...(project?.observations.map((o) => o.groupKey) ?? []), ...aggregates.map((a) => a.groupKey)]);

/** F-17: gespeichert wird die aktive Konfiguration, bereinigt um entfernte Gruppen und Szenarien. */
function activeConfig(wb: WorkbookInput): ReleaseConfig | null {
  const c = wb.privacy?.config ?? null;
  return c === null ? null : sanitizeConfig(c, groupKeysOf(wb.project, wb.aggregates), new Set((wb.scenarios ?? []).map((s) => s.id)));
}

function configOut(c: ReleaseConfig | null): unknown {
  if (c === null) return null;
  return {
    k: c.k,
    epsilonPp: c.epsilonPp,
    from: c.from,
    to: c.to,
    groups: [...c.groups],
    views: Object.fromEntries(Object.entries(c.views)),
    labelMode: c.labelMode,
    labelsConfirmed: c.labelsConfirmed,
    aggregateConfirmed: [...c.aggregateConfirmed],
    scenarios: [...c.scenarios]
  };
}
/** Freigabekonfiguration einer Datei: strenge Struktur, nur vorhandene Gruppen und Szenarien. */
function parseConfig(raw: unknown, groupKeys: ReadonlySet<string>, scenarioIds: ReadonlySet<string>, version: 3 | 4): ReleaseConfig | null | 'invalid' {
  if (raw === null) return null;
  if (!isObj(raw) || !onlyKeys(raw, ['k', 'epsilonPp', 'from', 'to', 'groups', 'views', 'labelMode', 'labelsConfirmed', 'aggregateConfirmed', 'scenarios'])) return 'invalid';
  const int = (v: unknown, lo: number, hi: number): v is number => typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi;
  const keyList = (v: unknown): v is string[] => Array.isArray(v) && v.length <= groupKeys.size && v.every((x) => typeof x === 'string' && groupKeys.has(x)) && new Set(v).size === v.length;
  if (!int(raw.k, K_MIN, K_MAX) || !int(raw.epsilonPp, 0, EPSILON_PP_MAX) || !int(raw.from, 2000, 2100) || !int(raw.to, 2000, 2100) || raw.from > raw.to) return 'invalid';
  if (!keyList(raw.groups) || !keyList(raw.aggregateConfirmed) || !isObj(raw.views)) return 'invalid';
  if (raw.labelMode !== 'codes' && raw.labelMode !== 'labels') return 'invalid';
  // F-20: Version 4 bindet die Bestätigung an die Bezeichnungen (Prüfsumme); eine Bestätigung aus Version 3 gilt nicht weiter
  const lc = raw.labelsConfirmed;
  if (version === 4 ? lc !== null && !(typeof lc === 'string' && /^[0-9a-f]{64}$/.test(lc)) : typeof lc !== 'boolean') return 'invalid';
  const labelsConfirmed = version === 4 ? (lc as string | null) : null;
  if (!Array.isArray(raw.scenarios) || !raw.scenarios.every((x) => typeof x === 'string' && scenarioIds.has(x)) || new Set(raw.scenarios).size !== raw.scenarios.length) return 'invalid';
  const views = dict<'dynamic' | 'fixed'>();
  for (const [k, v] of Object.entries(raw.views)) {
    if (!groupKeys.has(k) || (v !== 'dynamic' && v !== 'fixed')) return 'invalid';
    Object.defineProperty(views, k, { value: v, enumerable: true });
  }
  return Object.freeze({
    k: raw.k,
    epsilonPp: raw.epsilonPp,
    from: raw.from,
    to: raw.to,
    groups: Object.freeze([...raw.groups]),
    views: Object.freeze(views),
    labelMode: raw.labelMode,
    labelsConfirmed,
    aggregateConfirmed: Object.freeze([...raw.aggregateConfirmed]),
    scenarios: Object.freeze([...(raw.scenarios as string[])])
  });
}

const ruleOut = (r: AdjustmentRule): Record<string, string | number> =>
  r.kind === 'none' ? { kind: 'none' } : r.kind === 'percent' ? { kind: 'percent', basisPoints: r.basisPoints } : { kind: 'absolute', cents: r.cents.toString() };

function ruleIn(x: unknown): AdjustmentRule | null {
  if (!isObj(x)) return null;
  if (x.kind === 'none' && onlyKeys(x, ['kind'])) return { kind: 'none' };
  if (x.kind === 'percent' && onlyKeys(x, ['kind', 'basisPoints']) && typeof x.basisPoints === 'number') return { kind: 'percent', basisPoints: x.basisPoints };
  const c = x.kind === 'absolute' && onlyKeys(x, ['kind', 'cents']) ? cents(x.cents) : null;
  return c === null ? null : { kind: 'absolute', cents: c };
}

const HEX64 = /^[0-9a-f]{64}$/;

/** Szenarien einer Datei der Version 2: strenge Struktur, gleiche Prüfungen wie beim Speichern (ohne Datenbezug). */
function parseScenarios(raw: unknown, hasProject: boolean): { ok: true; scenarios: SavedScenario[] } | { ok: false; result: ProjectFileResult } {
  const bad = (index: number, field: string): { ok: false; result: ProjectFileResult } => ({ ok: false, result: { ok: false, issues: [{ code: 'PROJECT_FILE_INVALID', severity: 'error', index, params: { field } }] } });
  if (raw === undefined) return { ok: true, scenarios: [] };
  if (!Array.isArray(raw)) return bad(0, 'scenarios');
  if (raw.length > PROJECT_LIMITS.scenarios) return { ok: false, result: fail('SCENARIO_LIMIT_EXCEEDED', { limit: PROJECT_LIMITS.scenarios, field: 'scenarios' }) };
  // Aus Aggregatdaten keine Individualsimulation (Spez. §3.4, §6.1)
  if (raw.length > 0 && !hasProject) return { ok: false, result: fail('SCENARIO_AGGREGATE_MODE') };
  const out: SavedScenario[] = [];
  const ids = new Set<string>();
  for (const [i, s] of raw.entries()) {
    if (!isObj(s) || !onlyKeys(s, ['id', 'name', 'hypothetical', 'baselineYear', 'baselineFingerprint', 'groups', 'hires'])) return bad(i, 'scenario');
    if (typeof s.id !== 'string' || !SCENARIO_ID.test(s.id) || ids.has(s.id)) return bad(i, 'scenarioId');
    ids.add(s.id);
    if (s.hypothetical !== true || typeof s.baselineFingerprint !== 'string' || !HEX64.test(s.baselineFingerprint) || typeof s.baselineYear !== 'number') return bad(i, 'scenario');
    if (validateScenarioName(s.name).length > 0 || typeof s.name !== 'string') return bad(i, 'scenarioName');
    if (!Array.isArray(s.groups) || !Array.isArray(s.hires)) return bad(i, 'scenario');
    if (s.groups.length > PROJECT_LIMITS.groups || s.hires.length > PROJECT_LIMITS.hiresPerScenario) return { ok: false, result: fail('SCENARIO_LIMIT_EXCEEDED', { limit: PROJECT_LIMITS.hiresPerScenario, field: 'scenario' }) };
    const groups: ScenarioGroup[] = [];
    for (const g of s.groups) {
      const rule = isObj(g) && onlyKeys(g, ['groupKey', 'rule']) && typeof g.groupKey === 'string' ? ruleIn(g.rule) : null;
      if (rule === null || !isObj(g)) return bad(i, 'scenarioGroup');
      groups.push(Object.freeze({ groupKey: g.groupKey as string, rule: Object.freeze(rule) }));
    }
    const hires: HypotheticalHire[] = [];
    for (const h of s.hires) {
      if (!isObj(h) || !onlyKeys(h, ['id', 'groupKey', 'baseCents', 'allowanceCents']) || typeof h.id !== 'string' || typeof h.groupKey !== 'string') return bad(i, 'scenarioHire');
      const base = cents(h.baseCents);
      const allowance = h.allowanceCents === null ? null : cents(h.allowanceCents);
      if (base === null || (h.allowanceCents !== null && allowance === null)) return bad(i, 'scenarioHire');
      hires.push(Object.freeze({ id: h.id, groupKey: h.groupKey, baseCents: base, allowanceCents: allowance }));
    }
    const spec: ScenarioSpec = Object.freeze({ baselineYear: s.baselineYear, groups: Object.freeze(groups), hires: Object.freeze(hires) });
    const issues = validateScenarioStructure(spec);
    if (issues.length > 0) return { ok: false, result: { ok: false, issues: issues.map((x) => ({ ...x, index: i })) } };
    out.push(Object.freeze({ id: s.id, name: s.name, spec, baselineFingerprint: s.baselineFingerprint }));
  }
  return { ok: true, scenarios: out };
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
  if (typeof raw.formatVersion !== 'number' || !READABLE_FILE_VERSIONS.includes(raw.formatVersion)) {
    return fail('PROJECT_FILE_VERSION_UNSUPPORTED', typeof raw.formatVersion === 'number' ? { version: raw.formatVersion } : { field: 'formatVersion' });
  }
  const keys = ['format', 'formatVersion', 'app', 'confidentiality', 'methodVersions', 'settings', 'project', 'aggregates', ...(raw.formatVersion >= 2 ? ['scenarios'] : []), ...(raw.formatVersion >= 3 ? ['privacy'] : [])];
  if (!onlyKeys(raw, keys)) return fail('PROJECT_FILE_INVALID', { field: 'keys' });
  // F-15: ab Version 3 ist das Privacy-Objekt Pflicht; fehlt es, wird die Datei abgewiesen (kein stilles leeres Protokoll)
  if (raw.formatVersion >= 3 && !Object.prototype.hasOwnProperty.call(raw, 'privacy')) return fail('PROJECT_FILE_INVALID', { field: 'privacy' });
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
  const sc = parseScenarios(raw.scenarios, project !== null);
  if (!sc.ok) return sc.result;
  // Freigabe: ab Version 3 Pflicht und streng geprüft (F-15). Die Konfiguration bezieht sich nur auf vorhandene Gruppen
  // und Szenarien; das Protokoll darf historische Gruppen enthalten (F-17). Versionen 1 und 2 haben keine
  // Freigabehistorie: Das leere Protokoll trägt einen Migrationsvermerk, der in der Freigabe angezeigt wird.
  let privacy: NonNullable<Workbook['privacy']>;
  if (raw.formatVersion >= 3) {
    const version = raw.formatVersion as 3 | 4;
    const pv = raw.privacy;
    if (!isObj(pv) || Object.keys(pv).length !== 2 || !Object.prototype.hasOwnProperty.call(pv, 'config') || !Object.prototype.hasOwnProperty.call(pv, 'ledger')) return fail('PROJECT_FILE_INVALID', { field: 'privacy' });
    const ledger = parseLedger(pv.ledger, version);
    if (!ledger.ok) return fail('PROJECT_FILE_INVALID', { field: 'privacyLedger', part: ledger.problem });
    const config = parseConfig(pv.config, groupKeysOf(project, aggregates), new Set(sc.scenarios.map((x) => x.id)), version);
    if (config === 'invalid') return fail('PROJECT_FILE_INVALID', { field: 'privacyConfig' });
    privacy = Object.freeze({ ledger: ledger.ledger, config });
  } else privacy = Object.freeze({ ledger: emptyLedger(raw.formatVersion), config: null });
  return { ok: true, workbook: { project, aggregates: Object.freeze(aggregates), settings, scenarios: Object.freeze(sc.scenarios), privacy } };
}
