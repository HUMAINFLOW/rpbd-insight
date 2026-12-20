/** AP05 §7: Benutzerhandbuch – strenge Quelle, gleiche Gliederung in sieben Sprachen, Pflichtthemen, Beispielwerte aus der Engine. */
import { describe, expect, it } from 'vitest';
import { guideShape, parseGuide } from '../../tools/guide-md';
import { GUIDE } from '../../src/ui/guideContent';
import type { GuideBlock, GuideInline } from '../../src/ui/guideTypes';
import { LANG_CODES } from '../../src/i18n/languages';
import { startExample } from '../../src/app/startExample';
import { fmtEuro, fmtPercent } from '../../src/ui/format';

const text = (c: readonly GuideInline[]): string => c.map((x) => (typeof x === 'string' ? x : 'b' in x ? x.b : x.c)).join('');
const norm = (s: string): string => s.replace(/[\u00a0\u202f]/g, ' ');

describe('Benutzerhandbuch (AP05 §7)', () => {
  it('Parser weist HTML, Links, Abschnitte ohne ID und unvollständige Tabellen ab', () => {
    const head = '# T\n\n_m_\n\n';
    expect(() => parseGuide(`${head}## A {#a}\n\n<b>x</b>\n`, 'x')).toThrow(/HTML/);
    expect(() => parseGuide(`${head}## A {#a}\n\n[x](https://example.org)\n`, 'x')).toThrow(/Links/);
    expect(() => parseGuide(`${head}## A\n`, 'x')).toThrow(/ohne \{#id\}/);
    expect(() => parseGuide(`${head}## A {#a}\n\n| a | b |\n| c | d |\n`, 'x')).toThrow(/Tabelle/);
    expect(() => parseGuide(`${head}## A {#a}\n\n**offen\n`, 'x')).toThrow(/unvollständige/);
    const d = parseGuide(`${head}## A {#a}\n\nText **fett** und \`code\`.\n\n- eins\n  weiter\n- zwei\n`, 'x');
    expect(d.blocks).toEqual([
      { t: 'h2', id: 'a', text: 'A' },
      { t: 'p', c: ['Text ', { b: 'fett' }, ' und ', { c: 'code' }, '.'] },
      { t: 'ul', items: [['eins weiter'], ['zwei']] }
    ]);
  });

  it('alle sieben Sprachen, gleiche Gliederung, alle Pflichtthemen (Abschnitts-IDs)', () => {
    const REQUIRED = ['purpose', 'start', 'example', 'data', 'import', 'project', 'settings', 'indicators', 'range', 'cohorts', 'charts', 'simulation', 'interpretation', 'reports', 'privacy', 'advisor', 'limits', 'offline', 'errors'];
    const ref = guideShape(GUIDE.en);
    for (const lang of LANG_CODES) {
      expect(guideShape(GUIDE[lang]), lang).toEqual(ref);
      const ids = GUIDE[lang].blocks.filter((b): b is Extract<GuideBlock, { t: 'h2' }> => b.t === 'h2').map((b) => b.id);
      expect(ids).toEqual(REQUIRED);
      // keine Verweise nach außen und keine Markenschreibfehler im Handbuch
      const all = JSON.stringify(GUIDE[lang]);
      expect(all).not.toMatch(/https?:\/\//);
      expect(all).toContain('HUMAINFLOW Research Lab');
      expect(all).not.toMatch(/Decision Intelligence/);
    }
  });

  it('Beispieltabelle (3 Personen, 2025/2026) entspricht in jeder Sprache der Engine und dem Zahlenformat der Oberfläche', () => {
    const ex = startExample();
    for (const lang of LANG_CODES) {
      const i = GUIDE[lang].blocks.findIndex((b) => b.t === 'h2' && b.id === 'example');
      const table = GUIDE[lang].blocks.slice(i).find((b) => b.t === 'table') as Extract<GuideBlock, { t: 'table' }>;
      const cells = table.rows.map((r) => r.slice(1).map((c) => norm(text(c))));
      const expected = [
        ex.years.map((y) => fmtEuro(y.minCents, lang, 0)),
        ex.years.map((y) => fmtEuro(y.median, lang, 0)),
        ex.years.map((y) => fmtEuro(y.maxCents, lang, 0)),
        ex.years.map((y) => fmtEuro(y.rangeCents, lang, 0)),
        ex.years.map((y) => fmtPercent(y.rpbd, lang, 1))
      ].map((r) => r.map(norm));
      expect(cells, lang).toEqual(expected);
    }
  });
});
