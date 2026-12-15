/**
 * Eigenschaftsbasierte Tests (Spez. §10.2 Schluss) mit fast-check, fester Seed für Reproduzierbarkeit.
 */
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { analyze, classify, DEFAULT_OPTIONS } from '../../src/engine/analyze';
import { checkAggregate, feasibleMeanRange } from '../../src/engine/aggregate';
import { median, quantileType7, sortCents } from '../../src/engine/stats';
import * as R from '../../src/math/rational';
import { importFile } from '../../src/import/pipeline';
import { parseAmountText } from '../../src/import/values';
import { enc, obs, project, xlsxLong } from '../helpers/build';

const SEED = 20261215;
const params = { seed: SEED, numRuns: 300 };
const cents = fc.bigInt({ min: 1n, max: 10n ** 12n }); // bis 10 Mrd. €
const sample = fc.array(cents, { minLength: 2, maxLength: 40 });
const rpbdOf = (vals: bigint[]) => {
  const p = project(vals.map((v, i) => ({ ...obs('G', `p${i}`, 2026, 1), baseCents: v })));
  return analyze(p, { ...DEFAULT_OPTIONS, basis: 'BASE' }).groups[0]!.years[0]!;
};

describe('RPBD-Invarianten', () => {
  it('invariant gegen Umordnung', () => {
    fc.assert(
      fc.property(sample, fc.integer(), (vals, s) => {
        const shuffled = [...vals].sort((a, b) => ((Number(a % 97n) * s) % 7) - ((Number(b % 97n) * s) % 7));
        expect(R.eq(rpbdOf(vals).rpbd!, rpbdOf(shuffled).rpbd!)).toBe(true);
      }),
      params
    );
  });
  it('invariant gegen Multiplikation aller Beträge mit derselben positiven Konstante (exakt)', () => {
    // Werte ≤ 10^8 Cent und k ≤ 10^6 halten das Produkt innerhalb der Betragsobergrenze von 10^14 Cent
    const small = fc.array(fc.bigInt({ min: 1n, max: 10n ** 8n }), { minLength: 2, maxLength: 40 });
    fc.assert(
      fc.property(small, fc.bigInt({ min: 1n, max: 10n ** 6n }), (vals, k) => {
        expect(R.eq(rpbdOf(vals).rpbd!, rpbdOf(vals.map((v) => v * k)).rpbd!)).toBe(true);
      }),
      params
    );
  });
  it('nicht negativ; genau dann 0, wenn alle Werte gleich sind', () => {
    fc.assert(
      fc.property(sample, (vals) => {
        const r = rpbdOf(vals).rpbd!;
        expect(R.sign(r) >= 0).toBe(true);
        expect(R.isZero(r)).toBe(vals.every((v) => v === vals[0]));
      }),
      params
    );
  });
  it('Min ≤ Median ≤ Max; Typ-7-Quantil bei p=1/2 ist der Median; P10 ≤ P90; RPBD_Q ≤ RPBD', () => {
    fc.assert(
      fc.property(fc.array(cents, { minLength: 10, maxLength: 60 }), (vals) => {
        const s = sortCents(vals);
        const med = median(s);
        expect(R.cmp(R.rat(s[0]!), med) <= 0 && R.cmp(med, R.rat(s[s.length - 1]!)) <= 0).toBe(true);
        expect(R.eq(quantileType7(s, R.rat(1n, 2n)), med)).toBe(true);
        const y = rpbdOf(vals);
        expect(R.cmp(y.quantile.p10!, y.quantile.p90!) <= 0).toBe(true);
        expect(R.cmp(y.quantile.value!, y.rpbd!) <= 0).toBe(true);
      }),
      params
    );
  });
  it('Klassifikation ist symmetrisch um 0', () => {
    fc.assert(
      fc.property(fc.bigInt({ min: -(10n ** 6n), max: 10n ** 6n }), fc.bigInt({ min: 1n, max: 10n ** 6n }), fc.bigInt({ min: 0n, max: 10n ** 4n }), (n, d, e) => {
        const delta = R.rat(n, d);
        const eps = R.rat(e, 10n ** 5n);
        const a = classify(delta, eps);
        const b = classify(R.neg(delta), eps);
        expect(b).toBe(a === 'DIVERGENCE' ? 'CONVERGENCE' : a === 'CONVERGENCE' ? 'DIVERGENCE' : 'STABLE');
      }),
      params
    );
  });
});

describe('Rationale Arithmetik – Körpereigenschaften (N1.3 Nr. 3)', () => {
  const q = fc.tuple(fc.bigInt({ min: -(10n ** 30n), max: 10n ** 30n }), fc.bigInt({ min: 1n, max: 10n ** 30n })).map(([n, d]) => R.rat(n, d));
  it('(a+b)−b = a, (a·b)/b = a, Kommutativität', () => {
    fc.assert(
      fc.property(q, q, (a, b) => {
        expect(R.eq(R.sub(R.add(a, b), b), a)).toBe(true);
        expect(R.eq(R.add(a, b), R.add(b, a))).toBe(true);
        if (!R.isZero(b)) expect(R.eq(R.div(R.mul(a, b), b), a)).toBe(true);
      }),
      params
    );
  });
  it('toFixed ist die exakte Rundung auf das Raster 10^-k', () => {
    fc.assert(
      fc.property(q, fc.integer({ min: 0, max: 12 }), (a, k) => {
        const viaString = R.parseDecimal(R.toFixed(a, k));
        expect(R.eq(viaString, R.roundToStep(a, R.rat(1n, 10n ** BigInt(k))))).toBe(true);
      }),
      params
    );
  });
});

describe('Aggregatmodus – hergeleitete Grenzen stimmen mit Individualdaten überein', () => {
  it('der wahre Mittelwert liegt immer im zulässigen Bereich; Aggregat-RPBD = Individual-RPBD', () => {
    fc.assert(
      fc.property(fc.array(fc.bigInt({ min: 1n, max: 10n ** 9n }), { minLength: 2, maxLength: 30 }), (vals) => {
        const s = sortCents(vals);
        const med2 = s.length % 2 ? 2n * s[s.length >> 1]! : s[(s.length >> 1) - 1]! + s[s.length >> 1]!;
        const sum = s.reduce((a, b) => a + b, 0n);
        const mean = R.rat(sum, BigInt(s.length));
        const [lo, hi] = feasibleMeanRange(s.length, s[0]!, med2, s[s.length - 1]!);
        expect(R.cmp(lo, mean) <= 0 && R.cmp(mean, hi) <= 0).toBe(true);
        const c = checkAggregate({ groupKey: 'G', year: 2026, basis: 'BASE', n: s.length, minCents: s[0]!, maxCents: s[s.length - 1]!, median2Cents: med2, mean });
        expect(c.reasons).toEqual([]);
        const indiv = rpbdOf(vals).rpbd!;
        expect(R.eq(R.div(R.rat(s[s.length - 1]! - s[0]!), R.rat(med2, 2n)), indiv)).toBe(true);
      }),
      params
    );
  });
});

describe('Import – Rundreise und Robustheit', () => {
  const fmt = (c: bigint, locale: 'de' | 'en'): string => {
    const neg = c < 0n;
    const a = neg ? -c : c;
    const int = (a / 100n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, locale === 'de' ? '.' : ',');
    return `${neg ? '-' : ''}${int}${locale === 'de' ? ',' : '.'}${(a % 100n).toString().padStart(2, '0')}`;
  };
  it('Betrag → lokalisierter Text → Betrag ist verlustfrei (de und en)', () => {
    fc.assert(
      fc.property(fc.bigInt({ min: -(10n ** 14n), max: 10n ** 14n }), fc.constantFrom<'de' | 'en'>('de', 'en'), (c, l) => {
        expect(parseAmountText(fmt(c, l), l)).toEqual({ ok: true, value: c });
      }),
      params
    );
  });
  it('CSV-Rundreise mit Anführungszeichen, Trennzeichen und Zeilenumbrüchen in Gruppennamen', () => {
    const label = fc.string({ minLength: 1, maxLength: 12, unit: fc.constantFrom('a', 'B', ' ', ';', ',', '"', '\n', 'ä', 'ß') }).filter((s) => s.trim() !== '' && s.trim() === s && !/\s{2}|\n/.test(s));
    fc.assert(
      fc.property(fc.array(fc.tuple(label, fc.bigInt({ min: 100000n, max: 10n ** 9n })), { minLength: 1, maxLength: 20 }), (rows) => {
        const q = (s: string) => `"${s.replace(/"/g, '""')}"`;
        const text = 'Gruppe;Mitarbeiter-ID;Jahr;Grundgehalt p.a.;Zulagen p.a.\n' + rows.map(([g, c], i) => `${q(g)};P${i};2026;${q(fmt(c, 'de'))};0`).join('\r\n') + '\n';
        const p = importFile(enc(text), { fileName: 'x.csv', locale: 'de', idMode: 'perGroup' });
        expect(p.issues.filter((i) => i.severity === 'error')).toEqual([]);
        const got = p.observations.map((o) => `${o.groupKey}|${o.employeeId}|${o.baseCents}`).sort();
        const exp = rows.map(([g, c], i) => `${g}|P${i}|${c}`).sort();
        expect(got).toEqual(exp);
      }),
      { seed: SEED, numRuns: 200 }
    );
  });
  it('beliebige Bytes: kein Absturz, immer strukturierter Fehler', () => {
    fc.assert(
      fc.property(fc.uint8Array({ minLength: 0, maxLength: 2000 }), fc.constantFrom('x.xlsx', 'x.csv'), (bytes, name) => {
        const p = importFile(bytes, { fileName: name, locale: 'de', idMode: 'perGroup' });
        if (!p.ok) expect(p.issues.some((i) => i.severity === 'error')).toBe(true);
      }),
      { seed: SEED, numRuns: 500 }
    );
  });
  it('zufällig beschädigte gültige XLSX: kein Absturz, nie ein Ergebnis aus beschädigten Daten ohne Prüfung', () => {
    const valid = xlsxLong([['A', 'P1', 2026, 50000, 0], ['A', 'P2', 2026, 60000, 0]] as never[][]);
    fc.assert(
      fc.property(fc.array(fc.tuple(fc.nat({ max: valid.length - 1 }), fc.integer({ min: 0, max: 255 })), { minLength: 1, maxLength: 4 }), (muts) => {
        const b = valid.slice();
        for (const [i, v] of muts) b[i] = v;
        const p = importFile(b, { fileName: 'x.xlsx', locale: 'de', idMode: 'perGroup' });
        expect(typeof p.ok).toBe('boolean');
        if (p.ok) expect(p.observations.length).toBeGreaterThan(0);
      }),
      { seed: SEED, numRuns: 500 }
    );
  });
});
