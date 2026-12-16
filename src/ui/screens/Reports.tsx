/**
 * Berichte (Spez. §5.1; AP04 §3–7): Freigabe (vertraulich, Analystenansicht), geschützte Kommunikationsansicht,
 * Berichte und Exporte. Geschützte Inhalte entstehen nur aus der aktuellen Freigabe (PrivacySafeResult) über die
 * Komponenten in ui/protected; Analystenausgaben sind getrennt und als vertraulich gekennzeichnet.
 */
import type { JSX } from 'preact';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { analystView, buildAnalystDoc, rawDataSheet } from '../../app/analystReport';
import { groupOrderOf, scenarioIneligibility } from '../../app/privacyInput';
import { confirmLabels, labelsConfirmedNow, makeRelease, protectedResult, releaseConfig, releaseStatus, releaseYears, resetLedger, setReleaseConfig } from '../../app/release';
import { own, withEntry } from '../../math/dict';
import { renderDoc, tableCells, type DocBlock } from '../../export/doc';
import { docToHtml } from '../../export/html';
import { toCsv, toXlsx } from '../../export/table';
import { EPSILON_PP_MAX, K_MAX, K_MIN, RELEASE_MAX_YEARS, WITHHELD_REASONS, type RefusalReason, type ReleaseReport, type WithheldItem } from '../../privacy/types';
import type { Selection } from '../../protected/insight';
import { ALL_CONTENTS, defaultSelection, type ReportContents } from '../../protected/report';
import { DocView } from '../components/DocView';
import { Help } from '../components/Help';
import { Icon, Notice, Segmented, TableScroll, Tabs } from '../components/ui';
import { useApp, type ReportsTab } from '../context';
import { downloadBytes, downloadText, svgToPng } from '../files';
import { makeLocalizer } from '../localizer';
import { ProtectedDocView, ProtectedSelectionControls, protectedFiles } from '../protected/ProtectedView';

export function Reports(): JSX.Element {
  const { tr, reportsTab, go } = useApp();
  const tabs: { id: ReportsTab; label: string }[] = [
    { id: 'release', label: tr.t('reports.tab.release') },
    { id: 'communication', label: tr.t('reports.tab.communication') },
    { id: 'reports', label: tr.t('reports.tab.reports') }
  ];
  return (
    <div class="page reports">
      <div class="page-head no-print">
        <h1 tabIndex={-1}>{tr.t('reports.title')}</h1>
        <p class="lead">{tr.t('reports.lead')}</p>
      </div>
      <div class="no-print">
        <Tabs label={tr.t('reports.tabsLabel')} tabs={tabs} active={reportsTab} onSelect={(id) => go('reports', id)} idPrefix="reports" />
      </div>
      <div class="tabpanel" role="tabpanel" id="reports-panel" aria-labelledby={`reports-tab-${reportsTab}`}>
        {reportsTab === 'release' && <ReleasePanel />}
        {reportsTab === 'communication' && <CommunicationPanel />}
        {reportsTab === 'reports' && <ReportsPanel />}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ Freigabe (vertraulich)

function groupLabels(ws: ReturnType<typeof useApp>['ws']): Map<string, string> {
  const m = new Map<string, string>();
  for (const k of groupOrderOf(ws)) m.set(k, ws.project?.groups.find((g) => g.key === k)?.label ?? k);
  return m;
}

function ReleasePanel(): JSX.Element {
  const { tr, ws, update, announce, go } = useApp();
  const cfg = releaseConfig(ws);
  const st = releaseStatus(ws);
  const years = releaseYears(ws);
  const labels = groupLabels(ws);
  const codes = ws.privacy.ledger.codes;
  const [refused, setRefused] = useState<RefusalReason | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const set = (patch: Parameters<typeof setReleaseConfig>[1]): void => {
    setRefused(null);
    update((w) => setReleaseConfig(w, patch));
  };
  const periodOk = cfg.from <= cfg.to && cfg.to - cfg.from + 1 <= RELEASE_MAX_YEARS;
  const kOk = Number.isInteger(cfg.k) && cfg.k >= K_MIN && cfg.k <= K_MAX;
  const epsOk = Number.isInteger(cfg.epsilonPp) && cfg.epsilonPp >= 0 && cfg.epsilonPp <= EPSILON_PP_MAX;
  const labelsNow = labelsConfirmedNow(ws);
  const labelsOk = cfg.labelMode === 'codes' || labelsNow;
  const canRelease = periodOk && kOk && epsOk && labelsOk && cfg.groups.length > 0;
  const create = (): void => {
    const r = makeRelease(ws);
    if (!r.ok) {
      setRefused(r.refused);
      return;
    }
    setRefused(null);
    update(() => r.ws);
    announce(tr.t('release.created', { id: r.ws.privacy.current!.result.releaseId }));
  };
  const toggle = (list: readonly string[], v: string): string[] => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const keys = groupOrderOf(ws);
  const report = st.status === 'none' ? null : st.release.report;
  return (
    <div class="stack release">
      <section class="panel release-status" aria-labelledby="rel-status-h">
        <div class="hh">
          <h2 id="rel-status-h">{tr.t('release.status.title')}</h2>
          <Help topic="release" />
        </div>
        <p class="panel-sub">{tr.t('release.lead')}</p>
        <div data-testid="release-status">
          {st.status === 'none' && <Notice kind="info">{tr.t('release.status.none')}</Notice>}
          {st.status === 'outdated' && (
            <Notice kind="warning" title={tr.t('release.status.outdatedTitle', { id: st.release.result.releaseId })}>
              <p>{tr.t('release.status.outdated')}</p>
            </Notice>
          )}
          {st.status === 'current' && (
            <Notice kind="success" title={tr.t('release.status.currentTitle', { id: st.release.result.releaseId })}>
              <p>{tr.t('release.status.current', { published: st.release.report.published, withheld: st.release.report.withheld })}</p>
              <p class="actions">
                <button class="btn" onClick={() => go('reports', 'communication')}>
                  {tr.t('release.openCommunication')}
                </button>
              </p>
            </Notice>
          )}
        </div>
      </section>

      <section class="panel" aria-labelledby="rel-config-h">
        <h2 id="rel-config-h">{tr.t('release.config.title')}</h2>
        <p class="panel-sub">{tr.t('release.config.lead')}</p>
        <div class="release-grid">
          <label class="field">
            <span>{tr.t('release.config.k')}</span>
            <input type="number" min={K_MIN} max={K_MAX} step={1} value={String(cfg.k)} aria-invalid={!kOk} data-testid="release-k" onChange={(e) => set({ k: Number((e.currentTarget as HTMLInputElement).value) })} />
            <small class="hint">{tr.t('release.config.kHint', { min: K_MIN })}</small>
          </label>
          <label class="field">
            <span>{tr.t('release.config.epsilon')}</span>
            <input type="number" min={0} max={EPSILON_PP_MAX} step={1} value={String(cfg.epsilonPp)} aria-invalid={!epsOk} data-testid="release-eps" onChange={(e) => set({ epsilonPp: Number((e.currentTarget as HTMLInputElement).value) })} />
            <small class="hint">{tr.t('release.config.epsilonHint')}</small>
          </label>
          <label class="field">
            <span>{tr.t('release.config.from')}</span>
            <select value={String(cfg.from)} data-testid="release-from" onChange={(e) => set({ from: Number((e.currentTarget as HTMLSelectElement).value) })}>
              {years.map((y) => (
                <option key={y} value={String(y)}>
                  {y}
                </option>
              ))}
            </select>
          </label>
          <label class="field">
            <span>{tr.t('release.config.to')}</span>
            <select value={String(cfg.to)} data-testid="release-to" onChange={(e) => set({ to: Number((e.currentTarget as HTMLSelectElement).value) })}>
              {years.map((y) => (
                <option key={y} value={String(y)}>
                  {y}
                </option>
              ))}
            </select>
          </label>
        </div>
        {!periodOk && <p class="field-error">{tr.t('release.config.periodInvalid', { max: RELEASE_MAX_YEARS })}</p>}

        <h3 class="sub-h">{tr.t('release.groups.title')}</h3>
        <TableScroll label={tr.t('release.groups.title')}>
          <table class="data release-groups" data-testid="release-groups">
            <thead>
              <tr>
                <th scope="col">{tr.t('release.groups.include')}</th>
                <th scope="col">{tr.t('release.groups.group')}</th>
                <th scope="col">{tr.t('release.groups.code')}</th>
                {ws.mode === 'individual' ? <th scope="col">{tr.t('release.groups.view')}</th> : <th scope="col">{tr.t('release.groups.aggregate')}</th>}
              </tr>
            </thead>
            <tbody>
              {keys.map((k) => {
                const lock = own(ws.privacy.ledger.views, k);
                return (
                  <tr key={k} data-group={k}>
                    <td>
                      <input type="checkbox" aria-label={tr.t('release.groups.includeOne', { group: labels.get(k) ?? k })} checked={cfg.groups.includes(k)} onChange={() => set({ groups: keys.filter((x) => (x === k ? !cfg.groups.includes(k) : cfg.groups.includes(x))) })} />
                    </td>
                    <th scope="row">{labels.get(k)}</th>
                    <td>{own(codes, k) ?? '–'}</td>
                    {ws.mode === 'individual' ? (
                      <td>
                        <select aria-label={tr.t('release.groups.viewOne', { group: labels.get(k) ?? k })} value={own(cfg.views, k) ?? 'dynamic'} disabled={cfg.from >= cfg.to} onChange={(e) => set({ views: withEntry(cfg.views, k, (e.currentTarget as HTMLSelectElement).value as 'dynamic' | 'fixed') })}>
                          <option value="dynamic">{tr.t('protected.view.dynamic')}</option>
                          <option value="fixed">{tr.t('protected.view.fixed')}</option>
                        </select>
                        {lock && <small class="hint lock-hint">{tr.t('release.groups.locked', { view: lock.view === 'fixed' ? tr.t('protected.view.fixedPeriod', { period: `${lock.from}–${lock.to}` }) : tr.t('protected.view.dynamic') })}</small>}
                      </td>
                    ) : (
                      <td>
                        <label class="check">
                          <input type="checkbox" checked={cfg.aggregateConfirmed.includes(k)} onChange={() => set({ aggregateConfirmed: toggle(cfg.aggregateConfirmed, k) })} />
                          <span>{tr.t('release.groups.confirmAggregate')}</span>
                        </label>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </TableScroll>
        {ws.mode === 'individual' && <p class="hint">{tr.t('release.groups.viewHint')}</p>}
        {ws.mode === 'aggregate' && <p class="hint">{tr.t('release.groups.aggregateHint')}</p>}

        <h3 class="sub-h">{tr.t('release.labels.title')}</h3>
        <Segmented
          name="release-labels"
          legend={tr.t('release.labels.legend')}
          value={cfg.labelMode}
          options={[
            { value: 'codes', label: tr.t('release.labels.codes') },
            { value: 'labels', label: tr.t('release.labels.labels') }
          ]}
          onChange={(v) => set({ labelMode: v, labelsConfirmed: v === 'labels' ? cfg.labelsConfirmed : null })}
          hint={tr.t('release.labels.hint')}
        />
        {cfg.labelMode === 'labels' && (
          <>
            <label class="check confirm-labels">
              <input
                type="checkbox"
                checked={labelsNow}
                data-testid="release-labels-confirm"
                onChange={(e) => {
                  setRefused(null);
                  update((w) => ((e.currentTarget as HTMLInputElement).checked ? confirmLabels(w) : setReleaseConfig(w, { labelsConfirmed: null })));
                }}
              />
              <span>{tr.t('release.labels.confirm')}</span>
            </label>
            {!labelsNow && cfg.labelsConfirmed !== null && (
              <p class="field-error" data-testid="release-labels-changed">
                {tr.t('release.labels.changed')}
              </p>
            )}
          </>
        )}

        {ws.scenarios.length > 0 && (
          <>
            <h3 class="sub-h">{tr.t('release.scenarios.title')}</h3>
            <p class="hint">{tr.t('release.scenarios.hint')}</p>
            <ul class="plain release-scenarios">
              {ws.scenarios.map((s) => {
                const why = scenarioIneligibility(s, ws.project);
                return (
                  <li key={s.id}>
                    <label class={`check${why ? ' disabled' : ''}`}>
                      <input type="checkbox" disabled={why !== null} checked={why === null && cfg.scenarios.includes(s.id)} onChange={() => set({ scenarios: toggle(cfg.scenarios, s.id) })} />
                      <span>
                        {s.id} · {s.name}
                        {why && <small class="hint"> – {tr.t(`release.scenario.${why}`)}</small>}
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </>
        )}

        <div class="actions release-actions">
          <button class="btn btn-primary" disabled={!canRelease} data-testid="release-create" onClick={create}>
            {tr.t('release.create')}
          </button>
          <span class="hint">{tr.t('release.createHint')}</span>
        </div>
        {refused && (
          <Notice kind="error">
            <p data-testid="release-refused">{tr.t(`release.refused.${refused}`)}</p>
          </Notice>
        )}
      </section>

      {report && <ReleaseReportPanel report={report} labels={labels} />}

      <section class="panel" aria-labelledby="rel-ledger-h">
        <h2 id="rel-ledger-h">{tr.t('release.ledger.title')}</h2>
        <p class="panel-sub">{tr.t('release.ledger.lead')}</p>
        {ws.privacy.ledger.migratedFrom !== null && (
          <div data-testid="ledger-migrated">
            <Notice kind="warning" title={tr.t('release.migrated.title')}>
              {tr.t('release.migrated.text', { version: ws.privacy.ledger.migratedFrom })}
            </Notice>
          </div>
        )}
        {ws.privacy.ledger.releases.length === 0 ? (
          <p class="hint">{tr.t('release.ledger.empty')}</p>
        ) : (
          <>
            <p data-testid="ledger-summary">
              {tr.t('release.ledger.summary', { n: ws.privacy.ledger.releases.length, values: ws.privacy.ledger.values.length, basis: tr.t(`basisName.${ws.privacy.ledger.basis ?? 'TOTAL'}`) })}
            </p>
            <TableScroll label={tr.t('release.ledger.title')}>
              <table class="data">
                <thead>
                  <tr>
                    <th scope="col">{tr.t('release.ledger.col.id')}</th>
                    <th scope="col">{tr.t('release.ledger.col.period')}</th>
                    <th scope="col" class="num">
                      k
                    </th>
                    <th scope="col" class="num">
                      {tr.t('release.ledger.col.eps')}
                    </th>
                    <th scope="col" class="num">
                      {tr.t('release.ledger.col.groups')}
                    </th>
                    <th scope="col" class="num">
                      {tr.t('release.ledger.col.published')}
                    </th>
                    <th scope="col" class="num">
                      {tr.t('release.ledger.col.withheld')}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {ws.privacy.ledger.releases.map((r) => (
                    <tr key={r.id}>
                      <th scope="row">{r.id}</th>
                      <td>{r.from === r.to ? r.to : `${r.from}–${r.to}`}</td>
                      <td class="num">{r.k}</td>
                      <td class="num">±{r.epsilonPp}</td>
                      <td class="num">{r.codes.length}</td>
                      <td class="num">{r.published}</td>
                      <td class="num">{r.withheld}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableScroll>
            <p class="hint">{tr.t('release.ledger.saveHint')}</p>
            {!confirmReset ? (
              <p class="actions">
                <button class="btn" data-testid="ledger-reset" onClick={() => setConfirmReset(true)}>
                  {tr.t('release.ledger.reset')}
                </button>
              </p>
            ) : (
              <Notice kind="warning" title={tr.t('release.ledger.resetTitle')}>
                <p>{tr.t('release.ledger.resetText')}</p>
                <p class="actions">
                  <button
                    class="btn"
                    data-testid="ledger-reset-confirm"
                    onClick={() => {
                      update((w) => resetLedger(w));
                      setConfirmReset(false);
                      announce(tr.t('release.ledger.resetDone'));
                    }}
                  >
                    {tr.t('release.ledger.resetConfirm')}
                  </button>
                  <button class="btn" onClick={() => setConfirmReset(false)}>
                    {tr.t('release.ledger.resetCancel')}
                  </button>
                </p>
              </Notice>
            )}
          </>
        )}
      </section>
    </div>
  );
}

function itemText(tr: ReturnType<typeof useApp>['tr'], i: WithheldItem): string {
  const period = i.from === i.to ? String(i.to) : `${i.from}–${i.to}`;
  return tr.t(`release.item.${i.kind}`, { period, scenario: i.scenario ?? '' });
}

/** Bericht zur Freigabe: vertraulich, nur hier – mit Gründen je unterdrücktem Wert. */
function ReleaseReportPanel(p: { report: ReleaseReport; labels: Map<string, string> }): JSX.Element {
  const { tr } = useApp();
  const r = p.report;
  return (
    <section class="panel confidential-panel" aria-labelledby="rel-report-h" data-testid="release-report">
      <h2 id="rel-report-h">{tr.t('release.report.title')}</h2>
      <p class="panel-sub">
        <Icon name="lock" />
        {tr.t('release.report.lead')}
      </p>
      {r.warnings.length > 0 && (
        <ul class="plain release-warnings">
          {r.warnings.map((w, i) => (
            <li key={i}>
              <Notice kind="warning">
                <p>
                  {w.kind === 'EARLIER_RELEASES'
                    ? tr.t('release.warning.EARLIER_RELEASES', { n: w.count })
                    : w.kind === 'LEDGER_CHANGED'
                      ? tr.t('release.warning.LEDGER_CHANGED', { group: p.labels.get(w.group) ?? w.group, years: w.years.join(', ') })
                      : w.kind === 'LEGACY_EXPOSURE'
                        ? tr.t('release.warning.LEGACY_EXPOSURE', { group: p.labels.get(w.group) ?? w.group })
                        : w.kind === 'HISTORY_UNVERIFIABLE'
                          ? tr.t('release.warning.HISTORY_UNVERIFIABLE', { years: w.years.join(', ') })
                          : tr.t('release.warning.OVERLAP_UNDETECTABLE')}
                </p>
              </Notice>
            </li>
          ))}
        </ul>
      )}
      {r.scenariosExcluded.length > 0 && <p class="hint">{tr.t('release.report.scenariosExcluded', { list: r.scenariosExcluded.map((s) => `${s.id} (${tr.t(`release.scenario.${s.reason}`)})`).join(', ') })}</p>}
      <TableScroll label={tr.t('release.report.title')}>
        <table class="data">
          <thead>
            <tr>
              <th scope="col">{tr.t('release.groups.group')}</th>
              <th scope="col">{tr.t('release.groups.code')}</th>
              <th scope="col">{tr.t('release.groups.view')}</th>
              <th scope="col" class="num">
                {tr.t('release.ledger.col.published')}
              </th>
              <th scope="col" class="num">
                {tr.t('release.ledger.col.withheld')}
              </th>
              <th scope="col">{tr.t('release.report.reasons')}</th>
            </tr>
          </thead>
          <tbody>
            {r.groups.map((g) => {
              const counts = WITHHELD_REASONS.map((reason) => ({ reason, n: g.items.filter((i) => i.reason === reason).length })).filter((x) => x.n > 0);
              return (
                <tr key={g.key}>
                  <th scope="row">{p.labels.get(g.key) ?? g.key}</th>
                  <td>{g.code}</td>
                  <td>{tr.t(`protected.view.${g.view}`)}</td>
                  <td class="num">{g.published}</td>
                  <td class="num">{g.withheld}</td>
                  <td>
                    {counts.length === 0 ? (
                      '–'
                    ) : (
                      <details>
                        <summary>{counts.map((c) => `${tr.t(`release.reason.${c.reason}`)} (${c.n})`).join('; ')}</summary>
                        <ul class="plain reason-list">
                          {g.items.map((i, k) => (
                            <li key={k}>
                              {itemText(tr, i)}: {tr.t(`release.reason.${i.reason}`)}
                            </li>
                          ))}
                        </ul>
                      </details>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </TableScroll>
    </section>
  );
}

// ------------------------------------------------------------------ Geschützte Kommunikationsansicht

function NoRelease(): JSX.Element {
  const { tr, ws, go } = useApp();
  const st = releaseStatus(ws);
  return (
    <Notice kind={st.status === 'outdated' ? 'warning' : 'info'} title={tr.t(st.status === 'outdated' ? 'reports.noRelease.outdatedTitle' : 'reports.noRelease.title')}>
      <p>{tr.t('reports.noRelease.text')}</p>
      <p class="actions">
        <button class="btn" onClick={() => go('reports', 'release')}>
          {tr.t('reports.noRelease.go')}
        </button>
      </p>
    </Notice>
  );
}

function useProtectedSelection(id: string | null, initial: () => Selection | null): [Selection | null, (s: Selection) => void] {
  const [state, setState] = useState<{ id: string | null; sel: Selection | null }>(() => ({ id, sel: initial() }));
  useEffect(() => {
    if (state.id !== id) setState({ id, sel: initial() });
  }, [id]);
  return [state.id === id ? state.sel : initial(), (sel: Selection) => setState({ id, sel })];
}

function CommunicationPanel(): JSX.Element {
  const { tr, ws, lang } = useApp();
  const result = protectedResult(ws);
  const [sel, setSel] = useProtectedSelection(result?.releaseId ?? null, () => (result ? defaultSelection(result) : null));
  const files = useMemo(() => (result && sel ? protectedFiles(result, sel, ALL_CONTENTS, lang, 'communication') : null), [result, sel, lang]);
  if (!result || !sel || !files) return <NoRelease />;
  return (
    <div class="communication" data-testid="communication-view">
      <div class="no-print">
        <ProtectedSelectionControls result={result} sel={sel} onChange={setSel} tr={tr} idPrefix="comm" />
      </div>
      <ProtectedDocView files={files} idPrefix="comm" />
    </div>
  );
}

// ------------------------------------------------------------------ Berichte und Exporte

const CONTENT_KEYS: readonly (keyof ReportContents)[] = ['overview', 'charts', 'changes', 'interpretation', 'scenarios', 'limitations'];

function ReportsPanel(): JSX.Element {
  const { tr } = useApp();
  const [source, setSource] = useState<'protected' | 'analyst'>('protected');
  return (
    <div class="stack report-area">
      <div class="no-print">
        <Segmented
          name="report-source"
          legend={tr.t('reports.source.legend')}
          value={source}
          options={[
            { value: 'protected', label: tr.t('reports.source.protected') },
            { value: 'analyst', label: tr.t('reports.source.analyst') }
          ]}
          onChange={(v) => setSource(v as 'protected' | 'analyst')}
          hint={tr.t('reports.source.hint')}
        />
      </div>
      {source === 'protected' ? <ProtectedReport /> : <AnalystReport />}
      <RawDataExport />
    </div>
  );
}

function printReport(): void {
  document.body.classList.add('print-report');
  const done = (): void => {
    document.body.classList.remove('print-report');
    window.removeEventListener('afterprint', done);
  };
  window.addEventListener('afterprint', done);
  window.print();
}

function ProtectedReport(): JSX.Element {
  const { tr, ws, lang, announce } = useApp();
  const result = protectedResult(ws);
  const [sel, setSel] = useProtectedSelection(result?.releaseId ?? null, () => (result ? defaultSelection(result) : null));
  const [contents, setContents] = useState<ReportContents>(ALL_CONTENTS);
  const files = useMemo(() => (result && sel ? protectedFiles(result, sel, contents, lang, 'report') : null), [result, sel, contents, lang]);
  if (!result || !sel || !files) return <NoRelease />;
  const png = async (c: (typeof files.charts)[number]): Promise<void> => {
    downloadBytes(`${files.baseName}-${c.id}.png`, await svgToPng(c.svg, c.width, c.height), 'image/png');
    announce(tr.t('reports.exported'));
  };
  return (
    <section class="panel report-protected" aria-labelledby="rep-prot-h" data-testid="report-protected">
      <h2 id="rep-prot-h" class="no-print">
        {tr.t('reports.protected.title', { id: result.releaseId })}
      </h2>
      <div class="no-print report-controls">
        <ProtectedSelectionControls result={result} sel={sel} onChange={setSel} tr={tr} idPrefix="rep" />
        <fieldset class="prot-field">
          <legend>{tr.t('reports.contents.legend')}</legend>
          <div class="check-row">
            {CONTENT_KEYS.map((k) => (
              <label key={k} class="check">
                <input type="checkbox" checked={contents[k]} onChange={() => setContents({ ...contents, [k]: !contents[k] })} />
                <span>{tr.t(`reports.contents.${k}`)}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div class="export-row" role="group" aria-label={tr.t('reports.export.label')} data-testid="protected-exports">
          <button class="btn" onClick={printReport}>
            {tr.t('reports.export.print')}
          </button>
          <button
            class="btn"
            data-testid="export-html"
            onClick={() => {
              downloadText(`${files.baseName}.html`, files.html(), 'text/html');
              announce(tr.t('reports.exported'));
            }}
          >
            {tr.t('reports.export.html')}
          </button>
          <button
            class="btn"
            data-testid="export-csv"
            onClick={() => {
              downloadText(`${files.baseName}.csv`, files.csv(), 'text/csv');
              announce(tr.t('reports.exported'));
            }}
          >
            {tr.t('reports.export.csv')}
          </button>
          <button
            class="btn"
            data-testid="export-xlsx"
            onClick={() => {
              downloadBytes(`${files.baseName}.xlsx`, files.xlsx(), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
              announce(tr.t('reports.exported'));
            }}
          >
            {tr.t('reports.export.xlsx')}
          </button>
          {files.charts.map((c) => (
            <button key={c.id} class="btn" data-testid={`export-png-${c.id}`} onClick={() => void png(c)}>
              {tr.t('reports.export.png', { chart: c.title })}
            </button>
          ))}
        </div>
        <p class="hint">{tr.t('reports.export.hint')}</p>
      </div>
      <ProtectedDocView files={files} idPrefix="rep" />
    </section>
  );
}

function AnalystReport(): JSX.Element {
  const { tr, ws, lang, announce } = useApp();
  const view = useMemo(() => analystView(ws), [ws.project, ws.aggregates, ws.settings, ws.mode]);
  const loc = useMemo(() => makeLocalizer(lang), [lang]);
  const doc = useMemo(() => (view ? buildAnalystDoc(ws, view) : null), [view, ws.settings, ws.mode]);
  if (!view || !doc) return <Notice kind="info">{tr.t('reports.analyst.none')}</Notice>;
  const rendered = renderDoc(doc, loc);
  const tables = doc.blocks.filter((b): b is Extract<DocBlock, { t: 'table' }> => b.t === 'table');
  const sheets = tables.map((t) => {
    const c = tableCells(t, loc);
    return { name: loc.msg(t.caption), rows: [[tr.t('reports.analyst.fileNotice')], [loc.msg(t.caption)], c.head, ...c.rows] };
  });
  const base = `RPBD-CONFIDENTIAL-analyst-${view.basis.fromYear}-${view.basis.toYear}`;
  return (
    <section class="panel report-analyst" aria-labelledby="rep-an-h" data-testid="report-analyst">
      <h2 id="rep-an-h" class="no-print">
        {tr.t('reports.analyst.heading')}
      </h2>
      <div class="no-print">
        <Notice kind="warning" title={tr.t('reports.analyst.warnTitle')}>
          <p>{tr.t('reports.analyst.warn')}</p>
        </Notice>
        <div class="export-row" role="group" aria-label={tr.t('reports.export.label')}>
          <button class="btn" onClick={printReport}>
            {tr.t('reports.export.print')}
          </button>
          <button class="btn" data-testid="analyst-html" onClick={() => (downloadText(`${base}.html`, docToHtml(rendered), 'text/html'), announce(tr.t('reports.exported')))}>
            {tr.t('reports.export.html')}
          </button>
          <button class="btn" data-testid="analyst-csv" onClick={() => (downloadText(`${base}.csv`, toCsv(sheets.flatMap((x, i) => (i === 0 ? x.rows : [[], ...x.rows]))), 'text/csv'), announce(tr.t('reports.exported')))}>
            {tr.t('reports.export.csv')}
          </button>
          <button class="btn" data-testid="analyst-xlsx" onClick={() => (downloadBytes(`${base}.xlsx`, toXlsx(sheets), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'), announce(tr.t('reports.exported')))}>
            {tr.t('reports.export.xlsx')}
          </button>
        </div>
      </div>
      <div class="doc-paper doc-paper-confidential">
        <DocView doc={rendered} idPrefix="analyst" />
      </div>
    </section>
  );
}

/** Rohdatenexport: nur nach gesondertem Opt-in, sichtbar als vertraulich (Spez. §5.3, Policy S-04). */
function RawDataExport(): JSX.Element {
  const { tr, ws, announce } = useApp();
  const [optIn, setOptIn] = useState(false);
  const head = ws.mode === 'aggregate' ? ['raw.col.group', 'raw.col.basis', 'raw.col.year', 'raw.col.n', 'raw.col.min', 'raw.col.median', 'raw.col.max'] : ['raw.col.group', 'raw.col.id', 'raw.col.year', 'raw.col.base', 'raw.col.allowance'];
  const sheet = (): ReturnType<typeof rawDataSheet> => rawDataSheet(ws, tr.t('raw.notice'), head.map((k) => tr.t(k)), tr.t('raw.sheet'));
  return (
    <section class="panel confidential-panel no-print" aria-labelledby="raw-h" data-testid="raw-export">
      <h2 id="raw-h">{tr.t('raw.title')}</h2>
      <p class="panel-sub">
        <Icon name="lock" />
        {tr.t('raw.lead')}
      </p>
      <label class="check">
        <input type="checkbox" checked={optIn} data-testid="raw-optin" onChange={(e) => setOptIn((e.currentTarget as HTMLInputElement).checked)} />
        <span>{tr.t('raw.optIn')}</span>
      </label>
      {optIn && (
        <div class="export-row">
          <button class="btn" data-testid="raw-csv" onClick={() => (downloadText('RPBD-CONFIDENTIAL-raw-data.csv', toCsv(sheet().rows), 'text/csv'), announce(tr.t('reports.exported')))}>
            {tr.t('raw.csv')}
          </button>
          <button class="btn" data-testid="raw-xlsx" onClick={() => (downloadBytes('RPBD-CONFIDENTIAL-raw-data.xlsx', toXlsx([sheet()]), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'), announce(tr.t('reports.exported')))}>
            {tr.t('raw.xlsx')}
          </button>
        </div>
      )}
    </section>
  );
}
