/** Die erzeugte Dokumentation (Regeln, geschützte Regeln, Glossar) entspricht dem Stand der Quellen (AP03.1, AP04). */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { glossaryMd, insightRulesMd, PROTECTED_DOC, protectedRulesMd, RULE_DOC } from '../../tools/gen-docs';
import { RULES } from '../../src/insight/rules';
import { PROTECTED_RULES, UNCONDITIONAL_NOTES } from '../../src/protected/insight';
import { LANG_CODES } from '../../src/i18n/languages';
import { DICTS } from '../../src/ui/translate';

describe('Dokumentation', () => {
  it('jede Regel hat Bedingung und Begründung', () => {
    for (const r of RULES) {
      expect(RULE_DOC[r.id]?.condition, r.id).toBeTruthy();
      expect(RULE_DOC[r.id]?.rationale, r.id).toBeTruthy();
    }
    expect(Object.keys(RULE_DOC).sort()).toEqual(RULES.map((r) => r.id).sort());
  });
  it('geschützte Interpretation: jede Regel dokumentiert, jeder Text in sieben Sprachen', () => {
    expect(Object.keys(PROTECTED_DOC).sort()).toEqual(PROTECTED_RULES.map((r) => r.id).sort());
    const keys = [...PROTECTED_RULES.flatMap((r) => r.keys), ...UNCONDITIONAL_NOTES, 'protected.note.scenarios'];
    for (const l of LANG_CODES) for (const k of keys) expect(DICTS[l].ui[k], `${l} ${k}`).toBeTruthy();
  });
  it('docs/INSIGHT_RULES.md, docs/PROTECTED_RULES.md und docs/GLOSSARY.md sind aktuell (tsx tools/gen-docs.ts)', () => {
    expect(readFileSync('docs/INSIGHT_RULES.md', 'utf8')).toBe(insightRulesMd());
    expect(readFileSync('docs/PROTECTED_RULES.md', 'utf8')).toBe(protectedRulesMd());
    expect(readFileSync('docs/GLOSSARY.md', 'utf8')).toBe(glossaryMd());
  });
});
