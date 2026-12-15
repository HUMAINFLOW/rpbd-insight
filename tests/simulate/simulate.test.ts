/**
 * RPBD SIMULATE (AP03): Spezifikationstests S01–S04 (Spez. v1 §10.2) und zusätzliche Tests nach Abnahme AP02.1 §7:
 * Regelkombinationen, unbekannte Zulagen, Rundungsgrenzen, hypothetische Neueinstellungen, Unveränderlichkeit der Baseline.
 */
import { createHash } from 'node:crypto';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { AnalysisOptions, Project } from '../../src/domain/types';
import { DEFAULT_OPTIONS } from '../../src/engine/analyze';
import { eq, mul, rat, roundHalfAwayFromZero, toFixed } from '../../src/math/rational';
import { baselineFingerprint } from '../../src/simulate/fingerprint';
import { sha256 } from '../../src/simulate/sha256';
import { HYPOTHETICAL_ID_PREFIX, scenarioObservations, simulate } from '../../src/simulate/simulate';
import type { ScenarioSpec } from '../../src/simulate/types';
import { applyRule, ScenarioValidationError, validateScenario } from '../../src/simulate/validate';
import { deepFreeze, obs, project } from '../helpers/build';

const BASE: AnalysisOptions = { ...DEFAULT_OPTIONS, basis: 'BASE' };
const TOTAL: AnalysisOptions = { ...DEFAULT_OPTIONS, basis: 'TOTAL' };
const pair = (): Project => project([obs('G', 'a', 2025, 50000), obs('G', 'b', 2025, 70000)]);
const spec = (rule: ScenarioSpec['groups'][number]['rule'], hires: ScenarioSpec['hires'] = [], year = 2025): ScenarioSpec => ({ baselineYear: year, groups: [{ groupKey: 'G', rule }], hires });
const cents = (eur: number): bigint => BigInt(eur) * 100n;

describe('Spezifikationstests S01–S04 (Spez. v1 §10.2)', () => {
  it('S01: [50.000, 70.000] + 10 % BASE (Zulagen 0) → [55.000, 77.000]; RPBD weiter 1/3; Modellsumme 120.000 → 132.000', () => {
    for (const opts of [BASE, TOTAL]) {
      const r = simulate(pair(), spec({ kind: 'percent', basisPoints: 1000 }), opts);
      const g = r.groups[0]!;
      expect(g.scenario.minCents).toBe(cents(55000));
      expect(g.scenario.maxCents).toBe(cents(77000));
      expect(eq(g.baseline.rpbd!, rat(1n, 3n))).toBe(true);
      expect(eq(g.scenario.rpbd!, rat(1n, 3n))).toBe(true);
      expect(eq(g.deltaRpbd!, rat(0n))).toBe(true);
      expect(g.direction).toBe('unchanged');
      expect(g.sum.baselineCents).toBe(cents(120000));
      expect(g.sum.scenarioCents).toBe(cents(132000));
      expect(g.sum.diffCents).toBe(cents(12000));
      expect(eq(g.sum.relative!, rat(1n, 10n))).toBe(true);
      expect(r.hypothetical).toBe(true);
      expect(r.methodVersion).toBe('RPBD-SIM-1');
    }
  });

  it('S02: [50.000, 70.000] + 5.000 je Person → Median 65.000; RPBD 20.000/65.000 ≈ 0,307692308; Modellsumme 130.000', () => {
    const g = simulate(pair(), spec({ kind: 'absolute', cents: cents(5000) }), BASE).groups[0]!;
    expect(eq(g.scenario.median!, rat(cents(65000)))).toBe(true);
    expect(eq(g.scenario.rpbd!, rat(4n, 13n))).toBe(true);
    expect(toFixed(g.scenario.rpbd!, 9)).toBe('0.307692308');
    expect(g.scenario.rangeCents).toBe(cents(20000));
    expect(g.sum.scenarioCents).toBe(cents(130000));
    expect(g.direction).toBe('lower');
    expect(eq(g.deltaRpbd!, rat(-1n, 39n))).toBe(true); // 4/13 − 1/3
    expect(eq(g.deltaMedian!, rat(cents(5000)))).toBe(true);
    expect(g.deltaRangeCents).toBe(0n);
    expect(g.deltaN).toBe(0);
  });

  it('S03: Baseline [50.000, 70.000] + fiktiver Zugang 90.000 → n = 3; Median 70.000; RPBD 40.000/70.000 ≈ 0,571428571; Modellsumme 210.000', () => {
    const g = simulate(pair(), spec({ kind: 'none' }, [{ id: 'H1', groupKey: 'G', baseCents: cents(90000), allowanceCents: 0n }]), BASE).groups[0]!;
    expect(g.scenario.n).toBe(3);
    expect(eq(g.scenario.median!, rat(cents(70000)))).toBe(true);
    expect(eq(g.scenario.rpbd!, rat(4n, 7n))).toBe(true);
    expect(toFixed(g.scenario.rpbd!, 9)).toBe('0.571428571');
    expect(g.sum.scenarioCents).toBe(cents(210000));
    expect(g.hires).toBe(1);
    expect(g.baseline.n).toBe(2);
    expect(g.deltaN).toBe(1);
    expect(eq(g.deltaMedian!, rat(cents(10000)))).toBe(true);
    expect(g.deltaRangeCents).toBe(cents(20000));
  });

  it('S04 (Engine-Ebene): Simulation verändert Projekt, Historie und Quelldaten nicht – auch tief eingefroren', () => {
    const p = deepFreeze(project([...pair().observations, obs('G', 'a', 2024, 48000), obs('H', 'x', 2025, 40000, null)], { groups: [{ key: 'G', label: 'Gruppe G' }] }));
    const before = JSON.stringify(p, (_k, v) => (typeof v === 'bigint' ? `${v}n` : v));
    const s = deepFreeze(spec({ kind: 'percent', basisPoints: 250 }, [{ id: 'H1', groupKey: 'G', baseCents: cents(61000), allowanceCents: null }]));
    simulate(p, s, TOTAL);
    simulate(p, s, BASE);
    expect(JSON.stringify(p, (_k, v) => (typeof v === 'bigint' ? `${v}n` : v))).toBe(before);
  });
});

describe('Regeln und Regelkombinationen', () => {
  const two = (): Project =>
    project([obs('A', '1', 2025, 40000), obs('A', '2', 2025, 60000), obs('B', '3', 2025, 50000), obs('B', '4', 2025, 52000), obs('C', '5', 2025, 30000), obs('C', '6', 2025, 33000)]);

  it('unterschiedliche Regeln für explizit gewählte Gruppen; nicht gewählte Gruppen bleiben außen vor', () => {
    const r = simulate(
      two(),
      { baselineYear: 2025, groups: [{ groupKey: 'A', rule: { kind: 'percent', basisPoints: 300 } }, { groupKey: 'B', rule: { kind: 'absolute', cents: cents(1000) } }], hires: [] },
      BASE
    );
    expect(r.groups.map((g) => g.groupKey)).toEqual(['A', 'B']);
    expect(r.groups[0]!.scenario.minCents).toBe(cents(41200));
    expect(r.groups[0]!.scenario.maxCents).toBe(cents(61800));
    expect(r.groups[1]!.scenario.minCents).toBe(cents(51000));
    expect(r.groups[1]!.scenario.maxCents).toBe(cents(53000));
    expect(r.total.baselineCents).toBe(cents(202000));
    expect(r.total.scenarioCents).toBe(cents(103000 + 104000));
  });

  it('Kombination: allgemeine Anpassung, danach Neueinstellung – die Neueinstellung wird nicht angepasst', () => {
    const r = simulate(pair(), spec({ kind: 'percent', basisPoints: 1000 }, [{ id: 'H1', groupKey: 'G', baseCents: cents(60000), allowanceCents: 0n }]), BASE);
    const rows = scenarioObservations(pair(), spec({ kind: 'percent', basisPoints: 1000 }, [{ id: 'H1', groupKey: 'G', baseCents: cents(60000), allowanceCents: 0n }]));
    expect(rows.find((o) => o.origin === 'hire')!.baseCents).toBe(cents(60000));
    expect(rows.filter((o) => o.origin === 'adjusted').map((o) => o.baseCents)).toEqual([cents(55000), cents(77000)]);
    expect(rows.every((o) => o.hypothetical === true)).toBe(true);
    expect(rows.find((o) => o.origin === 'hire')!.employeeId.startsWith(HYPOTHETICAL_ID_PREFIX)).toBe(true);
    const g = r.groups[0]!;
    expect(g.scenario.n).toBe(3);
    expect(eq(g.scenario.median!, rat(cents(60000)))).toBe(true);
    expect(g.adjustedRows).toBe(2);
  });

  it('höchstens eine allgemeine Anpassung je Gruppe; Neueinstellung nur in gewählten Gruppen; nur Erhöhungen', () => {
    const p = two();
    const codes = (s: ScenarioSpec): string[] => validateScenario(p, s).map((i) => i.code);
    expect(codes({ baselineYear: 2025, groups: [{ groupKey: 'A', rule: { kind: 'percent', basisPoints: 100 } }, { groupKey: 'A', rule: { kind: 'absolute', cents: 100n } }], hires: [] })).toContain('SCENARIO_GROUP_DUPLICATE');
    expect(codes({ baselineYear: 2025, groups: [{ groupKey: 'A', rule: { kind: 'none' } }], hires: [{ id: 'H1', groupKey: 'B', baseCents: 100n, allowanceCents: 0n }] })).toEqual(['SCENARIO_HIRE_GROUP_NOT_SELECTED']);
    for (const rule of [
      { kind: 'percent', basisPoints: 0 },
      { kind: 'percent', basisPoints: -100 },
      { kind: 'percent', basisPoints: 10001 },
      { kind: 'percent', basisPoints: 1.5 },
      { kind: 'absolute', cents: 0n },
      { kind: 'absolute', cents: -500n },
      { kind: 'absolute', cents: 100_000_001n },
      { kind: 'absolute', cents: 5 },
      { kind: 'raise' }
    ] as unknown as ScenarioSpec['groups'][number]['rule'][]) {
      expect(codes({ baselineYear: 2025, groups: [{ groupKey: 'A', rule }], hires: [] }), JSON.stringify(rule, (_k, v) => (typeof v === 'bigint' ? `${v}` : v))).toEqual(['SCENARIO_RULE_INVALID']);
    }
    expect(codes({ baselineYear: 2025, groups: [{ groupKey: 'A', rule: { kind: 'percent', basisPoints: 10000 } }], hires: [] })).toEqual([]);
    expect(codes({ baselineYear: 2025, groups: [{ groupKey: 'A', rule: { kind: 'absolute', cents: 100_000_000n } }], hires: [] })).toEqual([]);
    expect(codes({ baselineYear: 2019, groups: [{ groupKey: 'A', rule: { kind: 'none' } }], hires: [] })).toEqual(['SCENARIO_YEAR_INVALID']);
    expect(codes({ baselineYear: 2025, groups: [], hires: [] })).toEqual(['SCENARIO_GROUPS_EMPTY']);
    expect(codes({ baselineYear: 2025, groups: [{ groupKey: 'Z', rule: { kind: 'none' } }], hires: [] })).toEqual(['SCENARIO_GROUP_UNKNOWN']);
    expect(() => simulate(p, { baselineYear: 2025, groups: [], hires: [] })).toThrow(ScenarioValidationError);
  });

  it('Neueinstellungen: Kennung, Beträge, Grenzen', () => {
    const p = pair();
    const h = (x: Partial<ScenarioSpec['hires'][number]>): ScenarioSpec => spec({ kind: 'none' }, [{ id: 'H1', groupKey: 'G', baseCents: 100n, allowanceCents: 0n, ...x }]);
    expect(validateScenario(p, h({ baseCents: 0n })).map((i) => i.code)).toEqual(['SCENARIO_HIRE_INVALID']);
    expect(validateScenario(p, h({ allowanceCents: -1n })).map((i) => i.code)).toEqual(['SCENARIO_HIRE_INVALID']);
    expect(validateScenario(p, h({ id: 'X1' })).map((i) => i.code)).toEqual(['SCENARIO_HIRE_INVALID']);
    expect(validateScenario(p, h({ baseCents: 10n ** 14n + 1n })).map((i) => i.code)).toEqual(['SCENARIO_AMOUNT_OUT_OF_RANGE']);
    expect(validateScenario(p, h({ allowanceCents: null })).map((i) => i.code)).toEqual([]);
    const dup = spec({ kind: 'none' }, [
      { id: 'H1', groupKey: 'G', baseCents: 100n, allowanceCents: 0n },
      { id: 'H1', groupKey: 'G', baseCents: 200n, allowanceCents: 0n }
    ]);
    expect(validateScenario(p, dup).map((i) => i.code)).toEqual(['SCENARIO_HIRE_INVALID']);
    const many = spec({ kind: 'none' }, Array.from({ length: 201 }, (_, i) => ({ id: `H${i + 1}`, groupKey: 'G', baseCents: 100n, allowanceCents: 0n })));
    expect(validateScenario(p, many).map((i) => i.code)).toEqual(['SCENARIO_LIMIT_EXCEEDED']);
    expect(validateScenario(p, { ...many, hires: many.hires.slice(0, 200) })).toEqual([]);
  });

  it('nur Neueinstellungen in einer Gruppe ohne Baseline-Beobachtungen: Baseline nicht berechenbar, Szenario schon', () => {
    const p = project([obs('G', 'a', 2025, 50000), obs('G', 'b', 2025, 70000)], { groups: [{ key: 'G', label: 'G' }, { key: 'N', label: 'Neu' }] });
    const r = simulate(
      p,
      { baselineYear: 2025, groups: [{ groupKey: 'N', rule: { kind: 'none' } }], hires: [{ id: 'H1', groupKey: 'N', baseCents: cents(40000), allowanceCents: 0n }, { id: 'H2', groupKey: 'N', baseCents: cents(44000), allowanceCents: 0n }] },
      BASE
    );
    const g = r.groups[0]!;
    expect(g.baseline.n).toBe(0);
    expect(g.baseline.rpbd).toBeNull();
    expect(g.baseline.reasons).toContain('INSUFFICIENT_N');
    expect(g.scenario.n).toBe(2);
    expect(g.deltaRpbd).toBeNull();
    expect(g.sum.baselineCents).toBe(0n);
    expect(g.sum.relative).toBeNull();
  });
});

describe('Unbekannte Zulagen werden nie als 0 behandelt (BASE und TOTAL getrennt)', () => {
  const withUnknown = (): Project => project([obs('G', 'a', 2025, 50000, 2000), obs('G', 'b', 2025, 70000, null), obs('G', 'c', 2025, 60000, 1000)]);

  it('TOTAL + „blockieren“: Baseline und Szenario blockiert, Modellsumme nicht verfügbar; BASE rechnet', () => {
    const r = simulate(withUnknown(), spec({ kind: 'percent', basisPoints: 500 }), TOTAL);
    const g = r.groups[0]!;
    expect(g.baseline.rpbd).toBeNull();
    expect(g.scenario.rpbd).toBeNull();
    expect(g.baseline.reasons).toContain('MISSING_COMPONENT');
    expect(g.sum.baselineCents).toBeNull();
    expect(g.sum.scenarioCents).toBeNull();
    expect(r.total.baselineCents).toBeNull();
    expect(r.total.groupsMissing).toBe(1);
    const b = simulate(withUnknown(), spec({ kind: 'percent', basisPoints: 500 }), BASE).groups[0]!;
    expect(b.scenario.rpbd).not.toBeNull();
    expect(b.sum.baselineCents).toBe(cents(180000));
  });

  it('TOTAL + „Zeilen ausschließen“: unbekannte Zeile ausgeschlossen und gezählt – nicht als 0 einbezogen', () => {
    const r = simulate(withUnknown(), spec({ kind: 'none' }), { ...TOTAL, totalPolicy: 'excludeRows' });
    const g = r.groups[0]!;
    expect(g.baseline.n).toBe(2);
    expect(g.baseline.nExcluded).toBe(1);
    expect(g.baseline.excluded.MISSING_COMPONENT).toBe(1);
    expect(g.sum.baselineCents).toBe(cents(52000 + 61000));
    // Gegenprobe: als 0 behandelt wäre n = 3 und die Summe um 70.000 höher
    const asZero = simulate(project([obs('G', 'a', 2025, 50000, 2000), obs('G', 'b', 2025, 70000, 0), obs('G', 'c', 2025, 60000, 1000)]), spec({ kind: 'none' }), TOTAL).groups[0]!;
    expect(asZero.baseline.n).toBe(3);
    expect(asZero.sum.baselineCents).not.toBe(g.sum.baselineCents);
  });

  it('Anpassungen verändern nur das Grundgehalt; Zulagen bleiben, unbekannt bleibt unbekannt', () => {
    const rows = scenarioObservations(withUnknown(), spec({ kind: 'absolute', cents: cents(1000) }));
    expect(rows.map((o) => o.allowanceCents)).toEqual([cents(2000), null, cents(1000)]);
    expect(rows.map((o) => o.baseCents)).toEqual([cents(51000), cents(71000), cents(61000)]);
  });

  it('Neueinstellung mit unbekannten Zulagen: TOTAL-Szenario blockiert, BASE-Szenario berechenbar', () => {
    const s = spec({ kind: 'none' }, [{ id: 'H1', groupKey: 'G', baseCents: cents(65000), allowanceCents: null }]);
    const t = simulate(pair(), s, TOTAL).groups[0]!;
    expect(t.baseline.rpbd).not.toBeNull();
    expect(t.scenario.rpbd).toBeNull();
    expect(t.scenario.reasons).toContain('MISSING_COMPONENT');
    expect(t.sum.scenarioCents).toBeNull();
    expect(simulate(pair(), s, BASE).groups[0]!.scenario.n).toBe(3);
  });
});

describe('Rundung auf Cent (je Person, halb weg von null)', () => {
  it('Grenzfälle exakt bei ,5 Cent und knapp darunter/darüber', () => {
    const pct = (bp: number) => ({ kind: 'percent', basisPoints: bp }) as const;
    expect(applyRule(1n, pct(5000))).toBe(2n); // 1,5 → 2
    expect(applyRule(3n, pct(5000))).toBe(5n); // 4,5 → 5
    expect(applyRule(1n, pct(4999))).toBe(1n); // 1,4999 → 1
    expect(applyRule(333n, pct(1))).toBe(333n); // 333,0333 → 333 (unverändert)
    expect(applyRule(5000n, pct(1))).toBe(5001n); // 5000,5 → 5001
    expect(applyRule(4999n, pct(1))).toBe(4999n); // 4999,4999 → 4999
    expect(applyRule(199_999n, pct(25))).toBe(200_499n); // 200 498,9975 → 200 499
    expect(applyRule(10n ** 14n, pct(10000))).toBe(2n * 10n ** 14n);
    expect(applyRule(7n, { kind: 'absolute', cents: 3n })).toBe(10n);
  });

  it('Eigenschaft: Prozentregel = kaufmännisch gerundetes exaktes Produkt', () => {
    fc.assert(
      fc.property(fc.bigInt({ min: 1n, max: 10n ** 14n }), fc.integer({ min: 1, max: 10000 }), (base, bp) => {
        expect(applyRule(base, { kind: 'percent', basisPoints: bp })).toBe(roundHalfAwayFromZero(mul(rat(base), rat(BigInt(10000 + bp), 10000n))));
      }),
      { numRuns: 2000 }
    );
  });

  it('Rundung kann sehr kleine Beträge unverändert lassen – solche Zeilen zählen nicht als angepasst', () => {
    const p = project([obs('G', 'a', 2025, 3.33), obs('G', 'b', 2025, 70000)]);
    const g = simulate(p, spec({ kind: 'percent', basisPoints: 1 }), BASE).groups[0]!;
    expect(g.adjustedRows).toBe(1);
  });
});

describe('Determinismus und Unveränderlichkeit (Eigenschaften)', () => {
  const arbProject = fc
    .array(fc.record({ g: fc.constantFrom('A', 'B', 'C'), y: fc.constantFrom(2024, 2025), base: fc.integer({ min: 1, max: 20_000_000 }), al: fc.option(fc.integer({ min: 0, max: 500_000 }), { nil: null }) }), { minLength: 1, maxLength: 60 })
    .map((rows) => project(rows.map((r, i) => ({ groupKey: r.g, employeeId: `e${i}`, year: r.y, baseCents: BigInt(r.base), allowanceCents: r.al === null ? null : BigInt(r.al) }))));
  const arbRule = fc.oneof(
    fc.constant({ kind: 'none' } as const),
    fc.integer({ min: 1, max: 10000 }).map((bp) => ({ kind: 'percent', basisPoints: bp }) as const),
    fc.bigInt({ min: 1n, max: 100_000_000n }).map((c) => ({ kind: 'absolute', cents: c }) as const)
  );

  it('gleiche Eingaben → gleiche Ergebnisse; Projekt bleibt bytegleich; Gruppenreihenfolge ändert keine Gruppenwerte', () => {
    fc.assert(
      fc.property(arbProject, fc.subarray(['A', 'B', 'C'], { minLength: 1 }), fc.array(arbRule, { minLength: 3, maxLength: 3 }), fc.boolean(), fc.boolean(), (p, gs, rules, total, block) => {
        const year = p.observations[0]!.year;
        const s: ScenarioSpec = { baselineYear: year, groups: gs.map((g, i) => ({ groupKey: g, rule: rules[i]! })), hires: [{ id: 'H1', groupKey: gs[0]!, baseCents: 4_000_000n, allowanceCents: null }] };
        if (validateScenario(p, s).length > 0) return;
        const opts: AnalysisOptions = { ...DEFAULT_OPTIONS, basis: total ? 'TOTAL' : 'BASE', totalPolicy: block ? 'block' : 'excludeRows' };
        const ser = (x: unknown): string => JSON.stringify(x, (_k, v) => (typeof v === 'bigint' ? `${v}n` : v));
        const before = ser(deepFreeze(p));
        const r1 = simulate(p, s, opts);
        const r2 = simulate(p, s, opts);
        expect(ser(r1)).toBe(ser(r2));
        expect(ser(p)).toBe(before);
        const rev = simulate(p, { ...s, groups: [...s.groups].reverse() }, opts);
        for (const g of r1.groups) expect(ser(rev.groups.find((x) => x.groupKey === g.groupKey))).toBe(ser(g));
        // Baseline-Werte stimmen mit der Analyse-Engine für dasselbe Jahr überein (keine zweite Formel)
        for (const g of r1.groups) expect(g.baseline.n + g.baseline.nExcluded).toBe(p.observations.filter((o) => o.year === year && o.groupKey === g.groupKey).length);
      }),
      { numRuns: 200 }
    );
  });
});

describe('SHA-256 und Baseline-Prüfsumme', () => {
  it('SHA-256 = node:crypto für NIST-Vektoren und zufällige Unicode-Texte', () => {
    expect(sha256('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
    expect(sha256('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    expect(sha256('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq')).toBe('248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1');
    expect(sha256('a'.repeat(1_000_000))).toBe('cdc76e5c9914fb9281a1c7e284d73e67f1809a48a497200e046d39ccc7112cd0');
    fc.assert(
      fc.property(fc.string({ unit: 'grapheme', maxLength: 200 }), (s) => {
        expect(sha256(s)).toBe(createHash('sha256').update(s, 'utf8').digest('hex'));
      }),
      { numRuns: 300 }
    );
  });

  it('Prüfsumme ändert sich bei jeder relevanten Änderung der Baseline-Daten – und nur dann', () => {
    const p0 = project([obs('G', 'a', 2025, 50000, 0), obs('G', 'b', 2025, 70000, null), obs('G', 'a', 2024, 48000), obs('H', 'z', 2025, 30000)], { groups: [{ key: 'G', label: 'G' }] });
    const fp = (p: Project, gs = ['G']): string => baselineFingerprint(p, 2025, gs);
    const base = fp(p0);
    const mod = (i: number, patch: object): Project => ({ ...p0, observations: p0.observations.map((o, j) => (j === i ? { ...o, ...patch } : o)) });
    // relevant
    expect(fp(mod(0, { baseCents: 5_000_001n }))).not.toBe(base);
    expect(fp(mod(0, { allowanceCents: null }))).not.toBe(base); // 0 ≠ unbekannt
    expect(fp(mod(1, { allowanceCents: 0n }))).not.toBe(base);
    expect(fp(mod(0, { employeeId: 'a2' }))).not.toBe(base);
    expect(fp({ ...p0, observations: p0.observations.slice(1) })).not.toBe(base);
    expect(fp({ ...p0, observations: [...p0.observations, obs('G', 'c', 2025, 60000)] })).not.toBe(base);
    expect(fp({ ...p0, idMode: 'global' })).not.toBe(base);
    // nicht relevant
    expect(fp(mod(2, { baseCents: 1n }))).toBe(base); // anderes Jahr
    expect(fp(mod(3, { baseCents: 1n }))).toBe(base); // andere Gruppe
    expect(fp({ ...p0, groups: [{ key: 'G', label: 'Umbenannt' }] })).toBe(base);
    expect(fp({ ...p0, observations: [...p0.observations].reverse() })).toBe(base);
    // Gruppenmenge
    expect(fp(p0, ['G', 'H'])).toBe(fp(p0, ['H', 'G']));
    expect(fp(p0, ['G', 'H'])).not.toBe(base);
    expect(fp(mod(3, { baseCents: 1n }), ['G', 'H'])).not.toBe(fp(p0, ['G', 'H']));
    expect(base).toMatch(/^[0-9a-f]{64}$/);
  });
});
