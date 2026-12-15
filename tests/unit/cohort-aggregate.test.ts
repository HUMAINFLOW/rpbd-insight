/** Feste Kohorte (COHORT-1, Spez. §4.3) und Aggregatmodus (Spez. §3.4). */
import { describe, expect, it } from 'vitest';
import { DEFAULT_OPTIONS } from '../../src/engine/analyze';
import { fixedCohort } from '../../src/engine/cohort';
import { AggregateDuplicateError, analyzeAggregates, checkAggregate, feasibleMeanRange, type AggregateInput } from '../../src/engine/aggregate';
import { rat, toFractionString } from '../../src/math/rational';
import { obs, project } from '../helpers/build';

const frac = (x: { n: bigint; d: bigint } | null) => (x ? toFractionString(x) : null);

describe('Feste Kohorte', () => {
  const p = project([
    obs('G', 'a', 2024, 50000), obs('G', 'b', 2024, 60000), obs('G', 'c', 2024, 70000),
    obs('G', 'a', 2025, 51000), obs('G', 'b', 2025, 61000), obs('G', 'd', 2025, 95000),
    obs('G', 'a', 2026, 52000), obs('G', 'b', 2026, 62000), obs('G', 'd', 2026, 99000), obs('G', 'e', 2026, 40000)
  ]);
  it('Mitglieder = Personen mit gültigem Wert in jedem Jahr; n fest/dynamisch und Abdeckung', () => {
    const c = fixedCohort(p, 'G', 2024, 2026);
    expect(c.members).toBe(2);
    expect(c.years.map((y) => [y.nFixed, y.nDynamic, frac(y.coverage)])).toEqual([[2, 3, '2/3'], [2, 3, '2/3'], [2, 4, '1/2']]);
    expect(c.deltas).toHaveLength(2);
    expect(c.cumulative).not.toBeNull();
    expect(c.reasons).not.toContain('COHORT_LOW_COVERAGE'); // genau 1/2 ist nicht „unter der Hälfte“
  });
  it('fehlendes Jahr im Intervall blockiert die feste Kohorte', () => {
    const q = project([obs('G', 'a', 2024, 1000), obs('G', 'b', 2024, 2000), obs('G', 'a', 2026, 1000), obs('G', 'b', 2026, 2000)]);
    expect(fixedCohort(q, 'G', 2024, 2026).reasons).toEqual(['COHORT_NOT_COMPARABLE', 'YEAR_GAP']);
    expect(fixedCohort(q, 'G', 2026, 2024).reasons).toEqual(['INTERVAL_INVALID']);
  });
  it('geringe Überdeckung wird gekennzeichnet; < 2 Mitglieder nicht berechenbar', () => {
    const q = project([obs('G', 'a', 2025, 1000), obs('G', 'b', 2025, 2000), obs('G', 'c', 2025, 3000), obs('G', 'a', 2026, 1000), obs('G', 'x', 2026, 2000), obs('G', 'y', 2026, 3000)]);
    const c = fixedCohort(q, 'G', 2025, 2026);
    expect(c.members).toBe(1);
    expect(c.reasons).toEqual(expect.arrayContaining(['INSUFFICIENT_N', 'COHORT_LOW_COVERAGE']));
    expect(c.cumulative).toBeNull();
  });
  it('unbekannte Zulagen blockieren TOTAL standardmäßig; BASE möglich', () => {
    const q = project([obs('G', 'a', 2025, 1000, null), obs('G', 'b', 2025, 2000), obs('G', 'a', 2026, 1000), obs('G', 'b', 2026, 2000)]);
    expect(fixedCohort(q, 'G', 2025, 2026).reasons).toEqual(['MISSING_COMPONENT']);
    expect(fixedCohort(q, 'G', 2025, 2026, { ...DEFAULT_OPTIONS, basis: 'BASE' }).members).toBe(2);
  });
  it('Gruppenwechsel bei globalen IDs: Person zählt nur in der jeweils beobachteten Gruppe', () => {
    const q = project(
      [obs('A', 'p1', 2025, 1000), obs('A', 'p2', 2025, 2000), obs('A', 'p3', 2025, 3000), obs('B', 'p3', 2026, 3000), obs('A', 'p1', 2026, 1000), obs('A', 'p2', 2026, 2000)],
      { idMode: 'global' }
    );
    const c = fixedCohort(q, 'A', 2025, 2026);
    expect(c.memberKeys).toEqual(['p1', 'p2']);
  });
});

const agg = (x: Partial<AggregateInput>): AggregateInput => ({ groupKey: 'G', year: 2026, basis: 'TOTAL', n: 3, minCents: 5500000n, maxCents: 6200000n, median2Cents: 11700000n, ...x });

describe('Aggregatmodus – Konsistenz und RPBD', () => {
  it('gültig: n=3, RPBD = 14/117 (wie Gruppe B 2025)', () => {
    expect(checkAggregate(agg({})).ok).toBe(true);
    expect(frac(analyzeAggregates([agg({})])[0]!.years[0]!.rpbd)).toBe('14/117');
  });
  it('n=3: Mittelwert ist durch Min, Median, Max festgelegt (±½ Cent)', () => {
    expect(checkAggregate(agg({ mean: rat(5850000n) })).ok).toBe(true);
    expect(checkAggregate(agg({ mean: rat(5900000n) })).reasons).toEqual(['AGGREGATE_INCONSISTENT']);
  });
  it('n=2: Median muss das Mittel der Extremwerte sein', () => {
    expect(checkAggregate(agg({ n: 2, minCents: 5000000n, maxCents: 7000000n, median2Cents: 12000000n })).ok).toBe(true);
    expect(checkAggregate(agg({ n: 2, minCents: 5000000n, maxCents: 7000000n, median2Cents: 12200000n })).ok).toBe(false);
  });
  it('strukturelle Widersprüche', () => {
    expect(checkAggregate(agg({ n: 1 })).reasons).toEqual(['INSUFFICIENT_N']);
    expect(checkAggregate(agg({ n: 2.5 })).reasons).toEqual(['INSUFFICIENT_N']);
    expect(checkAggregate(agg({ minCents: 0n })).reasons).toEqual(['INVALID_VALUE']);
    expect(checkAggregate(agg({ median2Cents: 2n * 5400000n })).reasons).toEqual(['AGGREGATE_INCONSISTENT']); // Median < Min
    expect(checkAggregate(agg({ minCents: 7000000n })).reasons).toEqual(['AGGREGATE_INCONSISTENT']); // Min > Max
    expect(checkAggregate(agg({ median2Cents: 11700001n })).reasons).toEqual(['AGGREGATE_INCONSISTENT']); // halber Cent bei ungeradem n
  });
  it('n=5: zulässiger Mittelwertbereich [18, 22] € bei Min 10, Median 20, Max 30', () => {
    const r = feasibleMeanRange(5, 1000n, 4000n, 3000n);
    expect(r.map(frac)).toEqual(['1800/1', '2200/1']);
    const a = agg({ n: 5, minCents: 1000n, median2Cents: 4000n, maxCents: 3000n });
    expect(checkAggregate({ ...a, mean: rat(2200n) }).ok).toBe(true);
    expect(checkAggregate({ ...a, mean: rat(2201n) }).ok).toBe(false);
    expect(checkAggregate({ ...a, mean: rat(17995n, 10n) }).ok).toBe(true); // Toleranz ½ Cent inklusiv
  });
  it('Δ nur benachbarte Jahre, Zusammensetzung unbekannt (AGGREGATE_MODE_LIMITATION), Basen nicht mischen', () => {
    const res = analyzeAggregates([
      agg({ year: 2024 }),
      agg({ year: 2025, minCents: 5700000n, maxCents: 6200000n, median2Cents: 11800000n }),
      agg({ year: 2027 }),
      agg({ year: 2025, basis: 'BASE' })
    ]);
    const g = res[0]!;
    expect(g.years.map((y) => y.year)).toEqual([2024, 2025, 2027]);
    expect(g.deltas[0]!.reasons).toEqual(['AGGREGATE_MODE_LIMITATION']);
    expect(g.deltas[1]!.reasons).toEqual(['YEAR_GAP']);
    expect(g.unavailable).toEqual(['COHORT', 'COMPOSITION', 'QUANTILE', 'SIMULATION']);
  });
  it('doppelte Gruppe/Jahr/Basis ist ein Fehler, kein Überschreiben', () => {
    expect(() => analyzeAggregates([agg({}), agg({})])).toThrow(AggregateDuplicateError);
  });
});
