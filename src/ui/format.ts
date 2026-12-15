/**
 * Lokalisierte Zahlendarstellung aus exakten Brüchen (kaufmännisch gerundet über math/rational.toFixed).
 * Keine Gleitkomma-Rundung für angezeigte Kennzahlen; Gleitkommazahlen nur für Diagrammgeometrie und Achsen.
 */
import { mul, rat, toFixed, type Rational } from '../math/rational';

export type Lang = 'de' | 'en';
const SEP: Record<Lang, { dec: string; grp: string }> = { de: { dec: ',', grp: '.' }, en: { dec: '.', grp: ',' } };
const MINUS = '−';
const NBSP = ' ';

/** "-1234.5" → "−1.234,5" (de) bzw. "−1,234.5" (en). */
export function localizeDecimal(s: string, lang: Lang, group = true): string {
  const neg = s.startsWith('-');
  const [int = '0', frac] = (neg ? s.slice(1) : s).split('.');
  const g = group && int.length > 3 ? int.replace(/\B(?=(\d{3})+(?!\d))/g, SEP[lang].grp) : int;
  const out = frac !== undefined ? `${g}${SEP[lang].dec}${frac}` : g;
  return neg && /[1-9]/.test(out) ? MINUS + out : out;
}

const HUNDRED = rat(100n);

/** RPBD als Prozent: 0,352941… → "35,3 %" (de) / "35.3%" (en). */
export function fmtPercent(r: Rational | null, lang: Lang, digits = 1): string {
  if (r === null) return '–';
  const v = localizeDecimal(toFixed(mul(r, HUNDRED), digits), lang);
  return lang === 'de' ? `${v}${NBSP}%` : `${v}%`;
}

/** ΔRPBD in Prozentpunkten mit Vorzeichen: 0,0123 → "+1,2 Pp" / "+1.2 pp". Gerundet 0 → ohne Vorzeichen. */
export function fmtPp(r: Rational | null, lang: Lang, digits = 1): string {
  if (r === null) return '–';
  const s = toFixed(mul(r, HUNDRED), digits);
  const v = localizeDecimal(s, lang);
  const sign = /[1-9]/.test(s) && !s.startsWith('-') ? '+' : '';
  return `${sign}${v}${NBSP}${lang === 'de' ? 'Pp' : 'pp'}`;
}

/** Dezimalwert wie im Paper (Methodenansicht): 0,352941. */
export const fmtDecimal = (r: Rational | null, lang: Lang, digits = 6): string => (r === null ? '–' : localizeDecimal(toFixed(r, digits), lang, false));

/** Eurobetrag aus Cent (BigInt) oder aus einem Bruch in Cent (z. B. Median). */
export function fmtEuro(cents: bigint | Rational | null, lang: Lang, digits = 2): string {
  if (cents === null) return '–';
  const r = typeof cents === 'bigint' ? rat(cents, 100n) : mul(cents, rat(1n, 100n));
  const v = localizeDecimal(toFixed(r, digits), lang);
  return lang === 'de' ? `${v}${NBSP}€` : `€${v}`;
}

/**
 * Euro exakt (AP02.1): Cent-Beträge mit 2 Nachkommastellen; ein Median auf einem halben Cent (Nenner 2) mit 3
 * Nachkommastellen, z. B. „50.000,005 €“ – damit erfasste und angezeigte Werte übereinstimmen.
 */
export function fmtEuroExact(cents: bigint | Rational | null, lang: Lang): string {
  if (cents === null || typeof cents === 'bigint') return fmtEuro(cents, lang);
  return fmtEuro(cents, lang, cents.d === 2n ? 3 : 2);
}

export const fmtInt = (n: number, lang: Lang): string => localizeDecimal(String(Math.trunc(n)), lang);

/** Achsenbeschriftung aus Gleitkommazahl (nur Geometrie): Prozent mit 0–1 Nachkommastellen. */
export function fmtAxisPercent(v: number, lang: Lang, step: number): string {
  const digits = step * 100 < 1 ? 1 : 0;
  const s = (v * 100).toFixed(digits);
  return localizeDecimal(s === '-0' || s === '-0.0' ? s.slice(1) : s, lang) + (lang === 'de' ? `${NBSP}%` : '%');
}
export function fmtAxisPp(v: number, lang: Lang, step: number): string {
  const digits = step * 100 < 1 ? 1 : 0;
  const s = (v * 100).toFixed(digits);
  const clean = /^-0(\.0)?$/.test(s) ? s.slice(1) : s;
  const sign = v > 0 && /[1-9]/.test(clean) ? '+' : '';
  return sign + localizeDecimal(clean, lang);
}
