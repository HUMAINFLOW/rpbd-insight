/**
 * Synthetische Eingabevorlagen (AP05, Lieferobjekt 9) mit dem eigenen, deterministischen XLSX/CSV-Schreiber:
 *   templates/RPBD_INSIGHT_Template_Individual.xlsx|.csv  – Einzeldaten im Langformat (importierbar)
 *   templates/RPBD_INSIGHT_Template_Aggregate.xlsx|.csv   – Sammelblatt für Aggregatdaten (zur manuellen Erfassung)
 * Alle Werte sind synthetisch. Aufruf: npx tsx tools/make-templates.ts  (Prüfung: --check)
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { toXlsx, type CellValue } from '../src/export/table';

const HEAD = ['Group', 'Employee ID', 'Year', 'Base pay', 'Allowances'];
/** Zwei Gruppen, je zwei Jahre; Gruppe A mit 12 Personen (Quantilsindikator und k = 10 möglich), Gruppe B mit 4 Personen. */
function individualRows(): CellValue[][] {
  const rows: CellValue[][] = [];
  const a2025 = [42000, 43500, 45000, 46000, 47500, 48000, 50000, 51500, 53000, 55000, 58000, 64000];
  a2025.forEach((v, i) => rows.push(['A', `A${String(i + 1).padStart(3, '0')}`, 2025, v, i % 3 === 0 ? 1200 : 0]));
  a2025.forEach((v, i) => rows.push(['A', `A${String(i + 1).padStart(3, '0')}`, 2026, v + 2000, i % 3 === 0 ? 1200 : 0]));
  const b2025 = [61000, 66000, 70000, 78000];
  b2025.forEach((v, i) => rows.push(['B', `B${String(i + 1).padStart(3, '0')}`, 2025, v, 0]));
  b2025.forEach((v, i) => rows.push(['B', `B${String(i + 1).padStart(3, '0')}`, 2026, Math.round(v * 1.03), 0]));
  return rows;
}
const README_INDIVIDUAL: CellValue[][] = [
  ['RPBD INSIGHT – input template (individual records)'],
  ['All values are synthetic. Replace them with your own data or use the file to try the import.'],
  ['One row per person, comparison group and year. Column headings in English or German are recognised.'],
  ['Group: comparison group. Employee ID: stable pseudonym, no names (keep cells as text). Year: 2000 to 2100.'],
  ['Base pay: comparable annual full-time amount in euros, greater than 0. Allowances: annual amount in euros; 0 = none; empty = unknown.'],
  ['Optional column: Group ID (stable group key independent of the name).'],
  ['No formulas: export formula results as values before importing. Maximum 10 MiB and 50,000 data rows.'],
  ['The file contains pay data once filled in: store and share it only as permitted.']
];
const AGG_HEAD = ['Group', 'Year', 'Pay basis', 'People (n)', 'Minimum', 'Median', 'Maximum'];
const AGG_ROWS: CellValue[][] = [
  ['A', 2025, 'BASE', 12, 42000, 49000, 64000],
  ['A', 2026, 'BASE', 12, 44000, 51000, 66000],
  ['B', 2025, 'BASE', 14, 58000, 67500, 81000],
  ['B', 2026, 'BASE', 14, 60000, 69000, 83500]
];
const README_AGGREGATE: CellValue[][] = [
  ['RPBD INSIGHT – collection sheet for aggregate data'],
  ['All values are synthetic. This sheet is not imported: enter the rows under Data → Aggregate data.'],
  ['One row per group, year and pay basis (BASE = base pay, TOTAL = total pay): number of people, minimum, median, maximum in euros.'],
  ['With aggregate data, fixed cohorts, the quantile indicator and the simulation are not available.']
];

const csv = (rows: readonly (readonly CellValue[])[]): string =>
  rows.map((r) => r.map((v) => (typeof v === 'number' ? String(v) : /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)).join(',')).join('\r\n') + '\r\n';

const FILES: [string, () => Uint8Array][] = [
  ['templates/RPBD_INSIGHT_Template_Individual.xlsx', () => toXlsx([{ name: 'Data', rows: [HEAD, ...individualRows()] }, { name: 'Read me', rows: README_INDIVIDUAL }])],
  ['templates/RPBD_INSIGHT_Template_Individual.csv', () => new TextEncoder().encode(csv([HEAD, ...individualRows()]))],
  ['templates/RPBD_INSIGHT_Template_Aggregate.xlsx', () => toXlsx([{ name: 'Aggregates', rows: [AGG_HEAD, ...AGG_ROWS] }, { name: 'Read me', rows: README_AGGREGATE }])],
  ['templates/RPBD_INSIGHT_Template_Aggregate.csv', () => new TextEncoder().encode(csv([AGG_HEAD, ...AGG_ROWS]))]
];

const check = process.argv.includes('--check');
let stale = 0;
for (const [path, make] of FILES) {
  const bytes = make();
  if (check) {
    let old: Uint8Array | null = null;
    try {
      old = readFileSync(path);
    } catch {
      /* fehlt */
    }
    if (!old || Buffer.compare(Buffer.from(old), Buffer.from(bytes)) !== 0) (stale++, console.error(`veraltet: ${path}`));
  } else writeFileSync(path, bytes);
}
if (check && stale) process.exit(1);
console.log(check ? 'Vorlagen aktuell' : `geschrieben: ${FILES.map((f) => f[0]).join(', ')}`);
