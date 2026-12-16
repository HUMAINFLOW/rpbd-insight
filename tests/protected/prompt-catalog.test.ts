/** Prompt-Kataloge (Spez. §8.2: verbindlicher Kern DE, Englisch in der Übersetzungsdatei): Vollständigkeit und Platzhalter. */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import de from '../../src/i18n/prompt.de.json';
import en from '../../src/i18n/prompt.en.json';
import { LANG_CODES } from '../../src/i18n/languages';

const ph = (s: string): string[] => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!).sort();

describe('Prompt-Kataloge DE/EN', () => {
  it('gleiche Schlüssel, gleiche Platzhalter, keine leeren Texte; Sprachnamen für alle sieben Antwortsprachen', () => {
    expect(Object.keys(de).sort()).toEqual(Object.keys(en).sort());
    for (const k of Object.keys(de)) {
      expect((de as Record<string, string>)[k]!.trim(), k).not.toBe('');
      expect(ph((en as Record<string, string>)[k]!), k).toEqual(ph((de as Record<string, string>)[k]!));
    }
    for (const l of LANG_CODES) expect(de, l).toHaveProperty(`prompt.lang.${l}`);
  });
  it('jeder im Code verwendete Prompt-Schlüssel existiert, kein Schlüssel ist verwaist', () => {
    const dir = new URL('../../src/protected', import.meta.url).pathname;
    const files = (d: string): string[] => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? files(join(d, f)) : [join(d, f)]));
    const code = files(dir).map((f) => readFileSync(f, 'utf8')).join('\n');
    const used = new Set([...code.matchAll(/'(prompt\.[A-Za-z0-9_.]+)'/g)].map((m) => m[1]!));
    for (const l of LANG_CODES) used.add(`prompt.lang.${l}`);
    expect([...used].filter((k) => !(k in de))).toEqual([]);
    expect(Object.keys(de).filter((k) => !used.has(k))).toEqual([]);
  });
});
