/**
 * AP04.1 §8 – ergänzende Privacy-Tests: verschiedene Prozentregeln, Cent-Rundung, BASE und TOTAL mit unveränderten
 * Zulagen, mehrere Projektstände, gleichzeitige Nutzung aller geschützten Ausgabekanäle.
 */
import { describe, expect, it } from 'vitest';
import { fingerprintOf, type SavedScenario } from '../../src/app/scenarios';
import { DEFAULT_SETTINGS } from '../../src/app/settings';
import type { Observation, Project } from '../../src/domain/types';
import { renderDoc } from '../../src/export/doc';
import { docToHtml } from '../../src/export/html';
import { ledgerToJson, parseLedger } from '../../src/privacy/ledger';
import type { PrivacySafeResult } from '../../src/privacy/types';
import { buildPrompt } from '../../src/protected/prompt';
import { ALL_CONTENTS, buildProtectedDoc, defaultSelection } from '../../src/protected/report';
import { makeLocalizer, promptLocalizer } from '../../src/ui/localizer';
import { ok, project, release, source } from './helpers';

/** Unabhängige Rechnung: Erhöhung je Person auf ganze Cent, halbe Cent von null weg (N5). */
const raise = (cents: bigint, bp: number): bigint => {
  const q = cents * BigInt(10_000 + bp);
  return q % 10_000n >= 5_000n ? q / 10_000n + 1n : q / 10_000n;
};
/** Unabhängige RPBD in ganzen Prozent (kaufmännisch) aus Cent-Beträgen. */
function rpbdPercent(values: readonly bigint[]): number {
  const s = [...values].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const n = s.length;
  const med2 = n % 2 === 1 ? 2n * s[(n - 1) / 2]! : s[n / 2 - 1]! + s[n / 2]!;
  const num = (s[n - 1]! - s[0]!) * 2n * 100n;
  const q = num / med2;
  return Number(2n * (num % med2) >= med2 ? q + 1n : q);
}

// 12 Personen mit krummen Cent-Beträgen und unveränderten Zulagen; beide Jahre identische Personen
const pays = [33_333_33n, 41_111_11n, 45_555_55n, 47_777_77n, 50_000_01n, 52_345_67n, 55_555_55n, 58_888_89n, 61_234_57n, 66_666_67n, 70_707_07n, 88_888_89n];
const allowance = (i: number): bigint => BigInt((i % 4) * 150_000 + 99);
const obs = (year: number, drift: bigint): Observation[] => pays.map((c, i) => ({ groupKey: 'A', employeeId: `P${i}`, year, baseCents: c + drift, allowanceCents: allowance(i) }));
const p: Project = project([...obs(2025, 0n), ...obs(2026, 1_234n)]);
const scenario = (id: string, bp: number): SavedScenario => {
  const spec = { baselineYear: 2026, groups: [{ groupKey: 'A', rule: { kind: 'percent' as const, basisPoints: bp } }], hires: [] };
  return { id, name: id, spec, baselineFingerprint: fingerprintOf(p, spec) };
};
const RULES = [1, 50, 300, 1_000];

describe('Prozentregeln und Cent-Rundung', () => {
  for (const basis of ['BASE', 'TOTAL'] as const) {
    it(`${basis}: Szenariowerte entsprechen der unabhängigen Rechnung (Erhöhung nur des Grundgehalts, Zulagen unverändert)`, () => {
      const scenarios = RULES.map((bp, i) => scenario(`S${i + 1}`, bp));
      const r = ok(release(source(p, { ...DEFAULT_SETTINGS, basis }, scenarios), { from: 2026, to: 2026 }));
      const base26 = obs(2026, 1_234n);
      const actual = rpbdPercent(base26.map((o) => o.baseCents + (basis === 'TOTAL' ? o.allowanceCents! : 0n)));
      expect(r.result.groups[0]!.levels[0]!.value).toEqual({ s: 'released', v: actual });
      for (const [i, bp] of RULES.entries()) {
        const sg = r.result.scenarios.find((s) => s.id === `S${i + 1}`)!.groups[0]!;
        const expected = rpbdPercent(base26.map((o) => raise(o.baseCents, bp) + (basis === 'TOTAL' ? o.allowanceCents! : 0n)));
        if (sg.level.s === 'released') expect(sg.level.v, `S${i + 1} Niveau`).toBe(expected);
        expect(sg.bp).toBe(bp);
      }
      // mehrere Szenarien auf derselben Baseline: das Protokoll bleibt semantisch gültig (keine geschützte Kante ableitbar)
      expect(parseLedger(JSON.parse(JSON.stringify(ledgerToJson(r.ledger))), 4).ok).toBe(true);
    });
  }
  it('BASE und TOTAL: nach der ersten Freigabe ist die Basis gebunden', () => {
    const first = ok(release(source(p, { ...DEFAULT_SETTINGS, basis: 'BASE' })));
    expect(release(source(p, { ...DEFAULT_SETTINGS, basis: 'TOTAL' }), {}, first.ledger)).toEqual({ ok: false, refused: 'BASIS_LOCKED' });
  });
});

describe('alle geschützten Ausgabekanäle gleichzeitig: nur Werte der einen Freigabe', () => {
  const pct = (s: string): number[] => [...s.matchAll(/([+\-−]?\d[\d.]*) ?%/g)].map((m) => Number(m[1]!.replace(/\./g, '').replace('−', '-')));
  const pp = (s: string): number[] => [...s.matchAll(/([+\-−]?\d[\d.]*) ?Pp/g)].map((m) => Number(m[1]!.replace(/\./g, '').replace('−', '-')));
  function allowed(r: PrivacySafeResult): { pct: Set<number>; pp: Set<number> } {
    const lv = r.groups.flatMap((g) => g.levels.flatMap((l) => (l.value.s === 'released' ? [l.value.v] : [])));
    const sv = r.scenarios.flatMap((s) => s.groups.flatMap((g) => (g.level.s === 'released' ? [g.level.v] : [])));
    const dv = r.groups.flatMap((g) => g.deltas.flatMap((d) => (d.value.s === 'released' ? [d.value.v] : [])));
    const sd = r.scenarios.flatMap((s) => s.groups.flatMap((g) => (g.delta.s === 'released' ? [g.delta.v] : [])));
    // 1 % / 1 Pp: Auflösung; Prozentregeln der Szenarien in Prozent; ε
    return { pct: new Set([...lv, ...sv, 1, ...r.scenarios.flatMap((s) => s.groups.map((g) => g.bp / 100))]), pp: new Set([...dv, ...sd, 1, r.epsilonPp, -r.epsilonPp]) };
  }
  it('Kommunikationsansicht, Bericht (HTML), Interpretation und Prompt enthalten keine anderen Prozent- oder Pp-Werte', () => {
    const scenarios = [scenario('S1', 300), scenario('S2', 1_000)];
    const p2 = project([...obs(2025, 0n), ...obs(2026, 1_234n), ...pays.slice(0, 11).map((c, i) => ({ groupKey: 'A', employeeId: `P${i}`, year: 2024, baseCents: c - 500n, allowanceCents: allowance(i) }))]);
    const src = source(p2, { ...DEFAULT_SETTINGS, basis: 'BASE' }, scenarios.map((s) => ({ ...s, baselineFingerprint: fingerprintOf(p2, s.spec) })));
    const r = ok(release(src)).result;
    const de = makeLocalizer('de');
    const sel = defaultSelection(r);
    // Achsenbeschriftungen der Diagramme sind gerundete Skalenwerte aus den freigegebenen Werten, keine Kennzahlen: ausgenommen
    const comm = renderDoc(buildProtectedDoc(r, sel, ALL_CONTENTS, de, 'communication'), de);
    const channels = [
      JSON.stringify({ ...comm, blocks: comm.blocks.filter((b) => b.t !== 'chart') }),
      docToHtml(renderDoc(buildProtectedDoc(r, sel, ALL_CONTENTS, de, 'report'), de)).replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<style>[\s\S]*?<\/style>/g, ''),
      buildPrompt(r, { selection: sel, answerLang: 'de', includeSeries: true }, promptLocalizer('de'))
    ];
    const ok2 = allowed(r);
    for (const c of channels) {
      for (const v of pct(c)) expect(ok2.pct.has(Math.abs(v)) || ok2.pct.has(v), `${v} % in …${c.slice(Math.max(0, c.search(new RegExp(`${v}\u00a0?%`)) - 200), c.search(new RegExp(`${v}\u00a0?%`)) + 20)}`).toBe(true);
      for (const v of pp(c)) expect(ok2.pp.has(v), `${v} Pp`).toBe(true);
    }
    // nicht freigegebene Werte erscheinen als Text, nie als Zahl
    expect(r.groups[0]!.levels.some((l) => l.value.s === 'withheld')).toBe(true);
  });
});
