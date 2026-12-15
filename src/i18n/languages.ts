/**
 * Sprachregister (AP03, Nachtrag N5 – Vorbereitung der erweiterten Internationalisierung).
 * Sieben Zielsprachen; in AP03 sind Englisch (Standard beim Erstaufruf) und Deutsch vollständig verfügbar,
 * die übrigen fünf folgen mit AP03.1 (Kataloge, fachsprachliche Prüfung vor Veröffentlichung).
 *
 * Zahlenformate: eigene, deterministische Darstellung je Sprache (Browser liefern unterschiedliche ICU-/CLDR-Stände).
 * Die Profile entsprechen CLDR 48; ein Test vergleicht sie mit Intl.NumberFormat der Node-Laufzeit.
 * Oberflächensprache und Importlocale sind unabhängig; die Sprache beeinflusst keine Berechnung und keine Daten.
 */

export const LANG_CODES = ['en', 'de', 'hr', 'es', 'nl', 'fr', 'it'] as const;
export type LangCode = (typeof LANG_CODES)[number];

/** In dieser Version wählbare Sprachen (vollständige Kataloge). */
export const AVAILABLE_LANGS = ['en', 'de'] as const;
export type AvailableLang = (typeof AVAILABLE_LANGS)[number];

/** Standardsprache beim Erstaufruf, unabhängig von der Browsersprache (Abnahme AP02.1 §4.1). */
export const DEFAULT_LANG: AvailableLang = 'en';

export interface NumberProfile {
  /** Dezimaltrennzeichen. */
  readonly decimal: string;
  /** Tausendertrennzeichen. */
  readonly group: string;
  /** Mindestzahl der Ziffern vor der ersten Gruppierung (CLDR minimumGroupingDigits). */
  readonly minGroupingDigits: 1 | 2;
  /** Zeichen zwischen Zahl und %. */
  readonly percentGap: string;
  /** Stellung des Eurozeichens. */
  readonly currency: 'prefix' | 'prefixSpaced' | 'suffixSpaced';
  /** Einheit für Prozentpunkte (fachsprachliche Prüfung der geplanten Sprachen in AP03.1). */
  readonly percentPoint: string;
}

export interface LanguageInfo {
  readonly code: LangCode;
  /** Bezeichnung in der eigenen Sprache (Sprachauswahl). */
  readonly native: string;
  readonly status: 'available' | 'planned';
  readonly number: NumberProfile;
}

const NB = ' ';
const NNB = ' ';

export const LANGUAGES: readonly LanguageInfo[] = Object.freeze([
  { code: 'en', native: 'English', status: 'available', number: { decimal: '.', group: ',', minGroupingDigits: 1, percentGap: '', currency: 'prefix', percentPoint: 'pp' } },
  { code: 'de', native: 'Deutsch', status: 'available', number: { decimal: ',', group: '.', minGroupingDigits: 1, percentGap: NB, currency: 'suffixSpaced', percentPoint: 'Pp' } },
  { code: 'hr', native: 'Hrvatski', status: 'planned', number: { decimal: ',', group: '.', minGroupingDigits: 1, percentGap: NB, currency: 'suffixSpaced', percentPoint: 'p. b.' } },
  { code: 'es', native: 'Español', status: 'planned', number: { decimal: ',', group: '.', minGroupingDigits: 2, percentGap: NB, currency: 'suffixSpaced', percentPoint: 'p. p.' } },
  { code: 'nl', native: 'Nederlands', status: 'planned', number: { decimal: ',', group: '.', minGroupingDigits: 1, percentGap: '', currency: 'prefixSpaced', percentPoint: 'pp' } },
  { code: 'fr', native: 'Français', status: 'planned', number: { decimal: ',', group: NNB, minGroupingDigits: 1, percentGap: NB, currency: 'suffixSpaced', percentPoint: 'pt' } },
  { code: 'it', native: 'Italiano', status: 'planned', number: { decimal: ',', group: '.', minGroupingDigits: 2, percentGap: '', currency: 'suffixSpaced', percentPoint: 'p.p.' } }
]);

export const languageInfo = (code: LangCode): LanguageInfo => LANGUAGES.find((l) => l.code === code)!;

export const isAvailableLang = (x: unknown): x is AvailableLang => typeof x === 'string' && (AVAILABLE_LANGS as readonly string[]).includes(x);
