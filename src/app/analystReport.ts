/**
 * Vertrauliche Analystenausgaben (AP04 §7): strikt getrennt von geschützten Ausgaben.
 *  - Analystenbericht: ungerundete Ergebnisse je Gruppe und Jahr (n, RPBD, Spannweite, Median, Vorjahres-Δ,
 *    Einstufung), deutlich als vertraulich gekennzeichnet; Tabellen als CSV/XLSX.
 *  - Rohdatenexport: nur nach gesondertem ausdrücklichem Opt-in in der Oberfläche, mit Vertraulichkeitsvermerk.
 * Diese Ausgaben entstehen nie aus PrivacySafeResult und fließen nie in geschützte Ausgaben ein.
 */
import { exactCell, msg, type Arg, type DocBlock, type ReportDoc } from '../export/doc';
import type { Sheet } from '../export/table';
import { METHOD_VERSIONS, type Project } from '../domain/types';
import { mul, rat, toFixed, type Rational } from '../math/rational';
import type { AggregateRow } from './aggregates';
import type { AnalysisSettings } from './settings';
import { aggregateOverview, buildAnalysis, buildOverview, type AnalysisView } from './viewmodel';

export interface AnalystSource {
  readonly mode: 'individual' | 'aggregate' | null;
  readonly project: Project | null;
  readonly aggregates: readonly AggregateRow[];
  readonly settings: AnalysisSettings;
}

// F-19: Werte exakt aus Brüchen bzw. Cent-Beträgen (keine Umwandlung über Gleitkommazahlen)
const pct = (r: Rational | null, digits = 2): Arg => (r === null ? { t: 'na' } : { t: 'dec', v: toFixed(mul(r, rat(100n)), digits), unit: 'pct' });
const pp = (r: Rational | null, digits = 2): Arg => (r === null ? { t: 'na' } : { t: 'dec', v: toFixed(mul(r, rat(100n)), digits), unit: 'pp', signed: true });
const euroText = (c: bigint | Rational, digits = 2): string => toFixed(typeof c === 'bigint' ? rat(c, 100n) : mul(c, rat(1n, 100n)), digits);
const eur = (c: bigint | Rational | null): Arg => (c === null ? { t: 'na' } : { t: 'dec', v: euroText(c), unit: 'eur' });

/** Analyse über alle Gruppen und den vollständigen Zeitraum (dynamische Kohorte, Original-RPBD). */
export function analystView(src: AnalystSource): AnalysisView | null {
  if (src.mode === 'individual' && src.project && src.project.observations.length > 0) {
    const o = buildOverview(src.project, src.settings);
    return buildAnalysis(src.project, src.settings, o, { groups: o.groups.map((g) => g.key), fromYear: o.years[0]!, toYear: o.years[o.years.length - 1]!, cohort: 'dynamic', indicator: 'original' });
  }
  if (src.mode === 'aggregate' && src.aggregates.length > 0) {
    const o = aggregateOverview(src.aggregates, src.settings);
    if (o.years.length === 0) return null;
    return buildAnalysis(null, src.settings, o, { groups: o.groups.map((g) => g.key), fromYear: o.years[0]!, toYear: o.years[o.years.length - 1]!, cohort: 'dynamic', indicator: 'original' });
  }
  return null;
}

export function buildAnalystDoc(src: AnalystSource, view: AnalysisView): ReportDoc {
  const b: DocBlock[] = [];
  b.push({ t: 'banner', tone: 'confidential', title: msg('reports.analyst.banner.title'), text: msg('reports.analyst.banner.text') });
  b.push({ t: 'h', level: 2, text: msg('protected.section.basis') });
  b.push({
    t: 'meta',
    items: [
      { label: msg('protected.meta.period'), value: { t: 'period', from: view.basis.fromYear, to: view.basis.toYear } },
      { label: msg('protected.meta.basis'), value: { t: 'basis', v: src.settings.basis } },
      { label: msg('protected.meta.cohort'), value: { t: 'view', v: view.basis.cohort } },
      { label: msg('protected.meta.epsilon'), value: pp(src.settings.epsilon, 2) },
      { label: msg('protected.meta.methods'), value: { t: 'str', v: src.mode === 'aggregate' ? `${METHOD_VERSIONS.core}, ${METHOD_VERSIONS.aggregate}` : `${METHOD_VERSIONS.core}, ${METHOD_VERSIONS.cohort}` } }
    ]
  });
  b.push({ t: 'h', level: 2, text: msg('reports.analyst.section.results') });
  const rows: Arg[][] = view.rows.map((r) => [
    { t: 'str', v: r.label },
    { t: 'year', v: r.year },
    { t: 'int', v: r.n },
    pct(r.rpbd),
    eur(r.rangeCents),
    eur(r.median),
    pp(r.delta),
    r.classification ? { t: 'msg', m: msg(`class.${r.classification}`) } : { t: 'na' }
  ]);
  b.push({
    t: 'table',
    id: 'analystResults',
    caption: msg('reports.analyst.table.results'),
    head: [msg('protected.col.group'), msg('reports.analyst.col.year'), msg('reports.analyst.col.n'), msg('reports.analyst.col.rpbd'), msg('reports.analyst.col.range'), msg('reports.analyst.col.median'), msg('reports.analyst.col.delta'), msg('protected.col.status')],
    rows
  });
  if (view.intervals && view.intervals.length > 0) {
    b.push({
      t: 'table',
      id: 'analystIntervals',
      caption: msg('reports.analyst.table.intervals', { period: { t: 'period', from: view.basis.fromYear, to: view.basis.toYear } }),
      head: [msg('protected.col.group'), msg('reports.analyst.col.delta'), msg('protected.col.status')],
      rows: view.intervals.map((i) => [{ t: 'str', v: i.label }, pp(i.value), i.classification ? { t: 'msg', m: msg(`class.${i.classification}`) } : { t: 'na' }])
    });
  }
  b.push({ t: 'p', tone: 'note', text: msg('reports.analyst.note') });
  return { kind: 'analyst', title: msg('reports.analyst.title'), blocks: b };
}

/** Rohdaten (nur nach Opt-in): eine Zeile je Beobachtung bzw. Aggregatzeile; erste Zeile = Vertraulichkeitsvermerk. */
export function rawDataSheet(src: AnalystSource, notice: string, head: readonly string[], name: string): Sheet {
  const rows: (string | number)[][] = [[notice], [...head]];
  if (src.mode === 'individual' && src.project) {
    for (const o of src.project.observations) rows.push([o.groupKey, o.employeeId, o.year, exactCell(euroText(o.baseCents)), o.allowanceCents === null ? '' : exactCell(euroText(o.allowanceCents))]);
  } else {
    for (const a of src.aggregates) rows.push([a.groupKey, a.basis, a.year, a.n, exactCell(euroText(a.minCents)), exactCell(toFixed(rat(a.median2Cents, 200n), a.median2Cents % 2n === 0n ? 2 : 3)), exactCell(euroText(a.maxCents))]);
  }
  return { name, rows };
}
