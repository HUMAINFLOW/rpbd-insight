/** Synthetische Fälle des Privacy-Filters (tests/fixtures/privacy_cases.json): TypeScript-Ergebnis = Erwartung von Hand. */
import { describe, expect, it } from 'vitest';
import { createRelease } from '../../src/privacy/filter';
import { emptyLedger } from '../../src/privacy/ledger';
import { loadPrivacyCases } from '../../tools/privacy-cases';

describe('Privacy-Filter PRIV-FILTER-2 – synthetische Fälle', () => {
  for (const c of loadPrivacyCases()) {
    it(`${c.id}: ${c.title}`, () => {
      const r = createRelease(c.input, c.config, emptyLedger());
      if (!r.ok) throw new Error(r.refused);
      const got: Record<string, unknown> = {};
      r.result.groups.forEach((g, i) => {
        got[c.input.groupOrder[i]!] = {
          levels: Object.fromEntries(g.levels.map((l) => [String(l.year), l.value.s === 'released' ? l.value.v : 'W'])),
          deltas: Object.fromEntries(g.deltas.map((d) => [`${d.from}-${d.to}`, d.value.s === 'released' ? [d.value.v, d.status] : 'W']))
        };
      });
      expect(got).toEqual(c.expected);
    });
  }
});
