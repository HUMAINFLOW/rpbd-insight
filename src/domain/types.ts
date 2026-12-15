/**
 * Fachliches Datenmodell (Spez. v1 §3, Nachtrag N1).
 * Beträge sind ganze Cent als BigInt. `null` bedeutet „unbekannt“, 0n bedeutet „echte Null“.
 */
import type { ReasonCode } from './codes';
import type { Rational } from '../math/rational';

export type Basis = 'BASE' | 'TOTAL';
export type IdMode = 'global' | 'perGroup';
export type Classification = 'CONVERGENCE' | 'STABLE' | 'DIVERGENCE';

export const METHOD_VERSIONS = Object.freeze({
  core: 'RPBD-ORIGINAL-1',
  cohort: 'COHORT-1',
  quantile: 'RPBD-Q10-Q90-EXP-1',
  aggregate: 'RPBD-AGGREGATE-1'
} as const);

export const PROJECT_SCHEMA = 'RPBD-PROJECT-1' as const;
export const RESULT_SCHEMA = 'RPBD-RESULT-1' as const;

/** Dokumentierter Jahresbereich (EUR-only v1, siehe Policy D-01). */
export const YEAR_MIN = 2000;
export const YEAR_MAX = 2100;

export interface SourceRef {
  readonly row: number;
  readonly sheet?: string;
}

/** Eine Beobachtung: eine Person (Pseudonym) in einer Vergleichsgruppe in einem Kalenderjahr. */
export interface Observation {
  readonly groupKey: string;
  readonly employeeId: string;
  readonly year: number;
  /** Grundgehalt p.a. in Cent, > 0. */
  readonly baseCents: bigint;
  /** Zulagen p.a. in Cent, ≥ 0; null = unbekannt. */
  readonly allowanceCents: bigint | null;
  readonly source?: SourceRef;
}

export interface GroupMeta {
  readonly key: string;
  readonly label: string;
  readonly description?: string;
  readonly assignmentBasis?: string;
  /** Jahre, ab denen eine neue Gruppendefinition gilt (Strukturbruch zwischen y-1 und y). */
  readonly definitionBreaks?: readonly number[];
}

export interface Project {
  readonly schemaVersion: typeof PROJECT_SCHEMA;
  readonly currency: 'EUR';
  readonly idMode: IdMode;
  readonly groups: readonly GroupMeta[];
  readonly observations: readonly Observation[];
}

export interface AnalysisOptions {
  readonly basis: Basis;
  /** Stabilitätstoleranz ε ≥ 0 als exakter Bruch (Standard 1/100; 0 = Paper-Modus). */
  readonly epsilon: Rational;
  /** TOTAL bei unbekannter Zulage: 'block' (Standard, sicher) oder 'excludeRows' (Zeilen ausschließen, kenntlich). */
  readonly totalPolicy: 'block' | 'excludeRows';
  /** Mindest-n für RPBD_Q (≥ 10, Spez. §4.4). */
  readonly quantileMinN: number;
}

export interface QuantileResult {
  readonly experimental: true;
  readonly methodVersion: typeof METHOD_VERSIONS.quantile;
  readonly p10: Rational | null;
  readonly p90: Rational | null;
  readonly value: Rational | null;
  readonly reasons: readonly ReasonCode[];
}

export interface YearResult {
  readonly year: number;
  /** Anzahl gültiger, einbezogener Beobachtungen. */
  readonly n: number;
  /** Anzahl ausgeschlossener Beobachtungen und Gründe. */
  readonly nExcluded: number;
  readonly excluded: Readonly<Partial<Record<ReasonCode, number>>>;
  readonly minCents: bigint | null;
  readonly maxCents: bigint | null;
  readonly rangeCents: bigint | null;
  readonly median: Rational | null;
  readonly mean: Rational | null;
  readonly rpbd: Rational | null;
  readonly reasons: readonly ReasonCode[];
  readonly quantile: QuantileResult;
}

export interface Composition {
  readonly joined: number;
  readonly left: number;
  readonly stayed: number;
}

export interface DeltaResult {
  readonly fromYear: number;
  readonly toYear: number;
  readonly value: Rational | null;
  readonly classification: Classification | null;
  readonly reasons: readonly ReasonCode[];
  readonly composition: Composition | null;
  readonly definitionChanged: boolean;
  /** Experimentell: Δ des Quantilindikators. */
  readonly quantileValue: Rational | null;
}

export interface GroupResult {
  readonly groupKey: string;
  readonly label: string;
  readonly years: readonly YearResult[];
  /** Je beobachtetem Jahr nach dem ersten: Vorjahresvergleich (nur benachbarte Kalenderjahre). */
  readonly deltas: readonly DeltaResult[];
}

export interface AnalysisResult {
  readonly kind: 'AnalysisResult';
  readonly schemaVersion: typeof RESULT_SCHEMA;
  readonly methodVersions: typeof METHOD_VERSIONS;
  readonly options: {
    readonly basis: Basis;
    readonly epsilon: string;
    readonly totalPolicy: AnalysisOptions['totalPolicy'];
    readonly quantileMinN: number;
  };
  readonly groups: readonly GroupResult[];
}
