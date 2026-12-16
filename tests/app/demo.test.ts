/** E-09: deterministische, synthetische Demodaten mit den geforderten Eigenschaften. */
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { DEMO_SEED, DEMO_YEARS, demoProject, mulberry32 } from '../../src/app/demo';
import { serializeWorkbook } from '../../src/app/projectFile';
import { DEFAULT_SETTINGS } from '../../src/app/settings';
import { buildOverview } from '../../src/app/viewmodel';
import { validateProject } from '../../src/domain/validate';
import { analyze, DEFAULT_OPTIONS } from '../../src/engine/analyze';

const sha = (s: string) => createHash('sha256').update(s).digest('hex');
const ser = (lang: 'de' | 'en') => serializeWorkbook({ project: demoProject(lang), aggregates: [], settings: DEFAULT_SETTINGS }, 'test');

describe('Demodaten (E-09)', () => {
  it('deterministisch: gleicher Seed → byteweise gleiche Projektdatei; Referenz-Hash fixiert', () => {
    expect(ser('de')).toBe(ser('de'));
    // AP03 (N5): Formatversion 2 ergänzt nur „scenarios“, AP04 (N7) „privacy“ (Version 3), AP04.1 (N8) ändert nur „privacy“
    // (Version 4). Ohne diese Ergänzungen ist die Datei byteweise die von AP02 – der ursprüngliche Referenz-Hash bleibt Prüfmaßstab.
    const asV2 = ser('de').replace('"formatVersion": 4', '"formatVersion": 2').replace(/,\n "privacy": \{[\s\S]*\n \}\n\}\n$/, '\n}\n');
    const asV1 = asV2.replace('"formatVersion": 2', '"formatVersion": 1').replace(',\n "scenarios": []', '');
    expect(asV1).not.toBe(ser('de'));
    expect(sha(asV1)).toBe(DEMO_HASH_DE);
    expect(sha(asV2)).toBe(DEMO_HASH_DE_V2);
    expect(sha(ser('de'))).toBe(DEMO_HASH_DE_V4);
  });
  it('anderer Seed → andere Daten; PRNG im Bereich [0, 1)', () => {
    expect(demoProject('de', DEMO_SEED + 1).observations).not.toEqual(demoProject('de').observations);
    const r = mulberry32(1);
    for (let i = 0; i < 1000; i++) {
      const x = r();
      expect(x >= 0 && x < 1).toBe(true);
    }
  });
  it('Werte sind unabhängig von der Sprache; nur Bezeichnungen sind übersetzt', () => {
    const de = demoProject('de');
    const en = demoProject('en');
    expect(en.observations).toEqual(de.observations);
    expect(en.groups.map((g) => g.label)).not.toEqual(de.groups.map((g) => g.label));
  });
  it('gültig nach zentraler Validierung; ≥ 3 Gruppen; 5 Jahre; n je Gruppenjahr 12–40', () => {
    const p = demoProject('de');
    expect(validateProject(p)).toEqual([]);
    expect(p.groups.length).toBeGreaterThanOrEqual(3);
    const years = new Set(p.observations.map((o) => o.year));
    expect([...years].sort()).toEqual([...DEMO_YEARS]);
    const n = new Map<string, number>();
    for (const o of p.observations) n.set(`${o.groupKey}|${o.year}`, (n.get(`${o.groupKey}|${o.year}`) ?? 0) + 1);
    for (const v of n.values()) expect(v >= 12 && v <= 40).toBe(true);
  });
  it('enthält Zu-/Abgänge, Gruppenwechsel, Ausreißer, Jahreslücke, Strukturbruch und unbekannte Zulagen', () => {
    const p = demoProject('de');
    const o = buildOverview(p, DEFAULT_SETTINGS);
    expect(o.quality.compositionChanges).toBeGreaterThan(4);
    expect(o.quality.gaps).toEqual([{ group: 'DEMO-LOG', year: 2024 }]);
    expect(o.quality.breaks).toEqual([{ group: 'DEMO-SVC', year: 2025 }]);
    expect(o.quality.unknownAllowances).toBe(2);
    expect(o.quality.notComputable).toEqual([{ group: 'DEMO-LOG', year: 2023, reasons: ['MISSING_COMPONENT'] }]);
    // Gruppenwechsel: dieselbe ID in zwei Gruppen in verschiedenen Jahren
    const groupsById = new Map<string, Set<string>>();
    for (const x of p.observations) groupsById.set(x.employeeId, (groupsById.get(x.employeeId) ?? new Set()).add(x.groupKey));
    expect([...groupsById.values()].filter((s) => s.size > 1)).toHaveLength(1);
    // Ausreißer: RPBD springt, der robuste Quantilindikator kaum
    const swe = analyze(p, DEFAULT_OPTIONS).groups.find((g) => g.groupKey === 'DEMO-SWE')!;
    const d25 = swe.deltas.find((d) => d.toYear === 2025)!;
    expect(d25.classification).toBe('DIVERGENCE');
    expect(Number(d25.value!.n) / Number(d25.value!.d)).toBeGreaterThan(0.3);
    expect(Math.abs(Number(d25.quantileValue!.n) / Number(d25.quantileValue!.d))).toBeLessThan(0.05);
  });
  it('Demodaten sind als synthetisch gekennzeichnet (IDs, Gruppenschlüssel, Beschreibung)', () => {
    const p = demoProject('de');
    expect(p.observations.every((o) => /^D-\d{4}$/.test(o.employeeId) && o.groupKey.startsWith('DEMO-'))).toBe(true);
    expect(p.groups.every((g) => /Synthetische Demogruppe/.test(g.description ?? ''))).toBe(true);
    expect(demoProject('en').groups.every((g) => /Synthetic demo group/.test(g.description ?? ''))).toBe(true);
  });
});

/** SHA-256 der Projektdatei der deutschen Demodaten (Seed 20261215). Ändert sich nur bei bewusster Änderung des Generators. */
const DEMO_HASH_DE = '73ab69b5a41c5878643402e5a2b85debc239970e4b9ac2d571086c169d44d57c';
const DEMO_HASH_DE_V2 = 'db833b777a1326a0263a69e6312c6ab44887aeea5743ab6c887e3b4a378d5dc0';
const DEMO_HASH_DE_V4 = 'b44fec910494a7a3972b5c8859cae910e38c9aacff0509f7a63580d7af3d1b11';
