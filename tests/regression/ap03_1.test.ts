/**
 * AP03.1 – Regressionstests der Vorabkorrekturen F-10 bis F-12 (Nachtrag N6).
 * Vorher (Stand 23cc59b): F-10 Sprachwechsel lud die Demodaten neu und verwarf Szenarien und Entwurf;
 * F-11 Eingaben, Berechnung und gespeichertes Szenario liefen nach Sprachwechsel auseinander;
 * F-12 nach S9999 entstand S10000 (Datei danach nicht mehr zu öffnen), analog H10000.
 */
import { describe, expect, it } from 'vitest';
import { demoProject } from '../../src/app/demo';
import { newDraft } from '../../src/app/editor';
import { newScenarioDraft, saveScenarioDraft, scenarioStatus, updateScenarioDraft } from '../../src/app/scenarios';
import { initialWorkspace, loadDemo, relabelDemo, setDraft, setSettings, type Workspace } from '../../src/app/workspace';
import type { ScenarioSpec } from '../../src/simulate/types';

const SPEC: ScenarioSpec = { baselineYear: 2026, groups: [{ groupKey: 'DEMO-SVC', rule: { kind: 'percent', basisPoints: 300 } }], hires: [] };

describe('F-10 – Sprachwechsel verwirft weder Szenarien noch Entwürfe, Ist-Daten oder Einstellungen', () => {
  it('Szenario gespeichert, zweiter Entwurf offen, Basis geändert → nach Sprachwechsel alles identisch, nur Gruppentexte übersetzt', () => {
    let ws: Workspace = loadDemo(initialWorkspace, 'de');
    const r = saveScenarioDraft(updateScenarioDraft(newScenarioDraft(ws, 'Tarifrunde'), { spec: SPEC }));
    if (!r.ok) throw new Error('save');
    ws = updateScenarioDraft(newScenarioDraft(r.ws, 'Offen'), { spec: { ...SPEC, groups: [{ groupKey: 'DEMO-LAB', rule: { kind: 'absolute', cents: 100_000n } }] } });
    ws = setSettings(ws, { ...ws.settings, basis: 'BASE' });
    const en = relabelDemo(ws, 'en');
    expect(en.scenarios).toBe(ws.scenarios);
    expect(en.scenarioDraft).toBe(ws.scenarioDraft);
    expect(en.settings).toBe(ws.settings);
    expect(en.source).toBe(ws.source);
    expect(en.revision).toBe(ws.revision);
    expect(en.project!.observations).toBe(ws.project!.observations);
    expect(en.project!.groups.map((g) => g.key)).toEqual(ws.project!.groups.map((g) => g.key));
    expect(en.project!.groups.map((g) => g.definitionBreaks)).toEqual(ws.project!.groups.map((g) => g.definitionBreaks));
    expect(en.project!.groups.find((g) => g.key === 'DEMO-SVC')!.label).toBe('Customer service');
    expect(en.project!.groups).toEqual(demoProject('en').groups);
    // Baseline-Bindung bleibt gültig (Bezeichnungen gehören nicht zur Baseline)
    expect(scenarioStatus(en.project, en.scenarios[0]!)).toBe('current');
    expect(scenarioStatus(en.project, en.scenarioDraft!)).toBe('current');
    // Rückweg: wieder die deutschen Texte, alles andere unverändert
    const de = relabelDemo(en, 'de');
    expect(de.project!.groups).toEqual(ws.project!.groups);
    expect(de.scenarios).toBe(ws.scenarios);
  });
  it('bearbeitete Demodaten, offener Datenentwurf oder andere Quellen: Arbeitsbereich bleibt unverändert', () => {
    const ws = loadDemo(initialWorkspace, 'de');
    const modified = { ...ws, source: { kind: 'demo' as const, modified: true } };
    expect(relabelDemo(modified, 'en')).toBe(modified);
    const withDraft = setDraft(ws, newDraft(ws.project!));
    expect(relabelDemo(withDraft, 'en')).toBe(withDraft);
    expect(relabelDemo(initialWorkspace, 'en')).toBe(initialWorkspace);
    const file = { ...ws, source: { kind: 'file' as const, name: 'x.json' } };
    expect(relabelDemo(file, 'en')).toBe(file);
  });
});

// ---------------------------------------------------------------------------------------------
import fc from 'fast-check';
import { nextHireId, nextScenarioId, SCENARIO_ID } from '../../src/app/scenarios';
import { parseWorkbook, serializeWorkbook } from '../../src/app/projectFile';
import { setOpened } from '../../src/app/workspace';
import { DEFAULT_SETTINGS } from '../../src/app/settings';
import { validateScenarioStructure } from '../../src/simulate/validate';

describe('F-12 – Kennungen stets im zulässigen Format', () => {
  const ws0 = loadDemo(initialWorkspace, 'de');
  const fp = (): string => {
    const d = updateScenarioDraft(newScenarioDraft(ws0, 'x'), { spec: SPEC }).scenarioDraft!;
    return d.baselineFingerprint;
  };

  it('Szenario der Gegenprüfung: Datei mit S9999 öffnen, weiteres Szenario speichern → gültige Kennung, Datei öffnet wieder', () => {
    const file = serializeWorkbook({ project: ws0.project, aggregates: [], settings: DEFAULT_SETTINGS, scenarios: [{ id: 'S9999', name: 'Alt', spec: SPEC, baselineFingerprint: fp() }] }, 't');
    const opened = parseWorkbook(file);
    if (!opened.ok) throw new Error('open');
    let ws = setOpened(initialWorkspace, opened.workbook, 'x.json');
    const r = saveScenarioDraft(updateScenarioDraft(newScenarioDraft(ws, 'Neu'), { spec: SPEC }));
    if (!r.ok) throw new Error('save');
    ws = r.ws;
    expect(r.id).toMatch(SCENARIO_ID);
    expect(ws.scenarios.map((s) => s.id)).toEqual(['S9999', r.id]);
    const again = parseWorkbook(serializeWorkbook({ project: ws.project, aggregates: [], settings: ws.settings, scenarios: ws.scenarios }, 't'));
    expect(again.ok).toBe(true);
  });

  it('Neueinstellungen: nach H9999 entsteht eine zulässige, freie Kennung', () => {
    const id = nextHireId([{ id: 'H9999' }]);
    expect(id).toMatch(/^H[1-9][0-9]{0,3}$/);
    expect(id).not.toBe('H9999');
    const spec: ScenarioSpec = { ...SPEC, hires: [{ id: 'H9999', groupKey: 'DEMO-SVC', baseCents: 100n, allowanceCents: 0n }, { id, groupKey: 'DEMO-SVC', baseCents: 100n, allowanceCents: 0n }] };
    expect(validateScenarioStructure(spec)).toEqual([]);
  });

  it('Eigenschaft: für jede zulässige Menge vorhandener Kennungen ist die neue Kennung zulässig und frei', () => {
    const num = fc.integer({ min: 1, max: 9999 });
    fc.assert(
      fc.property(fc.uniqueArray(num, { maxLength: 200 }), (nums) => {
        const s = nextScenarioId(nums.slice(0, 19).map((n) => ({ id: `S${n}` })));
        expect(s).toMatch(SCENARIO_ID);
        expect(nums.slice(0, 19).map((n) => `S${n}`)).not.toContain(s);
        const h = nextHireId(nums.map((n) => ({ id: `H${n}` })));
        expect(h).toMatch(/^H[1-9][0-9]{0,3}$/);
        expect(nums.map((n) => `H${n}`)).not.toContain(h);
      }),
      { numRuns: 500 }
    );
    // Rand: alle hohen Nummern belegt
    expect(nextScenarioId(Array.from({ length: 19 }, (_, i) => ({ id: `S${9999 - i}` })))).toMatch(SCENARIO_ID);
  });
});

// ---------------------------------------------------------------------------------------------
import { LANG_CODES, type LangCode } from '../../src/i18n/languages';
import { fmtEuro, fmtEuroExact } from '../../src/ui/format';
import { adopt, fieldOf, foreignInvalid, formatValue, inputFormat, parseValue, relocalize, type NumberKind } from '../../src/ui/localizedInput';
import { parseInputDecimal } from '../../src/app/numberInput';
import { rat } from '../../src/math/rational';

describe('F-11 – lokalisierte Eingaben in allen sieben Sprachen', () => {
  const arbLang = fc.constantFrom(...LANG_CODES);
  const arbValue: Record<NumberKind, fc.Arbitrary<bigint | number>> = {
    cents: fc.bigInt({ min: 0n, max: 10n ** 14n }),
    halfCents: fc.bigInt({ min: 0n, max: 2n * 10n ** 14n }),
    percentBp: fc.integer({ min: 0, max: 99_999 }),
    microPp: fc.bigInt({ min: 0n, max: 9_999_999n })
  };

  it('Szenario der Gegenprüfung: „1,50“ im englischen Modus ungültig, nach Wechsel auf Deutsch weiterhin ungültig; nur ausdrückliche Übernahme macht 1,50 € daraus', () => {
    const en = fieldOf('1,50', 'en');
    expect(parseValue(en.text, 'cents', 'en').ok).toBe(false);
    const de = relocalize(en, 'cents', 'de');
    expect(de).toBe(en); // unverändert, Eingabesprache bleibt Englisch
    expect(foreignInvalid(de, 'cents', 'de')).toEqual({ adoptable: true });
    const adopted = adopt(de, 'de');
    expect(parseValue(adopted.text, 'cents', adopted.lang)).toEqual({ ok: true, value: 150n });
    // gültiger Wert 1.000 € wird beim Wechsel verlustfrei neu geschrieben
    expect(relocalize(fieldOf('1.000', 'de'), 'cents', 'en')).toEqual({ text: '1000.00', lang: 'en' });
  });

  for (const kind of ['cents', 'halfCents', 'percentBp', 'microPp'] as const) {
    it(`${kind}: Schreiben und Lesen sind in jeder Sprache verlustfrei; jeder Sprachwechsel erhält den Wert`, () => {
      fc.assert(
        fc.property(arbValue[kind], arbLang, arbLang, (v, a, b) => {
          const text = formatValue(v, kind, a);
          const r = parseValue(text, kind, a);
          expect(r).toEqual({ ok: true, value: v });
          const moved = relocalize(fieldOf(text, a), kind, b);
          expect(moved.lang).toBe(b);
          expect(parseValue(moved.text, kind, b)).toEqual({ ok: true, value: v });
        }),
        { numRuns: 400 }
      );
    });
  }

  it('angezeigte Beträge (mit Gruppierung und €) lassen sich in derselben Sprache wieder einlesen', () => {
    fc.assert(
      fc.property(fc.bigInt({ min: 0n, max: 10n ** 14n - 1n }), arbLang, (c, l) => {
        expect(parseValue(fmtEuro(c, l), 'cents', l)).toEqual({ ok: true, value: c });
        expect(parseValue(fmtEuroExact(rat(2n * c + 1n, 2n), l), 'halfCents', l)).toEqual({ ok: true, value: 2n * c + 1n });
      }),
      { numRuns: 400 }
    );
  });

  it('ungültige Eingaben bleiben beim Sprachwechsel unverändert und ungültig; nichts wird still umgedeutet', () => {
    const bad = fc.oneof(fc.string({ maxLength: 12 }), fc.constantFrom('1,50', '1.50', '1.5.0', '1,5,0', '12.34.5', '1 2', '--1', '1e3', '0x10', '+1', '1,000,0', '€', '1..5'));
    fc.assert(
      fc.property(bad, arbLang, arbLang, (t, a, b) => {
        const f = fieldOf(t, a);
        if (t.trim() === '' || parseValue(t, 'cents', a).ok) return;
        const moved = relocalize(f, 'cents', b);
        expect(moved).toBe(f);
        if (a !== b) expect(foreignInvalid(moved, 'cents', b)).not.toBeNull();
      }),
      { numRuns: 800 }
    );
  });

  it('Formatregeln je Sprache: keine geratenen Dezimal- oder Gruppentrennzeichen', () => {
    const v = (t: string, l: LangCode) => parseValue(t, 'cents', l);
    expect(v('1,50', 'en').ok).toBe(false);
    expect(v('1.50', 'en')).toEqual({ ok: true, value: 150n });
    expect(v('1,500.00', 'en')).toEqual({ ok: true, value: 150_000n });
    for (const l of ['de', 'hr', 'es', 'nl', 'it'] as const) {
      expect(v('1.500,00', l)).toEqual({ ok: true, value: 150_000n });
      expect(v('1,50', l)).toEqual({ ok: true, value: 150n });
      expect(v('1.50', l).ok).toBe(false);
    }
    expect(v('1 500,00', 'fr')).toEqual({ ok: true, value: 150_000n });
    expect(v('1 500,00', 'fr')).toEqual({ ok: true, value: 150_000n });
    expect(v('1.500,00', 'fr').ok).toBe(false);
    expect(v('1 500 000,5', 'fr')).toEqual({ ok: true, value: 150_000_050n });
    expect(v('1 500 000', 'fr').ok).toBe(false); // gemischte Trennzeichen
    expect(v('€ 1.500,00', 'nl')).toEqual({ ok: true, value: 150_000n });
    expect(v('1.500,001', 'de')).toEqual({ ok: false, code: 'AMOUNT_TOO_MANY_DECIMALS' });
    expect(parseValue('2,75 %', 'percentBp', 'fr')).toEqual({ ok: true, value: 275 });
    expect(parseValue('2.75%', 'percentBp', 'en')).toEqual({ ok: true, value: 275 });
    expect(parseValue('1000', 'percentBp', 'en').ok).toBe(false);
    expect(parseInputDecimal('1.234.567,89', inputFormat('de'), 2)).toEqual({ ok: true, value: { negative: false, int: '1234567', frac: '89' } });
  });
});
