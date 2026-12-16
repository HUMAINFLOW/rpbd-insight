/**
 * RPBD GUIDE – Rechenbeispiele (AP03.1): Die von der Engine berechneten Beispielwerte entsprechen unabhängig von Hand
 * gerechneten Werten; jede Sprache enthält genau die Platzhalter, die das Beispiel liefert; die Importbeispiele
 * werden tatsächlich importiert.
 */
import { describe, expect, it } from 'vitest';
import { COMPUTED_EXAMPLES, guideExampleParams, type ExampleParam } from '../../src/app/guideExamples';
import { importFile } from '../../src/import/pipeline';
import { cmp, div, eq, rat, type Rational } from '../../src/math/rational';
import { LANG_CODES } from '../../src/i18n/languages';
import { HELP_TOPICS } from '../../src/ui/help/topics';
import { DICTS } from '../../src/ui/translate';

const v = (topic: string, key: string): ExampleParam => {
  const p = guideExampleParams(topic)[key];
  if (!p) throw new Error(`${topic}.${key} fehlt`);
  return p;
};
/** Wert in Euro (Cent → Euro) oder Anteil als Bruch. */
const euros = (topic: string, key: string): Rational => {
  const p = v(topic, key);
  if (p.t !== 'eur' && p.t !== 'eurSigned') throw new Error('kein Betrag');
  const c = typeof p.v === 'bigint' ? rat(p.v) : p.v;
  return div(c, rat(100n));
};
const share = (topic: string, key: string): Rational => {
  const p = v(topic, key);
  if (p.t !== 'pct' && p.t !== 'pp' && p.t !== 'pctSigned') throw new Error('kein Anteil');
  return p.v;
};
const expectEq = (a: Rational, b: Rational, what: string): void => expect(eq(a, b), `${what}: ${a.n}/${a.d} ≠ ${b.n}/${b.d}`).toBe(true);

describe('Rechenbeispiele: Engine-Werte = Handrechnung', () => {
  it('Freigabe: 12 → 13 Personen (ein Zugang): RPBD 22/51 → 30/52, veröffentlicht nur 2026 gerundet 58 %', () => {
    expectEq(share('release', 'a'), rat(22n, 51n), 'RPBD 2025');
    expectEq(share('release', 'b'), rat(30n, 52n), 'RPBD 2026');
    expectEq(share('release', 'delta'), rat(193n, 1326n), 'Δ');
    expectEq(share('release', 'pub'), rat(58n, 100n), 'veröffentlicht');
  });
  it('RPBD: 48/52/60/75 Tsd. → Median 56.000, Spannweite 27.000, RPBD 27/56', () => {
    expectEq(euros('rpbd', 'median'), rat(56000n), 'Median');
    expectEq(euros('rpbd', 'range'), rat(27000n), 'Spannweite');
    expectEq(share('rpbd', 'rpbd'), rat(27n, 56n), 'RPBD');
  });
  it('RPBD_Q: P10 = 41.800, P90 = 59.400 (Typ 7), Median 49.000; RPBD 50/49, RPBD_Q 17,6/49', () => {
    expectEq(euros('rpbdQ', 'p10'), rat(41800n), 'P10');
    expectEq(euros('rpbdQ', 'p90'), rat(59400n), 'P90');
    expectEq(euros('rpbdQ', 'median'), rat(49000n), 'Median');
    expectEq(share('rpbdQ', 'rpbd'), rat(50n, 49n), 'RPBD');
    expectEq(share('rpbdQ', 'q'), rat(176n, 490n), 'RPBD_Q');
  });
  it('Median: 52.000 bei fünf Werten, Durchschnitt 60.000, ohne Ausreißer 51.000', () => {
    expectEq(euros('median', 'median'), rat(52000n), 'Median');
    expectEq(euros('median', 'mean'), rat(60000n), 'Durchschnitt');
    expectEq(euros('median', 'median4'), rat(51000n), 'Median ohne Ausreißer');
  });
  it('Spreizung: 20/60 → 20/65, Δ = 20/65 − 20/60', () => {
    expectEq(share('spread', 'rpbd1'), rat(1n, 3n), 'RPBD 1');
    expectEq(share('spread', 'rpbd2'), rat(4n, 13n), 'RPBD 2');
    expectEq(share('spread', 'delta'), rat(-1n, 39n), 'Δ');
  });
  it('Kohorten: dynamisch 30/60 → 10,2/52; fest 10/55 = 10,2/56,1 = 2/11', () => {
    expectEq(share('cohorts', 'dyn1'), rat(1n, 2n), 'dyn 1');
    expectEq(share('cohorts', 'dyn2'), rat(102n, 520n), 'dyn 2');
    expectEq(share('cohorts', 'fix1'), rat(2n, 11n), 'fest 1');
    expectEq(share('cohorts', 'fix2'), rat(2n, 11n), 'fest 2');
    expectEq(share('cohorts', 'fixDelta'), rat(0n), 'fest Δ');
    expect(v('cohorts', 'members')).toEqual({ t: 'int', v: 2 });
  });
  it('Einstufung bei ε = 1 Pp: +0,8 stabil, +1,0 stabil (Grenze), +1,2 Divergenz, −2,5 Konvergenz', () => {
    expect(['c1', 'c2', 'c3', 'c4'].map((k) => (v('classification', k) as { v: string }).v)).toEqual(['STABLE', 'STABLE', 'DIVERGENCE', 'CONVERGENCE']);
  });
  it('Toleranz: 20/60 → 20/61, Δ ≈ −0,55 Pp: stabil bei ε = 1 Pp, Konvergenz bei ε = 0', () => {
    expectEq(share('tolerance', 'delta'), rat(-1n, 183n), 'Δ');
    expect((v('tolerance', 'cls1') as { v: string }).v).toBe('STABLE');
    expect((v('tolerance', 'cls0') as { v: string }).v).toBe('CONVERGENCE');
  });
  it('Band: 48/56 bis 75/56, Höhe = RPBD', () => {
    expectEq(share('band', 'lo'), rat(6n, 7n), 'unten');
    expectEq(share('band', 'hi'), rat(75n, 56n), 'oben');
    expectEq(share('band', 'height'), share('band', 'rpbd'), 'Höhe = RPBD');
  });
  it('Entgeltbasis: BASE 5.000/57.500, TOTAL 0', () => {
    expectEq(share('basis', 'rpbdBase'), rat(2n, 23n), 'BASE');
    expectEq(share('basis', 'rpbdTotal'), rat(0n), 'TOTAL');
    expectEq(euros('basis', 'total'), rat(60000n), 'TOTAL-Wert');
  });
  it('Modellbetrag: 120.000 → 132.000, +12.000, +10 %', () => {
    expectEq(euros('fteModel', 'sum'), rat(120000n), 'Summe');
    expectEq(euros('fteModel', 'sum2'), rat(132000n), 'Summe Szenario');
    expectEq(euros('fteModel', 'diff'), rat(12000n), 'Differenz');
    expectEq(share('fteModel', 'rel'), rat(1n, 10n), 'relativ');
  });
  it('Anpassungsregeln: 1/3 → 1/3 (plus 10 %) → 20/65 (plus 5.000)', () => {
    expectEq(share('simRules', 'r0'), rat(1n, 3n), 'Ist');
    expectEq(share('simRules', 'r1'), rat(1n, 3n), 'plus 10 %');
    expectEq(share('simRules', 'r2'), rat(4n, 13n), 'plus 5.000');
  });
  it('Rundung: 33.333,33 × 1,03 = 34.333,3299 → 34.333,33; 50,00 × 1,0001 = 50,005 → 50,01', () => {
    expectEq(euros('simRounding', 'raw1'), rat(343333299n, 10000n), 'roh 1');
    expectEq(euros('simRounding', 'y1'), rat(3433333n, 100n), 'gerundet 1');
    expectEq(euros('simRounding', 'raw2'), rat(50005n, 1000n), 'roh 2');
    expectEq(euros('simRounding', 'y2'), rat(5001n, 100n), 'gerundet 2');
  });
  it('Aggregat: (66.000 − 42.000) / 51.000', () => {
    expectEq(share('aggregate', 'rpbd'), rat(24n, 51n), 'RPBD');
  });
  it('Interpretation: das Spreizungsbeispiel ergibt Konvergenz mit gleicher Spannweite', () => {
    expect((v('insight', 'cls') as { v: string }).v).toBe('CONVERGENCE');
    expect(cmp(share('insight', 'delta'), rat(0n))).toBeLessThan(0);
  });
});

describe('Rechenbeispiele in allen Sprachen', () => {
  const placeholders = (s: string): string[] => [...new Set([...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]!))].sort();
  for (const lang of LANG_CODES) {
    it(`${lang}: jedes Beispiel nutzt genau die berechneten Werte (keine fehlenden, keine unbekannten Platzhalter)`, () => {
      const ui = DICTS[lang as keyof typeof DICTS]?.ui;
      if (!ui) return; // Sprache (noch) nicht verfügbar – Vollständigkeit prüft i18n.test.ts
      for (const t of HELP_TOPICS) {
        if (!t.example) continue;
        const text = ui[`help.${t.id}.example`]!;
        const keys = Object.keys(guideExampleParams(t.id)).sort();
        expect(placeholders(text), `${lang} help.${t.id}.example`).toEqual(COMPUTED_EXAMPLES.includes(t.id) ? keys : []);
      }
    });
  }
});

describe('Importbeispiele lassen sich importieren', () => {
  const csv = (lang: 'de' | 'en'): string => DICTS[lang].ui['help.importFormat.example']!;
  it('deutsches Beispiel mit Zahlenformat de, englisches mit en', () => {
    for (const [lang, locale] of [
      ['de', 'de'],
      ['en', 'en']
    ] as const) {
      const r = importFile(new TextEncoder().encode(csv(lang)), { fileName: `beispiel_${lang}.csv`, locale, idMode: 'global' });
      expect(r.ok, JSON.stringify(r.issues)).toBe(true);
      expect(r.observations.map((o) => o.baseCents)).toEqual([5840000n, 6125000n]);
      expect(r.observations.map((o) => o.allowanceCents)).toEqual([240000n, null]);
    }
  });
});
