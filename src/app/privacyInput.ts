/**
 * Analystenseitige Fakten für den Privacy-Filter (Nachtrag N7). Diese Datei ist die einzige Stelle, an der Engine-
 * Ergebnisse in die Privacy-Schicht übergehen; geschützte Ausgaben sehen nur das Ergebnis der Filterfunktion.
 *
 * Fingerabdrücke je Gruppen-Jahr (SHA-256 über die kanonisch sortierten Beobachtungen inkl. „unbekannt“, Basis und
 * Ausschlussregel) dienen nur dem Freigabeprotokoll in der Projektdatei: Ändern sich Daten eines bereits veröffentlichten
 * Gruppen-Jahres, werden dafür keine neuen Werte freigegeben (Differenzangriffe über wiederholte Veröffentlichungen).
 */
import { analyzeAggregates } from '../engine/aggregate';
import { computeGroup, payOf, personKey } from '../engine/analyze';
import { fixedCohort } from '../engine/cohort';
import type { GroupMeta, Observation, Project } from '../domain/types';
import { own } from '../math/dict';
import { sha256 } from '../math/sha256';
import type { Ledger, PFixed, PGroup, PPair, PrivacyInput, PScenario, PYear, ReleaseConfig, ScenarioIneligible } from '../privacy/types';
import type { AggregateRow } from './aggregates';
import { scenarioResult, scenarioStatus, type SavedScenario } from './scenarios';
import { toOptions, type AnalysisSettings } from './settings';

const cmpStr = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
const FP_VERSION = 'RPBD-PRIV-FP-1';

export interface PrivacySource {
  readonly mode: 'individual' | 'aggregate' | null;
  readonly project: Project | null;
  readonly aggregates: readonly AggregateRow[];
  readonly settings: AnalysisSettings;
  readonly scenarios: readonly SavedScenario[];
}

/** Gruppenschlüssel in Projektreihenfolge (Metadaten, dann nur in Beobachtungen vorkommende Schlüssel sortiert). */
export function groupOrderOf(src: PrivacySource): string[] {
  if (src.mode === 'aggregate') return [...new Set(src.aggregates.map((r) => r.groupKey))];
  if (!src.project) return [];
  const keys = src.project.groups.map((g) => g.key);
  const known = new Set(keys);
  const extra = [...new Set(src.project.observations.map((o) => o.groupKey))].filter((k) => !known.has(k)).sort(cmpStr);
  return [...keys, ...extra];
}

function payLine(o: Observation, src: PrivacySource, idMode: Project['idMode']): string {
  const p = payOf(o, src.settings.basis);
  return `${JSON.stringify(personKey(o, idMode))}\t${'value' in p ? String(p.value) : `x:${p.reason}`}`;
}

function fingerprint(parts: readonly string[], lines: string[]): string {
  return sha256([FP_VERSION, ...parts, ...lines.sort(cmpStr)].join('\n'));
}

/** Feste Kohorte für die Freigabe: gesperrter Zeitraum aus dem Protokoll, sonst der Freigabezeitraum. */
export function fixedPeriodFor(groupKey: string, config: ReleaseConfig, ledger: Ledger): { readonly from: number; readonly to: number } | null {
  const lock = own(ledger.views, groupKey);
  if (lock?.view === 'fixed') return { from: lock.from!, to: lock.to! };
  return own(config.views, groupKey) === 'fixed' && config.from < config.to ? { from: config.from, to: config.to } : null;
}

function individualGroup(project: Project, meta: GroupMeta, rows: readonly Observation[], src: PrivacySource, fixedPeriod: { from: number; to: number } | null): PGroup {
  const opts = toOptions(src.settings);
  const gc = computeGroup(meta, rows, opts, project.idMode);
  const settingsPart = [src.settings.basis, src.settings.totalPolicy, project.idMode, JSON.stringify(meta.key)];
  const linesByYear = new Map<number, string[]>();
  for (const o of rows) {
    const l = linesByYear.get(o.year);
    const line = payLine(o, src, project.idMode);
    if (l) l.push(line);
    else linesByYear.set(o.year, [line]);
  }
  const years: PYear[] = [...gc.years.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([year, c]) => ({ year, n: c.result.n, rpbd: c.result.rpbd, fp: fingerprint([...settingsPart, 'dyn', String(year)], [...(linesByYear.get(year) ?? [])]) }));
  const pairs: PPair[] = [];
  const ys = years.map((y) => y.year);
  for (let i = 0; i < ys.length; i++)
    for (let j = i + 1; j < ys.length; j++) {
      const a = gc.years.get(ys[i]!)!.keys;
      const b = gc.years.get(ys[j]!)!.keys;
      if (a === null || b === null) continue;
      let stayed = 0;
      for (const k of b) if (a.has(k)) stayed++;
      pairs.push({ from: ys[i]!, to: ys[j]!, joined: b.size - stayed, left: a.size - stayed });
    }
  let fixed: PFixed | null = null;
  if (fixedPeriod) {
    const fc = fixedCohort(project, meta.key, fixedPeriod.from, fixedPeriod.to, opts);
    const usable = fc.years.length > 0 && !fc.reasons.includes('COHORT_NOT_COMPARABLE') && !(fc.reasons.includes('MISSING_COMPONENT') && src.settings.totalPolicy === 'block' && src.settings.basis === 'TOTAL');
    if (usable) {
      const members = new Set(fc.memberKeys);
      fixed = {
        from: fixedPeriod.from,
        to: fixedPeriod.to,
        members: fc.members,
        years: fc.years.map((cy) => {
          const lines = rows.filter((o) => o.year === cy.year && members.has(personKey(o, project.idMode))).map((o) => payLine(o, src, project.idMode));
          return { year: cy.year, rpbd: cy.rpbd, outside: cy.nDynamic - cy.nFixed, fp: fingerprint([...settingsPart, `fix:${fixedPeriod.from}-${fixedPeriod.to}`, String(cy.year)], lines) };
        })
      };
    }
  }
  return { key: meta.key, label: meta.label, breaks: meta.definitionBreaks ?? [], years, pairs, fixed };
}

function aggregateGroups(src: PrivacySource): PGroup[] {
  const res = analyzeAggregates(src.aggregates, toOptions(src.settings));
  return res.map((g) => ({
    key: g.groupKey,
    label: g.groupKey,
    breaks: [],
    years: g.years.map((y) => {
      const row = src.aggregates.find((r) => r.groupKey === g.groupKey && r.year === y.year && r.basis === src.settings.basis)!;
      return { year: y.year, n: y.n, rpbd: y.rpbd, fp: fingerprint([src.settings.basis, 'agg', JSON.stringify(g.groupKey), String(y.year)], [`${row.n}\t${row.minCents}\t${row.median2Cents}\t${row.maxCents}`]) };
    }),
    pairs: null,
    fixed: null
  }));
}

/**
 * Eignung eines Szenarios für geschützte Ausgaben (Entscheidung E-N7-2): nur Prozentregeln ohne Neueinstellungen mit
 * aktueller Baseline. Betragsregeln und Neueinstellungen bleiben in Analystenansicht und vertraulichen Ausgaben, weil
 * sich aus einem bekannten Betrag und der veröffentlichten RPBD vorher/nachher Median und Spannweite zurückrechnen ließen.
 */
export function scenarioIneligibility(s: SavedScenario, project: Project | null): ScenarioIneligible | null {
  if (s.spec.hires.length > 0) return 'HIRES';
  if (s.spec.groups.some((g) => g.rule.kind === 'absolute')) return 'RULE';
  return project !== null && scenarioStatus(project, s) === 'current' ? null : 'STALE';
}

function scenarios(src: PrivacySource, project: Project): PScenario[] {
  const opts = toOptions(src.settings);
  return src.scenarios.map((s) => {
    const ineligible = scenarioIneligibility(s, project);
    const specHash = sha256(
      JSON.stringify({ y: s.spec.baselineYear, g: s.spec.groups.map((g) => ({ k: g.groupKey, r: g.rule.kind === 'percent' ? g.rule.basisPoints : g.rule.kind === 'absolute' ? String(g.rule.cents) : 0, t: g.rule.kind })), h: s.spec.hires.length, b: src.settings.basis })
    );
    const result = ineligible === null ? scenarioResult(project, s, opts) : null;
    return {
      id: s.id,
      specHash,
      baselineYear: s.spec.baselineYear,
      ineligible: ineligible ?? (result === null ? ('STALE' as const) : null),
      groups: s.spec.groups.map((g) => ({
        groupKey: g.groupKey,
        bp: g.rule.kind === 'percent' ? g.rule.basisPoints : 0,
        rpbdScenario: result?.groups.find((r) => r.groupKey === g.groupKey)?.scenario.rpbd ?? null
      }))
    };
  });
}

/**
 * Bildet die Fakten für den Filter. `config`/`ledger` bestimmen nur, für welchen Zeitraum die feste Kohorte gebildet
 * wird (gesperrter Zeitraum des Protokolls hat Vorrang).
 */
export function buildPrivacyInput(src: PrivacySource, config: ReleaseConfig, ledger: Ledger): PrivacyInput {
  const groupOrder = groupOrderOf(src);
  if (src.mode === 'aggregate') {
    return { mode: 'aggregate', basis: src.settings.basis, idMode: null, groupOrder, groups: aggregateGroups(src), scenarios: [] };
  }
  const project = src.project;
  if (src.mode !== 'individual' || project === null) return { mode: 'individual', basis: src.settings.basis, idMode: null, groupOrder: [], groups: [], scenarios: [] };
  const metas = new Map(project.groups.map((g) => [g.key, g]));
  const byGroup = new Map<string, Observation[]>();
  for (const o of project.observations) {
    const l = byGroup.get(o.groupKey);
    if (l) l.push(o);
    else byGroup.set(o.groupKey, [o]);
  }
  const groups = groupOrder
    .filter((k) => byGroup.has(k))
    .map((k) => individualGroup(project, metas.get(k) ?? { key: k, label: k }, byGroup.get(k)!, src, fixedPeriodFor(k, config, ledger)));
  return { mode: 'individual', basis: src.settings.basis, idMode: project.idMode, groupOrder, groups, scenarios: scenarios(src, project) };
}
