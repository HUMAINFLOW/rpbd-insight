/**
 * Geschützter Bericht und Kommunikationsansicht als Dokumentmodell – ausschließlich aus PrivacySafeResult (P-09).
 * Inhalte (Spez. §5.1 Berichte; Freigabe AP04 §7): Grundlage, Zeitraum und Gruppen, Übersicht, Diagramme, Veränderungen,
 * Interpretation, Szenarien (hypothetisch), Einschränkungen, Policy und Versionen, Hinweis auf Weitergabeverantwortung.
 */
import { msg, type Arg, type DocBlock, type Localizer, type Msg, type ReportDoc } from '../export/doc';
import { PRIVACY_FILTER_VERSION, type PrivacySafeResult, type SafeGroup } from '../privacy/types';
import { deltaChart, levelChart, type ChartGroup } from './charts';
import { deltaOf, interpretProtected, levelOf, PROTECTED_INSIGHT_VERSION, releasedArg, type Selection } from './insight';

export interface ReportContents {
  readonly overview: boolean;
  readonly charts: boolean;
  readonly changes: boolean;
  readonly interpretation: boolean;
  readonly scenarios: boolean;
  readonly limitations: boolean;
}
export const ALL_CONTENTS: ReportContents = Object.freeze({ overview: true, charts: true, changes: true, interpretation: true, scenarios: true, limitations: true });

/** Standardauswahl: alle Gruppen, der vollständige Freigabezeitraum, alle Szenarien. */
export function defaultSelection(r: PrivacySafeResult): Selection {
  return { groups: r.groups.map((g) => g.code), from: r.period.from, to: r.period.to, scenarios: r.scenarios.map((s) => s.id) };
}
/** Auswahl auf den Freigabezeitraum und vorhandene Gruppen/Szenarien begrenzen. */
export function clampSelection(r: PrivacySafeResult, s: Selection): Selection {
  const from = Math.min(Math.max(s.from, r.period.from), r.period.to);
  const to = Math.min(Math.max(s.to, from), r.period.to);
  const codes = new Set(r.groups.map((g) => g.code));
  const ids = new Set(r.scenarios.map((x) => x.id));
  return { groups: s.groups.filter((c) => codes.has(c)), from, to, scenarios: s.scenarios.filter((x) => ids.has(x)) };
}

const yr = (v: number): Arg => ({ t: 'year', v });
const str = (v: string): Arg => ({ t: 'str', v });

function viewArg(r: PrivacySafeResult, g: SafeGroup): Arg {
  if (r.mode === 'aggregate') return { t: 'view', v: 'aggregate' };
  return g.view === 'fixed' && g.fixedPeriod ? { t: 'msg', m: msg('protected.view.fixedPeriod', { period: { t: 'period', from: g.fixedPeriod.from, to: g.fixedPeriod.to } }) } : { t: 'view', v: 'dynamic' };
}

export function buildProtectedDoc(r: PrivacySafeResult, sel0: Selection, contents: ReportContents, loc: Localizer, variant: 'communication' | 'report'): ReportDoc {
  const sel = clampSelection(r, sel0);
  const groups = sel.groups.map((c) => r.groups.find((g) => g.code === c)!);
  const chartGroups: ChartGroup[] = groups.map((g) => ({ code: g.code, label: g.label, slot: r.groups.indexOf(g) }));
  const span = sel.from < sel.to;
  const b: DocBlock[] = [];
  b.push({ t: 'banner', tone: 'protected', title: msg('protected.banner.title'), text: msg('protected.banner.text') });
  if (variant === 'report') b.push({ t: 'p', tone: 'lead', text: msg('protected.report.lead') });

  // Grundlage
  b.push({ t: 'h', level: 2, text: msg('protected.section.basis') });
  b.push({
    t: 'meta',
    items: [
      { label: msg('protected.meta.period'), value: { t: 'period', from: sel.from, to: sel.to } },
      { label: msg('protected.meta.groups'), value: str(groups.map((g) => g.label).join(', ')) },
      { label: msg('protected.meta.cohort'), value: { t: 'msg', m: msg('protected.meta.cohortList', { list: str(groups.map((g) => `${g.label}: ${loc.arg(viewArg(r, g))}`).join('; ')) }) } },
      { label: msg('protected.meta.basis'), value: { t: 'basis', v: r.basis } },
      { label: msg('protected.meta.epsilon'), value: { t: 'num', v: r.epsilonPp, digits: 0, unit: 'pp' } },
      { label: msg('protected.meta.resolution'), value: { t: 'msg', m: msg('protected.meta.resolutionValue') } },
      { label: msg('protected.meta.k'), value: { t: 'int', v: r.k } },
      { label: msg('protected.meta.release'), value: str(r.releaseId) }
    ]
  });

  if (contents.overview) {
    b.push({ t: 'h', level: 2, text: msg('protected.section.overview') });
    const head: Msg[] = [msg('protected.col.group'), msg('protected.col.cohort'), ...(span ? [msg('protected.col.rpbd', { year: yr(sel.from) })] : []), msg('protected.col.rpbd', { year: yr(sel.to) }), ...(span ? [msg('protected.col.delta', { from: yr(sel.from), to: yr(sel.to) }), msg('protected.col.status')] : [])];
    const rows = groups.map((g) => {
      const d = span ? deltaOf(g, sel.from, sel.to) : null;
      const status: Arg = d && d.status ? { t: 'status', v: d.status } : { t: 'withheld' };
      return [str(g.label), viewArg(r, g), ...(span ? [releasedArg(levelOf(g, sel.from), 'pct')] : []), releasedArg(levelOf(g, sel.to), 'pct'), ...(span ? [d ? releasedArg(d.value, 'dpp') : ({ t: 'withheld' } as Arg), status] : [])];
    });
    b.push({ t: 'table', id: 'overview', caption: msg('protected.table.overview', { period: { t: 'period', from: sel.from, to: sel.to } }), head, rows });
  }

  if (contents.charts && groups.length > 0) {
    b.push({ t: 'h', level: 2, text: msg('protected.section.charts') });
    b.push({ t: 'chart', id: 'levels', title: msg('protected.chart.levels'), svg: levelChart(r, chartGroups.slice(0, 6), sel.from, sel.to, loc), alt: msg('protected.chart.levelsAlt', { period: { t: 'period', from: sel.from, to: sel.to }, n: { t: 'int', v: Math.min(6, groups.length) } }) });
    if (span) b.push({ t: 'chart', id: 'deltas', title: msg('protected.chart.deltas', { from: yr(sel.from), to: yr(sel.to) }), svg: deltaChart(r, chartGroups, sel.from, sel.to, loc), alt: msg('protected.chart.deltasAlt', { eps: { t: 'num', v: r.epsilonPp, digits: 0, unit: 'pp' } }) });
    if (groups.length > 6) b.push({ t: 'p', tone: 'note', text: msg('protected.chart.limited') });
  }

  if (contents.changes && span) {
    b.push({ t: 'h', level: 2, text: msg('protected.section.changes') });
    const rows: Arg[][] = [];
    for (const g of groups)
      for (let y = sel.from; y < sel.to; y++) {
        const d = deltaOf(g, y, y + 1);
        rows.push([str(g.label), { t: 'period', from: y, to: y + 1 }, d ? releasedArg(d.value, 'dpp') : { t: 'withheld' }, d && d.status ? { t: 'status', v: d.status } : { t: 'withheld' }]);
      }
    b.push({ t: 'table', id: 'changes', caption: msg('protected.table.changes'), head: [msg('protected.col.group'), msg('protected.col.years'), msg('protected.col.deltaPp'), msg('protected.col.status')], rows });
  }

  const interp = interpretProtected(r, sel);
  if (contents.interpretation) {
    b.push({ t: 'h', level: 2, text: msg('protected.section.interpretation') });
    b.push({ t: 'p', tone: 'note', text: msg('protected.interpretation.lead') });
    for (const g of interp.groups) b.push({ t: 'statements', group: str(g.label), items: g.statements.map((s) => ({ part: s.part, text: s.text })) });
  }

  const scen = r.scenarios.filter((s) => sel.scenarios.includes(s.id));
  if (contents.scenarios && scen.length > 0) {
    b.push({ t: 'h', level: 2, text: msg('protected.section.scenarios') });
    b.push({ t: 'p', tone: 'hint', text: msg('protected.scenarios.lead') });
    const rows: Arg[][] = [];
    for (const s of scen)
      for (const sg of s.groups) {
        if (!sel.groups.includes(sg.code)) continue;
        rows.push([str(s.id), str(sg.label), { t: 'bp', v: sg.bp }, yr(s.baselineYear), releasedArg(sg.level, 'pct'), releasedArg(sg.delta, 'dpp'), sg.direction ? { t: 'dir', v: sg.direction } : { t: 'withheld' }]);
      }
    b.push({ t: 'table', id: 'scenarios', caption: msg('protected.table.scenarios'), head: [msg('protected.col.scenario'), msg('protected.col.group'), msg('protected.col.rule'), msg('protected.col.baselineYear'), msg('protected.col.rpbdScenario'), msg('protected.col.deltaPp'), msg('protected.col.direction')], rows });
    if (contents.interpretation && interp.scenarios.length > 0) b.push({ t: 'statements', group: { t: 'msg', m: msg('protected.section.scenarios') }, items: interp.scenarios.map((s) => ({ part: s.part, text: s.text })) });
  }

  if (contents.limitations) {
    b.push({ t: 'h', level: 2, text: msg('protected.section.limitations') });
    b.push({ t: 'list', items: interp.notes });
  }

  b.push({ t: 'h', level: 2, text: msg('protected.section.versions') });
  b.push({
    t: 'meta',
    items: [
      { label: msg('protected.meta.policy'), value: str(r.policyId) },
      { label: msg('protected.meta.filter'), value: str(PRIVACY_FILTER_VERSION) },
      { label: msg('protected.meta.release'), value: str(r.releaseId) },
      { label: msg('protected.meta.methods'), value: str(r.mode === 'aggregate' ? `${r.methodVersions.core}, ${r.methodVersions.aggregate}` : `${r.methodVersions.core}, ${r.methodVersions.cohort}`) },
      { label: msg('protected.meta.rules'), value: str(PROTECTED_INSIGHT_VERSION) }
    ]
  });
  b.push({ t: 'p', tone: 'note', text: msg('protected.note.responsibility') });
  return { kind: 'protected', title: msg(variant === 'report' ? 'protected.report.title' : 'protected.communication.title'), blocks: b };
}
