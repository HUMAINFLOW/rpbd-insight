/**
 * F-09 (Abnahme AP02.1, §2): Hover-Index der Diagramme nach Änderung des Zeitraums.
 * Vorher: Index 4 (2026) blieb nach Verkürzung auf ein Jahr aktiv → s.points[4] undefined → TypeError.
 * Nachher: Der Index ist an die Datenlage gebunden und verfällt bei jeder Änderung von Achse oder Reihen.
 */
import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { applyHover, hoverKey, resolveHover, type HoverState } from '../../src/ui/charts/hover';

const YEARS = [2022, 2023, 2024, 2025, 2026];

describe('F-09 – Hover-Index an die Datenlage gebunden', () => {
  it('Szenario der Abnahme: Tooltip auf 2026, Zeitraum auf 2026–2026 → kein Index', () => {
    const before = hoverKey(YEARS, ['DEMO-SVC']);
    const s = applyHover(null, 4, before, YEARS.length);
    expect(resolveHover(s, before, YEARS.length)).toBe(4);
    const after = hoverKey([2026], ['DEMO-SVC']);
    expect(resolveHover(s, after, 1)).toBeNull();
  });

  it('gleiche Länge, andere Jahre (2022–2024 → 2024–2026): kein Index für ein anderes Jahr', () => {
    const s = applyHover(null, 1, hoverKey([2022, 2023, 2024], ['A']), 3);
    expect(resolveHover(s, hoverKey([2024, 2025, 2026], ['A']), 3)).toBeNull();
  });

  it('Reihen geändert (Gruppe abgewählt): Index verfällt', () => {
    const s = applyHover(null, 2, hoverKey(YEARS, ['A', 'B']), 5);
    expect(resolveHover(s, hoverKey(YEARS, ['A']), 5)).toBeNull();
  });

  it('Tastatur: Pfeil nach Datenwechsel beginnt am Rand der neuen Achse', () => {
    const k1 = hoverKey(YEARS, ['A']);
    const s = applyHover(null, 4, k1, 5);
    const k2 = hoverKey([2025, 2026], ['A']);
    const right = (h: number | null): number => (h ?? -1) + 1;
    expect(resolveHover(applyHover(s, right, k2, 2), k2, 2)).toBe(0);
  });

  it('Begrenzung: negative, zu große, nicht endliche Werte, leere Achse', () => {
    const k = hoverKey(YEARS, ['A']);
    expect(resolveHover(applyHover(null, -3, k, 5), k, 5)).toBe(0);
    expect(resolveHover(applyHover(null, 99, k, 5), k, 5)).toBe(4);
    expect(applyHover(null, Number.NaN, k, 5)).toBeNull();
    expect(applyHover(null, 0, hoverKey([], ['A']), 0)).toBeNull();
    expect(resolveHover({ key: k, index: 1.5 }, k, 5)).toBeNull();
  });

  it('Eigenschaft: nach beliebigen Folgen von Hover und Datenwechsel ist der Index immer gültig für die aktuelle Achse', () => {
    const step = fc.oneof(
      fc.record({ t: fc.constant('hover' as const), v: fc.integer({ min: -10, max: 20 }) }),
      fc.record({ t: fc.constant('leave' as const) }),
      fc.record({ t: fc.constant('data' as const), from: fc.integer({ min: 0, max: 4 }), len: fc.integer({ min: 0, max: 5 }), groups: fc.subarray(['A', 'B', 'C']) })
    );
    fc.assert(
      fc.property(fc.array(step, { maxLength: 40 }), (steps) => {
        let axis = YEARS;
        let groups = ['A', 'B'];
        let state: HoverState | null = null;
        let lastSetAxis: readonly number[] | null = null;
        for (const s of steps) {
          const key = hoverKey(axis, groups);
          if (s.t === 'hover') {
            state = applyHover(state, s.v, key, axis.length);
            lastSetAxis = axis;
          } else if (s.t === 'leave') state = applyHover(state, null, key, axis.length);
          else {
            axis = YEARS.slice(s.from, s.from + s.len);
            groups = s.groups;
          }
          const k = hoverKey(axis, groups);
          const idx = resolveHover(state, k, axis.length);
          if (idx !== null) {
            expect(idx).toBeGreaterThanOrEqual(0);
            expect(idx).toBeLessThan(axis.length);
            expect(state!.key).toBe(k);
            expect(axis[idx]).toBe(lastSetAxis![idx]);
          }
        }
      }),
      { numRuns: 300 }
    );
  });
});
