/**
 * Interpretation einzelner Zellwerte: Beträge (exakt in Cent, ausdrückliche Locale; E-12),
 * Jahre, Pseudonym-IDs, Gruppennamen. Keine stillen Korrekturen.
 */
import type { ImportCode } from '../domain/codes';
import { YEAR_MAX, YEAR_MIN } from '../domain/types';
import { CONTROL_CHARS, type Cell } from './base';

export type NumberLocale = 'de' | 'en';

export type Parsed<T> =
  | { readonly ok: true; readonly value: T; readonly note?: ImportCode }
  | { readonly ok: false; readonly code: ImportCode; readonly params?: Readonly<Record<string, string | number>> };

/** Obergrenze für Beträge: 10^12 € = 10^14 Cent (AMOUNT_OUT_OF_RANGE). */
export const MAX_AMOUNT_CENTS = 10n ** 14n;
const SPACES = /[    ]/;
const CURRENCY_OTHER = /[$£¥₣₤₹₽]|\b(USD|GBP|CHF|JPY)\b/i;

const SEP = { de: { dec: ',', grp: '.' }, en: { dec: '.', grp: ',' } } as const;

function gramFor(locale: NumberLocale): RegExp {
  const { dec, grp } = SEP[locale];
  const g = `[${grp === '.' ? '\\.' : ','}\\u0020\\u00a0\\u202f\\u2009]`;
  const d = dec === ',' ? ',' : '\\.';
  // Ganzzahlteil: Ziffern ohne Gruppierung ODER 1–3 Ziffern + Gruppen à 3 Ziffern (einheitlicher Separator geprüft separat)
  return new RegExp(`^(\\d+|\\d{1,3}(?:${g}\\d{3})+)(?:${d}(\\d+))?$`);
}
const GRAM = { de: gramFor('de'), en: gramFor('en') };

function stripCurrencyAndSign(s0: string): { body: string; negative: boolean } | { code: ImportCode } {
  let s = s0.trim();
  if (CURRENCY_OTHER.test(s)) return { code: 'CURRENCY_NOT_SUPPORTED' };
  s = s.replace(/^(€|EUR)\s*/i, '').replace(/\s*(€|EUR)$/i, '').trim();
  let negative = false;
  if (/^[-+−]/.test(s)) {
    negative = s[0] !== '+';
    s = s.slice(1).trim();
  }
  return { body: s, negative };
}

function groupSeparatorsConsistent(intPart: string): boolean {
  const seps = intPart.replace(/\d/g, '');
  if (seps.length === 0) return true;
  const first = SPACES.test(seps[0]!) ? ' ' : seps[0];
  return [...seps].every((c) => (SPACES.test(c) ? ' ' : c) === first);
}

function parseWithLocale(body: string, locale: NumberLocale): { intDigits: string; frac: string } | null {
  const m = GRAM[locale].exec(body);
  if (!m) return null;
  if (!groupSeparatorsConsistent(m[1]!)) return null;
  return { intDigits: m[1]!.replace(/\D/g, ''), frac: m[2] ?? '' };
}

/** Betrag aus Text (CSV, Textzelle) mit ausdrücklicher Locale → Cent. */
export function parseAmountText(text: string, locale: NumberLocale): Parsed<bigint> {
  const st = stripCurrencyAndSign(text);
  if ('code' in st) return { ok: false, code: st.code };
  if (st.body === '') return { ok: false, code: 'AMOUNT_INVALID' };
  const other: NumberLocale = locale === 'de' ? 'en' : 'de';
  const p = parseWithLocale(st.body, locale);
  const q = parseWithLocale(st.body, other);
  if (!p) return { ok: false, code: 'AMOUNT_INVALID', params: q ? { validIn: other } : {} };
  if (p.frac.length > 2) {
    // z. B. "1.234" in en: wäre in de die ganze Zahl 1234 → mehrdeutig
    if (q && q.frac.length <= 2) return { ok: false, code: 'AMOUNT_AMBIGUOUS', params: { validIn: other } };
    return { ok: false, code: 'AMOUNT_TOO_MANY_DECIMALS' };
  }
  const cents = BigInt(p.intDigits + p.frac.padEnd(2, '0'));
  if (cents > MAX_AMOUNT_CENTS) return { ok: false, code: 'AMOUNT_OUT_OF_RANGE' };
  return { ok: true, value: st.negative ? -cents : cents };
}

/** Hinweise für den Locale-Vorschlag: in welcher Locale ist der Text ein gültiger Betrag mit ≤ 2 Nachkommastellen? */
export function localeEvidence(text: string): { de: boolean; en: boolean } {
  const st = stripCurrencyAndSign(text);
  if ('code' in st || st.body === '') return { de: false, en: false };
  const ok = (l: NumberLocale): boolean => {
    const p = parseWithLocale(st.body, l);
    return p !== null && p.frac.length <= 2;
  };
  return { de: ok('de'), en: ok('en') };
}

const XLSX_NUM = /^([+-])?(\d+)(?:\.(\d+))?(?:[eE]([+-]?\d{1,3}))?$/;

/**
 * XLSX-Zahl (gespeicherte Dezimaldarstellung, locale-unabhängig) → Cent.
 * Mehr als 2 Nachkommastellen nur dann gerundet, wenn es sich erkennbar um ein binäres Gleitkomma-Artefakt
 * handelt (≥ 15 signifikante Stellen, Abweichung ≤ 10⁻⁶ Cent) – mit Hinweis CELL_FLOAT_ARTIFACT_ROUNDED.
 */
export function parseXlsxNumber(raw: string): Parsed<bigint> {
  const m = XLSX_NUM.exec(raw);
  if (!m) return { ok: false, code: 'AMOUNT_INVALID' };
  const neg = m[1] === '-';
  let digits = (m[2] ?? '') + (m[3] ?? '');
  let scale = (m[3] ?? '').length - Number(m[4] ?? '0'); // Wert = digits · 10^-scale
  digits = digits.replace(/^0+(?=\d)/, '');
  if (scale < 0) {
    digits = digits + '0'.repeat(-scale);
    scale = 0;
  }
  const sig = digits.replace(/^0+/, '').replace(/0+$/, '').length;
  const N = BigInt(digits);
  let cents: bigint;
  let note: ImportCode | undefined;
  if (scale <= 2) cents = N * 10n ** BigInt(2 - scale);
  else {
    const div = 10n ** BigInt(scale - 2);
    const q = N / div;
    const r = N % div;
    const rounded = 2n * r >= div ? q + 1n : q;
    const deviation = rounded * div - N; // in Einheiten von 10^-scale Euro … relativ zu div
    const absDev = deviation < 0n ? -deviation : deviation;
    // Abweichung ≤ 10^-6 Cent ⇔ |dev| / div ≤ 10^-6
    if (sig >= 15 && absDev * 1_000_000n <= div) {
      cents = rounded;
      note = 'CELL_FLOAT_ARTIFACT_ROUNDED';
    } else return { ok: false, code: 'AMOUNT_TOO_MANY_DECIMALS' };
  }
  if (cents > MAX_AMOUNT_CENTS) return { ok: false, code: 'AMOUNT_OUT_OF_RANGE' };
  const value = neg ? -cents : cents;
  return note ? { ok: true, value, note } : { ok: true, value };
}

/** Betrag aus einer Zelle; leer → null (unbekannt). */
export function parseAmountCell(cell: Cell, locale: NumberLocale): Parsed<bigint | null> {
  switch (cell.kind) {
    case 'empty':
      return { ok: true, value: null };
    case 'text':
      return cell.text.trim() === '' ? { ok: true, value: null } : parseAmountText(cell.text, locale);
    case 'number':
      return cell.isDate ? { ok: false, code: 'CELL_DATE' } : parseXlsxNumber(cell.raw);
    case 'formula':
      return { ok: false, code: 'CELL_FORMULA' };
    case 'error':
      return { ok: false, code: 'CELL_ERROR' };
    case 'boolean':
      return { ok: false, code: 'CELL_BOOLEAN' };
    case 'unsupported':
      return { ok: false, code: cell.type === 'd' ? 'CELL_DATE' : 'CELL_UNSUPPORTED_TYPE' };
  }
}

export function parseYearCell(cell: Cell): Parsed<number> {
  let s: string;
  switch (cell.kind) {
    case 'text':
      s = cell.text.trim();
      break;
    case 'number':
      if (cell.isDate) return { ok: false, code: 'CELL_DATE' };
      s = cell.raw;
      break;
    case 'empty':
      return { ok: false, code: 'YEAR_INVALID' };
    case 'formula':
      return { ok: false, code: 'CELL_FORMULA' };
    case 'error':
      return { ok: false, code: 'CELL_ERROR' };
    case 'boolean':
      return { ok: false, code: 'CELL_BOOLEAN' };
    case 'unsupported':
      return { ok: false, code: cell.type === 'd' ? 'CELL_DATE' : 'CELL_UNSUPPORTED_TYPE' };
  }
  if (!/^\d{4}$/.test(s)) return { ok: false, code: 'YEAR_INVALID' };
  const y = Number(s);
  if (y < YEAR_MIN || y > YEAR_MAX) return { ok: false, code: 'YEAR_OUT_OF_RANGE', params: { min: YEAR_MIN, max: YEAR_MAX } };
  return { ok: true, value: y };
}

const NAME_LIKE = /^\p{Lu}\p{Ll}+(?:[\s,]+\p{Lu}\p{Ll}+)+$/u;

export function parseIdCell(cell: Cell): Parsed<string> {
  let s: string;
  let note: ImportCode | undefined;
  switch (cell.kind) {
    case 'text':
      s = cell.text.trim();
      break;
    case 'number': {
      if (cell.isDate) return { ok: false, code: 'CELL_DATE' };
      if (!/^\d{1,15}$/.test(cell.raw)) return { ok: false, code: 'ID_INVALID' };
      // Reines Nullen-Format (z. B. "000") wie in Excel angezeigt übernehmen
      const fc = cell.formatCode;
      s = fc !== null && /^0+$/.test(fc) ? cell.raw.padStart(fc.length, '0') : cell.raw;
      note = 'ID_NUMERIC_CELL';
      break;
    }
    case 'empty':
      return { ok: false, code: 'ID_MISSING' };
    case 'formula':
      return { ok: false, code: 'CELL_FORMULA' };
    default:
      return { ok: false, code: 'ID_INVALID' };
  }
  if (s === '') return { ok: false, code: 'ID_MISSING' };
  if (s.length > 64 || CONTROL_CHARS.test(s)) return { ok: false, code: 'ID_INVALID' };
  if (!note && NAME_LIKE.test(s)) note = 'ID_LOOKS_LIKE_NAME';
  return note ? { ok: true, value: s, note } : { ok: true, value: s };
}

export function parseLabelCell(cell: Cell, maxLen: number): Parsed<string> {
  if (cell.kind === 'empty') return { ok: false, code: 'GROUP_MISSING' };
  if (cell.kind === 'formula') return { ok: false, code: 'CELL_FORMULA' };
  let s: string;
  if (cell.kind === 'text') s = cell.text.trim();
  else if (cell.kind === 'number' && !cell.isDate) s = cell.raw;
  else return { ok: false, code: 'GROUP_INVALID' };
  if (s === '') return { ok: false, code: 'GROUP_MISSING' };
  if (s.length > maxLen || CONTROL_CHARS.test(s)) return { ok: false, code: 'GROUP_INVALID' };
  return { ok: true, value: s.replace(/\s+/g, ' ') };
}
