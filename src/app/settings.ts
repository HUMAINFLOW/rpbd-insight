/**
 * Analyseeinstellungen der Oberfläche → exakte Engine-Optionen.
 * ε wird als Dezimaltext in Prozentpunkten eingegeben und exakt in einen Bruch umgewandelt (keine Gleitkommazahl).
 */
import type { AnalysisOptions, Basis } from '../domain/types';
import { DEFAULT_OPTIONS } from '../engine/analyze';
import { cmp, div, parseDecimal, rat, toFractionString, parseFractionString, type Rational } from '../math/rational';
import { parseInputMicroPp, type InputNumberFormat } from './numberInput';

export interface AnalysisSettings {
  readonly basis: Basis;
  /** Stabilitätstoleranz als exakter Bruch (1/100 = ±1 Pp). */
  readonly epsilon: Rational;
  readonly totalPolicy: AnalysisOptions['totalPolicy'];
}

export const DEFAULT_SETTINGS: AnalysisSettings = Object.freeze({
  basis: 'TOTAL',
  epsilon: DEFAULT_OPTIONS.epsilon,
  totalPolicy: 'block'
});

export const toOptions = (s: AnalysisSettings): AnalysisOptions => ({ ...DEFAULT_OPTIONS, basis: s.basis, epsilon: s.epsilon, totalPolicy: s.totalPolicy });

/** Höchste zulässige Toleranz: 100 Pp. */
const MAX_EPSILON = rat(1n);

/**
 * Toleranz in Prozentpunkten aus Text ("1", "0,5", "0.25") → Bruch.
 * Akzeptiert Komma oder Punkt als Dezimalzeichen, höchstens 4 Nachkommastellen, 0 ≤ ε ≤ 100 Pp.
 */
export function parseEpsilonPp(text: string, fmt?: InputNumberFormat): Rational | null {
  if (fmt) {
    // Zahlenformat der Oberfläche (F-11): streng, ohne Raten des Dezimalzeichens
    const r = parseInputMicroPp(text, fmt);
    if (!r.ok) return null;
    const e = rat(r.value, 1_000_000n);
    return cmp(e, MAX_EPSILON) > 0 ? null : e;
  }
  const t = text.trim().replace(',', '.');
  if (!/^\d{1,3}(\.\d{1,4})?$/.test(t)) return null;
  const e = div(parseDecimal(t), rat(100n));
  return cmp(e, MAX_EPSILON) > 0 ? null : e;
}

export const epsilonToString = (e: Rational): string => toFractionString(e);
export function epsilonFromString(s: string): Rational | null {
  try {
    const e = parseFractionString(s);
    return e.n < 0n || cmp(e, MAX_EPSILON) > 0 ? null : e;
  } catch {
    return null;
  }
}
