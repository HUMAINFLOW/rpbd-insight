/**
 * AP05: synthetische Eingabevorlagen und Office-Kompatibilität (nur mit tatsächlich geprüften Dateien belegt).
 *  - Vorlagen (eigener Schreiber) sind aktuell und fehlerfrei importierbar.
 *  - LibreOffice 24.2.7.2 (Linux): XLSX nach Öffnen und Speichern sowie CSV → XLSX liefern dieselben Beobachtungen.
 *  - LibreOffice liest das eigene XLSX (Sammelblatt Aggregatdaten) mit denselben Werten.
 * Excel, Google Sheets und Numbers standen nicht zur Verfügung und sind nicht geprüft (siehe Release Notes).
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { importFile } from '../../src/import/pipeline';

const read = (p: string): Uint8Array => new Uint8Array(readFileSync(p));
const imp = (p: string) => importFile(read(p), { fileName: p.split('/').pop()!, locale: 'en', idMode: 'global', sheetName: /Individual(_resaved_LibreOffice_24\.2)?\.xlsx$/.test(p) ? 'Data' : undefined } as Parameters<typeof importFile>[1]);
const key = (o: { groupKey: string; employeeId: string; year: number; baseCents: bigint; allowanceCents: bigint | null }): string => `${o.groupKey}|${o.employeeId}|${o.year}|${o.baseCents}|${o.allowanceCents}`;

describe('AP05 – Eingabevorlagen und LibreOffice', () => {
  const files = [
    'templates/RPBD_INSIGHT_Template_Individual.xlsx',
    'templates/RPBD_INSIGHT_Template_Individual.csv',
    'tests/fixtures/ap05/Template_Individual_resaved_LibreOffice_24.2.xlsx',
    'tests/fixtures/ap05/Template_Individual_csv_to_xlsx_LibreOffice_24.2.xlsx'
  ];
  it('alle vier Dateien: fehlerfrei, 32 Beobachtungen in 2 Gruppen, identische Werte', () => {
    const sets = files.map((f) => {
      const p = imp(f);
      expect(p.issues.filter((i) => i.severity === 'error'), f).toEqual([]);
      expect(p.stats, f).toMatchObject({ observations: 32, groups: 2, yearMin: 2025, yearMax: 2026 });
      return p.observations.map((o) => key(o as never)).sort();
    });
    for (const s of sets.slice(1)) expect(s).toEqual(sets[0]);
    expect(sets[0]).toContain('A|A001|2025|4200000|120000');
  });
  it('LibreOffice liest das eigene XLSX (Aggregat-Sammelblatt) mit denselben Werten wie die CSV-Vorlage', () => {
    const lo = readFileSync('tests/fixtures/ap05/Template_Aggregate_read_by_LibreOffice_24.2.csv', 'utf8').trim().split(/\r?\n/);
    const own = readFileSync('templates/RPBD_INSIGHT_Template_Aggregate.csv', 'utf8').trim().split(/\r?\n/);
    expect(lo).toEqual(own);
  });
});
