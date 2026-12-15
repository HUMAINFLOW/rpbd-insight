/**
 * Zahleneingaben der Oberfläche (F-11, Nachtrag N6): ein strenger Parser je Sprachformat, unabhängig von der
 * Importlocale. Das Format (Dezimaltrennzeichen, zulässige Gruppentrennzeichen) gibt die Oberfläche aus dem
 * Sprachregister vor; diese Schicht kennt keine Sprachen, nur Formate.
 *
 * Regeln: optional „€“ oder „EUR“ vor oder nach der Zahl; Ziffern ohne Gruppierung oder in Dreiergruppen mit EINEM
 * zulässigen Gruppentrennzeichen; optional Dezimaltrennzeichen mit Nachkommastellen; nichts erraten – „1,50“ ist in
 * einem Format mit Dezimalpunkt ungültig (Gruppen haben drei Ziffern), nicht 150.
 */
import type { ImportCode } from '../domain/codes';
import { MAX_AMOUNT_CENTS } from '../domain/validate';

export interface InputNumberFormat {
  readonly decimal: string;
  /** Zulässige Gruppentrennzeichen (z. B. „.“; für Französisch schmales und normales Leerzeichen). */
  readonly groups: readonly string[];
}

export type InputParse<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly code: ImportCode };

const esc = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Zerlegt Text in Vorzeichen, Ganzzahl- und Nachkommaziffern. */
export function parseInputDecimal(text: string, fmt: InputNumberFormat, maxDecimals: number): InputParse<{ negative: boolean; int: string; frac: string }> {
  let t = text.trim().replace(/^(€|EUR)[\s  ]*/i, '').replace(/[\s  ]*(€|EUR)$/i, '');
  let negative = false;
  if (t.startsWith('-') || t.startsWith('−')) {
    negative = true;
    t = t.slice(1);
  }
  if (t === '') return { ok: false, code: 'AMOUNT_INVALID' };
  const groups = fmt.groups.filter((g) => g !== fmt.decimal).map(esc).join('|');
  // Gruppe 1: ganze Zahl; Gruppe 2: das EINE verwendete Gruppentrennzeichen (Rückreferenz \\2 erzwingt Einheitlichkeit)
  const intPart = groups === '' ? '\\d+' : `(?:\\d{1,3}(?:(${groups})\\d{3})(?:\\2\\d{3})*|\\d+)`;
  const m = new RegExp(`^(${intPart})(?:${esc(fmt.decimal)}(\\d+))?$`).exec(t);
  if (!m) return { ok: false, code: 'AMOUNT_INVALID' };
  const frac = m[3] ?? '';
  if (frac.length > maxDecimals) return { ok: false, code: 'AMOUNT_TOO_MANY_DECIMALS' };
  return { ok: true, value: { negative, int: m[1]!.replace(/\D/g, ''), frac } };
}

/** Betrag in Euro → Cent (höchstens zwei Nachkommastellen); Vorzeichen bleibt erhalten, Prüfung beim Aufrufer. */
export function parseInputCents(text: string, fmt: InputNumberFormat): InputParse<bigint> {
  const p = parseInputDecimal(text, fmt, 2);
  if (!p.ok) return p;
  const cents = BigInt(p.value.int + p.value.frac.padEnd(2, '0'));
  if (cents > MAX_AMOUNT_CENTS) return { ok: false, code: 'AMOUNT_OUT_OF_RANGE' };
  return { ok: true, value: p.value.negative ? -cents : cents };
}

/** Betrag in Euro → 2 × Cent; drei Nachkommastellen nur mit Endziffer 0 oder 5 (halber Cent, Median). */
export function parseInputHalfCents(text: string, fmt: InputNumberFormat): InputParse<bigint> {
  const p = parseInputDecimal(text, fmt, 3);
  if (!p.ok) return p;
  const f = p.value.frac;
  if (f.length === 3 && f[2] !== '0' && f[2] !== '5') return { ok: false, code: 'AMOUNT_TOO_MANY_DECIMALS' };
  const twice = 2n * BigInt(p.value.int + f.slice(0, 2).padEnd(2, '0')) + (f.length === 3 && f[2] === '5' ? 1n : 0n);
  if (twice > 2n * MAX_AMOUNT_CENTS) return { ok: false, code: 'AMOUNT_OUT_OF_RANGE' };
  return { ok: true, value: p.value.negative ? -twice : twice };
}

/** Prozent (höchstens drei Ganzzahlziffern, zwei Nachkommastellen, optional „%“) → Basispunkte. */
export function parseInputPercentBp(text: string, fmt: InputNumberFormat): InputParse<number> {
  const p = parseInputDecimal(text.trim().replace(/[\s  ]*%$/, ''), fmt, 2);
  if (!p.ok) return p;
  if (p.value.negative || p.value.int.length > 3) return { ok: false, code: 'AMOUNT_INVALID' };
  return { ok: true, value: Number(p.value.int) * 100 + Number(p.value.frac.padEnd(2, '0')) };
}

/** Prozentpunkte mit bis zu vier Nachkommastellen (Toleranz ε) → [Zähler in 1/1.000.000] als Ganzzahl. */
export function parseInputMicroPp(text: string, fmt: InputNumberFormat): InputParse<bigint> {
  const p = parseInputDecimal(text, fmt, 4);
  if (!p.ok) return p;
  if (p.value.negative || p.value.int.length > 3) return { ok: false, code: 'AMOUNT_INVALID' };
  return { ok: true, value: BigInt(p.value.int + p.value.frac.padEnd(4, '0')) };
}
