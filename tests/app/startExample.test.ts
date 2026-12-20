/** AP05 §5: Das Rechenbeispiel der Startseite stimmt mit der Engine und der Handrechnung überein. */
import { describe, expect, it } from 'vitest';
import { startExample } from '../../src/app/startExample';
import { rat } from '../../src/math/rational';

describe('Startseite: synthetisches Methodenbeispiel', () => {
  it('40/50/60 Tsd. € → 50/60/70 Tsd. €: Spannweite 20.000 €, RPBD 40 % → 33⅓ %, Δ −6⅔ Pp', () => {
    const { years, delta } = startExample();
    expect(years.map((y) => [y.minCents, y.median, y.maxCents, y.rangeCents])).toEqual([
      [4_000_000n, rat(5_000_000n), 6_000_000n, 2_000_000n],
      [5_000_000n, rat(6_000_000n), 7_000_000n, 2_000_000n]
    ]);
    expect(years.map((y) => y.rpbd)).toEqual([rat(2n, 5n), rat(1n, 3n)]);
    expect(delta).toEqual(rat(-1n, 15n));
  });
});
