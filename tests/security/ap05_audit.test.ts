/**
 * AP05 Audit (§9): ergänzende Sicherheitsprüfungen zur eigenen JSON-, Export- und Verweisverarbeitung.
 *  - Projektdatei: zufällig verstümmelte, gültige Projektdateien führen nie zu einer Ausnahme (nur ok/Fehlermeldung).
 *  - Externe Verweise: genau die freigegebenen festen HTTPS-Ziele, ohne Abfrage- oder Fragmentteil (nichts anhängbar).
 *  - Lizenzseite: Texte identisch mit licenses/*.txt.
 */
import { readFileSync } from 'node:fs';
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { parseWorkbook, serializeWorkbook } from '../../src/app/projectFile';
import { initialWorkspace, loadDemo } from '../../src/app/workspace';
import { EXTERNAL_URLS } from '../../src/ui/links';
import { SHIPPED } from '../../src/ui/licenseTexts';

describe('AP05 Audit', () => {
  it('verstümmelte Projektdateien (Abschneiden, Zeichen ersetzen, Bereiche löschen) lösen nie eine Ausnahme aus', () => {
    const ws = loadDemo(initialWorkspace, 'en');
    const text = serializeWorkbook({ project: ws.project!, aggregates: [], settings: ws.settings, scenarios: [], privacy: { ledger: ws.privacy.ledger, config: ws.privacy.config } }, 'audit');
    expect(parseWorkbook(text).ok).toBe(true);
    fc.assert(
      fc.property(
        fc.nat({ max: text.length - 1 }),
        fc.nat({ max: 200 }),
        fc.constantFrom('', '"', '{', '}', '[', ']', ',', ':', '-1', '1e309', 'null', '"__proto__"', '\u0000', '9007199254740993'),
        (pos, len, ins) => {
          const mutated = text.slice(0, pos) + ins + text.slice(pos + len);
          const r = parseWorkbook(mutated);
          expect(typeof r.ok).toBe('boolean');
        }
      ),
      { numRuns: 400, seed: 20261220 }
    );
  });

  it('externe Verweise: feste HTTPS-Ziele ohne Abfrage- oder Fragmentteil', () => {
    expect([...EXTERNAL_URLS].sort()).toEqual([
      'https://doi.org/10.58257/IJPREMS50931',
      'https://humainflow.com/impressum.html',
      'https://humainflow.com/privacy.html',
      'https://www.humainflow.com',
      'https://www.ijprems.com/downloads/papers/6960b49b7d63e.pdf'
    ]);
    for (const u of EXTERNAL_URLS) {
      const url = new URL(u);
      expect(url.protocol).toBe('https:');
      expect(url.search + url.hash + url.username + url.password).toBe('');
    }
  });

  it('Lizenzseite: Lizenztexte unverändert aus licenses/', () => {
    for (const c of SHIPPED) expect(c.text).toBe(readFileSync(`licenses/${c.file}`, 'utf8').replace(/\r\n/g, '\n'));
  });
});
