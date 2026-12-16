/** Synthetische Fälle (tests/fixtures/insight_cases.json): TypeScript-Ergebnis = von Hand hergeleitete Erwartung. */
import { describe, expect, it } from 'vitest';
import { interpret } from '../../src/insight/interpret';
import { loadInsightCases } from '../../tools/insight-cases';

describe('Interpretationsregeln RPBD-INSIGHT-RULES-2 – synthetische Fälle', () => {
  for (const c of loadInsightCases()) {
    it(`${c.id}: ${c.title}`, () => {
      const i = interpret({ view: 'analyst', comparisons: [c.comparison] });
      const g = i.groups[0]!;
      expect(g.statements.map((s) => s.rule)).toEqual(c.expected.statements);
      expect(i.general.map((s) => s.rule)).toEqual(c.expected.general);
      if (c.expected.interpretable === false) {
        expect(g.interpretable).toBe(false);
        expect(g.statements[0]!.params.reasons).toEqual({ t: 'codes', v: c.expected.reasons });
        if (c.expected.reasons?.includes('PRIVACY_SUPPRESSED')) expect(g.statements[0]!.evidence).toEqual([]);
      }
    });
  }
});
