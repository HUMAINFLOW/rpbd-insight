/** Exportiert die Ergebnisse des Privacy-Filters für die synthetischen Fälle (für tools/compare-privacy.py). */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { createRelease } from '../src/privacy/filter';
import { emptyLedger } from '../src/privacy/ledger';
import { PRIVACY_FILTER_VERSION } from '../src/privacy/types';
import { loadPrivacyCases } from './privacy-cases';

const out = process.argv[2] ?? 'out/privacy_results.json';
const cases = loadPrivacyCases().map((c) => {
  const r = createRelease(c.input, c.config, emptyLedger());
  if (!r.ok) return { id: c.id, refused: r.refused, groups: {} };
  const groups: Record<string, unknown> = {};
  r.result.groups.forEach((g, i) => {
    const key = c.input.groupOrder[i]!;
    groups[key] = {
      levels: Object.fromEntries(g.levels.map((l) => [String(l.year), l.value.s === 'released' ? l.value.v : 'W'])),
      deltas: Object.fromEntries(g.deltas.map((d) => [`${d.from}-${d.to}`, d.value.s === 'released' ? [d.value.v, d.status] : 'W']))
    };
  });
  return { id: c.id, groups };
});
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify({ version: PRIVACY_FILTER_VERSION, cases }, null, 1));
console.log(`geschrieben: ${out}`);
