/**
 * RPBD SIMULATE – Datenmodell der Szenarien (Spez. v1 §6, Abnahme AP02.1 §3, Nachtrag N5).
 * Ein Szenario ist eine explizite Nutzerannahme über ein unveränderliches Ist-Jahr (Baseline). Es verändert nie
 * Projekt, Historie oder Quelldaten; alle Szenariobeobachtungen tragen die Kennzeichnung `hypothetical: true`.
 */
import type { Basis, METHOD_VERSIONS, Observation, YearResult, AnalysisOptions } from '../domain/types';
import type { Rational } from '../math/rational';

export const SIMULATION_METHOD = 'RPBD-SIM-1' as const;

/** Höchstens eine allgemeine Anpassung je Gruppe; nur Erhöhungen (Entscheidung N5). */
export type AdjustmentRule =
  | { readonly kind: 'none' }
  /** Gleichmäßige prozentuale Erhöhung des Grundgehalts; 1 Basispunkt = 0,01 %. */
  | { readonly kind: 'percent'; readonly basisPoints: number }
  /** Gleicher absoluter Zuschlag auf das Grundgehalt je Person, in Cent p. a. */
  | { readonly kind: 'absolute'; readonly cents: bigint };

/** Eine explizit ausgewählte Vergleichsgruppe des Szenarios mit genau einer Regel. */
export interface ScenarioGroup {
  readonly groupKey: string;
  readonly rule: AdjustmentRule;
}

/** Hypothetische Neueinstellung: synthetische Szenariobeobachtung, keine reale Person, kein Kandidat. */
export interface HypotheticalHire {
  /** Szenariointerne Kennung (H1, H2, …). */
  readonly id: string;
  readonly groupKey: string;
  /** Grundgehalt p. a. in Cent (vergleichbares Vollzeitäquivalent), > 0. */
  readonly baseCents: bigint;
  /** Zulagen p. a. in Cent ≥ 0; null = unbekannt (nie still als 0 behandelt). */
  readonly allowanceCents: bigint | null;
}

export interface ScenarioSpec {
  /** Ist-Jahr der Baseline. */
  readonly baselineYear: number;
  /** Explizit gewählte Gruppen in Anzeigereihenfolge, je Gruppe genau ein Eintrag. */
  readonly groups: readonly ScenarioGroup[];
  /** Neueinstellungen; werden NACH der Gruppenanpassung hinzugefügt und nicht angepasst. */
  readonly hires: readonly HypotheticalHire[];
}

export type ScenarioOrigin = 'unchanged' | 'adjusted' | 'hire';

/** Szenariobeobachtung: immer hypothetisch, mit Herkunft und Ausgangsbetrag. */
export interface ScenarioObservation extends Observation {
  readonly hypothetical: true;
  readonly origin: ScenarioOrigin;
  /** Grundgehalt der Baseline-Beobachtung; null bei Neueinstellungen. */
  readonly baselineBaseCents: bigint | null;
}

/** Richtung der RPBD-Veränderung nach exaktem Vorzeichen, ohne Wertung (Spez. §6.2 letzter Punkt). */
export type Direction = 'lower' | 'unchanged' | 'higher';

/** Summe der FTE-normierten Vergütungen (Modellbetrag, KEIN Payroll-Aufwand, Spez. §6.2). */
export interface ModelSum {
  readonly baselineCents: bigint | null;
  readonly scenarioCents: bigint | null;
  readonly diffCents: bigint | null;
  /** (Szenario − Baseline) / Baseline, exakt; null, wenn die Baseline-Summe fehlt oder 0 ist. */
  readonly relative: Rational | null;
}

export interface GroupSimulation {
  readonly groupKey: string;
  readonly label: string;
  readonly rule: AdjustmentRule;
  /** Baseline-Beobachtungen, deren Grundgehalt die Regel verändert hat. */
  readonly adjustedRows: number;
  readonly hires: number;
  readonly baseline: YearResult;
  readonly scenario: YearResult;
  /** Veränderungen Szenario − Baseline (exakt): Personen, Median (Cent als Bruch), Spannweite (Cent). */
  readonly deltaN: number;
  readonly deltaMedian: Rational | null;
  readonly deltaRangeCents: bigint | null;
  /** RPBD(Szenario) − RPBD(Baseline), exakt. */
  readonly deltaRpbd: Rational | null;
  readonly direction: Direction | null;
  /** Experimentell: RPBD_Q(Szenario) − RPBD_Q(Baseline), soweit beide verfügbar. */
  readonly deltaQuantile: Rational | null;
  readonly sum: ModelSum;
}

export interface SimulationResult {
  readonly kind: 'SimulationResult';
  readonly hypothetical: true;
  readonly methodVersion: typeof SIMULATION_METHOD;
  readonly engineVersions: typeof METHOD_VERSIONS;
  readonly baselineYear: number;
  readonly basis: Basis;
  readonly totalPolicy: AnalysisOptions['totalPolicy'];
  readonly groups: readonly GroupSimulation[];
  /** Summe über alle Szenariogruppen; null-Werte, sobald eine Gruppensumme fehlt. */
  readonly total: ModelSum & { readonly groupsMissing: number };
}
