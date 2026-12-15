/**
 * Golden-Master-Regression gegen die unabhängige AP00-Referenz (reference/expected_values.json).
 * Spez. §10.1 + Nachtrag N1.3 Nr. 1 (PAPER-1 und BASE verbindlich). Vergleiche sind EXAKT (Brüche), wo vorhanden.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { analyze, DEFAULT_OPTIONS } from '../../src/engine/analyze';
import { fixedCohort } from '../../src/engine/cohort';
import { commitImport, importFile } from '../../src/import/pipeline';
import { div, eq, rat, toFixed, toFractionString, type Rational } from '../../src/math/rational';
import type { AnalysisOptions, Basis, GroupResult, Project } from '../../src/domain/types';
import { fixture, PAPER_1, project } from '../helpers/build';

const E = JSON.parse(readFileSync(new URL('../../reference/expected_values.json', import.meta.url), 'utf8'));

/** Python-Fraction-Darstellung ("6/17", "13/10", "0") → Rational. */
function py(s: string): Rational {
  const [n, d] = s.split('/');
  return rat(BigInt(n!), BigInt(d ?? '1'));
}
const opts = (basis: Basis): AnalysisOptions => ({ ...DEFAULT_OPTIONS, basis });
const NAME_TO_REF: Record<string, string> = { 'PS-Senior Consultants': 'A', 'R&D-UX': 'B', A: 'A', B: 'B' };

function expectMatchesReference(groups: readonly GroupResult[], ref: Record<string, Record<string, any>>, label: string): number {
  let checks = 0;
  for (const g of groups) {
    const refG = ref[NAME_TO_REF[g.label] ?? g.label]!;
    expect(refG, `${label}: Gruppe ${g.label}`).toBeDefined();
    expect(g.years.map((y) => String(y.year))).toEqual(Object.keys(refG));
    for (const y of g.years) {
      const r = refG[String(y.year)];
      expect(y.n, `${label} ${g.label} ${y.year} n`).toBe(r.n);
      expect(toFractionString(y.rpbd!), `${label} ${g.label} ${y.year} RPBD`).toBe(toFractionString(py(r.rpbd_exact)));
      expect(toFixed(div(y.median!, rat(100n)), 2), `${label} ${g.label} ${y.year} Median (EUR)`).toBe(r.median);
      checks += 3;
      if (r.delta_exact) {
        const d = g.deltas.find((x) => x.toYear === y.year)!;
        expect(eq(d.value!, py(r.delta_exact)), `${label} ${g.label} ${y.year} Δ`).toBe(true);
        expect(d.classification).toBe(r['class_eps_0.01']);
        checks += 2;
      }
    }
  }
  return checks;
}

function importTemplate(idMode: 'perGroup' | 'global' = 'perGroup') {
  return importFile(fixture('RPBD_Eingabevorlage.xlsx'), { fileName: 'RPBD_Eingabevorlage.xlsx', locale: 'de', idMode });
}
function projectFrom(preview: ReturnType<typeof importTemplate>): Project {
  const c = commitImport(null, preview, 'replace');
  if (!c.ok) throw new Error('commit failed');
  return c.project;
}

describe('Spez. 10.1 – Eingabevorlage (Import der Originaldatei)', () => {
  const preview = importTemplate();
  it('Import fehlerfrei: 17 Beobachtungen, 2 Gruppen, 2025–2027', () => {
    expect(preview.issues.filter((i) => i.severity === 'error')).toEqual([]);
    expect(preview.ok).toBe(true);
    expect(preview.format).toBe('xlsx-long');
    expect(preview.stats).toEqual({ records: 17, observations: 17, groups: 2, yearMin: 2025, yearMax: 2027 });
  });
  it('TOTAL entspricht exakt der Referenz', () => {
    expect(expectMatchesReference(analyze(projectFrom(preview), opts('TOTAL')).groups, E.T10_1_template_TOTAL, 'TOTAL')).toBeGreaterThan(20);
  });
  it('BASE entspricht exakt der Referenz (N1.3 Nr. 1)', () => {
    expect(expectMatchesReference(analyze(projectFrom(preview), opts('BASE')).groups, E.T10_1_template_BASE, 'BASE')).toBeGreaterThan(20);
  });
  it('E-07: globaler ID-Modus erkennt MA1–MA3 in beiden Gruppen und schlägt „je Gruppe“ vor', () => {
    const g = importTemplate('global');
    expect(g.ok).toBe(false);
    expect(g.suggestions.idMode).toBe('perGroup');
    expect(g.issues.filter((i) => i.code === 'ID_MULTI_GROUP_SAME_YEAR').length).toBe(8); // je Zweitvorkommen: 2025: MA1, MA2; 2026: MA1–MA3; 2027: MA1–MA3
  });
});

describe('Legacy-Blockformat – korrigiertes Berechnungsbeispiel', () => {
  const preview = importFile(fixture('RGE_Berechnungsbeispiel_korrigiert.xlsx'), { fileName: 'RGE.xlsx', locale: 'de', idMode: 'perGroup' });
  it('wird als Blockformat erkannt, Summenspalten ignoriert', () => {
    expect(preview.ok).toBe(true);
    expect(preview.format).toBe('xlsx-legacy-block');
    expect(preview.issues.map((i) => i.code)).toEqual(expect.arrayContaining(['LEGACY_BLOCK_FORMAT', 'LEGACY_SUM_COLUMN_IGNORED']));
  });
  it('liefert dieselben Beobachtungen wie die Langformat-Vorlage', () => {
    const strip = (p: Project) => p.observations.map((o) => `${o.groupKey}|${o.employeeId}|${o.year}|${o.baseCents}|${o.allowanceCents}`).sort();
    expect(strip(projectFrom(preview))).toEqual(strip(projectFrom(importTemplate())));
  });
  it('TOTAL entspricht exakt der Referenz', () => {
    expectMatchesReference(analyze(projectFrom(preview), opts('TOTAL')).groups, E.T10_1_template_TOTAL, 'Block');
  });
});

describe('PAPER-1 – Logara (2026), Tabellen 3–6 (N1.3 Nr. 1)', () => {
  const res = analyze(project(PAPER_1), opts('TOTAL'));
  it('entspricht exakt der Referenz', () => {
    expectMatchesReference(res.groups, E.PAPER_TOTAL, 'PAPER');
  });
  it('reproduziert die gedruckten Tabellenwerte (3 Nachkommastellen)', () => {
    const printed: Record<string, string[]> = { A: ['0.333', '0.379', '0.333'], B: ['0.120', '0.085', '0.048'] };
    const deltas: Record<string, string[]> = { A: ['0.046', '-0.046'], B: ['-0.035', '-0.036'] };
    for (const g of res.groups) {
      expect(g.years.map((y) => toFixed(y.rpbd!, 3))).toEqual(printed[g.groupKey]);
      expect(g.deltas.map((d) => toFixed(d.value!, 3))).toEqual(deltas[g.groupKey]);
    }
  });
});

describe('C01 – feste Kohorte (Spez. §4.3, §10.1)', () => {
  const p = projectFrom(importTemplate());
  const groupA = p.groups.find((g) => g.label === 'PS-Senior Consultants')!.key;
  it('A 2025–2027: MA1, MA2; 6/17 → 6/17 → 2/7; kumulativ −8/119', () => {
    const c = fixedCohort(p, groupA, 2025, 2027, opts('TOTAL'));
    expect(c.memberKeys.map((k) => k.split('\u0000')[1])).toEqual(['MA1', 'MA2']);
    expect(c.years.map((y) => toFractionString(y.rpbd!))).toEqual(['6/17', '6/17', '2/7']);
    expect(toFractionString(c.cumulative!)).toBe('-8/119');
    const ref = E.C01_fixed_cohort_A_2025_2027;
    expect(c.years.map((y) => toFixed(y.rpbd!, 12))).toEqual(Object.values(ref.years).map((y: any) => y.rpbd));
    expect(toFixed(c.cumulative!, 12)).toBe(ref.cum_delta);
    expect(c.years.map((y) => [y.nFixed, y.nDynamic])).toEqual([[2, 2], [2, 3], [2, 3]]);
  });
  it('A 2026–2027 ist ein anderes Intervall: MA1–MA3, 13/10 → 1/3', () => {
    const c = fixedCohort(p, groupA, 2026, 2027, opts('TOTAL'));
    expect(c.members).toBe(3);
    expect(c.years.map((y) => toFractionString(y.rpbd!))).toEqual(['13/10', '1/3']);
    expect(toFixed(c.cumulative!, 12)).toBe(E.C01b_fixed_cohort_A_2026_2027.cum_delta);
  });
});

describe('PAPER-1 als CSV-Fixture (für die Gegenprüfung)', () => {
  it('Import der CSV ergibt exakt die Paper-Beobachtungen', () => {
    const p = importFile(fixture('PAPER-1.csv'), { fileName: 'PAPER-1.csv', locale: 'de', idMode: 'perGroup' });
    expect(p.ok).toBe(true);
    const key = (o: { groupKey: string; employeeId: string; year: number; baseCents: bigint; allowanceCents: bigint | null }) => `${o.groupKey}|${o.employeeId}|${o.year}|${o.baseCents}|${o.allowanceCents}`;
    expect(p.observations.map(key).sort()).toEqual(PAPER_1.map(key).sort());
  });
});

describe('Kompatibilität: von LibreOffice Calc geschriebene XLSX (N1.3 Nr. 2)', () => {
  it('PAPER-1 (aus CSV nach XLSX konvertiert) ergibt dieselben Werte', () => {
    const p = importFile(fixture('PAPER-1_libreoffice.xlsx'), { fileName: 'PAPER-1_libreoffice.xlsx', locale: 'de', idMode: 'perGroup' });
    expect(p.issues.filter((i) => i.severity === 'error')).toEqual([]);
    const c = commitImport(null, p, 'replace');
    if (!c.ok) throw new Error('commit');
    expectMatchesReference(analyze(c.project, opts('TOTAL')).groups, E.PAPER_TOTAL, 'PAPER-LO');
  });
  it('Eingabevorlage (durch LibreOffice neu gespeichert) ergibt dieselben Werte (TOTAL und BASE)', () => {
    const p = importFile(fixture('RPBD_Eingabevorlage_libreoffice.xlsx'), { fileName: 'x.xlsx', locale: 'de', idMode: 'perGroup' });
    expect(p.issues.filter((i) => i.severity === 'error')).toEqual([]);
    const c = commitImport(null, p, 'replace');
    if (!c.ok) throw new Error('commit');
    expectMatchesReference(analyze(c.project, opts('TOTAL')).groups, E.T10_1_template_TOTAL, 'TPL-LO');
    expectMatchesReference(analyze(c.project, opts('BASE')).groups, E.T10_1_template_BASE, 'TPL-LO');
  });
});
