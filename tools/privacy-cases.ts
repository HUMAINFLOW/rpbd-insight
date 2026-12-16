/** Lädt die synthetischen Fälle des Privacy-Filters (tests/fixtures/privacy_cases.json) als PrivacyInput und Konfiguration. */
import { readFileSync } from 'node:fs';
import { parseFractionString } from '../src/math/rational';
import type { PrivacyInput, ReleaseConfig } from '../src/privacy/types';

interface RawGroup {
  key: string;
  label: string;
  breaks: number[];
  years: { year: number; n: number; rpbd: string | null; fp: string }[];
  pairs: { from: number; to: number; joined: number; left: number }[] | null;
  fixed: { from: number; to: number; members: number; years: { year: number; rpbd: string | null; outside: number; fp: string }[] } | null;
}
interface RawCase {
  id: string;
  title: string;
  mode: 'individual' | 'aggregate';
  groups: RawGroup[];
  config: { k: number; epsilonPp: number; from: number; to: number; views: Record<string, 'dynamic' | 'fixed'>; aggregateConfirmed: string[] };
  expected: Record<string, { levels: Record<string, number | 'W'>; deltas: Record<string, [number, string] | 'W'> }>;
}
export interface PrivacyCase {
  readonly id: string;
  readonly title: string;
  readonly input: PrivacyInput;
  readonly config: ReleaseConfig;
  readonly expected: RawCase['expected'];
}

const fr = (s: string | null) => (s === null ? null : parseFractionString(s.includes('/') ? s : `${s}/1`));

export function loadPrivacyCases(path = new URL('../tests/fixtures/privacy_cases.json', import.meta.url)): PrivacyCase[] {
  const raw = JSON.parse(readFileSync(path, 'utf8')) as { cases: RawCase[] };
  return raw.cases.map((c) => ({
    id: c.id,
    title: c.title,
    expected: c.expected,
    input: {
      mode: c.mode,
      basis: 'BASE',
      idMode: c.mode === 'individual' ? 'global' : null,
      groupOrder: c.groups.map((g) => g.key),
      scenarios: [],
      cross: [],
      groups: c.groups.map((g) => ({
        key: g.key,
        label: g.label,
        breaks: g.breaks,
        years: g.years.map((y) => ({ year: y.year, n: y.n, rpbd: fr(y.rpbd), fp: y.fp })),
        pairs: g.pairs,
        fixed: g.fixed ? { ...g.fixed, years: g.fixed.years.map((y) => ({ ...y, rpbd: fr(y.rpbd) })) } : null
      }))
    },
    config: { ...c.config, groups: c.groups.map((g) => g.key), labelMode: 'codes', labelsConfirmed: null, scenarios: [] }
  }));
}
