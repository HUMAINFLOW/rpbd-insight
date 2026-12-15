/**
 * Leistung (Spez. §9.2): 20.000 gültige Beobachtungen, übliche Analyse < 1 s.
 * Schwellen bewusst großzügig gegen Flakiness; gemessene Werte werden nach out/perf.json geschrieben.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { analyze, DEFAULT_OPTIONS } from '../../src/engine/analyze';
import { fixedCohort } from '../../src/engine/cohort';
import { baselineFingerprint } from '../../src/simulate/fingerprint';
import { simulate } from '../../src/simulate/simulate';
import { commitImport, importFile } from '../../src/import/pipeline';
import { enc, obs, project, xlsxLong } from '../helpers/build';
import type { Observation } from '../../src/domain/types';

// deterministischer Pseudozufall (LCG), keine Math.random-Abhängigkeit
function lcg(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32);
}

describe('Leistung', () => {
  const rnd = lcg(42);
  const observations: Observation[] = [];
  for (let g = 0; g < 20; g++) for (let y = 2022; y < 2027; y++) for (let p = 0; p < 200; p++) observations.push(obs(`G${g}`, `P${p}`, y, 40000 + Math.floor(rnd() * 60000), Math.floor(rnd() * 3000)));
  const perf: Record<string, number> = {};

  it('Analyse von 20.000 Beobachtungen (20 Gruppen × 5 Jahre × 200 Personen)', () => {
    const t0 = performance.now();
    const r = analyze(project(observations), DEFAULT_OPTIONS);
    perf.analyze20k_ms = Math.round(performance.now() - t0);
    expect(r.groups).toHaveLength(20);
    expect(perf.analyze20k_ms).toBeLessThan(3000);
  });
  it('Simulation (AP03): alle 20 Gruppen im Baseline-Jahr, Prozentregel, 200 Neueinstellungen; Prüfsumme', () => {
    const p = project(observations);
    const spec = {
      baselineYear: 2026,
      groups: Array.from({ length: 20 }, (_, g) => ({ groupKey: `G${g}`, rule: { kind: 'percent' as const, basisPoints: 275 } })),
      hires: Array.from({ length: 200 }, (_, i) => ({ id: `H${i + 1}`, groupKey: `G${i % 20}`, baseCents: 5_000_000n + BigInt(i), allowanceCents: 0n }))
    };
    const t0 = performance.now();
    const r = simulate(p, spec, DEFAULT_OPTIONS);
    perf.simulate20g_ms = Math.round(performance.now() - t0);
    const t1 = performance.now();
    baselineFingerprint(p, 2026, spec.groups.map((g) => g.groupKey));
    perf.fingerprint4k_ms = Math.round(performance.now() - t1);
    expect(r.groups).toHaveLength(20);
    expect(perf.simulate20g_ms).toBeLessThan(3000);
    expect(perf.fingerprint4k_ms).toBeLessThan(2000);
  });
  it('feste Kohorte über 5 Jahre für alle 20 Gruppen', () => {
    const p = project(observations);
    const t0 = performance.now();
    for (let g = 0; g < 20; g++) fixedCohort(p, `G${g}`, 2022, 2026);
    perf.cohort20_ms = Math.round(performance.now() - t0);
    expect(perf.cohort20_ms).toBeLessThan(3000);
  });
  it('CSV-Import von 20.000 Zeilen', () => {
    const text = 'Gruppe;Mitarbeiter-ID;Jahr;Grundgehalt p.a.;Zulagen p.a.\n' + observations.map((o) => `${o.groupKey};${o.employeeId};${o.year};${o.baseCents / 100n};${(o.allowanceCents ?? 0n) / 100n}`).join('\n');
    const t0 = performance.now();
    const pv = importFile(enc(text), { fileName: 'x.csv', locale: 'de', idMode: 'perGroup' });
    perf.importCsv20k_ms = Math.round(performance.now() - t0);
    expect(pv.ok).toBe(true);
    expect(commitImport(null, pv, 'replace').ok).toBe(true);
    expect(perf.importCsv20k_ms).toBeLessThan(10000);
  });
  it('XLSX-Import von 20.000 Zeilen', () => {
    const x = xlsxLong(observations.map((o) => [o.groupKey, o.employeeId, o.year, Number(o.baseCents / 100n), Number((o.allowanceCents ?? 0n) / 100n)]) as never[][]);
    const t0 = performance.now();
    const pv = importFile(x, { fileName: 'x.xlsx', locale: 'de', idMode: 'perGroup' });
    perf.importXlsx20k_ms = Math.round(performance.now() - t0);
    perf.importXlsx20k_bytes = x.length;
    expect(pv.ok).toBe(true);
    expect(perf.importXlsx20k_ms).toBeLessThan(15000);
    mkdirSync('out', { recursive: true });
    writeFileSync('out/perf.json', JSON.stringify(perf, null, 1));
  });
});
