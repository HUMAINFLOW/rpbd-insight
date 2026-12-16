/**
 * Freigabe im Arbeitsbereich (AP04, Nachtrag N7). Reine Zustandsübergänge:
 *  - Konfiguration der Freigabe (Mindestgröße k, Toleranz in ganzen Pp, Zeitraum, Gruppen, Kohortensicht je Gruppe,
 *    Bezeichnungen oder neutrale Codes, Aggregatbestätigungen, Szenarien),
 *  - Erzeugen einer Freigabe über den einzigen Privacy-Filter,
 *  - Erkennen einer veralteten Freigabe (Daten, Einstellungen, Szenarien oder Konfiguration geändert),
 *  - ausdrückliches Zurücksetzen des Freigabeprotokolls.
 * Geschützte Ausgaben erhalten ausschließlich `currentRelease(ws).result` (PrivacySafeResult) und nur, solange die
 * Freigabe aktuell ist.
 */
import { sha256 } from '../math/sha256';
import { ceil, mul, rat } from '../math/rational';
import { dict } from '../math/dict';
import { createRelease, labelDigest } from '../privacy/filter';
import { emptyLedger } from '../privacy/ledger';
import { K_MIN, RELEASE_MAX_YEARS, type Ledger, type PrivacySafeResult, type RefusalReason, type ReleaseConfig, type ReleaseReport } from '../privacy/types';
import { buildPrivacyInput, groupOrderOf } from './privacyInput';
import type { Workspace } from './workspace';

export interface CurrentRelease {
  readonly result: PrivacySafeResult;
  readonly report: ReleaseReport;
  readonly stamp: string;
}
export interface PrivacyState {
  readonly ledger: Ledger;
  /** null = Standardkonfiguration aus den aktuellen Daten. */
  readonly config: ReleaseConfig | null;
  readonly current: CurrentRelease | null;
}
export const initialPrivacy: PrivacyState = Object.freeze({ ledger: emptyLedger(), config: null, current: null });

type Src = Pick<Workspace, 'mode' | 'project' | 'aggregates' | 'settings' | 'scenarios' | 'revision' | 'privacy'>;

/** Jahre mit Daten in der aktuellen Basis (aufsteigend). */
export function releaseYears(ws: Src): number[] {
  const ys = ws.mode === 'aggregate' ? ws.aggregates.filter((r) => r.basis === ws.settings.basis).map((r) => r.year) : (ws.project?.observations ?? []).map((o) => o.year);
  return [...new Set(ys)].sort((a, b) => a - b);
}

/** Toleranz der Analyse, aufgerundet auf ganze Prozentpunkte (P-12: ganzzahliges Vielfaches der Auflösung). */
export const defaultEpsilonPp = (ws: Src): number => Math.max(0, Number(ceil(mul(ws.settings.epsilon, rat(100n)))));

export function defaultConfig(ws: Src): ReleaseConfig {
  const years = releaseYears(ws);
  const to = years[years.length - 1] ?? 2000;
  const from = Math.max(years[0] ?? to, to - RELEASE_MAX_YEARS + 1);
  return {
    k: K_MIN,
    epsilonPp: Math.min(100, defaultEpsilonPp(ws)),
    from,
    to,
    groups: groupOrderOf(ws),
    views: {},
    labelMode: 'codes',
    labelsConfirmed: null,
    aggregateConfirmed: [],
    scenarios: ws.scenarios.map((s) => s.id)
  };
}

/**
 * Konfiguration bereinigt um nicht (mehr) vorhandene Gruppen und Szenarien (F-17). Die aktive Konfiguration bezieht
 * sich nur auf den aktuellen Projektbestand; historische Gruppen und Szenarien bleiben im Freigabeprotokoll erhalten.
 */
export function sanitizeConfig(c: ReleaseConfig, groupKeys: ReadonlySet<string>, scenarioIds: ReadonlySet<string>): ReleaseConfig {
  return {
    ...c,
    groups: c.groups.filter((g) => groupKeys.has(g)),
    views: dict(Object.entries(c.views).filter(([g]) => groupKeys.has(g))),
    aggregateConfirmed: c.aggregateConfirmed.filter((g) => groupKeys.has(g)),
    scenarios: c.scenarios.filter((s) => scenarioIds.has(s))
  };
}

/** Wirksame Konfiguration: gespeicherte Werte, bereinigt um nicht mehr vorhandene Gruppen und Szenarien. */
export function releaseConfig(ws: Src): ReleaseConfig {
  const c = ws.privacy.config;
  if (c === null) return defaultConfig(ws);
  return sanitizeConfig(c, new Set(groupOrderOf(ws)), new Set(ws.scenarios.map((s) => s.id)));
}

/** Bezeichnungen der ausgewählten Gruppen, wie sie freigegeben würden (Projektreihenfolge). */
export function labelsToConfirm(ws: Src): { readonly key: string; readonly label: string }[] {
  const c = releaseConfig(ws);
  const meta = new Map((ws.project?.groups ?? []).map((g) => [g.key, g.label]));
  const present = new Set(ws.mode === 'aggregate' ? ws.aggregates.map((a) => a.groupKey) : (ws.project?.observations ?? []).map((o) => o.groupKey));
  return groupOrderOf(ws)
    .filter((k) => present.has(k) && c.groups.includes(k))
    .map((k) => ({ key: k, label: meta.get(k) ?? k }));
}

/** F-20: Die Bestätigung gilt nur für genau die aktuell freizugebenden Bezeichnungen. */
export const labelsConfirmedNow = (ws: Src): boolean => releaseConfig(ws).labelsConfirmed === labelDigest(labelsToConfirm(ws));

/** Bestätigt die aktuell freizugebenden Bezeichnungen (ausdrückliche Handlung in der Oberfläche). */
export const confirmLabels = (ws: Workspace): Workspace => setReleaseConfig(ws, { labelsConfirmed: labelDigest(labelsToConfirm(ws)) });

export const setReleaseConfig = (ws: Workspace, patch: Partial<ReleaseConfig>): Workspace => ({ ...ws, privacy: { ...ws.privacy, config: { ...releaseConfig(ws), ...patch } } });

/** Kennung des Zustands, aus dem eine Freigabe entstanden ist (Daten-Revision, Einstellungen, Szenarien, Konfiguration). */
export function releaseStamp(ws: Src): string {
  const c = releaseConfig(ws);
  const s = ws.settings;
  const labels = c.labelMode === 'labels' ? (ws.project?.groups ?? []).map((g) => `${g.key}\u0000${g.label}`).join('\u0001') : '';
  return sha256(JSON.stringify([ws.revision, s.basis, s.totalPolicy, c, ws.scenarios.map((x) => [x.id, x.baselineFingerprint, JSON.stringify(x.spec, (_, v) => (typeof v === 'bigint' ? String(v) : v))]), labels]));
}

export type ReleaseStatus = { readonly status: 'none' } | { readonly status: 'outdated'; readonly release: CurrentRelease } | { readonly status: 'current'; readonly release: CurrentRelease };

export function releaseStatus(ws: Src): ReleaseStatus {
  const cur = ws.privacy.current;
  if (cur === null) return { status: 'none' };
  return cur.stamp === releaseStamp(ws) ? { status: 'current', release: cur } : { status: 'outdated', release: cur };
}

/** Das einzige Datenobjekt geschützter Ausgaben – nur bei aktueller Freigabe. */
export function protectedResult(ws: Src): PrivacySafeResult | null {
  const s = releaseStatus(ws);
  return s.status === 'current' ? s.release.result : null;
}

export type MakeReleaseResult = { readonly ok: true; readonly ws: Workspace } | { readonly ok: false; readonly refused: RefusalReason; readonly ws: Workspace };

/** Erzeugt eine Freigabe und schreibt das Protokoll fort (nur im Arbeitsspeicher; gespeichert wird mit der Projektdatei). */
export function makeRelease(ws: Workspace): MakeReleaseResult {
  const config = releaseConfig(ws);
  const input = buildPrivacyInput(ws, config, ws.privacy.ledger);
  const out = createRelease(input, config, ws.privacy.ledger);
  if (!out.ok) return { ok: false, refused: out.refused, ws };
  const next: Workspace = { ...ws, privacy: { ledger: out.ledger, config, current: null } };
  return { ok: true, ws: { ...next, privacy: { ...next.privacy, current: { result: out.result, report: out.report, stamp: releaseStamp(next) } } } };
}

/** Setzt das Freigabeprotokoll ausdrücklich zurück; neutrale Codes bleiben stabil (Entscheidung E-N7-3). */
export function resetLedger(ws: Workspace): Workspace {
  return { ...ws, privacy: { ledger: { ...emptyLedger(), codes: ws.privacy.ledger.codes }, config: ws.privacy.config, current: null } };
}
