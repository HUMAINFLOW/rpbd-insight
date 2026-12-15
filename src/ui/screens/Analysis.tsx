/**
 * Analyse (Spez. §5.1 Nr. 1–6). AP02.1, F-06: Zeitreihe, Δ-Diagramm, Ergebnistabelle, Intervall-Δ und Textzusammenfassung
 * stammen aus derselben Zeilenquelle (buildAnalysis) und entsprechen immer der gewählten Kohorte und Kennzahl.
 * Jedes Panel nennt seine Berechnungsgrundlage; bewusst abweichende Sichten (Nebeneinanderansicht, normiertes Band)
 * weisen dies ausdrücklich aus. Nicht verfügbare Optionen bleiben nie aktiv (normalizeSelection).
 */
import type { JSX } from 'preact';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { buildAnalysis, defaultSelection, MAX_CHART_SERIES, normalizeSelection, type AnalysisSelection, type AnalysisView, type PresentationBasis, type SelectionAdjustment } from '../../app/viewmodel';
import { interpretAnalysis } from '../../app/insightFacts';
import { languageInfo } from '../../i18n/languages';
import { setSettings } from '../../app/workspace';
import type { ReasonCode } from '../../domain/codes';
import { toNumber } from '../../math/rational';
import { BandChart } from '../charts/BandChart';
import { slotVar } from '../charts/common';
import { DeltaChart } from '../charts/DeltaChart';
import { LineChart } from '../charts/LineChart';
import { AnalysisBasis, epsilonPpText } from '../components/basis';
import { InsightPanel } from '../components/InsightPanel';
import { Help } from '../components/Help';
import { Classified, Icon, Notice, Segmented, Swatch, TableScroll } from '../components/ui';
import { useApp } from '../context';
import { fmtAxisPercent, fmtAxisPp, fmtEuro, fmtEuroExact, fmtInt, fmtPercent, fmtPp } from '../format';

const uniq = (r: readonly ReasonCode[]): ReasonCode[] => [...new Set(r)];

/** Sichtbare Berechnungsgrundlage eines Panels. */
function BasisLine(p: { basis: PresentationBasis; override?: string }): JSX.Element {
  const { tr, ws } = useApp();
  const text =
    p.override ??
    tr.t(`basisLine.${p.basis.cohort}`, {
      indicator: tr.t(`basisLine.indicator.${p.basis.indicator}`),
      basis: tr.t(`basisName.${ws.settings.basis}`),
      from: p.basis.fromYear,
      to: p.basis.toYear
    });
  return (
    <p class="panel-basis" data-testid="basis-line">
      <Icon name="info" />
      <span>{text}</span>
    </p>
  );
}

export function Analysis(): JSX.Element {
  const { tr, lang, ws, update, groups, years } = useApp();
  const mode = ws.mode === 'aggregate' ? 'aggregate' : 'individual';
  const ctx = { years, groupKeys: groups.map((g) => g.key), mode } as const;
  const [state, setState] = useState<{ sel: AnalysisSelection; adjustments: readonly SelectionAdjustment[] }>(() => ({ sel: normalizeSelection(defaultSelection({ years, groups }), ctx).selection, adjustments: [] }));
  // Normiertes Band in der Analystenansicht standardmäßig an, abschaltbar (Abnahme AP02.1 §4.2, N5)
  const [showBand, setShowBand] = useState(true);
  // Jede Änderung wird sofort normalisiert: eine nicht verfügbare Option bleibt nie aktiv (F-06)
  const change = (patch: Partial<AnalysisSelection>): void => {
    const n = normalizeSelection({ ...state.sel, ...patch }, ctx);
    setState({ sel: n.selection, adjustments: n.adjustments.filter((a) => a !== 'GROUPS_ADJUSTED') });
  };
  // Neue Daten: Auswahl erneut normalisieren
  useEffect(() => {
    const n = normalizeSelection(state.sel, ctx);
    if (n.adjustments.length > 0) setState({ sel: n.adjustments.includes('GROUPS_ADJUSTED') && n.selection.groups.length === 0 ? defaultSelection({ years, groups }) : n.selection, adjustments: [] });
  }, [ws.revision]);

  const view = useMemo(() => buildAnalysis(mode === 'aggregate' ? null : ws.project, ws.settings, { years, groups }, state.sel), [ws.project, ws.settings, years, groups, state.sel, mode]);
  const sel = view.selection;
  const basis = view.basis;
  const isAgg = mode === 'aggregate';
  const q = basis.indicator === 'quantile';
  const eps = toNumber(ws.settings.epsilon);
  const epsText = epsilonPpText(ws.settings.epsilon, lang);
  const reasonText = (r: readonly ReasonCode[]): string => uniq(r).map((c) => tr.code(c)).join(' ');
  const indicatorName = q ? tr.t('indicator.quantileShort') : 'RPBD';
  const chosen = view.groups;
  const multiYear = sel.fromYear < sel.toYear;
  // RPBD INSIGHT: lokale, regelbasierte Interpretation derselben Ergebnisse (AP03.1)
  const interp = useMemo(() => interpretAnalysis(view, isAgg ? null : ws.project, ws.settings), [view, isAgg, ws.project, ws.settings]);
  const slotOfGroup = (k: string): number => {
    const i = chosen.findIndex((g) => g.key === k);
    return chosen[i]?.slot ?? i;
  };

  const toggleGroup = (key: string, on: boolean): void =>
    change({ groups: on ? groups.filter((g) => g.key === key || sel.groups.includes(g.key)).map((g) => g.key) : sel.groups.filter((k) => k !== key) });

  return (
    <div class="page analysis">
      <div class="page-head">
        <h1 tabIndex={-1}>{tr.t('analysis.title')}</h1>
      </div>
      <form class="filters" aria-label={tr.t('analysis.filters')} onSubmit={(e) => e.preventDefault()}>
        <fieldset class="groups-filter">
          <legend>
            {tr.t('analysis.groups')} <Help topic="groups" />
          </legend>
          <div class="chips">
            {groups.map((g, i) => (
              <label key={g.key} class={`chip${sel.groups.includes(g.key) ? ' on' : ''}`}>
                <input type="checkbox" checked={sel.groups.includes(g.key)} onChange={(e) => toggleGroup(g.key, (e.currentTarget as HTMLInputElement).checked)} />
                <Swatch slot={g.slot ?? (sel.groups.indexOf(g.key) >= 0 ? sel.groups.indexOf(g.key) : i)} />
                {g.label}
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset class="period">
          <legend>
            {tr.t('analysis.period')} <Help topic="filters" />
          </legend>
          <div class="period-row">
            <div class="field">
              <label for="sel-from">{tr.t('analysis.from')}</label>
              <select id="sel-from" value={sel.fromYear} onChange={(e) => change({ fromYear: Number((e.currentTarget as HTMLSelectElement).value) })}>
                {years.filter((y) => y <= sel.toYear).map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
            <div class="field">
              <label for="sel-to">{tr.t('analysis.to')}</label>
              <select id="sel-to" value={sel.toYear} onChange={(e) => change({ toYear: Number((e.currentTarget as HTMLSelectElement).value) })}>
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
          legendExtra={<Help topic="basis" />}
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
          legendExtra={<Help topic="cohorts" />}
          value={sel.cohort}
          options={[
            { value: 'dynamic', label: tr.t('cohort.dynamic') },
            { value: 'fixed', label: tr.t('cohort.fixed'), disabled: isAgg || !multiYear }
          ]}
          onChange={(c) => change({ cohort: c })}
          {...(!isAgg && !multiYear ? { hint: tr.t('analysis.fixedNeedsTwoYears') } : {})}
        />
        <Segmented
          name="indicator"
          legend={tr.t('analysis.indicator')}
          legendExtra={<Help topic="rpbdQ" />}
          value={sel.indicator}
          options={[
            { value: 'original', label: tr.t('indicator.original') },
            { value: 'quantile', label: tr.t('indicator.quantile'), disabled: isAgg || sel.cohort === 'fixed' }
          ]}
          onChange={(v) => change({ indicator: v })}
        />
      </form>

      {state.adjustments.length > 0 && (
        <div role="status" data-testid="selection-adjusted">
          <Notice kind="info">{state.adjustments.map((a) => tr.t(`adjust.${a}`)).join(' ')}</Notice>
        </div>
      )}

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
      {basis.cohort === 'fixed' && <Notice kind="info">{tr.t('analysis.fixedNote', { from: sel.fromYear, to: sel.toYear })}</Notice>}
      {view.overflow.length > 0 && <Notice kind="info">{tr.t('analysis.overflow', { max: MAX_CHART_SERIES, groups: chosen.slice(MAX_CHART_SERIES).map((g) => g.label).join(', ') })}</Notice>}
      {chosen.length === 0 && <Notice kind="info">{tr.t('analysis.noGroups')}</Notice>}

      {chosen.length > 0 && (
        <>
          <section class="panel" aria-labelledby="ts-h">
            <div class="hh">
              <h3 id="ts-h">{tr.t('analysis.seriesTitle', { indicator: indicatorName, from: sel.fromYear, to: sel.toYear })}</h3>
              <Help topic="chartSeries" />
            </div>
            <BasisLine basis={basis} />
            <p class="panel-sub">{tr.t('analysis.seriesSub')}</p>
            <LineChart
              id="ts"
              series={view.series}
              years={view.years}
              label={tr.t('analysis.seriesAria', { indicator: indicatorName, from: sel.fromYear, to: sel.toYear })}
              axis={(v, st) => fmtAxisPercent(v, lang, st)}
              value={(p) => `${fmtPercent(p.value, lang)} (n = ${p.n})`}
              reason={(p) => reasonText(p.reasons) || tr.t('analysis.notComputable')}
              breakLabel={(y, g) => tr.t('analysis.breakAt', { year: y, groups: g })}
              missingLabel={tr.t('overview.noData')}
            />
          </section>

          <section class="panel" aria-labelledby="d-h">
            <div class="hh">
              <h3 id="d-h">{tr.t('analysis.deltaTitle', { indicator: indicatorName })}</h3>
              <Help topic="chartDelta" />
            </div>
            <BasisLine basis={basis} />
            <p class="panel-sub">{q ? tr.t('analysis.deltaSubQ') : tr.t('analysis.deltaSub', { eps: epsText })}</p>
            {multiYear ? (
              <DeltaChart
                id="delta"
                series={view.series}
                years={view.years.slice(1)}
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

          <InsightPanel
            interp={interp}
            kind="analysis"
            slotOf={slotOfGroup}
            sides={() => ({ a: String(sel.fromYear), b: String(sel.toYear) })}
            note={q ? tr.t('insight.quantileModeNote') : undefined}
            basis={
              <p class="panel-basis" data-testid="insight-basis">
                <Icon name="info" />
                <span>
                  {tr.t(multiYear ? 'insight.basis.analysis' : 'insight.basis.analysisSingle', {
                    cohort: tr.t(`insight.cohortName.${basis.cohort}`),
                    basis: tr.t(`basisName.${ws.settings.basis}`),
                    from: sel.fromYear,
                    to: sel.toYear,
                    eps: `${epsText}\u00a0${languageInfo(lang).number.percentPoint}`
                  })}
                </span>
              </p>
            }
          />

          {!isAgg && (
            <section class="panel" aria-labelledby="band-h">
              <div class="hh">
                <h3 id="band-h">{tr.t('analysis.bandTitle')}</h3>
                <Help topic="band" />
              </div>
              {basis.cohort === 'fixed' ? (
                <p class="hint" data-testid="band-unavailable">
                  {tr.t('analysis.bandFixedUnavailable')}
                </p>
              ) : (
                <>
                  <BasisLine basis={basis} override={tr.t('basisLine.band', { from: sel.fromYear, to: sel.toYear })} />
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
                        years={view.years}
                        label={tr.t('analysis.bandAria', { from: sel.fromYear, to: sel.toYear })}
                        axis={(v, st) => fmtAxisPercent(v, lang, st)}
                        fmt={(r) => fmtPercent(r, lang)}
                        medianLabel={tr.t('analysis.medianLine')}
                        missingLabel={tr.t('overview.noData')}
                      />
                    </>
                  )}
                </>
              )}
            </section>
          )}

          {!isAgg && multiYear && <CohortComparison view={view} />}
          {multiYear && <IntervalPanel view={view} />}
          <ResultsTable view={view} />
          <Summary view={view} epsText={epsText} />
        </>
      )}
    </div>
  );
}

function CohortComparison(p: { view: AnalysisView }): JSX.Element {
  const { tr, lang } = useApp();
  const { view } = p;
  const span = view.years;
  return (
    <section class="panel" aria-labelledby="coh-h">
      <div class="hh">
        <h3 id="coh-h">{tr.t('analysis.cohortTitle', { from: span[0]!, to: span[span.length - 1]! })}</h3>
        <Help topic="cohorts" />
      </div>
      <BasisLine basis={view.basis} override={tr.t('basisLine.comparison', { from: span[0]!, to: span[span.length - 1]! })} />
      <p class="panel-sub">{tr.t('analysis.cohortSub')}</p>
      <div class="cohort-grid">
        {view.groups.map((g, gi) => {
          const c = view.cohorts.find((x) => x.groupKey === g.key);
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
                      <th scope="col" class="num">{tr.t('table.nDynamic')}</th>
                      <th scope="col" class="num">{tr.t('table.rpbdFixed')}</th>
                      <th scope="col" class="num">{tr.t('table.nFixed')}</th>
                      <th scope="col" class="num">{tr.t('table.coverage')}</th>
                      <th scope="col">{tr.t('table.composition')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {span.map((y) => {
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
                          <td>{comp && y !== span[0] ? tr.t('analysis.compositionShort', { joined: comp.joined, left: comp.left }) : '–'}</td>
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

function IntervalPanel(p: { view: AnalysisView }): JSX.Element {
  const { tr, lang } = useApp();
  const { view } = p;
  const sel = view.selection;
  const fixed = view.basis.cohort === 'fixed';
  return (
    <section class="panel" aria-labelledby="iv-h">
      <div class="hh">
        <h3 id="iv-h">{tr.t('analysis.intervalTitle', { from: sel.fromYear, to: sel.toYear })}</h3>
        <Help topic="classification" />
      </div>
      {view.intervals === null ? (
        <p class="hint" data-testid="interval-unavailable">
          {view.basis.cohort === 'aggregate' ? tr.t('analysis.intervalNoAggregate') : tr.t('analysis.intervalNoQuantile')}
        </p>
      ) : (
        <>
          <BasisLine basis={view.basis} />
          <p class="panel-sub">{tr.t('analysis.intervalSub')}</p>
          <TableScroll label={tr.t('analysis.intervalTitle', { from: sel.fromYear, to: sel.toYear })}>
            <table class="data" data-testid="interval-table">
              <thead>
                <tr>
                  <th scope="col">{tr.t('table.group')}</th>
                  {fixed && <th scope="col" class="num">{tr.t('table.members')}</th>}
                  <th scope="col" class="num">{tr.t('table.intervalDelta')}</th>
                  <th scope="col" class="num">{tr.t('table.perYear')}</th>
                  <th scope="col">{tr.t('table.classification')}</th>
                  <th scope="col">{tr.t('table.notes')}</th>
                </tr>
              </thead>
              <tbody>
                {view.intervals.map((iv) => (
                  <tr key={iv.groupKey}>
                    <th scope="row">{iv.label}</th>
                    {fixed && <td class="num">{iv.members ?? '–'}</td>}
                    <td class="num">{fmtPp(iv.value, lang)}</td>
                    <td class="num">{fmtPp(iv.perYear, lang, 2)}</td>
                    <td>
                      <Classified c={iv.classification} />
                    </td>
                    <td class="notes">
                      {[
                        [...new Set(iv.reasons)].map((r) => tr.code(r)).join(' '),
                        iv.missingYearsInside.length ? tr.t('analysis.missingInside', { years: iv.missingYearsInside.join(', ') }) : '',
                        iv.composition ? tr.t('analysis.compositionShort', { joined: iv.composition.joined, left: iv.composition.left }) : ''
                      ]
                        .filter(Boolean)
                        .join(' ') || '–'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </TableScroll>
        </>
      )}
    </section>
  );
}

function ResultsTable(p: { view: AnalysisView }): JSX.Element {
  const { tr, lang } = useApp();
  const { view } = p;
  const b = view.basis;
  const dyn = b.cohort === 'dynamic';
  const q = b.indicator === 'quantile';
  const showMinMax = dyn;
  const showQuantileRef = dyn && !q; // RPBD_Q als experimentelle Zusatzspalte
  const showComposition = dyn;
  const showCoverage = b.cohort === 'fixed';
  const showClass = !q;
  return (
    <section class="panel confidential-panel" aria-labelledby="res-h">
      <div class="hh">
        <h3 id="res-h">{tr.t('analysis.tableTitle')}</h3>
        <Help topic="rpbd" />
      </div>
      <BasisLine basis={b} />
      <p class="panel-sub">
        <Icon name="lock" /> {tr.t('analysis.tableSub')}
      </p>
      <TableScroll label={tr.t('analysis.tableTitle')}>
        <table class="data results" data-testid="results-table">
          <thead>
            <tr>
              <th scope="col">{tr.t('table.group')}</th>
              <th scope="col">{tr.t('table.year')}</th>
              <th scope="col" class="num">{b.cohort === 'fixed' ? tr.t('table.nFixed') : 'n'}</th>
              {showMinMax && <th scope="col" class="num">{tr.t('table.min')}</th>}
              <th scope="col" class="num">{tr.t('table.median')}</th>
              {showMinMax && <th scope="col" class="num">{tr.t('table.max')}</th>}
              <th scope="col" class="num">{tr.t('table.range')}</th>
              {q ? (
                <>
                  <th scope="col" class="num">{tr.t('indicator.quantileShort')}</th>
                  <th scope="col" class="num">{tr.t('table.rpbdReference')}</th>
                </>
              ) : (
                <th scope="col" class="num">RPBD</th>
              )}
              {showQuantileRef && <th scope="col" class="num">{tr.t('table.quantileExperimental')}</th>}
              <th scope="col" class="num">{q ? tr.t('table.deltaQuantile') : 'Δ'}</th>
              {showClass && <th scope="col">{tr.t('table.classification')}</th>}
              {showCoverage && <th scope="col" class="num">{tr.t('table.coverage')}</th>}
              {showComposition && <th scope="col">{tr.t('table.composition')}</th>}
              <th scope="col">{tr.t('table.notes')}</th>
            </tr>
          </thead>
          <tbody>
            {view.rows.map((r) => {
              const first = r.year === b.fromYear;
              const missing = r.status === 'missing';
              const notes = missing ? tr.t('overview.noData') : [...new Set([...r.reasons, ...r.deltaReasons])].filter((x) => x !== 'COMPOSITION_CHANGED').map((x) => tr.code(x)).join(' ');
              return (
                <tr key={`${r.groupKey}${r.year}`} class={first ? 'group-start' : ''} data-group={r.groupKey} data-year={r.year}>
                  <th scope="row">{first ? r.label : <span class="sr-only">{r.label}</span>}</th>
                  <td>{r.year}</td>
                  <td class="num" data-col="n">
                    {missing ? '–' : fmtInt(r.n, lang)}
                  </td>
                  {showMinMax && <td class="num">{fmtEuro(r.minCents, lang)}</td>}
                  <td class="num">{fmtEuroExact(r.median, lang)}</td>
                  {showMinMax && <td class="num">{fmtEuro(r.maxCents, lang)}</td>}
                  <td class="num">{fmtEuro(r.rangeCents, lang)}</td>
                  <td class="num strong" data-col="value">
                    {fmtPercent(r.value, lang)}
                  </td>
                  {q && <td class="num">{fmtPercent(r.rpbd, lang)}</td>}
                  {showQuantileRef && <td class="num">{fmtPercent(r.quantile, lang)}</td>}
                  <td class="num" data-col="delta">
                    {first || missing ? '–' : fmtPp(r.delta, lang, 2)}
                  </td>
                  {showClass && <td>{!first && !missing && <Classified c={r.classification} />}</td>}
                  {showCoverage && <td class="num">{r.coverage ? fmtPercent(r.coverage, lang, 0) : '–'}</td>}
                  {showComposition && <td class="num">{!first && r.composition ? tr.t('analysis.compositionShort', { joined: r.composition.joined, left: r.composition.left }) : '–'}</td>}
                  <td class="notes">{notes}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </TableScroll>
      <p class="hint">{tr.t('analysis.tableFoot')}</p>
    </section>
  );
}

function Summary(p: { view: AnalysisView; epsText: string }): JSX.Element {
  const { tr, lang } = useApp();
  const { view } = p;
  const b = view.basis;
  const sel = view.selection;
  const q = b.indicator === 'quantile';
  return (
    <section class="panel summary" aria-labelledby="sum-h">
      <div class="hh">
        <h3 id="sum-h">{tr.t('analysis.summaryTitle')}</h3>
        <Help topic="tolerance" />
      </div>
      <BasisLine basis={b} />
      {view.summaries.map((s) => {
        const last = s.last;
        const parts: string[] = [];
        if (!last) parts.push(tr.t('summary.none', { group: s.label, from: sel.fromYear, to: sel.toYear }));
        else {
          const levelKey = b.cohort === 'fixed' ? 'summary.levelFixed' : q ? 'summary.levelQuantile' : b.cohort === 'aggregate' ? 'summary.levelAggregate' : 'summary.level';
          parts.push(tr.t(levelKey, { group: s.label, year: last.year, value: fmtPercent(last.value, lang), n: last.n, members: s.members ?? 0, rpbd: fmtPercent(last.rpbd, lang) }));
          if (last.year > sel.fromYear) {
            if (last.delta !== null) {
              parts.push(q ? tr.t('summary.deltaQuantile', { from: last.year - 1, value: fmtPp(last.delta, lang) }) : tr.t('summary.delta', { from: last.year - 1, value: fmtPp(last.delta, lang), cls: last.classification ? tr.t(`class.${last.classification}`) : '–', eps: p.epsText }));
            } else {
              parts.push(tr.t('summary.noDelta', { from: last.year - 1, reason: uniq(last.deltaReasons).map((r) => tr.code(r)).join(' ') || tr.t('analysis.notComputable') }));
            }
          }
          if (last.composition && (last.composition.joined > 0 || last.composition.left > 0) && last.year > sel.fromYear) parts.push(tr.t('summary.composition', { joined: last.composition.joined, left: last.composition.left }));
          if (s.interval && s.interval.value !== null) parts.push(tr.t('summary.interval', { from: sel.fromYear, to: sel.toYear, value: fmtPp(s.interval.value, lang), perYear: fmtPp(s.interval.perYear, lang, 2) }));
          if (b.cohort === 'dynamic' && !q && last.quantile !== null) parts.push(tr.t('summary.quantile', { value: fmtPercent(last.quantile, lang) }));
          if (s.breaks.some((y) => y > sel.fromYear && y <= sel.toYear)) parts.push(tr.t('summary.break', { years: s.breaks.join(', ') }));
        }
        return (
          <p key={s.groupKey} data-group={s.groupKey}>
            <span class="sum-swatch" style={{ background: slotVar(s.slot) }} aria-hidden="true" />
            {parts.join(' ')}
          </p>
        );
      })}
      <p class="hint">{tr.t('summary.caveat')}</p>
    </section>
  );
}
