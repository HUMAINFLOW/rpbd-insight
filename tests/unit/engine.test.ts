/** Engine: Spez. §4.1–4.2, §4.4–4.5, Tests M01–M11, C02 und reason codes. */
import { describe, expect, it } from 'vitest';
import { analyze, classify, DEFAULT_OPTIONS, intervalDelta, payOf, validateOptions } from '../../src/engine/analyze';
import { ProjectValidationError } from '../../src/domain/validate';
import { eq, rat, toFractionString, ZERO } from '../../src/math/rational';
import type { AnalysisOptions, Basis, GroupResult } from '../../src/domain/types';
import { deepFreeze, obs, project } from '../helpers/build';

const o = (basis: Basis = 'TOTAL', extra: Partial<AnalysisOptions> = {}): AnalysisOptions => ({ ...DEFAULT_OPTIONS, basis, ...extra });
const one = (vals: number[], year = 2026) => project(vals.map((v, i) => obs('G', `P${i}`, year, v)));
const group = (r: ReturnType<typeof analyze>, key = 'G'): GroupResult => r.groups.find((g) => g.groupKey === key)!;
const frac = (x: { n: bigint; d: bigint } | null) => (x ? toFractionString(x) : null);

describe('Kernkennzahl (M01–M03)', () => {
  it('M01: [50.000, 70.000] → Median 60.000, RPBD = 1/3', () => {
    const y = group(analyze(one([50000, 70000]))).years[0]!;
    expect(frac(y.median)).toBe('6000000/1');
    expect(frac(y.rpbd)).toBe('1/3');
    expect(y.rangeCents).toBe(2000000n);
  });
  it('M02: identische Werte → RPBD exakt 0, nicht fehlend', () => {
    const y = group(analyze(one([50000, 50000, 50000]))).years[0]!;
    expect(y.rpbd).not.toBeNull();
    expect(eq(y.rpbd!, ZERO)).toBe(true);
  });
  it('M03: eine bzw. keine gültige Person → nicht berechenbar mit reason code, keine Null', () => {
    const y1 = group(analyze(one([50000]))).years[0]!;
    expect(y1.rpbd).toBeNull();
    expect(y1.reasons).toContain('INSUFFICIENT_N');
    const p = project([obs('G', 'A', 2026, 50000, null)]);
    const y0 = group(analyze(p, o('TOTAL', { totalPolicy: 'excludeRows' }))).years[0]!;
    expect(y0.n).toBe(0);
    expect(y0.rpbd).toBeNull();
    expect(y0.reasons).toEqual(expect.arrayContaining(['INSUFFICIENT_N', 'MISSING_COMPONENT']));
  });
  it('Mittelwert und Median bei gerader Anzahl exakt (halbe Cent möglich)', () => {
    const y = group(analyze(project([obs('G', 'a', 2026, '1.01' as unknown as number), obs('G', 'b', 2026, 2)].map((x, i) => ({ ...x, baseCents: [101n, 200n][i]! }))))).years[0]!;
    expect(frac(y.median)).toBe('301/2');
    expect(frac(y.mean)).toBe('301/2');
  });
});

describe('Zeitlogik (M04) und Intervall-Δ', () => {
  const gap = project([obs('G', '1', 2024, 50000), obs('G', '2', 2024, 70000), obs('G', '1', 2026, 50000), obs('G', '2', 2026, 80000)]);
  it('M04: fehlendes 2025 → kein Vorjahres-Δ für 2026 (YEAR_GAP)', () => {
    const d = group(analyze(gap)).deltas;
    expect(d).toHaveLength(1);
    expect(d[0]).toMatchObject({ fromYear: 2025, toYear: 2026, value: null, classification: null, reasons: ['YEAR_GAP'] });
  });
  it('M04: Intervall-Δ 2024–2026 bei ausdrücklicher Auswahl = 5/39, je Jahr 5/78', () => {
    const iv = intervalDelta(gap, 'G', 2024, 2026);
    expect(frac(iv.value)).toBe('5/39');
    expect(frac(iv.perYear)).toBe('5/78');
    expect(iv.missingYearsInside).toEqual([2025]);
    expect(iv.classification).toBe('DIVERGENCE');
  });
  it('Intervall ungültig bzw. Jahr fehlt', () => {
    expect(intervalDelta(gap, 'G', 2026, 2024).reasons).toEqual(['INTERVAL_INVALID']);
    expect(intervalDelta(gap, 'G', 2024, 2027).reasons).toEqual(['YEAR_GAP']);
  });
  it('Vorjahr nicht berechenbar → Δ mit PREVIOUS_NOT_COMPUTABLE', () => {
    const p = project([obs('G', '1', 2025, 50000), obs('G', '1', 2026, 50000), obs('G', '2', 2026, 60000)]);
    const d = group(analyze(p)).deltas[0]!;
    expect(d.value).toBeNull();
    expect(d.reasons).toContain('PREVIOUS_NOT_COMPUTABLE');
  });
});

describe('Entgeltbasis und fehlende Komponenten (M05, M06)', () => {
  const m5 = project([obs('X', '1', 2026, 55000, 5000), obs('X', '2', 2026, 60000, 0)]);
  it('M05: BASE = 2/23, TOTAL = 0', () => {
    expect(frac(group(analyze(m5, o('BASE')), 'X').years[0]!.rpbd)).toBe('2/23');
    expect(frac(group(analyze(m5, o('TOTAL')), 'X').years[0]!.rpbd)).toBe('0/1');
  });
  const m6 = project([obs('X', '1', 2026, 55000, null), obs('X', '2', 2026, 60000, 0), obs('X', '3', 2026, 65000, 0)]);
  it('M06: TOTAL standardmäßig blockiert, BASE zulässig (1/6)', () => {
    const t = group(analyze(m6, o('TOTAL')), 'X').years[0]!;
    expect(t.rpbd).toBeNull();
    expect(t.reasons).toEqual(['MISSING_COMPONENT']);
    expect(t.nExcluded).toBe(1);
    expect(frac(group(analyze(m6, o('BASE')), 'X').years[0]!.rpbd)).toBe('1/6');
  });
  it('M06: mit ausdrücklicher Option „Zeilen ausschließen“ berechenbar, aber kenntlich', () => {
    const t = group(analyze(m6, o('TOTAL', { totalPolicy: 'excludeRows' })), 'X').years[0]!;
    expect(frac(t.rpbd)).toBe('2/25');
    expect(t.n).toBe(2);
    expect(t.excluded).toEqual({ MISSING_COMPONENT: 1 });
    expect(t.reasons).toContain('MISSING_COMPONENT');
  });
  it('Gesamtvergütung wird nie ohne Grundgehalt gebildet: Projekt ohne gültiges Grundgehalt wird abgewiesen', () => {
    const bad = project([{ ...obs('X', '1', 2026, 1, 5000), baseCents: 0n }, obs('X', '2', 2026, 60000), obs('X', '3', 2026, 65000)]);
    expect(() => analyze(bad, o('TOTAL'))).toThrow(ProjectValidationError);
    // zusätzlich defensiv in der Rechenfunktion selbst
    expect(payOf({ ...obs('X', '1', 2026, 1, 5000), baseCents: 0n }, 'TOTAL')).toEqual({ reason: 'MISSING_BASE' });
  });
});

describe('Klassifikation (M09) – exakt, Grenze inklusiv stabil', () => {
  const eps = rat(1n, 100n);
  it('±0,01 stabil; ±0,01001 Divergenz/Konvergenz', () => {
    expect(classify(rat(1n, 100n), eps)).toBe('STABLE');
    expect(classify(rat(-1n, 100n), eps)).toBe('STABLE');
    expect(classify(rat(1001n, 100000n), eps)).toBe('DIVERGENCE');
    expect(classify(rat(-1001n, 100000n), eps)).toBe('CONVERGENCE');
  });
  it('Gleitkomma-Grenzfall 0,30 → 0,31 ist exakt Δ = 0,01 → stabil (Legacy: „divergiert“)', () => {
    const p = project([
      obs('F', '1', 2025, 85), obs('F', '2', 2025, 100), obs('F', '3', 2025, 115),
      obs('F', '1', 2026, 84.5), obs('F', '2', 2026, 100), obs('F', '3', 2026, 115.5)
    ]);
    const d = group(analyze(p), 'F').deltas[0]!;
    expect(frac(d.value)).toBe('1/100');
    expect(d.classification).toBe('STABLE');
    expect(0.31 - 0.3).toBeGreaterThan(0.01); // Gleitkomma wäre hier falsch
  });
  it('ε = 0 entspricht dem Paper-Modus (nur Vorzeichen)', () => {
    expect(classify(rat(1n, 10n ** 12n), ZERO)).toBe('DIVERGENCE');
    expect(classify(ZERO, ZERO)).toBe('STABLE');
  });
});

describe('M10, M11 – Interpretationsgrenzen', () => {
  it('M10: konstante absolute Spannweite, steigender Median → RPBD sinkt', () => {
    const p = project([50000, 60000, 70000].map((v, i) => obs('G', `${i}`, 2025, v)).concat([52000, 62000, 72000].map((v, i) => obs('G', `${i}`, 2026, v))));
    const g = group(analyze(p));
    expect(g.years.map((y) => y.rangeCents)).toEqual([2000000n, 2000000n]);
    expect(g.years.map((y) => frac(y.rpbd))).toEqual(['1/3', '10/31']);
    expect(g.deltas[0]!.classification).toBe('CONVERGENCE');
  });
  it('M11: identische Verteilung → RPBD unverändert (keine Aussage zu Fairness/GPG)', () => {
    const vals = [50, 50, 60, 60];
    const p = project(vals.map((v, i) => obs('G', `a${i}`, 2025, v * 1000)).concat(vals.map((v, i) => obs('G', `b${i}`, 2026, v * 1000))));
    const g = group(analyze(p));
    expect(eq(g.years[0]!.rpbd!, g.years[1]!.rpbd!)).toBe(true);
    expect(g.deltas[0]!.classification).toBe('STABLE');
    expect(g.deltas[0]!.composition).toEqual({ joined: 4, left: 4, stayed: 0 });
  });
});

describe('Quantilindikator (M07, M08) – experimentell, ersetzt RPBD nicht (N1.3 Nr. 6)', () => {
  const ten = [40, 45, 50, 55, 60, 65, 70, 75, 80, 85].map((v) => v * 1000);
  it('M07: Median 62.500, P10 44.500, P90 80.500, RPBD 0,72, RPBD_Q 0,576', () => {
    const y = group(analyze(one(ten))).years[0]!;
    expect(frac(y.median)).toBe('6250000/1');
    expect(frac(y.quantile.p10)).toBe('4450000/1');
    expect(frac(y.quantile.p90)).toBe('8050000/1');
    expect(frac(y.rpbd)).toBe('18/25');
    expect(frac(y.quantile.value)).toBe('72/125');
    expect(y.quantile.experimental).toBe(true);
    expect(y.quantile.methodVersion).toBe('RPBD-Q10-Q90-EXP-1');
  });
  it('M08: 9 Werte → RPBD_Q nicht verfügbar, RPBD unverändert verfügbar', () => {
    const y = group(analyze(one(ten.slice(0, 9)))).years[0]!;
    expect(y.quantile.value).toBeNull();
    expect(y.quantile.reasons).toEqual(['QUANTILE_N_TOO_SMALL']);
    expect(y.rpbd).not.toBeNull();
  });
  it('Gegenläufige Entwicklung von RPBD und RPBD_Q → Prüfhinweis, keine Ursache', () => {
    const y1 = [50, 55, 60, 65, 70, 75, 80, 85, 90, 95];
    const y2 = [40, 64, 65, 66, 67, 68, 69, 70, 71, 120];
    const p = project(y1.map((v, i) => obs('G', `${i}`, 2025, v * 1000)).concat(y2.map((v, i) => obs('G', `${i}`, 2026, v * 1000))));
    const d = group(analyze(p)).deltas[0]!;
    expect(d.classification).toBe('DIVERGENCE');
    expect(d.quantileValue && d.quantileValue.n < 0n).toBe(true);
    expect(d.reasons).toContain('EXTREME_TREND_DIVERGENCE');
  });
  it('quantileMinN darf nicht unter 10 gesetzt werden', () => {
    expect(() => validateOptions(o('TOTAL', { quantileMinN: 9 }))).toThrow(RangeError);
    expect(() => validateOptions(o('TOTAL', { quantileMinN: 20 }))).not.toThrow();
  });
});

describe('Zusammensetzung und Strukturbruch (C02)', () => {
  const p = project(
    [obs('G', 'a', 2025, 50000), obs('G', 'b', 2025, 60000), obs('G', 'c', 2025, 70000), obs('G', 'a', 2026, 51000), obs('G', 'b', 2026, 61000), obs('G', 'd', 2026, 90000)],
    { groups: [{ key: 'G', label: 'Gruppe G', definitionBreaks: [2026] }] }
  );
  it('Zu- und Abgänge werden gezählt (beobachtete Zuordnungsänderung, kein Ein-/Austritt)', () => {
    const d = group(analyze(p)).deltas[0]!;
    expect(d.composition).toEqual({ joined: 1, left: 1, stayed: 2 });
    expect(d.reasons).toContain('COMPOSITION_CHANGED');
  });
  it('C02: Strukturbruch wird sichtbar markiert, nicht still fortgeschrieben', () => {
    const r = analyze(p);
    expect(group(r).label).toBe('Gruppe G');
    const d = group(r).deltas[0]!;
    expect(d.definitionChanged).toBe(true);
    expect(d.reasons).toContain('GROUP_DEFINITION_CHANGED');
    expect(intervalDelta(p, 'G', 2025, 2026).definitionChanged).toBe(true);
  });
});

describe('Reinheit und Optionen', () => {
  it('verändert Eingaben nicht (tief eingefroren) und ist deterministisch', () => {
    const p = deepFreeze(project([obs('G', '1', 2025, 50000), obs('G', '2', 2025, 60000), obs('H', '1', 2025, 1000), obs('H', '2', 2025, 3000)]));
    const a = analyze(p);
    expect(analyze(p)).toEqual(a);
    expect(a.groups.map((g) => g.groupKey)).toEqual(['G', 'H']);
    expect(a.methodVersions.core).toBe('RPBD-ORIGINAL-1');
    expect(a.options.epsilon).toBe('1/100');
  });
  it('ungültige Optionen werden abgewiesen', () => {
    expect(() => validateOptions(o('TOTAL', { epsilon: rat(-1n, 100n) }))).toThrow(RangeError);
    expect(() => validateOptions({ ...DEFAULT_OPTIONS, basis: 'X' as Basis })).toThrow(RangeError);
    expect(() => validateOptions({ ...DEFAULT_OPTIONS, totalPolicy: 'x' as 'block' })).toThrow(RangeError);
  });
});
