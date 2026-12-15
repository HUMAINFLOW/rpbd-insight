/** Manuelle Erfassung: Entwurf nachvollziehbar und rücknehmbar; Übernahme nur nach zentraler Validierung. */
import { describe, expect, it } from 'vitest';
import { addObservation, applyDraft, confirmDraft, emptyProject, newDraft, parseObservationForm, removeObservation, revertChange, setGroup, updateAdded, updateObservation } from '../../src/app/editor';
import { demoProject } from '../../src/app/demo';
import type { Observation } from '../../src/domain/types';

const o = (groupKey: string, employeeId: string, year: number, base: bigint, allowance: bigint | null = 0n): Observation => ({ groupKey, employeeId, year, baseCents: base, allowanceCents: allowance });

describe('Entwurf', () => {
  it('Basisprojekt bleibt unverändert; Änderungen sind einzeln sichtbar und rücknehmbar', () => {
    const base = demoProject('de');
    const snapshot = JSON.stringify(base, (_, v) => (typeof v === 'bigint' ? v.toString() : v));
    let d = newDraft(base);
    d = updateObservation(d, 0, { ...base.observations[0]!, baseCents: base.observations[0]!.baseCents + 100n });
    d = removeObservation(d, 1);
    d = addObservation(d, o('DEMO-LAB', 'D-9999', 2026, 5_000_000n));
    expect(d.changes.map((c) => c.kind)).toEqual(['update', 'remove', 'add']);
    expect(applyDraft(d).observations.length).toBe(base.observations.length);
    const reverted = revertChange(d, d.changes[1]!.id);
    expect(applyDraft(reverted).observations.length).toBe(base.observations.length + 1);
    expect(JSON.stringify(base, (_, v) => (typeof v === 'bigint' ? v.toString() : v))).toBe(snapshot);
  });
  it('mehrfaches Bearbeiten derselben Zeile ergibt genau eine Änderung; Zurück auf Original entfernt sie', () => {
    const base = demoProject('de');
    let d = newDraft(base);
    d = updateObservation(d, 5, { ...base.observations[5]!, year: 2021 });
    d = updateObservation(d, 5, { ...base.observations[5]!, allowanceCents: null });
    expect(d.changes).toHaveLength(1);
    d = updateObservation(d, 5, base.observations[5]!);
    expect(d.changes).toHaveLength(0);
  });
  it('neue Gruppe erhält Metadaten; Gruppenänderung (Strukturbruch) als eigene Änderung', () => {
    let d = newDraft(emptyProject());
    d = addObservation(d, o('NEU', 'P1', 2025, 5_000_000n));
    expect(d.changes.map((c) => c.kind)).toEqual(['add', 'group']);
    d = setGroup(d, { key: 'NEU', label: 'Neue Gruppe', definitionBreaks: [2025] });
    expect(applyDraft(d).groups).toEqual([{ key: 'NEU', label: 'Neue Gruppe', definitionBreaks: [2025] }]);
    d = updateAdded(d, d.changes[0]!.id, o('NEU', 'P1', 2025, 6_000_000n));
    expect(applyDraft(d).observations[0]!.baseCents).toBe(6_000_000n);
  });
  it('Übernahme nur bei gültigem Ergebnis: Duplikat und globale ID in zwei Gruppen werden abgewiesen', () => {
    let d = newDraft(emptyProject('global'));
    d = addObservation(d, o('A', 'P1', 2025, 5_000_000n));
    d = addObservation(d, o('A', 'P1', 2025, 5_100_000n));
    let r = confirmDraft(d);
    expect(r.ok).toBe(false);
    expect(!r.ok && r.violations.map((v) => v.code)).toEqual(['DUPLICATE_KEY']);
    d = revertChange(d, d.changes[d.changes.length - 1]!.id);
    d = addObservation(d, o('B', 'P1', 2025, 5_100_000n));
    r = confirmDraft(d);
    expect(!r.ok && r.violations.map((v) => v.code)).toEqual(['ID_MULTI_GROUP_SAME_YEAR']);
    d = revertChange(d, d.changes.find((c) => c.kind === 'add' && c.obs.groupKey === 'B')!.id);
    r = confirmDraft(d);
    expect(r.ok).toBe(true);
    expect(r.ok && Object.isFrozen(r.project.observations)).toBe(true);
  });
});

describe('Eingabeformular', () => {
  const f = { groupKey: 'A', employeeId: '001', year: '2025', base: '55.000,00', allowance: '' };
  it('deutsche Zahlen, ID bleibt Text, leere Zulage = unbekannt, 0 = echte Null', () => {
    const r = parseObservationForm(f, 'de');
    expect(r).toEqual({ ok: true, obs: { groupKey: 'A', employeeId: '001', year: 2025, baseCents: 5_500_000n, allowanceCents: null } });
    const z = parseObservationForm({ ...f, allowance: '0' }, 'de');
    expect(z.ok && z.obs.allowanceCents).toBe(0n);
    expect(parseObservationForm({ ...f, base: '55,000.00' }, 'en')).toMatchObject({ ok: true });
  });
  it('feldgenaue Fehler: mehrdeutig, negativ, Grundgehalt 0, Jahr, fehlende Felder', () => {
    const e = (x: Partial<typeof f>, l: 'de' | 'en' = 'de') => {
      const r = parseObservationForm({ ...f, ...x }, l);
      return r.ok ? {} : r.errors;
    };
    expect(e({ base: '1.234' }, 'en')).toEqual({ base: 'AMOUNT_AMBIGUOUS' });
    expect(e({ base: '0' })).toEqual({ base: 'BASE_NON_POSITIVE' });
    expect(e({ base: '-5' })).toEqual({ base: 'BASE_NON_POSITIVE' });
    expect(e({ allowance: '-5' })).toEqual({ allowance: 'ALLOWANCE_NEGATIVE' });
    expect(e({ year: '25' })).toEqual({ year: 'YEAR_INVALID' });
    expect(e({ year: '1999' })).toEqual({ year: 'YEAR_OUT_OF_RANGE' });
    expect(e({ groupKey: ' ', employeeId: '', base: '' })).toEqual({ groupKey: 'GROUP_MISSING', employeeId: 'ID_MISSING', base: 'BASE_MISSING' });
    expect(e({ base: '50 $' })).toEqual({ base: 'CURRENCY_NOT_SUPPORTED' });
  });
});
