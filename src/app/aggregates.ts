/**
 * Aggregatmodus (Spez. §3.4, Methodenversion RPBD-AGGREGATE-1): Erfassung von n, Min, Median, Max je Gruppe, Jahr und Basis.
 * Zentrale Strukturprüfung für Erfassung und Projektdatei. Die fachliche Konsistenz (z. B. Min ≤ Median ≤ Max)
 * prüft die Engine (checkAggregate) und zeigt sie als reason code am Ergebnis.
 */
import type { ImportCode, ImportIssue } from '../domain/codes';
import { PROJECT_LIMITS } from '../domain/limits';
import type { Basis } from '../domain/types';
import { isCleanText, isValidYear, MAX_AMOUNT_CENTS, MAX_GROUP_KEY_CHARS } from '../domain/validate';
import type { AggregateInput } from '../engine/aggregate';
import { parseAmountText, type NumberLocale } from '../import/values';
import { parseInputHalfCents, type InputNumberFormat } from './numberInput';

export interface AggregateRow {
  readonly groupKey: string;
  readonly year: number;
  readonly basis: Basis;
  readonly n: number;
  readonly minCents: bigint;
  /** 2 × Median in Cent: der Median kann auf einen halben Cent fallen. */
  readonly median2Cents: bigint;
  readonly maxCents: bigint;
}

export const MAX_AGGREGATE_ROWS = PROJECT_LIMITS.aggregateRows;
const amountOk = (c: unknown): c is bigint => typeof c === 'bigint' && c > 0n && c <= MAX_AMOUNT_CENTS;

/** Strukturprüfung aller Zeilen. Leere Liste = gültig. Meldungen ohne Beträge. */
export function validateAggregates(rows: readonly AggregateRow[]): (ImportIssue & { index: number })[] {
  const out: (ImportIssue & { index: number })[] = [];
  if (rows.length > MAX_AGGREGATE_ROWS) return [{ code: 'ROW_LIMIT_EXCEEDED', severity: 'error', index: -1, params: { limit: MAX_AGGREGATE_ROWS } }];
  const groups = new Set(rows.map((r) => r.groupKey));
  if (groups.size > PROJECT_LIMITS.aggregateGroups) return [{ code: 'GROUP_LIMIT_EXCEEDED', severity: 'error', index: -1, params: { limit: PROJECT_LIMITS.aggregateGroups } }];
  const seen = new Set<string>();
  rows.forEach((r, index) => {
    const ok =
      isCleanText(r.groupKey, MAX_GROUP_KEY_CHARS) &&
      r.groupKey.trim() !== '' &&
      isValidYear(r.year) &&
      (r.basis === 'BASE' || r.basis === 'TOTAL') &&
      Number.isSafeInteger(r.n) &&
      r.n >= 1 &&
      r.n <= PROJECT_LIMITS.aggregateN &&
      amountOk(r.minCents) &&
      amountOk(r.maxCents) &&
      typeof r.median2Cents === 'bigint' &&
      r.median2Cents > 0n &&
      r.median2Cents <= 2n * MAX_AMOUNT_CENTS;
    if (!ok) return void out.push({ code: 'AGGREGATE_ROW_INVALID', severity: 'error', index });
    const k = `${r.groupKey}\u0000${r.year}\u0000${r.basis}`;
    if (seen.has(k)) out.push({ code: 'AGGREGATE_DUPLICATE', severity: 'error', index });
    seen.add(k);
  });
  return out;
}

/**
 * Median-Eingabe in Euro → 2 × Median in Cent. Zulässig sind höchstens zwei Nachkommastellen oder genau drei mit
 * Endziffer 0 oder 5 (halber Cent, z. B. „50.000,005“). Ein Median kann bei gerader Anzahl auf einen halben Cent fallen.
 */
export function parseMedian2(text: string, locale: NumberLocale | InputNumberFormat): { readonly ok: true; readonly median2: bigint } | { readonly ok: false; readonly code: ImportCode } {
  if (typeof locale !== 'string') {
    // Zahlenformat der Oberfläche (F-11)
    const r = parseInputHalfCents(text, locale);
    if (!r.ok) return r.code === 'AMOUNT_INVALID' || r.code === 'AMOUNT_TOO_MANY_DECIMALS' || r.code === 'AMOUNT_OUT_OF_RANGE' ? { ok: false, code: r.code } : { ok: false, code: 'AMOUNT_INVALID' };
    return r.value < 0n ? { ok: false, code: 'AMOUNT_INVALID' } : { ok: true, median2: r.value };
  }
  const t = text.trim().replace(/^(€|EUR)\s*/i, '').replace(/\s*(€|EUR)$/i, '');
  const sep = locale === 'de' ? ',' : '\\.';
  const half = new RegExp(`^(.*${sep}\\d\\d)([05])$`).exec(t);
  if (half) {
    const r = parseAmountText(half[1]!, locale);
    if (!r.ok) return { ok: false, code: r.code };
    if (r.value < 0n) return { ok: false, code: 'AMOUNT_INVALID' };
    return { ok: true, median2: 2n * r.value + (half[2] === '5' ? 1n : 0n) };
  }
  const r = parseAmountText(t, locale);
  return r.ok ? { ok: true, median2: 2n * r.value } : { ok: false, code: r.code };
}

export const toAggregateInput = (r: AggregateRow): AggregateInput => ({
  groupKey: r.groupKey,
  year: r.year,
  basis: r.basis,
  n: r.n,
  minCents: r.minCents,
  maxCents: r.maxCents,
  median2Cents: r.median2Cents
});
