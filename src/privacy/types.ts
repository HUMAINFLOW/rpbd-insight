/**
 * Privacy-Schicht (Policy v1.2, Nachtrag N7; Spez. §7.1–7.2).
 *
 * Genau eine versionierte Filterfunktion (`createRelease` in ./filter.ts) erzeugt `PrivacySafeResult` (P-09). Alle
 * geschützten Ausgaben – Kommunikationsansicht, geschützte Berichte, Diagramme, Exporte, Interpretation und KI-Prompt –
 * sind Ausschnitte genau dieses Objekts. Es enthält ausschließlich freigegebene, gerundete relative Kennzahlen:
 * keine absoluten Beträge, keine IDs, keine Einzelwerte, keine exakten Gruppengrößen, keine normierten Bandgrenzen,
 * keine Unterdrückungsgründe und – außer nach ausdrücklicher Bestätigung – keine Freitexte (P-04, A-01).
 *
 * Die Eingabe (`PrivacyInput`) ist analystenseitig und wird in src/app aus den Engine-Ergebnissen gebildet; sie verlässt
 * die Filterfunktion nie. Der Bericht zur Freigabe (`ReleaseReport`) ist vertraulich und nur für die Analystenansicht.
 */
import { LEDGER_LIMITS } from '../domain/limits';
import type { Basis } from '../domain/types';
import type { Rational } from '../math/rational';

declare const PRIVACY_SAFE: unique symbol;

export const PRIVACY_POLICY_ID = 'PRIV-POLICY-1.3' as const;
export const PRIVACY_FILTER_VERSION = 'PRIV-FILTER-2' as const;
/** Mindestgröße je Gruppe und Jahr (P-01); nur nach oben konfigurierbar. */
export const K_MIN = 10;
/** Höchste konfigurierbare Mindestgröße (Plausibilitätsgrenze der Eingabe). */
export const K_MAX = 1000;
/** Höchste Toleranz im Kommunikationsmodus in ganzen Prozentpunkten (P-12: ganzzahliges Vielfaches der Auflösung). */
export const EPSILON_PP_MAX = 100;
/** Auflösung der Veröffentlichung (P-12): RPBD auf 1 %, Δ auf 1 Pp. */
export const RESOLUTION = Object.freeze({ levelPercent: 1, deltaPp: 1 } as const);
/**
 * 3 seit F-16a (dauerhafter Vermerk belasteter Gruppen); 2 = AP04.1 (Prüfsumme, Migrationsvermerk), lesbar in
 * Formatversion 4; 1 nur aus Projektdateien der Formatversion 3.
 */
export const LEDGER_VERSION = 3 as const;
/** Längster Freigabezeitraum in Jahren (Δ für alle Jahrespaare: höchstens 45 je Gruppe). */
export const RELEASE_MAX_YEARS = 10;
/** Grenzen des Freigabeprotokolls: zentral in src/domain/limits.ts (F-07: speicher- und wieder öffnungsfähig). */
export { LEDGER_LIMITS };

export type CohortView = 'dynamic' | 'fixed';
export type LabelMode = 'codes' | 'labels';

// ------------------------------------------------------------------ Eingabe (analystenseitig, nur für den Filter)

/** Ein Gruppen-Jahr der dynamischen Menge D: Größe, exakte RPBD und Datenfingerabdruck (nie in Ausgaben). */
export interface PYear {
  readonly year: number;
  readonly n: number;
  readonly rpbd: Rational | null;
  readonly fp: string;
}
/** Zu- und Abgänge zwischen zwei Jahren (Personen, die in den Daten der Gruppe neu bzw. nicht mehr beobachtet werden). */
export interface PPair {
  readonly from: number;
  readonly to: number;
  readonly joined: number;
  readonly left: number;
}
export interface PFixedYear {
  readonly year: number;
  readonly rpbd: Rational | null;
  /** |D_y \ F| – Personen der dynamischen Menge außerhalb der festen Kohorte (P-11). */
  readonly outside: number;
  readonly fp: string;
}
export interface PFixed {
  readonly from: number;
  readonly to: number;
  readonly members: number;
  readonly years: readonly PFixedYear[];
}
export interface PGroup {
  readonly key: string;
  /** Freitext; erscheint nur nach ausdrücklicher Bestätigung und nie im KI-Prompt. */
  readonly label: string;
  readonly breaks: readonly number[];
  readonly years: readonly PYear[];
  /** Zusammensetzung je Jahrespaar; null bei Aggregatdaten (keine Kohorteninformation). */
  readonly pairs: readonly PPair[] | null;
  /** Feste Kohorte über den Freigabezeitraum (bzw. den gesperrten Zeitraum); null, wenn nicht bildbar. */
  readonly fixed: PFixed | null;
}
export interface PScenarioGroup {
  readonly groupKey: string;
  /** Prozentregel in Basispunkten (0 = keine Anpassung). */
  readonly bp: number;
  readonly rpbdScenario: Rational | null;
}
export type ScenarioIneligible = 'RULE' | 'HIRES' | 'STALE';
export interface PScenario {
  readonly id: string;
  /** Prüfsumme der Szenariodefinition (Regeln, Ist-Jahr) – neue Definition, neuer Knoten. */
  readonly specHash: string;
  readonly baselineYear: number;
  /** Nur Prozentregeln ohne Neueinstellungen mit aktueller Baseline (Entscheidung E-N7-2). */
  readonly ineligible: ScenarioIneligible | null;
  readonly groups: readonly PScenarioGroup[];
}
export interface PrivacyInput {
  readonly mode: 'individual' | 'aggregate';
  readonly basis: Basis;
  /**
   * ID-Modus (Einzeldaten). Bei globalen IDs schließt die Importprüfung Überschneidungen von Gruppen im selben Jahr aus
   * (ID_MULTI_GROUP_SAME_YEAR); bei gruppenbezogenen IDs sind Überschneidungen nicht erkennbar (Warnung, Spez. §7.2).
   */
  readonly idMode: 'global' | 'perGroup' | null;
  /** Alle Gruppenschlüssel des Projekts in Projektreihenfolge (stabile Codes). */
  readonly groupOrder: readonly string[];
  readonly groups: readonly PGroup[];
  readonly scenarios: readonly PScenario[];
  /** F-21: gruppenübergreifend geschützte Paare von Gruppen-Jahren (aus dem Projektbestand, ohne Personendaten). */
  readonly cross: readonly PCross[];
}

/** Zwei Gruppen-Jahre (Gruppenschlüssel, Jahr) verschiedener Gruppen mit (nahezu) gleicher Personenmenge. */
export interface PCross {
  readonly a: readonly [string, number];
  readonly b: readonly [string, number];
}

// ------------------------------------------------------------------ Konfiguration der Freigabe

export interface ReleaseConfig {
  readonly k: number;
  /** Toleranz im Kommunikationsmodus in ganzen Prozentpunkten (P-12). */
  readonly epsilonPp: number;
  readonly from: number;
  readonly to: number;
  readonly groups: readonly string[];
  readonly views: Readonly<Record<string, CohortView>>;
  readonly labelMode: LabelMode;
  /** F-20: Prüfsumme der bestätigten Bezeichnungen (labelDigest); null = nicht bestätigt. Gilt nur für genau diese Bezeichnungen. */
  readonly labelsConfirmed: string | null;
  /** Aggregatmodus: Gruppen mit bestätigter Vergleichbarkeit und Gruppengröße (P-07). */
  readonly aggregateConfirmed: readonly string[];
  readonly scenarios: readonly string[];
}

// ------------------------------------------------------------------ Freigabeprotokoll (Projektdatei, Entscheidung E-N7-1)

export interface LedgerValue {
  /** Kante im Ableitungsgraphen: `${code}\u001f${sicht}|${u}~${v}` (u < v); Niveau = Kante zur Wurzel R. */
  readonly key: string;
  /** Veröffentlichter gerundeter Wert in ganzen Prozent bzw. Prozentpunkten. */
  readonly value: number;
}
export interface LedgerNode {
  /** `${code}\u001f${sicht}|${knoten}` */
  readonly key: string;
  /** Datenfingerabdruck des Knotens bei der ersten Veröffentlichung. */
  readonly fp: string;
}
export interface LedgerRelease {
  readonly seq: number;
  readonly id: string;
  readonly policyId: string;
  readonly filterVersion: string;
  readonly basis: Basis;
  readonly k: number;
  readonly epsilonPp: number;
  readonly from: number;
  readonly to: number;
  readonly codes: readonly string[];
  readonly published: number;
  readonly withheld: number;
}
export interface Ledger {
  readonly version: typeof LEDGER_VERSION;
  /** Gruppenschlüssel → neutraler Code (G01 …); stabil über Freigaben, Berichte, Szenarien und Projektstände. */
  readonly codes: Readonly<Record<string, string>>;
  /** Entgeltbasis, festgelegt mit der ersten Freigabe. */
  readonly basis: Basis | null;
  /** Kohortensicht je Gruppe, festgelegt mit der ersten Freigabe der Gruppe (P-11 über Freigaben). */
  readonly views: Readonly<Record<string, { readonly view: CohortView; readonly from?: number; readonly to?: number }>>;
  readonly releases: readonly LedgerRelease[];
  readonly values: readonly LedgerValue[];
  readonly nodes: readonly LedgerNode[];
  /** Kanten, deren Wert unterdrückt wurde und die nie ableitbar werden dürfen (alle Freigaben). */
  readonly protected: readonly string[];
  /** F-15: Formatversion (1 oder 2), aus der das Projekt ohne Freigabehistorie übernommen wurde; sonst null. */
  readonly migratedFrom: number | null;
  /** P-14 (F-16a): Codes der Gruppen, für die eine Altlast festgestellt wurde; für sie wird nie wieder Neues freigegeben. */
  readonly exposed: readonly string[];
}

// ------------------------------------------------------------------ Ergebnis (einziges Datenobjekt geschützter Ausgaben)

export type Released = { readonly s: 'released'; readonly v: number } | { readonly s: 'withheld' };
/** Einstufung aus dem veröffentlichten gerundeten Δ (P-12). */
export type DeltaStatus = 'BELOW_RESOLUTION' | 'STABLE' | 'CONVERGENCE' | 'DIVERGENCE';
/** Richtung eines Szenarios aus dem gerundeten Δ (Simulation: Richtung statt Einstufung). */
export type Direction = 'BELOW_RESOLUTION' | 'LOWER' | 'HIGHER';

export interface SafeLevel {
  readonly year: number;
  readonly value: Released;
}
export interface SafeDelta {
  readonly from: number;
  readonly to: number;
  readonly value: Released;
  readonly status: DeltaStatus | null;
}
export interface SafeGroup {
  readonly code: string;
  /** Code oder – nach ausdrücklicher Bestätigung – die Gruppenbezeichnung. */
  readonly label: string;
  readonly view: CohortView;
  readonly fixedPeriod: { readonly from: number; readonly to: number } | null;
  readonly breaks: readonly number[];
  readonly levels: readonly SafeLevel[];
  /** Alle Jahrespaare from < to im Zeitraum. */
  readonly deltas: readonly SafeDelta[];
}
export interface SafeScenarioGroup {
  readonly code: string;
  readonly label: string;
  readonly bp: number;
  readonly level: Released;
  readonly delta: Released;
  readonly direction: Direction | null;
}
export interface SafeScenario {
  readonly id: string;
  readonly baselineYear: number;
  readonly groups: readonly SafeScenarioGroup[];
}
export interface PrivacySafeResult {
  readonly [PRIVACY_SAFE]: true;
  readonly policyId: typeof PRIVACY_POLICY_ID;
  readonly filterVersion: typeof PRIVACY_FILTER_VERSION;
  readonly releaseId: string;
  readonly releaseSeq: number;
  readonly mode: 'individual' | 'aggregate';
  readonly basis: Basis;
  readonly k: number;
  readonly epsilonPp: number;
  readonly period: { readonly from: number; readonly to: number };
  readonly labelMode: LabelMode;
  readonly methodVersions: { readonly core: string; readonly cohort: string; readonly aggregate: string };
  readonly groups: readonly SafeGroup[];
  readonly scenarios: readonly SafeScenario[];
}

// ------------------------------------------------------------------ Bericht zur Freigabe (vertraulich, nur Analystenansicht)

export type WithheldReason =
  | 'NOT_AVAILABLE'
  | 'MIN_N'
  | 'DEPENDENT'
  | 'COMPOSITION'
  | 'BREAK'
  | 'AGGREGATE_UNCONFIRMED'
  | 'COMPLEMENTARY'
  | 'FIXED_NOT_AVAILABLE'
  | 'LEDGER_VIEW'
  | 'LEDGER_CHANGED'
  | 'LEDGER_EXPOSURE'
  | 'VALUE_RANGE'
  | 'CROSS_GROUP'
  | 'HISTORY_UNVERIFIABLE';

export const WITHHELD_REASONS: readonly WithheldReason[] = [
  'NOT_AVAILABLE',
  'MIN_N',
  'DEPENDENT',
  'COMPOSITION',
  'BREAK',
  'AGGREGATE_UNCONFIRMED',
  'COMPLEMENTARY',
  'FIXED_NOT_AVAILABLE',
  'LEDGER_VIEW',
  'LEDGER_CHANGED',
  'LEDGER_EXPOSURE',
  'VALUE_RANGE',
  'CROSS_GROUP',
  'HISTORY_UNVERIFIABLE'
];

/**
 * F-19: größter Betrag eines veröffentlichten gerundeten Werts (ganze Prozent bzw. Pp). Bis hier ist jeder Wert als
 * JavaScript-Zahl exakt; größere Werte werden nicht gerundet oder begrenzt, sondern mit VALUE_RANGE zurückgehalten.
 * Gilt gleichermaßen für Filter, Ergebnisobjekt, Anzeige, Exporte und Projektdatei.
 */
export const RELEASE_VALUE_MAX = Number.MAX_SAFE_INTEGER;

export interface WithheldItem {
  readonly kind: 'level' | 'delta' | 'scenarioLevel' | 'scenarioDelta';
  readonly from: number;
  readonly to: number;
  readonly scenario?: string;
  readonly reason: WithheldReason;
}
export interface GroupReport {
  readonly key: string;
  readonly code: string;
  readonly view: CohortView;
  readonly published: number;
  readonly withheld: number;
  readonly items: readonly WithheldItem[];
}
export type ReleaseWarning =
  | { readonly kind: 'OVERLAP_UNDETECTABLE' }
  | { readonly kind: 'LEGACY_EXPOSURE'; readonly group: string }
  | { readonly kind: 'LEDGER_CHANGED'; readonly group: string; readonly years: readonly number[] }
  | { readonly kind: 'EARLIER_RELEASES'; readonly count: number }
  | { readonly kind: 'HISTORY_UNVERIFIABLE'; readonly years: readonly number[] };
export type RefusalReason = 'CONFIG_INVALID' | 'NO_GROUPS' | 'LABELS_UNCONFIRMED' | 'BASIS_LOCKED' | 'LEDGER_FULL';
export interface ReleaseReport {
  readonly groups: readonly GroupReport[];
  readonly scenariosExcluded: readonly { readonly id: string; readonly reason: ScenarioIneligible }[];
  readonly warnings: readonly ReleaseWarning[];
  readonly published: number;
  readonly withheld: number;
  /** true, wenn die Freigabe inhaltlich der letzten entspricht (keine neue Freigabenummer). */
  readonly unchanged: boolean;
}
export type ReleaseOutcome =
  | { readonly ok: true; readonly result: PrivacySafeResult; readonly report: ReleaseReport; readonly ledger: Ledger }
  | { readonly ok: false; readonly refused: RefusalReason };
