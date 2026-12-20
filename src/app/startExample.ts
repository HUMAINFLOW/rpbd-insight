/**
 * Startseite (AP05 §5): synthetisches Methodenbeispiel mit drei Personen, 2025 → 2026 je +10.000 €. Alle Werte werden mit
 * derselben Engine berechnet wie in der Analyse (Test: tests/app/startExample.test.ts gegen Handrechnung).
 * Ausdrücklich ein Methodenbeispiel – keine geschützte Freigabe einer realen Kleingruppe.
 */
import { computeYear, DEFAULT_OPTIONS } from '../engine/analyze';
import type { Observation } from '../domain/types';
import { sub, type Rational } from '../math/rational';

export interface StartExampleYear {
  readonly year: number;
  readonly minCents: bigint;
  readonly median: Rational;
  readonly maxCents: bigint;
  readonly rangeCents: bigint;
  readonly rpbd: Rational;
}

const EUROS: Readonly<Record<number, readonly number[]>> = { 2025: [40_000, 50_000, 60_000], 2026: [50_000, 60_000, 70_000] };

export function startExample(): { readonly years: readonly StartExampleYear[]; readonly delta: Rational } {
  const years = [2025, 2026].map((year): StartExampleYear => {
    const rows: Observation[] = EUROS[year]!.map((e, i) => ({ groupKey: 'X', employeeId: `P${i + 1}`, year, baseCents: BigInt(e) * 100n, allowanceCents: 0n }));
    const r = computeYear(year, rows, { ...DEFAULT_OPTIONS, basis: 'BASE' }, 'global').result;
    return { year, minCents: r.minCents!, median: r.median!, maxCents: r.maxCents!, rangeCents: r.rangeCents!, rpbd: r.rpbd! };
  });
  return { years, delta: sub(years[1]!.rpbd, years[0]!.rpbd) };
}
