/**
 * Exakte Lage- und Streuungsmaße auf ganzzahligen Cent-Werten (BigInt).
 * Keine Gleitkommazahlen; Ergebnisse als Rational.
 */
import { add, ceil, floor, fromInt, mul, rat, sub, type Rational } from '../math/rational';

export function sortCents(values: readonly bigint[]): bigint[] {
  return [...values].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
}

/** Median; bei gerader Anzahl arithmetisches Mittel der beiden mittleren Werte (Spez. §4.1). */
export function median(sorted: readonly bigint[]): Rational {
  const n = sorted.length;
  if (n === 0) throw new RangeError('median: empty');
  const m = n >> 1;
  return n % 2 === 1 ? rat(sorted[m]!) : rat(sorted[m - 1]! + sorted[m]!, 2n);
}

export function mean(values: readonly bigint[]): Rational {
  if (values.length === 0) throw new RangeError('mean: empty');
  let s = 0n;
  for (const v of values) s += v;
  return rat(s, BigInt(values.length));
}

/**
 * Quantil nach Hyndman/Fan Typ 7 (Spez. §4.4):
 * h = (n−1)·p (nullbasiert), Q = x[⌊h⌋] + (h−⌊h⌋)·(x[⌈h⌉] − x[⌊h⌋]). Exakt für rationales p.
 */
export function quantileType7(sorted: readonly bigint[], p: Rational): Rational {
  const n = sorted.length;
  if (n === 0) throw new RangeError('quantile: empty');
  if (p.n < 0n || p.n > p.d) throw new RangeError('quantile: p outside [0,1]');
  const h = mul(fromInt(n - 1), p);
  const lo = floor(h);
  const hi = ceil(h);
  const xlo = sorted[Number(lo)]!;
  const xhi = sorted[Number(hi)]!;
  const frac = sub(h, rat(lo));
  return add(rat(xlo), mul(frac, rat(xhi - xlo)));
}
