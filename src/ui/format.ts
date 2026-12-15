/**
 * Lokalisierte Zahlendarstellung aus exakten Brüchen (kaufmännisch gerundet über math/rational.toFixed).
 * Keine Gleitkomma-Rundung für angezeigte Kennzahlen; Gleitkommazahlen nur für Diagrammgeometrie und Achsen.
 * AP03: Formatprofile je Sprache aus dem Sprachregister (src/i18n/languages.ts, CLDR 48) – vorbereitet für alle sieben
 * Zielsprachen; Englisch und Deutsch sind unverändert gegenüber AP02.
 */
import { languageInfo, type AvailableLang, type LangCode } from '../i18n/languages';
import { mul, rat, toFixed, type Rational } from '../math/rational';

/** In der Oberfläche wählbare Sprache (AP03: en, de). */
export type Lang = AvailableLang;
const MINUS = '\u2212';
const NBSP = '\u00a0';

/** "-1234.5" → "−1.234,5" (de) bzw. "−1,234.5" (en); Gruppierung nach dem Profil der Sprache. */
export function localizeDecimal(s: string, lang: LangCode, group = true): string {
  const nf = languageInfo(lang).number;
  const neg = s.startsWith('-');
  const [int = '0', frac] = (neg ? s.slice(1) : s).split('.');
  const groupIt = group && int.length > 3 && (nf.minGroupingDigits === 1 || int.length > 4);
  const g = groupIt ? int.replace(/\B(?=(\d{3})+(?!\d))/g, nf.group) : int;
  const out = frac !== undefined ? `${g}${nf.decimal}${frac}` : g;
  return neg && /[1-9]/.test(out) ? MINUS + out : out;
}

const HUNDRED = rat(100n);

/** RPBD als Prozent: 0,352941… → "35,3 %" (de) / "35.3%" (en). */
export function fmtPercent(r: Rational | null, lang: LangCode, digits = 1): string {
  if (r === null) return '–';
  const v = localizeDecimal(toFixed(mul(r, HUNDRED), digits), lang);
  return `${v}${languageInfo(lang).number.percentGap}%`;
}

/** ΔRPBD in Prozentpunkten mit Vorzeichen: 0,0123 → "+1,2 Pp" / "+1.2 pp". Gerundet 0 → ohne Vorzeichen. */
export function fmtPp(r: Rational | null, lang: LangCode, digits = 1): string {
  if (r === null) return '–';
  const s = toFixed(mul(r, HUNDRED), digits);
  const v = localizeDecimal(s, lang);
  const sign = /[1-9]/.test(s) && !s.startsWith('-') ? '+' : '';
  return `${sign}${v}${NBSP}${languageInfo(lang).number.percentPoint}`;
}

/** Dezimalwert wie im Paper (Methodenansicht): 0,352941. */
export const fmtDecimal = (r: Rational | null, lang: LangCode, digits = 6): string => (r === null ? '–' : localizeDecimal(toFixed(r, digits), lang, false));

/** Eurobetrag aus Cent (BigInt) oder aus einem Bruch in Cent (z. B. Median). */
export function fmtEuro(cents: bigint | Rational | null, lang: LangCode, digits = 2): string {
  if (cents === null) return '–';
  const r = typeof cents === 'bigint' ? rat(cents, 100n) : mul(cents, rat(1n, 100n));
  const v = localizeDecimal(toFixed(r, digits), lang);
  const pos = languageInfo(lang).number.currency;
  if (pos === 'suffixSpaced') return `${v}${NBSP}€`;
  if (pos === 'prefixSpaced') return `€${NBSP}${v}`;
  // Präfix ohne Abstand (en): Vorzeichen vor dem Eurozeichen, wie in CLDR
  return v.startsWith(MINUS) ? `${MINUS}€${v.slice(1)}` : `€${v}`;
}

/**
 * Euro exakt (AP02.1): Cent-Beträge mit 2 Nachkommastellen; ein Median auf einem halben Cent (Nenner 2) mit 3
 * Nachkommastellen, z. B. „50.000,005 €“ – damit erfasste und angezeigte Werte übereinstimmen.
 */
export function fmtEuroExact(cents: bigint | Rational | null, lang: LangCode): string {
  if (cents === null || typeof cents === 'bigint') return fmtEuro(cents, lang);
  return fmtEuro(cents, lang, cents.d === 2n ? 3 : 2);
}

export const fmtInt = (n: number, lang: LangCode): string => localizeDecimal(String(Math.trunc(n)), lang);

/** Achsenbeschriftung aus Gleitkommazahl (nur Geometrie): Prozent mit 0–1 Nachkommastellen. */
export function fmtAxisPercent(v: number, lang: LangCode, step: number): string {
  const digits = step * 100 < 1 ? 1 : 0;
  const s = (v * 100).toFixed(digits);
  return localizeDecimal(s === '-0' || s === '-0.0' ? s.slice(1) : s, lang) + `${languageInfo(lang).number.percentGap}%`;
}
export function fmtAxisPp(v: number, lang: LangCode, step: number): string {
  const digits = step * 100 < 1 ? 1 : 0;
  const s = (v * 100).toFixed(digits);
  const clean = /^-0(\.0)?$/.test(s) ? s.slice(1) : s;
  const sign = v > 0 && /[1-9]/.test(clean) ? '+' : '';
  return sign + localizeDecimal(clean, lang);
}
