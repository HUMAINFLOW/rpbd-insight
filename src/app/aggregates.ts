/**
 * Aggregatmodus (Spez. §3.4, Methodenversion RPBD-AGGREGATE-1): Erfassung von n, Min, Median, Max je Gruppe, Jahr und Basis.
 * Zentrale Strukturprüfung für Erfassung und Projektdatei. Die fachliche Konsistenz (z. B. Min ≤ Median ≤ Max)
 * prüft die Engine (checkAggregate) und zeigt sie als reason code am Ergebnis.
 */
import type { ImportIssue } from '../domain/codes';
import type { Basis } from '../domain/types';
import { isValidYear, MAX_AMOUNT_CENTS, MAX_GROUP_KEY_CHARS } from '../domain/validate';
import type { AggregateInput } from '../engine/aggregate';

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

export const MAX_AGGREGATE_ROWS = 5000;
const CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f]/;
const amountOk = (c: unknown): c is bigint => typeof c === 'bigint' && c > 0n && c <= MAX_AMOUNT_CENTS;

/** Strukturprüfung aller Zeilen. Leere Liste = gültig. Meldungen ohne Beträge. */
export function validateAggregates(rows: readonly AggregateRow[]): (ImportIssue & { index: number })[] {
  const out: (ImportIssue & { index: number })[] = [];
  if (rows.length > MAX_AGGREGATE_ROWS) return [{ code: 'ROW_LIMIT_EXCEEDED', severity: 'error', index: -1, params: { limit: MAX_AGGREGATE_ROWS } }];
  const seen = new Set<string>();
  rows.forEach((r, index) => {
    const ok =
      typeof r.groupKey === 'string' &&
      r.groupKey.trim() !== '' &&
      r.groupKey.length <= MAX_GROUP_KEY_CHARS &&
      !CONTROL.test(r.groupKey) &&
      isValidYear(r.year) &&
      (r.basis === 'BASE' || r.basis === 'TOTAL') &&
      Number.isSafeInteger(r.n) &&
      r.n >= 1 &&
      r.n <= 1_000_000 &&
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

export const toAggregateInput = (r: AggregateRow): AggregateInput => ({
  groupKey: r.groupKey,
  year: r.year,
  basis: r.basis,
  n: r.n,
  minCents: r.minCents,
  maxCents: r.maxCents,
  median2Cents: r.median2Cents
});
