/**
 * Analyse (Spez. §5.1 Nr. 1–6): Filter, RPBD-Zeitreihe, ΔRPBD in Pp mit Toleranzbereich, normiertes Band (Analystenansicht),
 * dynamische und feste Kohorte nebeneinander, ausdrücklich gewähltes Intervall-Δ, Ergebnistabelle und Textzusammenfassung.
 * Überschrift und Diagramme nennen immer das tatsächlich verwendete Intervall.
 */
import type { JSX } from 'preact';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { buildAnalysis, MAX_CHART_SERIES, seriesFromGroups, yearSpan, type AnalysisSelection, type AnalysisView, type GroupView, type Series } from '../../app/viewmodel';
import { setSettings } from '../../app/workspace';
import type { ReasonCode } from '../../domain/codes';
import { toNumber } from '../../math/rational';
import { BandChart } from '../charts/BandChart';
import { slotVar } from '../charts/common';
import { DeltaChart } from '../charts/DeltaChart';
import { LineChart } from '../charts/LineChart';
import { AnalysisBasis, epsilonPpText } from '../components/basis';
import { Classified, Icon, Notice, Segmented, Swatch, TableScroll } from '../components/ui';
import { useApp } from '../context';
import { fmtAxisPercent, fmtAxisPp, fmtEuro, fmtInt, fmtPercent, fmtPp } from '../format';

const uniq = (r: readonly ReasonCode[]): ReasonCode[] => [...new Set(r)];

export function Analysis(): JSX.Element {
  const app = useApp();
  const { tr, lang, ws, update, groups, years, overview } = app;
  const isAgg = ws.mode === 'aggregate';
  const initial = (): AnalysisSelection => ({
    groups: groups.slice(0, MAX_CHART_SERIES).map((g) => g.key),
    fromYear: years[0] ?? 2000,
    toYear: years[years.length - 1] ?? 2000,
    cohort: 'dynamic',
    indicator: 'original'
  });
  const [sel, setSel] = useState<AnalysisSelection>(initial);
  const [showBand, setShowBand] = useState(false);
  // Neue Daten: Auswahl zurücksetzen, wenn Gruppen oder Jahre nicht mehr existieren
  useEffect(() => {
    const keys = new Set(groups.map((g) => g.key));
    if (!sel.groups.every((k) => keys.has(k)) || !years.includes(sel.fromYear) || !years.includes(sel.toYear)) setSel(initial());
  }, [ws.revision]);

  const view = useMemo(() => {
    if (isAgg || !ws.project || !overview) return null;
    return buildAnalysis(ws.project, ws.settings, overview, sel);
  }, [ws.project, ws.settings, overview, sel, isAgg]);
  const series: readonly Series[] = view ? view.series : seriesFromGroups(groups, sel);
  const chosen = groups.filter((g) => sel.groups.includes(g.key));
  const overflow = chosen.slice(MAX_CHART_SERIES);
  const span = yearSpan(sel.fromYear, sel.toYear);
  const eps = toNumber(ws.settings.epsilon);
  const epsText = epsilonPpText(ws.settings.epsilon, lang);
  const reasonText = (r: readonly ReasonCode[]): string => uniq(r).map((c) => tr.code(c)).join(' ');
  const q = sel.indicator === 'quantile';
  const indicatorName = q ? tr.t('indicator.quantileShort') : 'RPBD';

  const setGroups = (key: string, on: boolean): void => setSel((s) => ({ ...s, groups: on ? groups.filter((g) => g.key === key || s.groups.includes(g.key)).map((g) => g.key) : s.groups.filter((k) => k !== key) }));

  return (
    <div class="page analysis">
      <div class="page-head">
        <h1 tabIndex={-1}>{tr.t('analysis.title')}</h1>
      </div>
      <form class="filters" aria-label={tr.t('analysis.filters')} onSubmit={(e) => e.preventDefault()}>
        <fieldset class="groups-filter">
          <legend>{tr.t('analysis.groups')}</legend>
          <div class="chips">
            {groups.map((g, i) => (
              <label key={g.key} class={`chip${sel.groups.includes(g.key) ? ' on' : ''}`}>
                <input type="checkbox" checked={sel.groups.includes(g.key)} onChange={(e) => setGroups(g.key, (e.currentTarget as HTMLInputElement).checked)} />
                <Swatch slot={g.slot ?? (sel.groups.indexOf(g.key) >= 0 ? sel.groups.indexOf(g.key) : i)} />
                {g.label}
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset class="period">
          <legend>{tr.t('analysis.period')}</legend>
          <div class="period-row">
            <div class="field">
              <label for="sel-from">{tr.t('analysis.from')}</label>
              <select id="sel-from" value={sel.fromYear} onChange={(e) => setSel((s) => ({ ...s, fromYear: Number((e.currentTarget as HTMLSelectElement).value) }))}>
                {years.filter((y) => y <= sel.toYear).map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
            <div class="field">
              <label for="sel-to">{tr.t('analysis.to')}</label>
              <select id="sel-to" value={sel.toYear} onChange={(e) => setSel((s) => ({ ...s, toYear: Number((e.currentTarget as HTMLSelectElement).value) }))}>
                {years.filter((y) => y >= sel.fromYear).map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </fieldset>
        <Segmented
          name="basis"
          legend={tr.t('analysis.basis')}
          value={ws.settings.basis}
          options={[
            { value: 'BASE', label: tr.t('basisName.BASE') },
            { value: 'TOTAL', label: tr.t('basisName.TOTAL') }
          ]}
          onChange={(b) => update((w) => setSettings(w, { ...w.settings, basis: b }))}
        />
        <Segmented
          name="cohort"
          legend={tr.t('analysis.cohort')}
          value={sel.cohort}
          options={[
            { value: 'dynamic', label: tr.t('cohort.dynamic') },
            { value: 'fixed', label: tr.t('cohort.fixed'), disabled: isAgg || sel.fromYear >= sel.toYear }
          ]}
          onChange={(c) => setSel((s) => ({ ...s, cohort: c, indicator: c === 'fixed' ? 'original' : s.indicator }))}
        />
        <Segmented
          name="indicator"
          legend={tr.t('analysis.indicator')}
          value={sel.indicator}
          options={[
            { value: 'original', label: tr.t('indicator.original') },
            { value: 'quantile', label: tr.t('indicator.quantile'), disabled: isAgg || sel.cohort === 'fixed' }
          ]}
          onChange={(v) => setSel((s) => ({ ...s, indicator: v }))}
        />
      </form>

      <AnalysisBasis cohort={sel.cohort} indicator={sel.indicator} />

      <h2 class="headline">
        {tr.t('analysis.headline', {
          indicator: indicatorName,
          from: sel.fromYear,
          to: sel.toYear,
          basis: tr.t(`basisName.${ws.settings.basis}`),
          cohort: isAgg ? tr.t('basis.aggregate') : tr.t(`cohort.${sel.cohort}`)
        })}
      </h2>
      {q && <Notice kind="info">{tr.t('analysis.quantileNote')}</Notice>}
      {sel.cohort === 'fixed' && <Notice kind="info">{tr.t('analysis.fixedNote', { from: sel.fromYear, to: sel.toYear })}</Notice>}
      {overflow.length > 0 && <Notice kind="info">{tr.t('analysis.overflow', { max: MAX_CHART_SERIES, groups: overflow.map((g) => g.label).join(', ') })}</Notice>}
      {chosen.length === 0 && <Notice kind="info">{tr.t('analysis.noGroups')}</Notice>}

      {chosen.length > 0 && (
        <>
          <section class="panel" aria-labelledby="ts-h">
            <h3 id="ts-h">{tr.t('analysis.seriesTitle', { indicator: indicatorName, from: sel.fromYear, to: sel.toYear })}</h3>
            <p class="panel-sub">{tr.t('analysis.seriesSub')}</p>
            <LineChart
              id="ts"
              series={series}
              years={span}
              label={tr.t('analysis.seriesAria', { indicator: indicatorName, from: sel.fromYear, to: sel.toYear })}
              axis={(v, st) => fmtAxisPercent(v, lang, st)}
              value={(p) => `${fmtPercent(p.value, lang)} (n = ${p.n})`}
              reason={(p) => reasonText(p.reasons) || tr.t('analysis.notComputable')}
              breakLabel={(y, g) => tr.t('analysis.breakAt', { year: y, groups: g })}
              missingLabel={tr.t('overview.noData')}
            />
          </section>

          <section class="panel" aria-labelledby="d-h">
            <h3 id="d-h">{tr.t('analysis.deltaTitle', { indicator: indicatorName })}</h3>
            <p class="panel-sub">{q ? tr.t('analysis.deltaSubQ') : tr.t('analysis.deltaSub', { eps: epsText })}</p>
            {span.length > 1 ? (
              <DeltaChart
                id="delta"
                series={series}
                years={span.slice(1)}
                epsilon={q ? 0 : eps}
                label={tr.t('analysis.deltaAria', { from: sel.fromYear, to: sel.toYear })}
                toleranceLabel={tr.t('analysis.toleranceBand', { eps: epsText })}
                axis={(v, st) => fmtAxisPp(v, lang, st)}
                value={(d) => fmtPp(d.value, lang)}
                status={(d) => (d.classification ? tr.t(`class.${d.classification}`) : '')}
                reason={(d) => reasonText(d.reasons) || tr.t('analysis.notComputable')}
                periodLabel={(to) => `${to - 1}→${to}`}
              />
            ) : (
              <p class="hint">{tr.t('analysis.deltaNeedsTwo')}</p>
            )}
          </section>

          {!isAgg && sel.cohort === 'dynamic' && (
            <section class="panel" aria-labelledby="band-h">
              <h3 id="band-h">{tr.t('analysis.bandTitle')}</h3>
              <label class="toggle">
                <input type="checkbox" checked={showBand} onChange={(e) => setShowBand((e.currentTarget as HTMLInputElement).checked)} />
                {tr.t('analysis.bandToggle')}
              </label>
              {showBand && (
                <>
                  <p class="panel-sub">{tr.t('analysis.bandSub')}</p>
                  <BandChart
                    id="band"
                    groups={chosen.slice(0, MAX_CHART_SERIES).map((g, i) => ({ ...g, slot: g.slot ?? i }))}
                    years={span}
                    label={tr.t('analysis.bandAria', { from: sel.fromYear, to: sel.toYear })}
                    axis={(v, st) => fmtAxisPercent(v, lang, st)}
                    fmt={(r) => fmtPercent(r, lang)}
                    medianLabel={tr.t('analysis.medianLine')}
                    missingLabel={tr.t('overview.noData')}
                  />
                </>
              )}
            </section>
          )}

          {view && sel.fromYear < sel.toYear && <CohortComparison groups={chosen} cohorts={view.cohorts} span={span} />}
          {view && sel.fromYear < sel.toYear && (
            <section class="panel" aria-labelledby="iv-h">
              <h3 id="iv-h">{tr.t('analysis.intervalTitle', { from: sel.fromYear, to: sel.toYear })}</h3>
              <p class="panel-sub">{tr.t('analysis.intervalSub')}</p>
              <TableScroll label={tr.t('analysis.intervalTitle', { from: sel.fromYear, to: sel.toYear })}>
                <table class="data">
                  <thead>
                    <tr>
                      <th scope="col">{tr.t('table.group')}</th>
                      <th scope="col" class="num">{tr.t('table.intervalDelta')}</th>
                      <th scope="col" class="num">{tr.t('table.perYear')}</th>
                      <th scope="col">{tr.t('table.classification')}</th>
                      <th scope="col">{tr.t('table.notes')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {view.intervals.map((iv) => {
                      const g = chosen.find((x) => x.key === iv.groupKey)!;
                      return (
                        <tr key={iv.groupKey}>
                          <th scope="row">{g.label}</th>
                          <td class="num">{fmtPp(iv.value, lang)}</td>
                          <td class="num">{fmtPp(iv.perYear, lang, 2)}</td>
                          <td>
                            <Classified c={iv.classification} />
                          </td>
                          <td class="notes">
                            {[
                              reasonText(iv.reasons),
                              iv.missingYearsInside.length ? tr.t('analysis.missingInside', { years: iv.missingYearsInside.join(', ') }) : '',
                              iv.composition ? tr.t('analysis.compositionShort', { joined: iv.composition.joined, left: iv.composition.left }) : ''
                            ]
                              .filter(Boolean)
                              .join(' ') || '–'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </TableScroll>
            </section>
          )}

          <ResultsTable groups={chosen} span={span} isAgg={isAgg} />
          <Summary groups={chosen} sel={sel} intervals={view?.intervals ?? []} epsText={epsText} />
        </>
      )}
    </div>
  );
}

function CohortComparison(p: { groups: readonly GroupView[]; cohorts: AnalysisView['cohorts']; span: readonly number[] }): JSX.Element {
  const { tr, lang } = useApp();
  return (
    <section class="panel" aria-labelledby="coh-h">
      <h3 id="coh-h">{tr.t('analysis.cohortTitle', { from: p.span[0]!, to: p.span[p.span.length - 1]! })}</h3>
      <p class="panel-sub">{tr.t('analysis.cohortSub')}</p>
      <div class="cohort-grid">
        {p.groups.map((g, gi) => {
          const c = p.cohorts.find((x) => x.groupKey === g.key);
          return (
            <div class="cohort-card" key={g.key}>
              <h4>
                <Swatch slot={g.slot ?? gi} />
                {g.label}
              </h4>
              <p class="hint">
                {c && c.members > 0 ? tr.t('analysis.cohortMembers', { n: c.members, cumulative: fmtPp(c.cumulative, lang) }) : tr.t('analysis.cohortNone')}
                {c && c.reasons.length > 0 ? ` ${[...new Set(c.reasons)].map((r) => tr.code(r)).join(' ')}` : ''}
              </p>
              <TableScroll label={tr.t('analysis.cohortTableLabel', { group: g.label })}>
                <table class="data compact">
                  <thead>
                    <tr>
                      <th scope="col">{tr.t('table.year')}</th>
                      <th scope="col" class="num">{tr.t('table.rpbdDynamic')}</th>
                      <th scope="col" class="num">n</th>
                      <th scope="col" class="num">{tr.t('table.rpbdFixed')}</th>
                      <th scope="col" class="num">{tr.t('table.nFixed')}</th>
                      <th scope="col" class="num">{tr.t('table.coverage')}</th>
                      <th scope="col">{tr.t('table.composition')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {p.span.map((y) => {
                      const dy = g.years.find((x) => x.year === y);
                      const cy = c?.years.find((x) => x.year === y);
                      const comp = g.deltas.find((d) => d.toYear === y)?.composition;
                      return (
                        <tr key={y}>
                          <th scope="row">{y}</th>
                          <td class="num">{dy?.status === 'ok' ? fmtPercent(dy.rpbd, lang) : '–'}</td>
                          <td class="num">{dy && dy.status !== 'missing' ? dy.n : '–'}</td>
                          <td class="num">{cy ? fmtPercent(cy.rpbd, lang) : '–'}</td>
                          <td class="num">{cy ? cy.nFixed : '–'}</td>
                          <td class="num">{cy?.coverage ? fmtPercent(cy.coverage, lang, 0) : '–'}</td>
                          <td>{comp && y !== p.span[0] ? tr.t('analysis.compositionShort', { joined: comp.joined, left: comp.left }) : '–'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </TableScroll>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function ResultsTable(p: { groups: readonly GroupView[]; span: readonly number[]; isAgg: boolean }): JSX.Element {
  const { tr, lang } = useApp();
  return (
    <section class="panel confidential-panel" aria-labelledby="res-h">
      <h3 id="res-h">{tr.t('analysis.tableTitle')}</h3>
      <p class="panel-sub">
        <Icon name="lock" /> {tr.t('analysis.tableSub')}
      </p>
      <TableScroll label={tr.t('analysis.tableTitle')}>
        <table class="data results">
          <thead>
            <tr>
              <th scope="col">{tr.t('table.group')}</th>
              <th scope="col">{tr.t('table.year')}</th>
              <th scope="col" class="num">n</th>
              {!p.isAgg && <th scope="col" class="num">{tr.t('table.min')}</th>}
              <th scope="col" class="num">{tr.t('table.median')}</th>
              {!p.isAgg && <th scope="col" class="num">{tr.t('table.max')}</th>}
              <th scope="col" class="num">{tr.t('table.range')}</th>
              <th scope="col" class="num">RPBD</th>
              {!p.isAgg && <th scope="col" class="num">{tr.t('indicator.quantileShort')}</th>}
              <th scope="col" class="num">Δ</th>
              <th scope="col">{tr.t('table.classification')}</th>
              {!p.isAgg && <th scope="col">{tr.t('table.composition')}</th>}
              <th scope="col">{tr.t('table.notes')}</th>
            </tr>
          </thead>
          <tbody>
            {p.groups.flatMap((g) =>
              p.span.map((y, i) => {
                const c = g.years.find((x) => x.year === y);
                const d = g.deltas.find((x) => x.toYear === y);
                // Zusammensetzung steht in einer eigenen Spalte, damit die Hinweise nicht in jeder Zeile wiederholt werden
                const notes = c ? [...new Set([...c.reasons, ...(d && c.status !== 'missing' ? d.reasons : [])])].filter((r) => r !== 'COMPOSITION_CHANGED').map((r) => tr.code(r)).join(' ') : '';
                const comp = d?.composition && c?.status !== 'missing' ? tr.t('analysis.compositionShort', { joined: d.composition.joined, left: d.composition.left }) : '–';
                return (
                  <tr key={`${g.key}${y}`} class={i === 0 ? 'group-start' : ''}>
                    <th scope="row">{i === 0 ? g.label : <span class="sr-only">{g.label}</span>}</th>
                    <td>{y}</td>
                    <td class="num">{c && c.status !== 'missing' ? fmtInt(c.n, lang) : '–'}</td>
                    {!p.isAgg && <td class="num">{fmtEuro(c?.minCents ?? null, lang)}</td>}
                    <td class="num">{fmtEuro(c?.median ?? null, lang)}</td>
                    {!p.isAgg && <td class="num">{fmtEuro(c?.maxCents ?? null, lang)}</td>}
                    <td class="num">{fmtEuro(c?.rangeCents ?? null, lang)}</td>
                    <td class="num strong">{fmtPercent(c?.rpbd ?? null, lang)}</td>
                    {!p.isAgg && <td class="num">{fmtPercent(c?.quantile ?? null, lang)}</td>}
                    <td class="num">{c?.status === 'missing' ? '–' : fmtPp(d?.value ?? null, lang, 2)}</td>
                    <td>{c?.status !== 'missing' && <Classified c={d?.classification ?? null} />}</td>
                    {!p.isAgg && <td class="num">{comp}</td>}
                    <td class="notes">{c?.status === 'missing' ? tr.t('overview.noData') : notes || ''}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </TableScroll>
      <p class="hint">{tr.t('analysis.tableFoot')}</p>
    </section>
  );
}

function Summary(p: { groups: readonly GroupView[]; sel: AnalysisSelection; intervals: AnalysisView['intervals']; epsText: string }): JSX.Element {
  const { tr, lang } = useApp();
  return (
    <section class="panel summary" aria-labelledby="sum-h">
      <h3 id="sum-h">{tr.t('analysis.summaryTitle')}</h3>
      {p.groups.map((g) => {
        const inRange = g.years.filter((c) => c.year >= p.sel.fromYear && c.year <= p.sel.toYear);
        const last = [...inRange].reverse().find((c) => c.status === 'ok');
        const d = last ? g.deltas.find((x) => x.toYear === last.year) : undefined;
        const iv = p.intervals.find((x) => x.groupKey === g.key);
        const parts: string[] = [];
        if (!last) parts.push(tr.t('summary.none', { group: g.label, from: p.sel.fromYear, to: p.sel.toYear }));
        else {
          parts.push(tr.t('summary.level', { group: g.label, year: last.year, value: fmtPercent(last.rpbd, lang), n: last.n }));
          if (d && d.value !== null && d.classification) parts.push(tr.t('summary.delta', { from: d.fromYear, value: fmtPp(d.value, lang), cls: tr.t(`class.${d.classification}`), eps: p.epsText }));
          else if (d) parts.push(tr.t('summary.noDelta', { from: d.fromYear, reason: [...new Set(d.reasons)].map((r) => tr.code(r)).join(' ') }));
          if (d?.composition && (d.composition.joined > 0 || d.composition.left > 0)) parts.push(tr.t('summary.composition', { joined: d.composition.joined, left: d.composition.left }));
          if (iv && iv.value !== null && iv.classification) parts.push(tr.t('summary.interval', { from: p.sel.fromYear, to: p.sel.toYear, value: fmtPp(iv.value, lang), perYear: fmtPp(iv.perYear, lang, 2) }));
          if (last.quantile !== null) parts.push(tr.t('summary.quantile', { value: fmtPercent(last.quantile, lang) }));
          if (g.breaks.some((b) => b > p.sel.fromYear && b <= p.sel.toYear)) parts.push(tr.t('summary.break', { years: g.breaks.join(', ') }));
        }
        return (
          <p key={g.key}>
            <span class="sum-swatch" style={{ background: slotVar(g.slot ?? 0) }} aria-hidden="true" />
            {parts.join(' ')}
          </p>
        );
      })}
      <p class="hint">{tr.t('summary.caveat')}</p>
    </section>
  );
}
