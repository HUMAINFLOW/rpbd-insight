/**
 * AP03 – Vorbereitung der erweiterten Internationalisierung (Abnahme AP02.1 §4.1, Nachtrag N5):
 * Sprachregister (7 Sprachen), Standardsprache Englisch, sprachgerechte Zahlen-/Währungs-/Prozentformate (CLDR über
 * Intl.NumberFormat der Node-Laufzeit als Referenz), Unabhängigkeit der Berechnung von der Sprache, Hilfe-Register.
 */
import { describe, expect, it } from 'vitest';
import { demoProject } from '../../src/app/demo';
import { DEFAULT_SETTINGS, toOptions } from '../../src/app/settings';
import { analyze } from '../../src/engine/analyze';
import uiDe from '../../src/i18n/ui.de.json';
import uiEn from '../../src/i18n/ui.en.json';
import { AVAILABLE_LANGS, DEFAULT_LANG, LANG_CODES, LANGUAGES, languageInfo, type LangCode } from '../../src/i18n/languages';
import { rat } from '../../src/math/rational';
import { applyRule } from '../../src/simulate/validate';
import { fmtEuro, fmtPercent, localizeDecimal } from '../../src/ui/format';
import { HELP_TOPICS, helpKeys } from '../../src/ui/help/topics';
import { pickLang } from '../../src/ui/prefs';
import { DICTS, translator } from '../../src/ui/translate';
import { exampleText } from '../../src/ui/guideText';

const MINUS = (s: string): string => s.replace(/-/g, '−');

describe('Sprachregister', () => {
  it('sieben Sprachen mit nativen Bezeichnungen, alle verfügbar (AP03.1); Englisch ist Standard', () => {
    expect([...LANG_CODES]).toEqual(['en', 'de', 'hr', 'es', 'nl', 'fr', 'it']);
    expect(LANGUAGES.map((l) => `${l.code}:${l.native}`)).toEqual(['en:English', 'de:Deutsch', 'hr:Hrvatski', 'es:Español', 'nl:Nederlands', 'fr:Français', 'it:Italiano']);
    expect([...AVAILABLE_LANGS]).toEqual([...LANG_CODES]);
    expect(LANGUAGES.filter((l) => l.status === 'available').map((l) => l.code)).toEqual([...LANG_CODES]);
    expect(DEFAULT_LANG).toBe('en');
    // Jede verfügbare Sprache hat vollständige Kataloge (Typprüfung + Laufzeit)
    for (const l of AVAILABLE_LANGS) {
      expect(Object.keys(DICTS[l].ui).length).toBe(Object.keys(uiEn).length);
      expect(Object.keys(DICTS[l].codes).length).toBeGreaterThan(100);
    }
  });
  it('Standardsprache beim Erstaufruf Englisch; gespeicherte ausdrückliche Wahl wird berücksichtigt', () => {
    expect(pickLang(null)).toBe('en');
    expect(pickLang('de')).toBe('de');
  });
});

describe('Zahlen-, Währungs- und Prozentformate je Sprache (Referenz: CLDR über Intl)', () => {
  const amounts = [0, 5, 999.5, 1234.5, 12345.67, 1234567.89, 250000];
  const shares = [0, 0.05, 0.353, 0.3077, 1.2345];
  for (const code of LANG_CODES) {
    it(`${code}: Euro, Prozent und Dezimalzahlen entsprechen CLDR`, () => {
      const cur = new Intl.NumberFormat(code, { style: 'currency', currency: 'EUR' });
      const pct = new Intl.NumberFormat(code, { style: 'percent', minimumFractionDigits: 1, maximumFractionDigits: 1 });
      const num = new Intl.NumberFormat(code, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      for (const a of [...amounts, -1234.5, -12345.67]) {
        const cents = BigInt(Math.round(a * 100));
        expect(fmtEuro(cents, code), `${code} ${a}`).toBe(MINUS(cur.format(a)));
        expect(localizeDecimal((Math.round(a * 100) / 100).toFixed(2), code), `${code} ${a}`).toBe(MINUS(num.format(a)));
      }
      for (const s of shares) {
        const r = rat(BigInt(Math.round(s * 10000)), 10000n);
        expect(fmtPercent(r, code), `${code} ${s}`).toBe(pct.format(s));
      }
    });
  }
  it('Englisch und Deutsch unverändert gegenüber AP02 (Stichproben)', () => {
    expect(fmtEuro(5_500_000n, 'de')).toBe('55.000,00 €');
    expect(fmtEuro(5_500_000n, 'en')).toBe('€55,000.00');
    expect(fmtPercent(rat(1n, 3n), 'de')).toBe('33,3 %');
    expect(fmtPercent(rat(1n, 3n), 'en')).toBe('33.3%');
    expect(languageInfo('de').number.percentPoint).toBe('Pp');
    expect(languageInfo('en').number.percentPoint).toBe('pp');
  });
});

describe('Sprache ohne Einfluss auf Berechnung und Daten', () => {
  it('Demodaten: gleiche Werte in allen verfügbaren Sprachen, gleiche Analyseergebnisse', () => {
    const results = AVAILABLE_LANGS.map((l) => analyze(demoProject(l), toOptions(DEFAULT_SETTINGS)));
    const strip = (r: (typeof results)[number]): unknown => r.groups.map((g) => ({ ...g, label: '' }));
    for (const r of results) expect(strip(r)).toEqual(strip(results[0]!));
  });
});

describe('Hilfe-Architektur (RPBD GUIDE, AP03)', () => {
  const de = uiDe as Record<string, string>;
  const en = uiEn as Record<string, string>;
  it('alle geforderten Begriffe sind registriert und in DE/EN vollständig (AP03.1: Guide vollständig)', () => {
    const ids = HELP_TOPICS.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ['rpbd', 'rpbdQ', 'median', 'spread', 'cohorts', 'classification', 'tolerance', 'breaks', 'basis', 'fteModel', 'band', 'simBaseline', 'simRules', 'simHires', 'simRounding', 'chartLayers', 'chartSeries', 'chartDelta', 'filters', 'importFormat', 'importLocale', 'idMode', 'groups', 'aggregate', 'numberInput', 'insight', 'limits', 'privacy']) expect(ids).toContain(id);
    for (const t of HELP_TOPICS) for (const k of helpKeys(t)) {
      expect(de[k], `DE ${k}`).toBeTruthy();
      expect(en[k], `EN ${k}`).toBeTruthy();
    }
    expect(HELP_TOPICS.filter((t) => t.status !== 'available')).toEqual([]);
  });
  it('Rechenbeispiele der Hilfetexte: Werte aus der Engine, sprachgerecht formatiert', () => {
    expect(applyRule(3_333_333n, { kind: 'percent', basisPoints: 300 })).toBe(3_433_333n);
    expect(applyRule(5_000n, { kind: 'percent', basisPoints: 1 })).toBe(5_001n);
    const ex = (topic: string, l: 'de' | 'en'): string => exampleText(topic, translator(l), l).replace(/\u00a0/g, ' ');
    expect(ex('simRounding', 'de')).toContain('34.333,3299 € → 34.333,33 €');
    expect(ex('simRounding', 'de')).toContain('50,005 € → 50,01 €');
    expect(ex('simRounding', 'en')).toContain('€34,333.3299 → €34,333.33');
    expect(ex('basis', 'de')).toContain('= 8,70 %');
    expect(ex('basis', 'en')).toContain('= 8.70%');
    expect(ex('simRules', 'de')).toContain('= 30,77 %');
    expect(ex('simRules', 'en')).toContain('= 30.77%');
    for (const t of HELP_TOPICS) if (t.example) for (const l of ['de', 'en'] as const) expect(ex(t.id, l), `${l} ${t.id}`).not.toMatch(/[{}⟦]/);
  });
});

// Typprüfung: LangCode umfasst genau die registrierten Codes
const _check: LangCode[] = [...LANG_CODES];
void _check;
