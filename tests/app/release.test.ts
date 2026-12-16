/** Freigabe im Arbeitsbereich (AP04): Standardkonfiguration ohne Daten, Aggregatmodus, Bezeichnungen im Stempel, Ablehnung. */
import { describe, expect, it } from 'vitest';
import { defaultConfig, makeRelease, protectedResult, releaseStamp, releaseStatus, releaseYears, setReleaseConfig } from '../../src/app/release';
import { initialWorkspace, loadDemo, relabelDemo, setAggregates, startAggregate } from '../../src/app/workspace';

describe('Freigabekonfiguration', () => {
  it('ohne Daten: keine Jahre, keine Gruppen; der Filter lehnt ab, ohne Protokoll zu ändern', () => {
    expect(releaseYears(initialWorkspace)).toEqual([]);
    const c = defaultConfig(initialWorkspace);
    expect(c.from).toBe(c.to);
    expect(c.groups).toEqual([]);
    const r = makeRelease(initialWorkspace);
    expect(r.ok).toBe(false);
    expect(r.ws.privacy).toBe(initialWorkspace.privacy);
  });
  it('Zeitraum höchstens zehn Jahre, endet im jüngsten Jahr', () => {
    const row = (year: number) => ({ groupKey: 'A', year, basis: 'BASE' as const, n: 20, minCents: 4_000_000n, median2Cents: 10_000_000n, maxCents: 7_000_000n });
    const ws = setAggregates(startAggregate(initialWorkspace), Array.from({ length: 12 }, (_, i) => row(2015 + i)));
    expect(releaseYears({ ...ws, settings: { ...ws.settings, basis: 'BASE' } })).toHaveLength(12);
    expect(releaseYears({ ...ws, settings: { ...ws.settings, basis: 'TOTAL' } })).toEqual([]);
    const c = defaultConfig({ ...ws, settings: { ...ws.settings, basis: 'BASE' } });
    expect([c.from, c.to]).toEqual([2017, 2026]);
  });
  it('k unter 10 → Ablehnung CONFIG_INVALID; Protokoll und aktuelle Freigabe bleiben unverändert', () => {
    const ws = setReleaseConfig(loadDemo(initialWorkspace, 'de'), { k: 9 });
    const r = makeRelease(ws);
    expect(r).toMatchObject({ ok: false, refused: 'CONFIG_INVALID' });
    expect(protectedResult(r.ws)).toBeNull();
  });
});

describe('Stempel der Freigabe', () => {
  it('Bezeichnungen gehen nur im Bezeichnungsmodus in den Stempel ein', () => {
    const de = loadDemo(initialWorkspace, 'de');
    const en = relabelDemo(de, 'en');
    expect(releaseStamp(en)).toBe(releaseStamp(de));
    const deL = setReleaseConfig(de, { labelMode: 'labels', labelsConfirmed: true });
    const enL = setReleaseConfig(en, { labelMode: 'labels', labelsConfirmed: true });
    expect(releaseStamp(enL)).not.toBe(releaseStamp(deL));
    const done = makeRelease(deL);
    expect(done.ok && releaseStatus(done.ws).status).toBe('current');
    expect(done.ok && releaseStatus(relabelDemo(done.ws, 'en')).status).toBe('outdated');
  });
});
