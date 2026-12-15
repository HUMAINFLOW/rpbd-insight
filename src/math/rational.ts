/**
 * Exakte rationale Arithmetik auf BigInt (Nachtrag N1.3 Nr. 3).
 *
 * - Zähler und Nenner sind BigInt mit beliebiger Genauigkeit: keine Überläufe, auch nicht in Zwischenschritten.
 * - Jede Operation normalisiert (gekürzt, Nenner > 0); alle Ergebnisse sind exakt.
 * - Gleitkomma entsteht ausschließlich in `toNumber` (nur für Anzeige/Diagrammgeometrie, nie für Vergleiche).
 */

export interface Rational {
  readonly n: bigint;
  readonly d: bigint;
}

const absBig = (x: bigint): bigint => (x < 0n ? -x : x);

export function gcd(a: bigint, b: bigint): bigint {
  let x = absBig(a);
  let y = absBig(b);
  while (y !== 0n) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x;
}

export function rat(n: bigint, d: bigint = 1n): Rational {
  if (d === 0n) throw new RangeError('rational: denominator 0');
  let nn = n;
  let dd = d;
  if (dd < 0n) {
    nn = -nn;
    dd = -dd;
  }
  const g = gcd(nn, dd);
  if (g > 1n) {
    nn /= g;
    dd /= g;
  }
  if (nn === 0n) dd = 1n;
  return Object.freeze({ n: nn, d: dd });
}

export const ZERO: Rational = rat(0n);
export const ONE: Rational = rat(1n);

export const fromInt = (x: bigint | number): Rational => {
  if (typeof x === 'number' && !Number.isSafeInteger(x)) throw new RangeError('rational: not a safe integer');
  return rat(BigInt(x));
};

export const add = (a: Rational, b: Rational): Rational => rat(a.n * b.d + b.n * a.d, a.d * b.d);
export const sub = (a: Rational, b: Rational): Rational => rat(a.n * b.d - b.n * a.d, a.d * b.d);
export const mul = (a: Rational, b: Rational): Rational => rat(a.n * b.n, a.d * b.d);
export const neg = (a: Rational): Rational => rat(-a.n, a.d);
export const abs = (a: Rational): Rational => (a.n < 0n ? neg(a) : a);
export function div(a: Rational, b: Rational): Rational {
  if (b.n === 0n) throw new RangeError('rational: division by zero');
  return rat(a.n * b.d, a.d * b.n);
}

/** -1, 0, 1 – exakt per Kreuzmultiplikation. */
export function cmp(a: Rational, b: Rational): -1 | 0 | 1 {
  const l = a.n * b.d;
  const r = b.n * a.d;
  return l < r ? -1 : l > r ? 1 : 0;
}
export const eq = (a: Rational, b: Rational): boolean => a.n === b.n && a.d === b.d;
export const sign = (a: Rational): -1 | 0 | 1 => (a.n < 0n ? -1 : a.n > 0n ? 1 : 0);
export const isZero = (a: Rational): boolean => a.n === 0n;

/** Abrunden auf ganze Zahl (Richtung −∞). */
export function floor(a: Rational): bigint {
  const q = a.n / a.d; // BigInt-Division schneidet Richtung 0 ab
  return a.n < 0n && q * a.d !== a.n ? q - 1n : q;
}
/** Aufrunden auf ganze Zahl (Richtung +∞). */
export function ceil(a: Rational): bigint {
  const q = a.n / a.d;
  return a.n > 0n && q * a.d !== a.n ? q + 1n : q;
}

/** Kaufmännisch runden (half away from zero) auf eine ganze Zahl. */
export function roundHalfAwayFromZero(a: Rational): bigint {
  const s = a.n < 0n ? -1n : 1n;
  const m = absBig(a.n);
  // floor(|x| + 1/2) = floor((2m + d) / (2d))
  return s * ((2n * m + a.d) / (2n * a.d));
}

/** Rundet auf ein Vielfaches von `step` (> 0), kaufmännisch. */
export function roundToStep(a: Rational, step: Rational): Rational {
  if (sign(step) <= 0) throw new RangeError('rational: step must be > 0');
  return mul(rat(roundHalfAwayFromZero(div(a, step))), step);
}

const DEC_RE = /^([+-])?(\d+)(?:\.(\d+))?$/;

/** Exakter Parser für einfache Dezimalzahlen mit Punkt ("0.01", "-12.5"). Kein Exponent, keine Gruppierung. */
export function parseDecimal(s: string): Rational {
  const m = DEC_RE.exec(s);
  if (!m) throw new SyntaxError(`rational: not a plain decimal: ${s}`);
  const frac = m[3] ?? '';
  const n = BigInt((m[2] ?? '0') + frac) * (m[1] === '-' ? -1n : 1n);
  return rat(n, 10n ** BigInt(frac.length));
}

/** Exakte Dezimaldarstellung mit `decimals` Nachkommastellen, kaufmännisch gerundet. */
export function toFixed(a: Rational, decimals: number): string {
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 100) throw new RangeError('rational: decimals');
  const scale = 10n ** BigInt(decimals);
  const k = roundHalfAwayFromZero(mul(a, rat(scale)));
  const negative = k < 0n;
  const digits = absBig(k).toString().padStart(decimals + 1, '0');
  const int = digits.slice(0, digits.length - decimals);
  const frac = decimals > 0 ? '.' + digits.slice(digits.length - decimals) : '';
  return (negative ? '-' : '') + int + frac;
}

/** Bruchdarstellung "n/d" (für Golden-Master-Vergleiche und Serialisierung). */
export const toFractionString = (a: Rational): string => `${a.n}/${a.d}`;

export function parseFractionString(s: string): Rational {
  const m = /^(-?\d+)\/(\d+)$/.exec(s);
  if (!m) throw new SyntaxError(`rational: not a fraction: ${s}`);
  return rat(BigInt(m[1]!), BigInt(m[2]!));
}

/**
 * Nur für Anzeige und Diagrammgeometrie. Liefert die nächstgelegene IEEE-754-Zahl.
 * Bei großen Zählern/Nennern wird zuerst exakt auf 21 signifikante Stellen skaliert
 * (genauer als die 17 Stellen einer Double), dann einmal in Number umgewandelt.
 */
export function toNumber(a: Rational): number {
  const LIMIT = 9007199254740991n; // 2^53 - 1
  if (absBig(a.n) <= LIMIT && a.d <= LIMIT) return Number(a.n) / Number(a.d);
  if (a.n === 0n) return 0;
  const e = absBig(a.n).toString().length - a.d.toString().length; // grobe Größenordnung
  const k = 21 - e; // Skalierung auf ~21 signifikante Stellen
  const scaled = k >= 0 ? mul(a, rat(10n ** BigInt(k))) : div(a, rat(10n ** BigInt(-k)));
  return Number(`${roundHalfAwayFromZero(scaled)}e${-k}`);
}
