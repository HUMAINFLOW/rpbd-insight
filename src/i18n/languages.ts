/**
 * Sprachregister (AP03 Nachtrag N5, vollständig ab AP03.1 Nachtrag N6).
 * Sieben Sprachen mit vollständigen Katalogen; Englisch ist Standard beim Erstaufruf. Die Kataloge für HR, ES, NL,
 * FR und IT sind vollständig und automatisch geprüft (Schlüssel, Platzhalter, Glossar, Sprachmischung); eine
 * fachsprachliche Prüfung durch Muttersprachler steht vor einer Veröffentlichung aus.
 *
 * Zahlenformate: eigene, deterministische Darstellung je Sprache (Browser liefern unterschiedliche ICU-/CLDR-Stände).
 * Die Profile entsprechen CLDR 48; ein Test vergleicht sie mit Intl.NumberFormat der Node-Laufzeit.
 * Oberflächensprache und Importlocale sind unabhängig; die Sprache beeinflusst keine Berechnung und keine Daten.
 */

export const LANG_CODES = ['en', 'de', 'hr', 'es', 'nl', 'fr', 'it'] as const;
export type LangCode = (typeof LANG_CODES)[number];

/** In dieser Version wählbare Sprachen (vollständige Kataloge): alle sieben. */
export const AVAILABLE_LANGS = LANG_CODES;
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
  { code: 'hr', native: 'Hrvatski', status: 'available', number: { decimal: ',', group: '.', minGroupingDigits: 1, percentGap: NB, currency: 'suffixSpaced', percentPoint: 'p.\u00a0b.' } },
  { code: 'es', native: 'Español', status: 'available', number: { decimal: ',', group: '.', minGroupingDigits: 2, percentGap: NB, currency: 'suffixSpaced', percentPoint: 'p.\u00a0p.' } },
  { code: 'nl', native: 'Nederlands', status: 'available', number: { decimal: ',', group: '.', minGroupingDigits: 1, percentGap: '', currency: 'prefixSpaced', percentPoint: 'pp' } },
  { code: 'fr', native: 'Français', status: 'available', number: { decimal: ',', group: NNB, minGroupingDigits: 1, percentGap: NB, currency: 'suffixSpaced', percentPoint: 'pt' } },
  { code: 'it', native: 'Italiano', status: 'available', number: { decimal: ',', group: '.', minGroupingDigits: 2, percentGap: '', currency: 'suffixSpaced', percentPoint: 'p.p.' } }
]);

export const languageInfo = (code: LangCode): LanguageInfo => LANGUAGES.find((l) => l.code === code)!;

export const isAvailableLang = (x: unknown): x is AvailableLang => typeof x === 'string' && (AVAILABLE_LANGS as readonly string[]).includes(x);
