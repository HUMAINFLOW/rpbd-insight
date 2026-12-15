/**
 * AP02.1 – Regressionstests zu F-06, F-07, F-08 und den ergänzenden Absicherungen (Nachtrag N4).
 * Die Szenarien der Gegenprüfung schlagen am Stand e05c2ca fehl (out/repro_ap02_1_before_e05c2ca.txt).
 */
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { parseMedian2, validateAggregates, type AggregateRow } from '../../src/app/aggregates';
import { demoProject } from '../../src/app/demo';
import { addObservation, confirmDraft, newDraft, parseObservationForm, setGroup } from '../../src/app/editor';
import { commitConfirmed } from '../../src/app/importFlow';
import { JsonError, parseStrictJson } from '../../src/app/json';
import { parseWorkbook, serializeWorkbook, type WorkbookInput } from '../../src/app/projectFile';
import { DEFAULT_SETTINGS } from '../../src/app/settings';
import { aggregateOverview, buildAnalysis, buildOverview, normalizeSelection, type AnalysisSelection } from '../../src/app/viewmodel';
import { MAX_PROJECT_FILE_BYTES, PROJECT_LIMITS } from '../../src/domain/limits';
import { PROJECT_SCHEMA, type GroupMeta, type Observation, type Project } from '../../src/domain/types';
import { validateProject } from '../../src/domain/validate';
import { analyze, DEFAULT_OPTIONS } from '../../src/engine/analyze';
import { fixedCohort } from '../../src/engine/cohort';
import { commitImport, importFile } from '../../src/import/pipeline';
import { eq, rat } from '../../src/math/rational';
import { fmtEuroExact } from '../../src/ui/format';
import { pickLang } from '../../src/ui/prefs';

const enc = (s: string) => new TextEncoder().encode(s);
const codes = (x: { issues?: readonly { code: string }[]; conflicts?: readonly { code: string }[]; violations?: readonly { code: string }[] }) => (x.issues ?? x.conflicts ?? x.violations ?? []).map((i) => i.code);
const proj = (observations: Observation[], groups: GroupMeta[] = [], idMode: 'global' | 'perGroup' = 'perGroup'): Project => ({ schemaVersion: PROJECT_SCHEMA, currency: 'EUR', idMode, groups, observations });
const ob = (g: string, id: string, y: number, base = 5_000_000n): Observation => ({ groupKey: g, employeeId: id, year: y, baseCents: base, allowanceCents: 0n });

// ---------------------------------------------------------------------------------------------
describe('F-06 – konsistente Analysedarstellung', () => {
  const p = demoProject('de');
  const o = buildOverview(p, DEFAULT_SETTINGS);

  it('Szenario der Gegenprüfung: Kundenservice 2026, feste Kohorte – Diagramm, Tabelle, Zusammenfassung und Intervall-Δ gleich', () => {
    const v = buildAnalysis(p, DEFAULT_SETTINGS, o, { groups: ['DEMO-SVC'], fromYear: 2022, toYear: 2026, cohort: 'fixed', indicator: 'original' });
    const ref = fixedCohort(p, 'DEMO-SVC', 2022, 2026);
    const refYear = ref.years.find((y) => y.year === 2026)!;
    const point = v.series[0]!.points.find((x) => x.year === 2026)!;
    const row = v.rows.find((r) => r.year === 2026)!;
    expect(v.basis.cohort).toBe('fixed');
    expect(point.value).toEqual(refYear.rpbd);
    expect(point.n).toBe(11);
    expect(row.value).toEqual(refYear.rpbd);
    expect(row.n).toBe(11);
    expect(row.minCents).toBeNull(); // Min/Max nur dynamisch – nicht mit dynamischen Werten gemischt
    expect(v.summaries[0]!.last).toBe(row);
    expect(v.intervals![0]!.value).toEqual(ref.cumulative);
    expect(v.intervals![0]!.members).toBe(ref.members);
  });

  it('Einjahreszeitraum: keine feste Kohorte bleibt aktiv; Anpassung wird benannt', () => {
    const ctx = { years: o.years, groupKeys: o.groups.map((g) => g.key), mode: 'individual' as const };
    const n = normalizeSelection({ groups: ['DEMO-SVC'], fromYear: 2026, toYear: 2026, cohort: 'fixed', indicator: 'original' }, ctx);
    expect(n.selection.cohort).toBe('dynamic');
    expect(n.adjustments).toEqual(['FIXED_NEEDS_TWO_YEARS']);
    const v = buildAnalysis(p, DEFAULT_SETTINGS, o, { groups: ['DEMO-SVC'], fromYear: 2026, toYear: 2026, cohort: 'fixed', indicator: 'original' });
    expect(v.basis.cohort).toBe('dynamic');
    expect(v.intervals).toBeNull();
    expect(v.cohorts).toEqual([]);
    // feste Kohorte + Quantil → Original; ungültiger Zeitraum → angepasst
    expect(normalizeSelection({ groups: [], fromYear: 2022, toYear: 2026, cohort: 'fixed', indicator: 'quantile' }, ctx).adjustments).toEqual(['QUANTILE_NOT_FOR_FIXED']);
    expect(normalizeSelection({ groups: [], fromYear: 1990, toYear: 2026, cohort: 'dynamic', indicator: 'original' }, ctx).selection.fromYear).toBe(2022);
  });

  it('Quantilkontrolle: Zeilen, Reihen, Δ und Zusammenfassung zeigen RPBD_Q; kein Intervall-Δ, keine Einstufung', () => {
    const v = buildAnalysis(p, DEFAULT_SETTINGS, o, { groups: ['DEMO-SWE'], fromYear: 2022, toYear: 2026, cohort: 'dynamic', indicator: 'quantile' });
    const g = analyze(p, DEFAULT_OPTIONS).groups.find((x) => x.groupKey === 'DEMO-SWE')!;
    for (const r of v.rows) {
      const y = g.years.find((x) => x.year === r.year)!;
      expect(r.value).toEqual(y.quantile.value);
      expect(r.rpbd).toEqual(y.rpbd);
      expect(r.classification).toBeNull();
    }
    const d25 = v.rows.find((r) => r.year === 2025)!;
    expect(d25.delta).toEqual(g.deltas.find((d) => d.toYear === 2025)!.quantileValue);
    expect(v.intervals).toBeNull();
    expect(v.summaries[0]!.last!.value).toEqual(g.years.find((x) => x.year === 2026)!.quantile.value);
  });

  it('Eigenschaft: für jede Auswahl stammen Diagramm, Tabelle, Zusammenfassung und Intervall aus derselben Grundlage', () => {
    const keys = o.groups.map((g) => g.key);
    const arb = fc.record({
      groups: fc.subarray(keys, { minLength: 1 }),
      a: fc.constantFrom(...o.years),
      b: fc.constantFrom(...o.years),
      cohort: fc.constantFrom('dynamic' as const, 'fixed' as const),
      indicator: fc.constantFrom('original' as const, 'quantile' as const),
      basis: fc.constantFrom('BASE' as const, 'TOTAL' as const)
    });
    fc.assert(
      fc.property(arb, (r) => {
        const settings = { ...DEFAULT_SETTINGS, basis: r.basis };
        const ov = buildOverview(p, settings);
        const req: AnalysisSelection = { groups: r.groups, fromYear: Math.min(r.a, r.b), toYear: Math.max(r.a, r.b), cohort: r.cohort, indicator: r.indicator };
        const v = buildAnalysis(p, settings, ov, req);
        const s = v.selection;
        // keine unzulässige Kombination aktiv
        if (s.cohort === 'fixed') expect(s.fromYear < s.toYear && s.indicator === 'original').toBe(true);
        for (const series of v.series) {
          for (const pt of series.points) {
            const row = v.rows.find((x) => x.groupKey === series.key && x.year === pt.year)!;
            expect(pt.value).toEqual(row.value);
            expect(pt.n).toBe(row.n);
          }
          for (const d of series.deltas) expect(d.value).toEqual(v.rows.find((x) => x.groupKey === series.key && x.year === d.toYear)!.delta);
        }
        for (const sum of v.summaries) {
          const rows = v.rows.filter((x) => x.groupKey === sum.groupKey && x.status === 'ok');
          expect(sum.last).toBe(rows[rows.length - 1] ?? null);
        }
        // Werte entsprechen der gewählten Kohorte und Kennzahl der Engine
        for (const row of v.rows) {
          if (s.cohort === 'fixed') {
            const c = v.cohorts.find((x) => x.groupKey === row.groupKey)!;
            const cy = c.years.find((x) => x.year === row.year);
            expect(row.value).toEqual(cy ? cy.rpbd : null);
          } else {
            const cell = ov.groups.find((g) => g.key === row.groupKey)!.years.find((x) => x.year === row.year)!;
            expect(row.value).toEqual(s.indicator === 'quantile' ? cell.quantile : cell.rpbd);
          }
        }
        expect(v.intervals === null).toBe(s.fromYear === s.toYear || s.indicator === 'quantile');
        if (v.intervals && s.cohort === 'fixed') for (const iv of v.intervals) expect(iv.value).toEqual(v.cohorts.find((c) => c.groupKey === iv.groupKey)!.cumulative);
      }),
      { seed: 20261215, numRuns: 120 }
    );
  });
});

// ---------------------------------------------------------------------------------------------
describe('F-07 – konsistente Projektgrenzen über alle Eingangswege', () => {
  const H = 'Gruppe;Mitarbeiter-ID;Jahr;Grundgehalt p.a.;Zulagen p.a.\n';
  const csvGroups = (n: number) => H + Array.from({ length: n }, (_, g) => `G${g};P${g};2026;50.000,00;0`).join('\n') + '\n';

  it('Szenario der Gegenprüfung: 1.001 Gruppen → schon die Vorschau meldet die Grenze; keine Übernahme', () => {
    const pv = importFile(enc(csvGroups(1001)), { fileName: 'g.csv', locale: 'de', idMode: 'global' });
    expect(pv.ok).toBe(false);
    expect(codes(pv)).toContain('GROUP_LIMIT_EXCEEDED');
    expect(commitImport(null, pv, 'replace').ok).toBe(false);
  });

  it('genau an der Grenze: 1.000 Gruppen importieren, speichern und vollständig wieder öffnen', () => {
    const pv = importFile(enc(csvGroups(1000)), { fileName: 'g.csv', locale: 'de', idMode: 'global' });
    const c = commitImport(null, pv, 'replace');
    expect(c.ok).toBe(true);
    if (!c.ok) return;
    const r = parseWorkbook(serializeWorkbook({ project: c.project, aggregates: [], settings: DEFAULT_SETTINGS }, 't'));
    expect(r.ok).toBe(true);
    expect(r.ok && r.workbook.project!.groups.length).toBe(1000);
  });

  it('Zusammenführen: kumulierte Beobachtungen über der Grenze werden abgewiesen, genau 50.000 übernommen', () => {
    const base = proj(Array.from({ length: PROJECT_LIMITS.observations - 2 }, (_, i) => ob('A', `P${i}`, 2000 + (i % 100))));
    expect(validateProject(base)).toEqual([]);
    const two = importFile(enc(H + 'B;X1;2026;50.000,00;0\nB;X2;2026;60.000,00;0\n'), { fileName: 'b.csv', locale: 'de', idMode: 'perGroup' });
    const ok = commitImport(base, two, 'merge');
    expect(ok.ok && ok.project.observations.length).toBe(PROJECT_LIMITS.observations);
    const three = importFile(enc(H + 'B;X1;2026;50.000,00;0\nB;X2;2026;60.000,00;0\nB;X3;2026;60.000,00;0\n'), { fileName: 'b.csv', locale: 'de', idMode: 'perGroup' });
    expect(codes(commitImport(base, three, 'merge') as never)).toEqual(['ROW_LIMIT_EXCEEDED']);
    // Gruppen über Zusammenführen
    const g1000 = proj(Array.from({ length: 1000 }, (_, g) => ob(`G${g}`, 'P', 2026)));
    const extra = importFile(enc(H + 'NEU;P;2026;50.000,00;0\n'), { fileName: 'n.csv', locale: 'de', idMode: 'perGroup' });
    expect(codes(commitImport(g1000, extra, 'merge') as never)).toContain('GROUP_LIMIT_EXCEEDED');
  });

  it('manuelle Erfassung: Grenzen für Beobachtungen und Gruppen gelten auch für den Entwurf', () => {
    const full = proj(Array.from({ length: PROJECT_LIMITS.observations }, (_, i) => ob('A', `P${i}`, 2000 + (i % 100))));
    expect(codes(confirmDraft(addObservation(newDraft(full), ob('A', 'NEU', 2026))) as never)).toEqual(['ROW_LIMIT_EXCEEDED']);
    const g1000 = proj(Array.from({ length: 1000 }, (_, g) => ob(`G${g}`, 'P', 2026)));
    expect(codes(confirmDraft(addObservation(newDraft(g1000), ob('NEU', 'P', 2026))) as never)).toContain('GROUP_LIMIT_EXCEEDED');
    // Textlängen zentral: Beschreibung > 2.000 Zeichen
    const long = setGroup(newDraft(proj([ob('A', 'P1', 2026)])), { key: 'A', label: 'A', description: 'x'.repeat(PROJECT_LIMITS.groupTextChars + 1) });
    expect(codes(confirmDraft(long) as never)).toEqual(['PROJECT_INVALID']);
    // einzelne Surrogate sind nicht speicherbar und werden abgewiesen (auch im Formular)
    expect(codes({ violations: validateProject(proj([ob('A', 'P\ud800', 2026)])) })).toEqual(['ID_INVALID']);
    expect(parseObservationForm({ groupKey: 'A', employeeId: 'P\udc00', year: '2026', base: '1', allowance: '' }, 'de').ok).toBe(true); // Formular prüft Form, …
    expect(codes(confirmDraft(addObservation(newDraft(proj([])), { ...ob('A', 'P\udc00', 2026) })) as never)).toEqual(['ID_INVALID']); // … die Übernahme prüft zentral
  });

  it('Aggregatmodus: Zeilen- und Gruppengrenze; Roundtrip mit 5.000 Zeilen', () => {
    const row = (g: number, y: number): AggregateRow => ({ groupKey: `G${g}`, year: y, basis: 'TOTAL', n: 12, minCents: 4_000_000n, median2Cents: 10_000_000n, maxCents: 6_000_000n });
    const rows = Array.from({ length: 5000 }, (_, i) => row(i % 1000, 2000 + Math.floor(i / 1000)));
    expect(validateAggregates(rows)).toEqual([]);
    expect(codes({ issues: validateAggregates([...rows, row(0, 2010)]) })).toEqual(['ROW_LIMIT_EXCEEDED']);
    expect(codes({ issues: validateAggregates(Array.from({ length: 1001 }, (_, g) => row(g, 2026))) })).toEqual(['GROUP_LIMIT_EXCEEDED']);
    const r = parseWorkbook(serializeWorkbook({ project: null, aggregates: rows, settings: DEFAULT_SETTINGS }, 't'));
    expect(r.ok && r.workbook.aggregates.length).toBe(5000);
  });

  it('ungünstigster Zustand an ALLEN Grenzen (Text mit € und Anführungszeichen) passt unter die Dateigrenze und öffnet vollständig', () => {
    const L = PROJECT_LIMITS;
    const fill = (n: number, tag: string, ch: string) => (ch.repeat(n) + tag).slice(-n);
    const groups: GroupMeta[] = Array.from({ length: L.groups }, (_, g) => ({
      key: fill(L.groupKeyChars, String(g), '€'),
      label: fill(L.groupKeyChars, String(g), '"'),
      description: fill(L.groupTextChars, String(g), '€'),
      assignmentBasis: fill(L.groupTextChars, String(g), '€'),
      definitionBreaks: Array.from({ length: L.definitionBreaks }, (_, i) => 2000 + i)
    }));
    const observations: Observation[] = Array.from({ length: L.observations }, (_, i) => ({
      groupKey: groups[i % L.groups]!.key,
      employeeId: fill(L.idChars, String(i), '€'),
      year: 2000 + (i % 101),
      baseCents: 10n ** 14n,
      allowanceCents: 10n ** 14n
    }));
    const aggregates: AggregateRow[] = Array.from({ length: L.aggregateRows }, (_, i) => ({
      groupKey: fill(L.groupKeyChars, String(i % L.aggregateGroups), '€'),
      year: 2000 + Math.floor(i / L.aggregateGroups),
      basis: 'TOTAL',
      n: L.aggregateN,
      minCents: 10n ** 14n,
      median2Cents: 2n * 10n ** 14n,
      maxCents: 10n ** 14n
    }));
    const wb: WorkbookInput = { project: proj(observations, groups, 'global'), aggregates, settings: DEFAULT_SETTINGS };
    expect(validateProject(wb.project!)).toEqual([]);
    const text = serializeWorkbook(wb, '0.2.1');
    const bytes = Buffer.byteLength(text, 'utf8');
    expect(bytes).toBeLessThanOrEqual(MAX_PROJECT_FILE_BYTES);
    expect(text.length).toBeLessThanOrEqual(bytes);
    const r = parseWorkbook(text);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.workbook.project!.observations.length).toBe(L.observations);
    expect(r.workbook.aggregates.length).toBe(L.aggregateRows);
    expect(serializeWorkbook(r.workbook, '0.2.1')).toBe(text);
  }, 120_000);
});

// ---------------------------------------------------------------------------------------------
describe('F-08 – robuste Projektdateiverarbeitung', () => {
  const text = serializeWorkbook({ project: demoProject('de'), aggregates: [{ groupKey: 'A', year: 2025, basis: 'TOTAL', n: 2, minCents: 1n, median2Cents: 3n, maxCents: 2n }], settings: DEFAULT_SETTINGS }, 't');
  const field = (r: ReturnType<typeof parseWorkbook>) => (r.ok ? 'ok' : `${r.issues[0]!.code}:${String(r.issues[0]!.params?.field ?? '')}`);

  it('doppelte Felder auf jeder Ebene werden abgewiesen, nie still überschrieben', () => {
    const cases = [
      text.replace('"format": "', '"format": "X", "format": "'),
      text.replace('"basis": "TOTAL",\n  "epsilon"', '"basis": "BASE", "basis": "TOTAL",\n  "epsilon"'),
      text.replace('"idMode": "global"', '"idMode": "perGroup", "idMode": "global"'),
      text.replace('"label": "', '"label": "X", "label": "'),
      text.replace('"baseCents": "', '"baseCents": "1", "baseCents": "'),
      text.replace('"maxCents": "2"', '"maxCents": "2", "maxCents": "2"'),
      text.replace('"format": "', '"\\u0066ormat": "X", "format": "') // gleicher Schlüssel, anders geschrieben
    ];
    for (const c of cases) expect(field(parseWorkbook(c)), c.slice(0, 40)).toBe('PROJECT_FILE_INVALID:duplicateKey');
  });

  it('Formatversion als Objekt ({"toString":0} u. a.) und Objekte statt Werten: kontrollierte Ablehnung, keine Ausnahme', () => {
    const evil = ['{"toString":0}', '{"valueOf":0}', '{"toString":0,"valueOf":0}', '{"__proto__":{"x":1}}', '[1]', '"1"', 'null', 'true', '1.5', '-1'];
    for (const e of evil) {
      // AP03 (N5): Formatversion jetzt 2 – die Ersetzung muss tatsächlich greifen
      const evilText = text.replace(/"formatVersion": \d+/, `"formatVersion": ${e}`);
      expect(evilText).not.toBe(text);
      const r = parseWorkbook(evilText);
      expect(r.ok, e).toBe(false);
      expect(r.ok ? '' : r.issues[0]!.code, e).toBe('PROJECT_FILE_VERSION_UNSUPPORTED');
    }
    const inObs = ['"year": {"toString":0}', '"baseCents": {"toString":0}', '"employeeId": {"valueOf":0}', '"groupKey": ["A"]'];
    for (const e of inObs) {
      const key = e.split(':')[0]!;
      const r = parseWorkbook(text.replace(new RegExp(`${key}: [^,\\n]+`), e));
      expect(field(r), e).toBe('PROJECT_FILE_INVALID:observation');
    }
    expect(field(parseWorkbook(text.replace('"epsilon": "1/100"', '"epsilon": {"toString":0}')))).toBe('PROJECT_FILE_INVALID:settings');
  });

  it('Syntaxfehler, Tiefenbombe, Nicht-JSON-Zahlen und Steuerzeichen werden kontrolliert abgewiesen', () => {
    const bad = ['', ' ', '{', '{"a":1,}', '{"a":NaN}', '{"a":1e999}', "{'a':1}", '{"a":1}//x', '{"a":"x\u0001"}', '﻿{"a":1}', '{"a":1} {"b":2}', '[' .repeat(100_000)];
    for (const b of bad) {
      const r = parseWorkbook(b);
      expect(r.ok).toBe(false);
      expect(r.ok ? '' : r.issues[0]!.code).toBe('PROJECT_FILE_INVALID');
    }
    expect(() => parseStrictJson('['.repeat(100_000))).toThrow(JsonError);
  });

  it('Eigenschaft: beliebig veränderte Projektdateien führen nie zu einer Ausnahme', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: text.length }), fc.integer({ min: 0, max: 40 }), fc.string({ maxLength: 12 }), (pos, del, ins) => {
        const mutated = text.slice(0, pos) + ins + text.slice(pos + del);
        const r = parseWorkbook(mutated);
        expect(typeof r.ok).toBe('boolean');
      }),
      { seed: 20261215, numRuns: 400 }
    );
    fc.assert(
      fc.property(fc.jsonValue(), (v) => {
        const r = parseWorkbook(JSON.stringify({ format: 'RPBD-INSIGHT-PROJECT-FILE', formatVersion: 1, methodVersions: JSON.parse(text).methodVersions, project: v }));
        expect(typeof r.ok).toBe('boolean');
      }),
      { seed: 20261215, numRuns: 300 }
    );
  });

  it('strikter Parser = JSON.parse für gültiges JSON ohne doppelte Schlüssel', () => {
    fc.assert(
      fc.property(fc.jsonValue(), (v) => {
        const s = JSON.stringify(v);
        expect(JSON.stringify(parseStrictJson(s))).toBe(JSON.stringify(JSON.parse(s)));
      }),
      { seed: 20261215, numRuns: 300 }
    );
    const o = parseStrictJson('{"__proto__":{"polluted":1},"toString":0}') as Record<string, unknown>;
    expect(Object.getPrototypeOf(o)).toBeNull();
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

// ---------------------------------------------------------------------------------------------
describe('Ergänzende Absicherungen (N4)', () => {
  it('E-07/E-12: Übernahme nur mit ausdrücklicher Bestätigung genau der Vorschau-Einstellungen', () => {
    const pv = importFile(enc('Gruppe;Mitarbeiter-ID;Jahr;Grundgehalt p.a.;Zulagen p.a.\nA;1;2026;50.000,00;0\nA;2;2026;60.000,00;0\n'), { fileName: 'a.csv', locale: 'de', idMode: 'perGroup' });
    expect(pv.ok).toBe(true);
    expect(codes(commitConfirmed(null, pv, 'replace', null) as never)).toEqual(['IMPORT_NOT_CONFIRMED']);
    expect(codes(commitConfirmed(null, pv, 'replace', { locale: 'en', idMode: 'perGroup' }) as never)).toEqual(['IMPORT_NOT_CONFIRMED']);
    expect(codes(commitConfirmed(null, pv, 'replace', { locale: 'de', idMode: 'global' }) as never)).toEqual(['IMPORT_NOT_CONFIRMED']);
    expect(commitConfirmed(null, pv, 'replace', { locale: 'de', idMode: 'perGroup' }).ok).toBe(true);
  });

  it('Aggregatmodus: Median mit halbem Cent erfassbar, exakt angezeigt und fachlich geprüft', () => {
    expect(parseMedian2('50.000,005', 'de')).toEqual({ ok: true, median2: 10_000_001n });
    expect(parseMedian2('50,000.005', 'en')).toEqual({ ok: true, median2: 10_000_001n });
    expect(parseMedian2('50.000,00', 'de')).toEqual({ ok: true, median2: 10_000_000n });
    expect(parseMedian2('50.000,003', 'de')).toEqual({ ok: false, code: 'AMOUNT_TOO_MANY_DECIMALS' });
    expect(parseMedian2('-1,005', 'de').ok).toBe(false);
    // n = 2: Median = (Min + Max) / 2 = 50.000,005 € → gültig
    const rows: AggregateRow[] = [{ groupKey: 'A', year: 2026, basis: 'TOTAL', n: 2, minCents: 4_000_000n, median2Cents: 10_000_001n, maxCents: 6_000_001n }];
    expect(validateAggregates(rows)).toEqual([]);
    const v = aggregateOverview(rows, DEFAULT_SETTINGS);
    expect(eq(v.groups[0]!.years[0]!.rpbd!, rat(2_000_001n * 2n, 10_000_001n))).toBe(true);
    // ungerades n: Median ist ein Einzelwert, ein halber Cent ist widersprüchlich
    const odd = aggregateOverview([{ ...rows[0]!, n: 3 }], DEFAULT_SETTINGS);
    expect(odd.groups[0]!.years[0]!.reasons).toContain('AGGREGATE_INCONSISTENT');
    expect(fmtEuroExact(rat(10_000_001n, 2n), 'de')).toBe('50.000,005 €');
    expect(fmtEuroExact(rat(10_000_000n, 2n), 'de')).toBe('50.000,00 €');
  });

  it('Entscheidung 7: gespeicherte Wahl, sonst erste unterstützte Browsersprache, sonst Englisch', () => {
    expect(pickLang('de', ['en-US'])).toBe('de');
    expect(pickLang(null, ['fr-FR', 'de-AT', 'en'])).toBe('de');
    expect(pickLang(null, ['EN-gb'])).toBe('en');
    expect(pickLang(null, ['fr-FR', 'es'])).toBe('en');
    expect(pickLang(null, [])).toBe('en');
  });
});
