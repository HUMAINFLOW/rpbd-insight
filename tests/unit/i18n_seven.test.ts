/**
 * AP03.1 – vollständige Internationalisierung (Nachtrag N6): Kataloge aller sieben Sprachen werden automatisch geprüft
 *   1. Schlüsselgleichheit (UI und Codes) gegenüber Englisch, keine leeren Texte
 *   2. identische Platzhalter je Schlüssel
 *   3. keine unbeabsichtigte Sprachmischung (Funktionswörter fremder Sprachen; unübersetzt übernommene Texte;
 *      jede längere Zeichenkette enthält Funktionswörter der eigenen Sprache)
 *   4. Glossar: Kernbegriffe in jeder Sprache an festgelegten Stellen verwendet
 *   5. Einheiten: Prozentpunkte in jeder Sprache mit dem Kürzel des Formatprofils
 *   6. Demodaten: Gruppentexte in allen Sprachen; Sprachwechsel ändert nur Beschriftungen
 * Eine fachsprachliche Prüfung durch Muttersprachler ersetzt das nicht (offen vor Veröffentlichung).
 */
import { describe, expect, it } from 'vitest';
import { demoGroupTexts, demoProject } from '../../src/app/demo';
import { DEFAULT_SETTINGS } from '../../src/app/settings';
import { initialWorkspace, loadDemo, relabelDemo } from '../../src/app/workspace';
import { GLOSSARY } from '../../src/i18n/glossary';
import { LANG_CODES, languageInfo, type LangCode } from '../../src/i18n/languages';
import { DICTS, translator } from '../../src/ui/translate';

const EN = DICTS.en;
const PH = /\{(\w+)\}/g;
const placeholders = (s: string): string[] => [...new Set([...s.matchAll(PH)].map((m) => m[1]!))].sort();
const OTHERS = LANG_CODES.filter((l) => l !== 'en');

/** Texte, die bewusst sprachunabhängig sind (Quellenangabe, Dateibeispiele, Eigennamen, Formeln, Kürzel). */
const NEUTRAL = new Set([
  'app.lab',
  'method.source.1',
  'help.importFormat.example',
  'help.rpbd.title',
  'analysis.compositionShort',
  'indicator.quantileShort',
  'insight.fact.n',
  'insight.fact.rpbd',
  'insight.fact.quantile',
  'method.guide.t',
  'table.deltaQuantile',
  'help.numberInput.example'
]);

describe('1–2: Vollständigkeit und Platzhalter', () => {
  for (const lang of LANG_CODES) {
    it(`${lang}: dieselben Schlüssel wie Englisch, keine leeren Texte, gleiche Platzhalter`, () => {
      const d = DICTS[lang];
      expect(Object.keys(d.ui).sort()).toEqual(Object.keys(EN.ui).sort());
      expect(Object.keys(d.codes).sort()).toEqual(Object.keys(EN.codes).sort());
      for (const [k, v] of Object.entries(d.ui)) {
        expect(v.trim(), `${lang} ${k} leer`).not.toBe('');
        expect(v, `${lang} ${k}`).not.toContain('⟦');
        expect(placeholders(v), `${lang} ${k}`).toEqual(placeholders(EN.ui[k]!));
      }
      for (const [k, v] of Object.entries(d.codes)) {
        expect(v.trim(), `${lang} code ${k} leer`).not.toBe('');
        expect(placeholders(v), `${lang} code ${k}`).toEqual(placeholders(EN.codes[k]!));
      }
    });
  }
  it('alle Codes der Engine sind in jeder Sprache übersetzt', () => {
    for (const lang of LANG_CODES) for (const c of Object.keys(EN.codes)) expect(translator(lang).code(c)).not.toContain('⟦');
  });
});

describe('3: keine unbeabsichtigte Sprachmischung', () => {
  /** Der Lizenzname „MIT“ (nur in Großbuchstaben, 1.0.1) ist ein Eigenname und kein deutsches „mit“. */
  const words = (s: string): string[] => s.replace(/\bMIT\b/g, ' ').toLowerCase().replace(/\{\w+\}/g, ' ').split(/[^\p{L}]+/u).filter(Boolean);
  /** Funktionswörter, die in anderen Zielsprachen nicht als Wort vorkommen. */
  const FOREIGN: Record<'en' | 'de', readonly string[]> = {
    en: ['the', 'and', 'with', 'which', 'this', 'that', 'are', 'from', 'shows', 'will', 'only', 'not'],
    de: ['und', 'der', 'das', 'nicht', 'ist', 'mit', 'für', 'wird', 'auf', 'oder', 'eine']
  };
  const OWN: Record<LangCode, readonly string[]> = {
    en: ['the', 'and', 'is', 'of', 'to', 'a', 'in', 'for'],
    de: ['der', 'die', 'das', 'und', 'ist', 'nicht', 'in', 'zu', 'mit', 'ein', 'eine', 'dem', 'den', 'von', 'im', 'auf', 'als', 'er'],
    hr: ['je', 'i', 'u', 'se', 'na', 'od', 'za', 's', 'su', 'ne', 'a', 'nije', 'ili', 'da', 'iz'],
    es: ['el', 'la', 'los', 'las', 'de', 'del', 'y', 'es', 'en', 'un', 'una', 'se'],
    nl: ['de', 'het', 'een', 'en', 'van', 'is', 'in', 'niet', 'op'],
    fr: ['le', 'la', 'les', 'des', 'du', 'de', 'et', 'est', 'un', 'une', 'en'],
    it: ['il', 'la', 'le', 'di', 'del', 'e', 'è', 'un', 'una', 'per', 'in', 'o', 'non', 'più', 'che', 'si', 'a', 'i', 'gli', 'della', 'dell', 'nelle']
  };
  function mixing(lang: Exclude<LangCode, 'en'>, d: { ui: Readonly<Record<string, string>>; codes: Readonly<Record<string, string>> }): string[] {
      const problems: string[] = [];
      for (const [k, v] of [...Object.entries(d.ui), ...Object.entries(d.codes).map(([c, t]) => [`code:${c}`, t] as const)]) {
        if (NEUTRAL.has(k)) continue;
        const w = new Set(words(v));
        for (const f of FOREIGN.en) if (w.has(f)) problems.push(`${k}: englisch „${f}“`);
        if (lang !== 'de') for (const f of FOREIGN.de) if (w.has(f) && !(lang === 'nl' && f === 'die')) problems.push(`${k}: deutsch „${f}“`);
        const ref = k.startsWith('code:') ? EN.codes[k.slice(5)]! : EN.ui[k]!;
        const n = words(v).length;
        if (v === ref && n >= 4) problems.push(`${k}: unverändert englisch`);
        // Sätze ab 14 Wörtern enthalten Funktionswörter ihrer Sprache (fängt unübersetzt übernommene Texte)
        if (n >= 14 && !OWN[lang].some((o) => w.has(o))) problems.push(`${k}: keine ${lang}-Funktionswörter`);
      }
      return problems;
  }
  for (const lang of OTHERS) {
    it(`${lang}: keine englischen${lang === 'de' ? '' : ' oder deutschen'} Funktionswörter, keine unübersetzten Sätze, eigene Funktionswörter in längeren Texten`, () => {
      expect(mixing(lang, DICTS[lang])).toEqual([]);
    });
  }
  it('der Prüfer erkennt eingeschleuste englische und deutsche Sätze (Gegenprobe)', () => {
    const fr = DICTS.fr;
    const bad = { ui: { ...fr.ui, 'sim.lead': EN.ui['sim.lead']!, 'help.limits.short': DICTS.de.ui['help.limits.short']!, 'nav.data': 'Data and more' }, codes: fr.codes };
    const p = mixing('fr', bad);
    expect(p.some((x) => x.startsWith('sim.lead'))).toBe(true);
    expect(p.some((x) => x.startsWith('help.limits.short'))).toBe(true);
    expect(p.some((x) => x.startsWith('nav.data'))).toBe(true);
    // Gegenprobe zur Ausnahme „MIT“: das deutsche „mit“ in Kleinschreibung wird weiterhin erkannt
    expect(mixing('fr', { ui: { ...fr.ui, 'licenses.own': 'Logiciel mit licence MIT' }, codes: fr.codes }).some((x) => x === 'licenses.own: deutsch „mit“')).toBe(true);
  });
});

describe('4: Glossar', () => {
  /** Wortstamm-Vergleich: Flexion (Plural, Kasus) ist erlaubt, der Begriff muss erkennbar enthalten sein. */
  const stemPattern = (term: string): RegExp =>
    new RegExp(
      term
        .split(/\s+/)
        .map((w) => w.slice(0, Math.max(3, w.length - 2)).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[\\p{L}-]*')
        .join('[\\s\\u00a0]+'),
      'iu'
    );
  it('jeder Begriff ist in allen sieben Sprachen definiert und je Sprache eindeutig', () => {
    for (const lang of LANG_CODES) {
      const terms = GLOSSARY.map((g) => g.terms[lang].toLowerCase());
      for (const t of terms) expect(t.trim()).not.toBe('');
      expect(new Set(terms).size, lang).toBe(terms.length);
    }
  });
  for (const lang of LANG_CODES) {
    it(`${lang}: die Kataloge verwenden die Glossarbegriffe an den festgelegten Stellen`, () => {
      const problems: string[] = [];
      for (const g of GLOSSARY)
        for (const key of g.usedIn) {
          const text = DICTS[lang].ui[key];
          if (text === undefined) problems.push(`${g.id}: Schlüssel ${key} fehlt`);
          else if (!stemPattern(g.terms[lang]).test(text)) problems.push(`${g.id} „${g.terms[lang]}“ fehlt in ${key}: ${text}`);
        }
      expect(problems).toEqual([]);
    });
  }
});

describe('5: Prozentpunkte und Zahlen in Texten', () => {
  for (const lang of OTHERS) {
    it(`${lang}: wo Englisch „pp“ verwendet, steht das Kürzel des Formatprofils`, () => {
      const unit = languageInfo(lang).number.percentPoint.replace(/ /g, ' ');
      for (const [k, v] of Object.entries(EN.ui)) {
        if (!/\bpp\b/.test(v)) continue;
        expect(DICTS[lang].ui[k]!.replace(/ /g, ' '), `${lang} ${k}`).toContain(unit);
      }
    });
  }
});

describe('6: Demodaten in sieben Sprachen', () => {
  it('Gruppentexte vollständig; Sprachwechsel ändert nur Beschriftungen, nie Daten, Szenarien oder Einstellungen', () => {
    const base = loadDemo(initialWorkspace, 'en');
    for (const lang of LANG_CODES) {
      const t = demoGroupTexts(lang);
      expect(t.size).toBe(4);
      for (const v of t.values()) {
        expect(v.label.trim()).not.toBe('');
        expect(v.description.trim()).not.toBe('');
        expect(v.assignmentBasis.trim()).not.toBe('');
      }
      const r = relabelDemo(base, lang);
      expect(r.project!.observations).toBe(base.project!.observations);
      expect(r.settings).toEqual(base.settings);
      expect(r.project!.groups.map((g) => g.label)).toEqual([...t.values()].map((v) => v.label));
    }
    // Daten sind unabhängig von der Sprache identisch
    const obs = (l: LangCode): string => JSON.stringify(demoProject(l).observations, (_, v) => (typeof v === 'bigint' ? v.toString() : v));
    for (const lang of LANG_CODES) expect(obs(lang)).toBe(obs('en'));
    expect(DEFAULT_SETTINGS).toBeTruthy();
  });
});

describe('Typografie beim Einsetzen', () => {
  it('kein doppelter Punkt, wenn ein Wert mit Punkt endet und der Satz mit Punkt schließt', () => {
    const tr = translator('hr');
    const s = tr.t('insight.C-DIR.analysis', { from: '2022', to: '2026', rpbdA: '30,4 %', rpbdB: '28,5 %', delta: '−1,9 p. b.', eps: '1 p. b.', cls: 'konvergencija' });
    expect(s).not.toMatch(/\.\./);
    expect(s).toContain('−1,9 p. b. Uz');
    expect(translator('en').t('insight.L-LEVEL', { year: 2026, rpbd: '30.4%', n: 12 })).toBe('In 2026 the RPBD is 30.4% with n = 12.');
  });
});
