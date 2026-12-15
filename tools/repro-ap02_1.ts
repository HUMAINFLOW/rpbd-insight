/** Reproduktion F-06 bis F-08 (Nachtrag N4). Läuft gegen den Stand vor und nach AP02.1. */
import { demoProject } from '../src/app/demo';
import { parseWorkbook, serializeWorkbook } from '../src/app/projectFile';
import { DEFAULT_SETTINGS } from '../src/app/settings';
import * as VM from '../src/app/viewmodel';
import { toFixed, mul, rat, type Rational } from '../src/math/rational';
import { commitImport, importFile } from '../src/import/pipeline';

const pct = (r: Rational | null | undefined) => (r ? toFixed(mul(r, rat(100n)), 1) + ' %' : '–');
const out: string[] = [];

// F-06: Kundenservice 2026, feste Kohorte 2022–2026
{
  const p = demoProject('de');
  const o = VM.buildOverview(p, DEFAULT_SETTINGS);
  const sel = { groups: ['DEMO-SVC'], fromYear: 2022, toYear: 2026, cohort: 'fixed' as const, indicator: 'original' as const };
  const v = VM.buildAnalysis(p, DEFAULT_SETTINGS, o, sel) as unknown as Record<string, any>;
  const chart = v.series[0].points.find((x: any) => x.year === 2026);
  const row = 'rows' in v ? v.rows.find((r: any) => r.groupKey === 'DEMO-SVC' && r.year === 2026) : v.groups[0].years.find((c: any) => c.year === 2026);
  const iv = 'rows' in v ? v.intervals[0] : v.intervals[0];
  out.push(`F-06 feste Kohorte SVC 2026 | Diagramm ${pct(chart.value)} n=${chart.n} | Tabelle ${pct(row.value ?? row.rpbd)} n=${row.n} | Intervall-Δ ${iv ? toFixed(mul(iv.value, rat(100n)), 1) + ' Pp' : '–'}${'basis' in v ? ` (Grundlage: ${v.basis.cohort})` : ' (Grundlage: dynamisch)'}`);
  const one = { ...sel, fromYear: 2026, toYear: 2026 };
  const norm = (VM as any).normalizeSelection ? (VM as any).normalizeSelection(one, { years: o.years, groupKeys: o.groups.map((g) => g.key), mode: 'individual' }).selection.cohort : one.cohort;
  out.push(`F-06 Einjahreszeitraum mit fester Kohorte → aktive Kohorte: ${norm}`);
}

// F-07: 1.001 Vergleichsgruppen
{
  let csv = 'Gruppe;Mitarbeiter-ID;Jahr;Grundgehalt p.a.;Zulagen p.a.\n';
  for (let g = 0; g <= 1000; g++) csv += `G${g};P${g};2026;50.000,00;0\n`;
  const pv = importFile(new TextEncoder().encode(csv), { fileName: 'g.csv', locale: 'de', idMode: 'global' });
  const c = commitImport(null, pv, 'replace');
  let reopened = '–';
  if (c.ok) {
    const r = parseWorkbook(serializeWorkbook({ project: c.project, aggregates: [], settings: DEFAULT_SETTINGS }, 'repro'));
    reopened = r.ok ? 'ok' : `abgelehnt (${r.issues.map((i) => i.code).join(',')})`;
  }
  out.push(`F-07 1.001 Gruppen | Vorschau ok=${pv.ok} | Übernahme ok=${c.ok}${c.ok ? '' : ` (${c.conflicts.map((x) => x.code).join(',')})`} | gespeichert und geöffnet: ${reopened}`);
}

// F-08: doppelte Felder, {"toString":0}
{
  const text = serializeWorkbook({ project: demoProject('de'), aggregates: [], settings: DEFAULT_SETTINGS }, 'repro');
  const dup = text.replace('"baseCents": "', '"baseCents": "1", "baseCents": "');
  const r1 = parseWorkbook(dup);
  out.push(`F-08 doppeltes Feld baseCents | ${r1.ok ? `angenommen, erster baseCents = ${r1.workbook.project!.observations[0]!.baseCents}` : `abgelehnt (${r1.issues.map((i) => i.code + (i.params?.field ? ':' + i.params.field : '')).join(',')})`}`);
  // Formatversion per Muster ersetzen (AP02.1: 1, ab AP03: 2) – damit die Manipulation in beiden Ständen greift
  const tostr = text.replace(/"formatVersion": \d+/, '"formatVersion": {"toString":0}');
  if (tostr === text) throw new Error('Manipulation nicht angewendet');
  try {
    const r2 = parseWorkbook(tostr);
    out.push(`F-08 formatVersion {"toString":0} | kontrolliert: ${r2.ok ? 'ok' : r2.issues.map((i) => i.code).join(',')}`);
  } catch (e) {
    out.push(`F-08 formatVersion {"toString":0} | unbehandelte Ausnahme: ${(e as Error).name}: ${(e as Error).message}`);
  }
}
console.log(out.join('\n'));
