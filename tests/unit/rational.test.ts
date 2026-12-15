/** Exakte Arithmetik (Nachtrag N1.3 Nr. 3): keine Überläufe, keine Präzisionsverluste in Zwischenschritten. */
import { describe, expect, it } from 'vitest';
import * as R from '../../src/math/rational';

const { rat } = R;

describe('Rational – Normalisierung und Grundrechenarten', () => {
  it('kürzt und normalisiert das Vorzeichen', () => {
    expect(rat(6n, -4n)).toEqual({ n: -3n, d: 2n });
    expect(rat(0n, -7n)).toEqual({ n: 0n, d: 1n });
    expect(() => rat(1n, 0n)).toThrow(RangeError);
    expect(() => R.div(R.ONE, R.ZERO)).toThrow(RangeError);
  });
  it('rechnet exakt: 1/10 + 2/10 = 3/10 (anders als Gleitkomma)', () => {
    expect(R.eq(R.add(rat(1n, 10n), rat(2n, 10n)), rat(3n, 10n))).toBe(true);
    expect(0.1 + 0.2 === 0.3).toBe(false);
  });
  it('vergleicht exakt per Kreuzmultiplikation', () => {
    expect(R.cmp(rat(1n, 3n), rat(333333333333333333n, 1000000000000000000n))).toBe(1);
    expect(R.cmp(rat(-1n, 2n), rat(-1n, 3n))).toBe(-1);
    expect(R.sign(rat(-5n, 3n))).toBe(-1);
  });
  it('floor/ceil auch für negative Werte', () => {
    expect(R.floor(rat(-7n, 2n))).toBe(-4n);
    expect(R.ceil(rat(-7n, 2n))).toBe(-3n);
    expect(R.floor(rat(7n, 2n))).toBe(3n);
    expect(R.ceil(rat(7n, 2n))).toBe(4n);
    expect(R.floor(rat(-6n, 2n))).toBe(-3n);
  });
});

describe('Rational – kein Überlauf, keine Präzisionsverluste (N1.3 Nr. 3)', () => {
  it('Zwischenergebnisse weit jenseits von 2^53 und 2^64 bleiben exakt', () => {
    const big = 10n ** 14n; // 10^12 € in Cent (Obergrenze)
    let acc = R.ZERO;
    for (let i = 0; i < 50_000; i++) acc = R.add(acc, rat(big)); // 5·10^18 Cent > 2^53
    expect(acc).toEqual(rat(5n * 10n ** 18n));
    const prod = R.mul(rat(big * big * big, 7n), rat(7n, big * big)); // Zwischenwert 10^42
    expect(prod).toEqual(rat(big));
  });
  it('Spannweite/Median mit Extremwerten bleibt exakt (keine Rundung im Bruch)', () => {
    const r = R.div(rat(10n ** 14n - 2n), rat(3n, 2n));
    expect(R.toFractionString(r)).toBe('199999999999996/3');
  });
  it('toNumber liefert die nächstgelegene Double auch für sehr große und sehr kleine Brüche', () => {
    expect(R.toNumber(rat(1n, 3n))).toBe(1 / 3);
    expect(R.toNumber(rat(10n ** 30n + 1n, 10n ** 30n))).toBe(1);
    expect(R.toNumber(rat(1n, 10n ** 25n))).toBe(1e-25);
    expect(R.toNumber(rat(2n * 10n ** 40n, 3n))).toBe(6.666666666666666e39); // = float(Fraction(2*10**40, 3)) in Python
  });
});

describe('Rational – Runden (kaufmännisch, half away from zero) und Dezimaldarstellung', () => {
  it('rundet .5 vom Nullpunkt weg', () => {
    expect(R.roundHalfAwayFromZero(rat(5n, 2n))).toBe(3n);
    expect(R.roundHalfAwayFromZero(rat(-5n, 2n))).toBe(-3n);
    expect(R.roundHalfAwayFromZero(rat(49n, 20n))).toBe(2n);
    expect(R.roundHalfAwayFromZero(rat(-49n, 20n))).toBe(-2n);
  });
  it('toFixed ist exakt (kein binäres Artefakt)', () => {
    expect(R.toFixed(rat(1n, 3n), 4)).toBe('0.3333');
    expect(R.toFixed(rat(2n, 3n), 0)).toBe('1');
    expect(R.toFixed(rat(-1n, 8n), 2)).toBe('-0.13');
    expect(R.toFixed(rat(1005n, 1000n), 2)).toBe('1.01'); // Gleitkomma liefert hier 1.00
    expect((1.005).toFixed(2)).toBe('1.00');
    expect(R.toFixed(rat(-1n, 1000n), 2)).toBe('0.00'); // keine negative Null
  });
  it('roundToStep rundet auf Vielfache (z. B. 1 Pp = 1/100)', () => {
    expect(R.roundToStep(rat(-349n, 10000n), rat(1n, 100n))).toEqual(rat(-3n, 100n));
    expect(R.roundToStep(rat(-364n, 10000n), rat(1n, 100n))).toEqual(rat(-4n, 100n));
    expect(() => R.roundToStep(R.ONE, R.ZERO)).toThrow(RangeError);
  });
  it('parseDecimal und Bruch-Strings sind verlustfrei', () => {
    expect(R.parseDecimal('0.01')).toEqual(rat(1n, 100n));
    expect(R.parseDecimal('-12.50')).toEqual(rat(-25n, 2n));
    expect(() => R.parseDecimal('1e-2')).toThrow(SyntaxError);
    expect(R.parseFractionString(R.toFractionString(rat(-8n, 119n)))).toEqual(rat(-8n, 119n));
  });
});
