/** Exportiert die Interpretation der synthetischen Fälle (Regel-IDs, Teile, Gate) für tools/compare-insight.py. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { interpret } from '../src/insight/interpret';
import { INSIGHT_RULES_VERSION } from '../src/insight/types';
import { loadInsightCases } from './insight-cases';

const out = process.argv[2] ?? 'out/insight_results.json';
const result = {
  version: INSIGHT_RULES_VERSION,
  cases: loadInsightCases().map((c) => {
    const i = interpret({ view: 'analyst', comparisons: [c.comparison] });
    const g = i.groups[0]!;
    return { id: c.id, interpretable: g.interpretable, statements: g.statements.map((s) => s.rule), parts: g.statements.map((s) => s.part), reasons: g.interpretable ? [] : (g.statements[0]!.params.reasons as unknown as { v: string[] }).v, general: i.general.map((s) => s.rule) };
  })
};
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(result, null, 1));
console.log(`geschrieben: ${out}`);
