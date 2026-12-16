/**
 * RPBD INSIGHT – Faktenmodell und Aussagen des regelbasierten Interpretationsservice (AP03.1, Nachtrag N6).
 * Die Schicht kennt weder Engine noch Oberfläche: Sie erhält ausschließlich Fakten (exakte Werte mit Zustand) und
 * liefert sprachneutrale Aussagen (Regel-ID, Art, Parameter, Belege). Texte entstehen erst in der Oberfläche aus den
 * Sprachkatalogen. Jede Aussage nennt die Fakten, auf denen sie beruht.
 */
import type { Rational } from '../math/rational';

export const INSIGHT_RULES_VERSION = 'RPBD-INSIGHT-RULES-2' as const;

/** Sicht: Analystenansicht (vertraulich, lokal) oder künftige Kommunikationsansicht (nur freigegebene Fakten, AP04). */
export type InsightView = 'analyst' | 'communication';

/** Fakt mit Zustand: vorhanden, nicht verfügbar (mit Gründen) oder durch die Privacy-Schicht unterdrückt. */
export type Fact<T = Rational> = { readonly s: 'ok'; readonly v: T } | { readonly s: 'na'; readonly reasons: readonly string[] } | { readonly s: 'suppressed' };

export type Classification = 'CONVERGENCE' | 'STABLE' | 'DIVERGENCE';

/** Kennzahlen eines Zustands (Jahr bzw. Baseline oder Szenario). Beträge in Cent (Median als Bruch). */
export interface StateFacts {
  readonly rpbd: Fact;
  readonly median: Fact;
  readonly range: Fact;
  readonly n: Fact<number>;
  /** Experimenteller Kontrollindikator RPBD_Q. */
  readonly quantile: Fact;
  /** Wegen unbekannter Zulagen ausgeschlossene Beobachtungen. */
  readonly excluded: Fact<number>;
}

export interface AnalysisContext {
  readonly kind: 'analysis';
  readonly fromYear: number;
  readonly toYear: number;
  readonly cohort: 'dynamic' | 'fixed' | 'aggregate';
  /** Zu- und Abgänge zwischen Anfangs- und Endjahr (dynamische Kohorte). */
  readonly joined: Fact<number>;
  readonly left: Fact<number>;
  /** Vergleichswert der jeweils anderen Kohorte über denselben Zeitraum (Δ RPBD). */
  readonly otherCohortDelta: Fact;
  /** Mitglieder der festen Kohorte. */
  readonly fixedMembers: Fact<number>;
  readonly fixedLowCoverage: boolean;
  /** Jahre mit neuer Gruppendefinition innerhalb (from, to]. */
  readonly breaks: readonly number[];
  /** Fehlende Jahre innerhalb (from, to). */
  readonly missingYears: readonly number[];
  /** Einstufungen der Vorjahresvergleiche im Zeitraum. */
  readonly yearSteps: readonly (Classification | null)[];
}

export type ScenarioRule = { readonly kind: 'none' } | { readonly kind: 'percent'; readonly bp: number } | { readonly kind: 'absolute'; readonly cents: bigint };

export interface ScenarioContext {
  readonly kind: 'scenario';
  readonly year: number;
  readonly basis: 'BASE' | 'TOTAL';
  readonly rule: ScenarioRule;
  readonly hires: number;
  /** Neueinstellungen unter dem bisherigen Minimum bzw. über dem bisherigen Maximum. */
  readonly hiresBelow: Fact<number>;
  readonly hiresAbove: Fact<number>;
  /** FTE-normierte Modellsumme (Cent). */
  readonly sumA: Fact;
  readonly sumB: Fact;
}

/** Ein Vergleich A → B für eine Gruppe; `a` fehlt bei einem einzelnen Jahr (nur Niveau und Datenqualität). */
export interface Comparison {
  readonly group: string;
  readonly label: string;
  readonly a: StateFacts | null;
  readonly b: StateFacts;
  readonly epsilon: Rational;
  readonly context: AnalysisContext | ScenarioContext;
}

export interface InsightInput {
  readonly view: InsightView;
  readonly comparisons: readonly Comparison[];
}

export type Part = 'observation' | 'relation' | 'explanation' | 'limitation';

/** Parameter einer Aussage mit Darstellungstyp (die Oberfläche formatiert sprachgerecht). */
export type Param =
  | { readonly t: 'ratio'; readonly v: Rational }
  | { readonly t: 'pp'; readonly v: Rational }
  | { readonly t: 'eur'; readonly v: Rational }
  /** Betragsveränderung mit Vorzeichen. */
  | { readonly t: 'eurDelta'; readonly v: Rational }
  | { readonly t: 'rel'; readonly v: Rational }
  | { readonly t: 'count'; readonly v: number }
  | { readonly t: 'year'; readonly v: number }
  | { readonly t: 'years'; readonly v: readonly number[] }
  | { readonly t: 'class'; readonly v: Classification }
  | { readonly t: 'dir'; readonly v: 'lower' | 'unchanged' | 'higher' }
  | { readonly t: 'bp'; readonly v: number }
  | { readonly t: 'codes'; readonly v: readonly string[] };

/** Beleg: welcher Fakt welches Zustands in die Aussage eingeht. */
export interface Evidence {
  readonly side: 'a' | 'b' | 'context';
  readonly fact: string;
}

export interface Statement {
  readonly rule: string;
  readonly part: Part;
  /** summary: Zusammenfassung; detail: Vertiefung. */
  readonly level: 'summary' | 'detail';
  readonly params: Readonly<Record<string, Param>>;
  readonly evidence: readonly Evidence[];
  /** Verweis auf das passende Thema in RPBD Guide. */
  readonly guide?: string;
}

export interface GroupInterpretation {
  readonly group: string;
  readonly label: string;
  /** false: keine Interpretation (unzureichende oder ungültige Ergebnisse) – dann nur der Grund. */
  readonly interpretable: boolean;
  readonly statements: readonly Statement[];
}

export interface Interpretation {
  readonly version: typeof INSIGHT_RULES_VERSION;
  readonly view: InsightView;
  readonly groups: readonly GroupInterpretation[];
  /** Methodische Hinweise, einmal je Interpretation. */
  readonly general: readonly Statement[];
}
