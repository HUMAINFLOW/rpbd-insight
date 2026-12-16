/** Die erzeugte Dokumentation (Regeln, Glossar) entspricht dem Stand der Quellen (AP03.1). */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { glossaryMd, insightRulesMd, RULE_DOC } from '../../tools/gen-docs';
import { RULES } from '../../src/insight/rules';

describe('Dokumentation', () => {
  it('jede Regel hat Bedingung und Begründung', () => {
    for (const r of RULES) {
      expect(RULE_DOC[r.id]?.condition, r.id).toBeTruthy();
      expect(RULE_DOC[r.id]?.rationale, r.id).toBeTruthy();
    }
    expect(Object.keys(RULE_DOC).sort()).toEqual(RULES.map((r) => r.id).sort());
  });
  it('docs/INSIGHT_RULES.md und docs/GLOSSARY.md sind aktuell (tsx tools/gen-docs.ts)', () => {
    expect(readFileSync('docs/INSIGHT_RULES.md', 'utf8')).toBe(insightRulesMd());
    expect(readFileSync('docs/GLOSSARY.md', 'utf8')).toBe(glossaryMd());
  });
});
