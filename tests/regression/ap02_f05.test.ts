/**
 * AP02 – Regressionstests zu F-05 (Nachtrag N3): Jedes Shared-String-Element belegt genau einen Index.
 * Am Stand vor der Korrektur (cb1d259) schlagen die Tests „Szenario der Gegenprüfung“ und „alle Formen“ fehl.
 */
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { cellAt } from '../../src/import/base';
import { importFile } from '../../src/import/pipeline';
import { readXlsx } from '../../src/import/xlsx';
import { buildXlsx, sheetXml } from '../helpers/build';

const SST = (items: string) => `<?xml version="1.0" encoding="UTF-8"?><sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${items}</sst>`;
const s = (i: number) => ({ t: 's', v: String(i) });

describe('F-05 – Shared-String-Indizes', () => {
  it('Szenario der Gegenprüfung: <si/> vor Gruppe A, MA1, MA2 → exakt A/MA1/MA2, keine Verschiebung', () => {
    // Index: 0 Gruppe, 1 Mitarbeiter-ID, 2 Jahr, 3 Grundgehalt, 4 Zulagen, 5 <si/>, 6 X, 7 A, 8 MA1, 9 MA2
    const ss = SST('<si><t>Gruppe</t></si><si><t>Mitarbeiter-ID</t></si><si><t>Jahr</t></si><si><t>Grundgehalt p.a.</t></si><si><t>Zulagen p.a.</t></si><si/><si><t>X</t></si><si><t>A</t></si><si><t>MA1</t></si><si><t>MA2</t></si>');
    const xml = sheetXml([
      [s(0), s(1), s(2), s(3), s(4)],
      [s(7), s(8), 2026, 50000, 0],
      [s(7), s(9), 2026, 70000, 0]
    ]);
    const bytes = buildXlsx({ sheets: [{ name: 'Daten', xml }], sharedStrings: ss });
    const g = readXlsx(bytes).grid;
    expect(cellAt(g, 1, 0)).toEqual({ kind: 'text', text: 'A' });
    expect(cellAt(g, 1, 1)).toEqual({ kind: 'text', text: 'MA1' });
    expect(cellAt(g, 2, 1)).toEqual({ kind: 'text', text: 'MA2' });
    const p = importFile(bytes, { fileName: 'f05.xlsx', locale: 'de', idMode: 'perGroup' });
    expect(p.ok).toBe(true);
    expect(p.observations.map((o) => [o.groupKey, o.employeeId])).toEqual([
      ['A', 'MA1'],
      ['A', 'MA2']
    ]);
  });

  it('alle Formen eines leeren oder gefüllten <si> belegen genau einen Index', () => {
    const forms = [
      ['<si/>', ''],
      ['<si></si>', ''],
      ['<si><t/></si>', ''],
      ['<si><t></t></si>', ''],
      ['<si><t>a</t></si>', 'a'],
      ['<si><r><t>b</t></r><r><t>c</t></r></si>', 'bc'],
      ['<si><t>d</t><rPh sb="0" eb="1"><t>ignoriert</t></rPh></si>', 'd'],
      ['<si><t>e</t><rPh sb="0" eb="1"/></si>', 'e'],
      ['<si><r><rPr/><t xml:space="preserve"> f </t></r></si>', ' f ']
    ] as const;
    const ss = SST(forms.map(([x]) => x).join('') + '<si><t>ENDE</t></si>');
    const xml = sheetXml([[...forms.map((_, i) => s(i)), s(forms.length)]]);
    const g = readXlsx(buildXlsx({ sheets: [{ name: 'Daten', xml }], sharedStrings: ss })).grid;
    forms.forEach(([, text], i) => {
      expect(cellAt(g, 0, i), `Form ${i}`).toEqual({ kind: 'text', text });
    });
    expect(cellAt(g, 0, forms.length)).toEqual({ kind: 'text', text: 'ENDE' });
  });

  it('Eigenschaft: zufällige Folgen aus <si/>, leeren und gefüllten Elementen werden 1:1 indiziert', () => {
    const item = fc.oneof(
      fc.constant<[string, string]>(['<si/>', '']),
      fc.constant<[string, string]>(['<si></si>', '']),
      fc.stringMatching(/^[A-Za-z0-9]{1,6}$/).map((t): [string, string] => [`<si><t>${t}</t></si>`, t]),
      fc.tuple(fc.stringMatching(/^[a-z]{1,3}$/), fc.stringMatching(/^[a-z]{1,3}$/)).map(([a, b]): [string, string] => [`<si><r><t>${a}</t></r><r><t>${b}</t></r></si>`, a + b])
    );
    fc.assert(
      fc.property(fc.array(item, { minLength: 1, maxLength: 40 }), (items) => {
        const ss = SST(items.map(([x]) => x).join(''));
        const xml = sheetXml([items.map((_, i) => s(i))]);
        const g = readXlsx(buildXlsx({ sheets: [{ name: 'Daten', xml }], sharedStrings: ss })).grid;
        items.forEach(([, text], i) => expect(cellAt(g, 0, i)).toEqual({ kind: 'text', text }));
        // Ein Index hinter dem letzten Element ist ungültig
        const over = sheetXml([[s(items.length)]]);
        expect(() => readXlsx(buildXlsx({ sheets: [{ name: 'Daten', xml: over }], sharedStrings: ss }))).toThrow();
      }),
      { seed: 20261215, numRuns: 200 }
    );
  });

  it('verschachteltes <si> wird abgewiesen statt Indizes zu verschieben', () => {
    const ss = SST('<si><t>a</t><si><t>b</t></si></si><si><t>c</t></si>');
    const xml = sheetXml([[s(0)]]);
    expect(() => readXlsx(buildXlsx({ sheets: [{ name: 'Daten', xml }], sharedStrings: ss }))).toThrow(/XML_MALFORMED/);
  });

  it('Inline-Strings: rPh außerhalb von <is> verfälscht nachfolgende Zellen nicht', () => {
    const xml = sheetXml([
      [{ raw: '<c r="A1" t="inlineStr"><rPh sb="0" eb="1"><t>x</t></rPh><is><t>A</t></is></c>' }, { raw: '<c r="B1" t="inlineStr"><is><t>MA1</t></is></c>' }]
    ]);
    const g = readXlsx(buildXlsx({ sheets: [{ name: 'Daten', xml }] })).grid;
    expect(cellAt(g, 0, 0)).toEqual({ kind: 'text', text: 'A' });
    expect(cellAt(g, 0, 1)).toEqual({ kind: 'text', text: 'MA1' });
  });
});
