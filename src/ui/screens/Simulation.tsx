/**
 * RPBD SIMULATE (AP03, Spez. v1 §6, Nachtrag N5): hypothetische Szenarien auf einem unveränderten Ist-Jahr.
 * Die Oberfläche rechnet nicht: Eingabetexte werden in exakte Werte übersetzt (src/app/scenarios), alle Kennzahlen
 * kommen aus der Simulationsschicht (src/simulate über src/app). Szenariowerte sind überall als hypothetisch
 * gekennzeichnet – im Text, in Spaltenköpfen und grafisch durch Schraffur (nicht nur über Farbe).
 * Keine Empfehlung, keine Bewertung: eine sinkende RPBD wird nicht als mehr Gerechtigkeit dargestellt.
 */
import { dict, own, withEntry } from '../../math/dict';
import type { JSX } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import {
  baselineYears,
  deleteScenario,
  discardScenarioDraft,
  editScenario,
  newScenarioDraft,
  nextHireId,
  rebaseScenario,
  saveScenarioDraft,
  scenarioResult,
  scenarioStatus,
  specEquals,
  updateScenarioDraft,
  type AdjustmentRule,
  type GroupSimulation,
  type SavedScenario,
  type ScenarioDraft,
  type ScenarioSpec,
  type SimulationResult
} from '../../app/scenarios';
import { interpretScenario } from '../../app/insightFacts';
import { toOptions } from '../../app/settings';
import { setSettings } from '../../app/workspace';
import type { GroupView } from '../../app/viewmodel';
import type { ImportCode } from '../../domain/codes';
import { SCENARIO_RULE_LIMITS } from '../../domain/limits';
import { cmp, rat, toFixed, toNumber, type Rational } from '../../math/rational';
import { Help } from '../components/Help';
import { InsightPanel } from '../components/InsightPanel';
import { Icon, Notice, Segmented, Swatch, TableScroll } from '../components/ui';
import { useApp } from '../context';
import { fmtEuro, fmtEuroExact, fmtInt, fmtPercent, fmtPp, type Lang } from '../format';
import type { LangCode } from '../../i18n/languages';
import { fieldOf, formatValue, parseValue, relocalize, type LocalizedField, type NumberKind } from '../localizedInput';
import { ForeignFormat, useOnLangChange } from '../components/NumberInput';

// ---------------------------------------------------------------- Formular (nur Texte → exakte Werte)

type RuleKind = AdjustmentRule['kind'];
/** Regel im Formular: Zahlentext mit der Sprache, in der er eingegeben wurde (F-11). */
interface RuleForm {
  readonly kind: RuleKind;
  readonly value: LocalizedField;
}
interface HireForm {
  readonly id: string;
  readonly groupKey: string;
  readonly base: LocalizedField;
  readonly allowance: LocalizedField;
}
interface Form {
  readonly name: string;
  readonly year: number;
  readonly groups: readonly string[];
  readonly mode: 'uniform' | 'perGroup';
  readonly uniform: RuleForm;
  readonly perGroup: Readonly<Record<string, RuleForm>>;
  readonly hires: readonly HireForm[];
}
type Errors = Readonly<Record<string, ImportCode>>;

const bpText = (bp: number, lang: LangCode): string => formatValue(bp, 'percentBp', lang);
const ruleKindOf = (k: RuleKind): NumberKind => (k === 'percent' ? 'percentBp' : 'cents');
const ruleForm = (r: AdjustmentRule, lang: LangCode): RuleForm =>
  r.kind === 'none' ? { kind: 'none', value: fieldOf('', lang) } : r.kind === 'percent' ? { kind: 'percent', value: fieldOf(formatValue(r.basisPoints, 'percentBp', lang), lang) } : { kind: 'absolute', value: fieldOf(formatValue(r.cents, 'cents', lang), lang) };
const sameRule = (a: AdjustmentRule, b: AdjustmentRule): boolean => a.kind === b.kind && (a.kind !== 'percent' || a.basisPoints === (b as typeof a).basisPoints) && (a.kind !== 'absolute' || a.cents === (b as typeof a).cents);

function formOf(d: ScenarioDraft, lang: LangCode): Form {
  const rules = d.spec.groups;
  const uniform = rules.length > 0 && rules.every((g) => sameRule(g.rule, rules[0]!.rule));
  return {
    name: d.name,
    year: d.spec.baselineYear,
    groups: rules.map((g) => g.groupKey),
    mode: rules.length <= 1 || uniform ? 'uniform' : 'perGroup',
    uniform: rules.length > 0 ? ruleForm(rules[0]!.rule, lang) : { kind: 'percent', value: fieldOf('', lang) },
    perGroup: Object.fromEntries(rules.map((g) => [g.groupKey, ruleForm(g.rule, lang)])),
    hires: d.spec.hires.map((h) => ({ id: h.id, groupKey: h.groupKey, base: fieldOf(formatValue(h.baseCents, 'cents', lang), lang), allowance: fieldOf(h.allowanceCents === null ? '' : formatValue(h.allowanceCents, 'cents', lang), lang) }))
  };
}

/** Sprachwechsel: jedes Zahlenfeld nach den Regeln aus localizedInput.ts (gültig → neu formatiert, ungültig → bleibt). */
function relocalizeForm(f: Form, to: LangCode): Form {
  const rule = (r: RuleForm): RuleForm => (r.kind === 'none' ? r : { ...r, value: relocalize(r.value, ruleKindOf(r.kind), to) });
  return {
    ...f,
    uniform: rule(f.uniform),
    perGroup: Object.fromEntries(Object.entries(f.perGroup).map(([k, r]) => [k, rule(r)])),
    hires: f.hires.map((h) => ({ ...h, base: relocalize(h.base, 'cents', to), allowance: relocalize(h.allowance, 'cents', to) }))
  };
}

/** Liest immer in der Sprache, in der der Text eingegeben wurde. */
function parseRule(f: RuleForm): AdjustmentRule | ImportCode {
  if (f.kind === 'none') return { kind: 'none' };
  if (f.kind === 'percent') {
    const bp = parseValue(f.value.text, 'percentBp', f.value.lang);
    return !bp.ok || bp.value < 1 || bp.value > SCENARIO_RULE_LIMITS.maxBasisPoints ? 'SCENARIO_RULE_INVALID' : { kind: 'percent', basisPoints: bp.value };
  }
  const c = parseValue(f.value.text, 'cents', f.value.lang);
  return !c.ok || c.value < 1n || c.value > SCENARIO_RULE_LIMITS.maxAbsoluteCents ? 'SCENARIO_RULE_INVALID' : { kind: 'absolute', cents: c.value };
}

function specOf(f: Form): { spec: ScenarioSpec; errors: Errors } {
  const errors: Record<string, ImportCode> = {};
  const groups = f.groups.map((g) => {
    const src = f.mode === 'uniform' ? f.uniform : (own(f.perGroup, g) ?? { kind: 'none', value: fieldOf('', f.uniform.value.lang) });
    const r = parseRule(src);
    if (typeof r === 'string') errors[f.mode === 'uniform' ? 'rule:uniform' : `rule:${g}`] = r;
    return { groupKey: g, rule: typeof r === 'string' ? ({ kind: 'none' } as const) : r };
  });
  const hires = f.hires.map((h) => {
    const b = h.base.text.trim() === '' ? null : parseValue(h.base.text, 'cents', h.base.lang);
    const a = h.allowance.text.trim() === '' ? null : parseValue(h.allowance.text, 'cents', h.allowance.lang);
    if (b === null || !b.ok || b.value <= 0n) errors[`hire:${h.id}:base`] = 'SCENARIO_HIRE_INVALID';
    if (a !== null && (!a.ok || a.value < 0n)) errors[`hire:${h.id}:allowance`] = 'SCENARIO_HIRE_INVALID';
    if (!f.groups.includes(h.groupKey)) errors[`hire:${h.id}:group`] = 'SCENARIO_HIRE_GROUP_NOT_SELECTED';
    return { id: h.id, groupKey: h.groupKey, baseCents: b !== null && b.ok ? b.value : 1n, allowanceCents: a !== null && a.ok ? a.value : null };
  });
  return { spec: { baselineYear: f.year, groups, hires }, errors };
}

// ---------------------------------------------------------------- Bildschirm

export function Simulation(): JSX.Element {
  const { tr, ws } = useApp();
  if (ws.mode !== 'individual' || ws.project === null) {
    return (
      <div class="page simulation">
        <div class="page-head">
          <h1 tabIndex={-1}>{tr.t('sim.title')}</h1>
          <p class="lead">{tr.t('sim.lead')}</p>
        </div>
        <Notice kind="info" title={tr.t('sim.unavailableTitle')}>
          <p data-testid="sim-unavailable">{tr.code('SCENARIO_AGGREGATE_MODE')}</p>
        </Notice>
      </div>
    );
  }
  return <SimulationIndividual />;
}

function SimulationIndividual(): JSX.Element {
  const { tr, lang, ws, update, announce } = useApp();
  const project = ws.project!;
  const draft = ws.scenarioDraft;
  const [viewId, setViewId] = useState<string | null>(ws.scenarios[0]?.id ?? null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const statuses = useMemo(() => new Map(ws.scenarios.map((s) => [s.id, scenarioStatus(project, s)])), [project, ws.scenarios]);
  const viewed = draft === null ? (ws.scenarios.find((s) => s.id === viewId) ?? null) : null;

  const start = (): void => {
    update((w) => newScenarioDraft(w, tr.t('sim.defaultName', { n: w.scenarios.length + 1 })));
    announce(tr.t('sim.status.draftStarted'));
  };

  return (
    <div class="page simulation">
      <div class="page-head">
        <h1 tabIndex={-1}>{tr.t('sim.title')}</h1>
        <p class="lead">{tr.t('sim.lead')}</p>
      </div>

      <section class="sim-saved" aria-labelledby="sim-saved-h">
        <div class="hh">
          <h2 id="sim-saved-h">{tr.t('sim.savedTitle')}</h2>
        </div>
        {ws.scenarios.length === 0 ? (
          <p class="hint">{tr.t('sim.savedEmpty')}</p>
        ) : (
          <TableScroll label={tr.t('sim.savedTitle')}>
            <table class="data" data-testid="scenario-list">
              <thead>
                <tr>
                  <th scope="col">{tr.t('sim.col.name')}</th>
                  <th scope="col">{tr.t('sim.col.baseline')}</th>
                  <th scope="col" class="num">{tr.t('sim.col.groups')}</th>
                  <th scope="col" class="num">{tr.t('sim.col.hires')}</th>
                  <th scope="col">{tr.t('sim.col.status')}</th>
                  <th scope="col">
                    <span class="sr-only">{tr.t('sim.col.actions')}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {ws.scenarios.map((s) => {
                  const st = statuses.get(s.id) ?? 'baselineChanged';
                  return (
                    <tr key={s.id} data-scenario={s.id} class={viewed?.id === s.id ? 'selected' : ''}>
                      <th scope="row">{s.name}</th>
                      <td>{s.spec.baselineYear}</td>
                      <td class="num">{fmtInt(s.spec.groups.length, lang)}</td>
                      <td class="num">{fmtInt(s.spec.hires.length, lang)}</td>
                      <td data-col="status">
                        {st === 'current' ? (
                          <span class="state ok">{tr.t('sim.state.current')}</span>
                        ) : (
                          <span class="state warn">
                            <Icon name="warning" />
                            {tr.t('sim.state.baselineChanged')}
                          </span>
                        )}
                      </td>
                      <td class="row-actions">
                        {confirmDelete === s.id ? (
                          <>
                            <button
                              class="btn btn-danger btn-small"
                              onClick={() => {
                                update((w) => deleteScenario(w, s.id));
                                setConfirmDelete(null);
                                if (viewId === s.id) setViewId(null);
                                announce(tr.t('sim.status.deleted', { name: s.name }));
                              }}
                            >
                              {tr.t('sim.deleteConfirm')}
                            </button>
                            <button class="btn btn-quiet btn-small" onClick={() => setConfirmDelete(null)}>
                              {tr.t('sim.cancel')}
                            </button>
                          </>
                        ) : (
                          <>
                            <button class="btn btn-quiet btn-small" disabled={draft !== null} aria-pressed={viewed?.id === s.id} onClick={() => setViewId(s.id)}>
                              {tr.t('sim.show')}
                            </button>
                            {st === 'current' ? (
                              <button class="btn btn-quiet btn-small" disabled={draft !== null} onClick={() => update((w) => editScenario(w, s.id))}>
                                {tr.t('sim.edit')}
                              </button>
                            ) : (
                              <button class="btn btn-quiet btn-small" disabled={draft !== null} onClick={() => (update((w) => rebaseScenario(w, s.id)), announce(tr.t('sim.status.rebased')))}>
                                {tr.t('sim.rebase')}
                              </button>
                            )}
                            <button class="btn btn-quiet btn-small" disabled={draft !== null} onClick={() => setConfirmDelete(s.id)}>
                              <Icon name="trash" />
                              {tr.t('sim.delete')}
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </TableScroll>
        )}
        {draft === null && (
          <div class="actions">
            <button class="btn btn-primary" data-testid="sim-new" onClick={start}>
              {tr.t('sim.new')}
            </button>
          </div>
        )}
      </section>

      {draft !== null && <DraftEditor draft={draft} onSaved={(id) => setViewId(id)} />}
      {draft === null && viewed !== null && <SavedView s={viewed} status={statuses.get(viewed.id) ?? 'baselineChanged'} />}
    </div>
  );
}

// ---------------------------------------------------------------- Gespeichertes Szenario ansehen

function SavedView(p: { s: SavedScenario; status: 'current' | 'baselineChanged' }): JSX.Element {
  const { tr, ws, update, announce } = useApp();
  const result = useMemo(() => (p.status === 'current' ? scenarioResult(ws.project, p.s, toOptions(ws.settings)) : null), [ws.project, ws.settings, p.s, p.status]);
  return (
    <section class="sim-view" aria-labelledby="sim-view-h">
      {p.status !== 'current' ? (
        <>
          <h2 id="sim-view-h" class="headline">
            {tr.t('sim.viewTitle', { name: p.s.name })}
          </h2>
          <div data-testid="baseline-changed">
            <Notice kind="warning" title={tr.t('sim.changedTitle')}>
              <p>{tr.code('SCENARIO_BASELINE_CHANGED')}</p>
              <p>{tr.t('sim.changedText')}</p>
              <div class="actions">
                <button class="btn btn-primary btn-small" onClick={() => (update((w) => rebaseScenario(w, p.s.id)), announce(tr.t('sim.status.rebased')))}>
                  {tr.t('sim.rebase')}
                </button>
              </div>
            </Notice>
          </div>
        </>
      ) : (
        result && <Results result={result} spec={p.s.spec} name={p.s.name} headingId="sim-view-h" />
      )}
    </section>
  );
}

// ---------------------------------------------------------------- Entwurf bearbeiten

function DraftEditor(p: { draft: ScenarioDraft; onSaved(id: string): void }): JSX.Element {
  const { tr, lang, ws, update, announce, groups } = useApp();
  const project = ws.project!;
  const years = useMemo(() => baselineYears(project), [project]);
  const [form, setForm] = useState<Form>(() => formOf(p.draft, lang));
  const [issues, setIssues] = useState<readonly ImportCode[]>([]);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const status = scenarioStatus(project, p.draft);
  // Nach ausdrücklichem Neubeziehen (veraltet → aktuell) das Formular aus dem Entwurf übernehmen; beim Tippen nie
  const prevStatus = useRef(status);
  useEffect(() => {
    if (prevStatus.current !== 'current' && status === 'current') setForm(formOf(p.draft, lang));
    prevStatus.current = status;
  }, [status]);

  const parsed = useMemo(() => specOf(form), [form]);
  const fieldOk = Object.keys(parsed.errors).length === 0;
  // F-11: Eingaben, Datenmodell, Ergebnis und Speicherstand müssen übereinstimmen. Ergebnis und Speichern nur, wenn die
  // Eingaben gültig sind UND der Entwurf im Arbeitsbereich genau diese Werte enthält – nie mit einem veralteten Stand.
  const inSync = fieldOk && specEquals(parsed.spec, p.draft.spec);
  const result = useMemo(() => (inSync && status === 'current' ? scenarioResult(project, p.draft, toOptions(ws.settings)) : null), [inSync, status, project, p.draft, ws.settings]);

  const change = (next: Form): void => {
    setForm(next);
    setIssues([]);
    const s = specOf(next);
    update((w) => updateScenarioDraft(w, Object.keys(s.errors).length === 0 ? { name: next.name, spec: s.spec } : { name: next.name }));
  };
  // Sprachwechsel: gültige Werte unverändert und neu formatiert, ungültige bleiben ungültig (F-11)
  useOnLangChange(lang, (to) => setForm((f) => relocalizeForm(f, to)));
  const groupOf = (k: string): GroupView | undefined => groups.find((g) => g.key === k);
  const slotOf = (k: string): number => {
    const i = groups.findIndex((g) => g.key === k);
    return groups[i]?.slot ?? i;
  };
  const available = groups.filter((g) => project.observations.some((o) => o.groupKey === g.key && o.year === form.year) || form.groups.includes(g.key));

  const save = (): void => {
    if (!inSync) return;
    const r = saveScenarioDraft(ws);
    if (!r.ok) {
      setIssues(r.issues.map((i) => i.code));
      return;
    }
    update(() => r.ws);
    p.onSaved(r.id);
    announce(tr.t('sim.status.saved', { name: form.name.trim() }));
  };
  const discard = (): void => {
    update(discardScenarioDraft);
    announce(tr.t('sim.status.discarded'));
  };
  const err = (k: string): ImportCode | undefined => parsed.errors[k];

  const ruleEditor = (key: string, value: RuleForm, set: (r: RuleForm) => void, label: string): JSX.Element => (
    <div class={`rule${err(key) ? ' invalid' : ''}`} data-rule={key}>
      <Segmented
        name={`rk-${key}`}
        legend={label}
        value={value.kind}
        options={[
          { value: 'none', label: tr.t('sim.rule.none') },
          { value: 'percent', label: tr.t('sim.rule.percent') },
          { value: 'absolute', label: tr.t('sim.rule.absolute') }
        ]}
        onChange={(k) => set({ kind: k, value: k === value.kind ? value.value : fieldOf('', lang) })}
      />
      {value.kind !== 'none' && (
        <div class={`field rule-value${err(key) ? ' invalid' : ''}`}>
          <label for={`rv-${key}`}>{value.kind === 'percent' ? tr.t('sim.rule.percentLabel') : tr.t('sim.rule.absoluteLabel')}</label>
          <div class="input-unit">
            <input id={`rv-${key}`} inputMode="decimal" value={value.value.text} aria-invalid={err(key) ? 'true' : undefined} aria-describedby={err(key) ? `rv-${key}-e` : undefined} onInput={(e) => set({ ...value, value: fieldOf((e.currentTarget as HTMLInputElement).value, lang) })} />
            <span aria-hidden="true">{value.kind === 'percent' ? '%' : tr.t('sim.rule.unitPerYear')}</span>
          </div>
          {err(key) && (
            <p class="field-error" id={`rv-${key}-e`}>
              {tr.code(err(key)!)}
            </p>
          )}
          <ForeignFormat field={value.value} kind={ruleKindOf(value.kind)} onAdopt={(v) => set({ ...value, value: v })} />
        </div>
      )}
    </div>
  );

  return (
    <>
      <section class="sim-editor" aria-labelledby="sim-ed-h">
        <h2 id="sim-ed-h">{p.draft.editingId ? tr.t('sim.editTitle') : tr.t('sim.newTitle')}</h2>
        {status !== 'current' && (
          <div data-testid="draft-baseline-changed">
            <Notice kind="warning" title={tr.t('sim.changedTitle')}>
              <p>{tr.t('sim.draftChanged')}</p>
              <div class="actions">
                <button class="btn btn-primary btn-small" onClick={() => (update((w) => rebaseScenario(w, null)), announce(tr.t('sim.status.rebased')))}>
                  {tr.t('sim.rebase')}
                </button>
              </div>
            </Notice>
          </div>
        )}
        <form class="filters sim-form" aria-label={tr.t('sim.formLabel')} onSubmit={(e) => e.preventDefault()}>
          <div class="field sim-name">
            <label for="sim-name">{tr.t('sim.name')}</label>
            <input id="sim-name" value={form.name} maxLength={120} disabled={status !== 'current'} onInput={(e) => change({ ...form, name: (e.currentTarget as HTMLInputElement).value })} />
          </div>
          <div class="field">
            <span class="hh-inline">
              <label for="sim-year">{tr.t('sim.baselineYear')}</label>
              <Help topic="simBaseline" />
            </span>
            <select id="sim-year" value={form.year} disabled={status !== 'current'} onChange={(e) => change({ ...form, year: Number((e.currentTarget as HTMLSelectElement).value) })}>
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
          <div class="sim-basis">
            <Segmented
              name="sim-basis"
              legend={tr.t('analysis.basis')}
              value={ws.settings.basis}
              options={[
                { value: 'BASE', label: tr.t('basisName.BASE') },
                { value: 'TOTAL', label: tr.t('basisName.TOTAL') }
              ]}
              onChange={(b) => update((w) => setSettings(w, { ...w.settings, basis: b }))}
            />
            <Help topic="basis" />
          </div>

          <fieldset class="groups-filter" disabled={status !== 'current'}>
            <legend>{tr.t('sim.groups')}</legend>
            <div class="chips">
              {available.map((g) => (
                <label key={g.key} class={`chip${form.groups.includes(g.key) ? ' on' : ''}`}>
                  <input
                    type="checkbox"
                    checked={form.groups.includes(g.key)}
                    onChange={(e) => {
                      const on = (e.currentTarget as HTMLInputElement).checked;
                      const gs = on ? groups.filter((x) => x.key === g.key || form.groups.includes(x.key)).map((x) => x.key) : form.groups.filter((k) => k !== g.key);
                      change({ ...form, groups: gs, perGroup: withEntry(form.perGroup, g.key, own(form.perGroup, g.key) ?? { kind: 'none', value: fieldOf('', lang) }) });
                    }}
                  />
                  <Swatch slot={slotOf(g.key)} />
                  {g.label}
                </label>
              ))}
            </div>
            <div class="actions tight">
              <button type="button" class="btn btn-quiet btn-small" onClick={() => change({ ...form, groups: available.map((g) => g.key) })}>
                {tr.t('sim.selectAll')}
              </button>
              {form.groups.length > 0 && (
                <button type="button" class="btn btn-quiet btn-small" onClick={() => change({ ...form, groups: [], hires: [] })}>
                  {tr.t('sim.selectNone')}
                </button>
              )}
            </div>
          </fieldset>
        </form>

        {form.groups.length > 0 && (
          <div class="sim-rules" aria-labelledby="sim-rules-h">
            <div class="hh">
              <h3 id="sim-rules-h">{tr.t('sim.rulesTitle')}</h3>
              <Help topic="simRules" />
            </div>
            <p class="panel-sub">{tr.t('sim.rulesSub')}</p>
            <Segmented
              name="sim-mode"
              legend={tr.t('sim.mode')}
              value={form.mode}
              options={[
                { value: 'uniform', label: tr.t('sim.mode.uniform') },
                { value: 'perGroup', label: tr.t('sim.mode.perGroup') }
              ]}
              onChange={(m) => change({ ...form, mode: m, perGroup: m === 'perGroup' ? dict(form.groups.map((g) => [g, own(form.perGroup, g)?.kind && own(form.perGroup, g)!.kind !== 'none' ? own(form.perGroup, g)! : form.uniform])) : form.perGroup })}
            />
            {form.mode === 'uniform' ? (
              ruleEditor('uniform', form.uniform, (r) => change({ ...form, uniform: r }), tr.t('sim.rule.allSelected', { n: form.groups.length }))
            ) : (
              <div class="rule-list">
                {form.groups.map((g) => (
                  <div key={g} class="rule-row">
                    <p class="rule-group">
                      <Swatch slot={slotOf(g)} />
                      {groupOf(g)?.label ?? g}
                    </p>
                    {ruleEditor(g, own(form.perGroup, g) ?? { kind: 'none', value: fieldOf('', lang) }, (r) => change({ ...form, perGroup: withEntry(form.perGroup, g, r) }), tr.t('sim.rule.forGroup', { group: groupOf(g)?.label ?? g }))}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {form.groups.length > 0 && (
          <div class="sim-hires" aria-labelledby="sim-hires-h">
            <div class="hh">
              <h3 id="sim-hires-h">{tr.t('sim.hiresTitle')}</h3>
              <Help topic="simHires" />
            </div>
            <p class="panel-sub">{tr.t('sim.hiresSub')}</p>
            {form.hires.length > 0 && (
              <ol class="hire-list">
                {form.hires.map((h, i) => (
                  <li key={h.id} class="hire" data-hire={h.id}>
                    <p class="hire-tag">
                      <span class="hypo-mark" aria-hidden="true" />
                      {tr.t('sim.hireLabel', { id: h.id })}
                    </p>
                    <div class="field">
                      <label for={`hg-${h.id}`}>{tr.t('sim.hireGroup')}</label>
                      <select id={`hg-${h.id}`} value={h.groupKey} onChange={(e) => change({ ...form, hires: form.hires.map((x, j) => (j === i ? { ...x, groupKey: (e.currentTarget as HTMLSelectElement).value } : x)) })}>
                        {form.groups.map((g) => (
                          <option key={g} value={g}>
                            {groupOf(g)?.label ?? g}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div class={`field${err(`hire:${h.id}:base`) ? ' invalid' : ''}`}>
                      <label for={`hb-${h.id}`}>{tr.t('sim.hireBase')}</label>
                      <input id={`hb-${h.id}`} inputMode="decimal" value={h.base.text} aria-invalid={err(`hire:${h.id}:base`) ? 'true' : undefined} onInput={(e) => change({ ...form, hires: form.hires.map((x, j) => (j === i ? { ...x, base: fieldOf((e.currentTarget as HTMLInputElement).value, lang) } : x)) })} />
                      <ForeignFormat field={h.base} kind="cents" onAdopt={(v) => change({ ...form, hires: form.hires.map((x, j) => (j === i ? { ...x, base: v } : x)) })} />
                      {err(`hire:${h.id}:base`) && <p class="field-error">{tr.t('sim.hireBaseError')}</p>}
                    </div>
                    <div class={`field${err(`hire:${h.id}:allowance`) ? ' invalid' : ''}`}>
                      <label for={`ha-${h.id}`}>{tr.t('sim.hireAllowance')}</label>
                      <input id={`ha-${h.id}`} inputMode="decimal" value={h.allowance.text} aria-describedby={`ha-${h.id}-h`} onInput={(e) => change({ ...form, hires: form.hires.map((x, j) => (j === i ? { ...x, allowance: fieldOf((e.currentTarget as HTMLInputElement).value, lang) } : x)) })} />
                      <ForeignFormat field={h.allowance} kind="cents" onAdopt={(v) => change({ ...form, hires: form.hires.map((x, j) => (j === i ? { ...x, allowance: v } : x)) })} />
                      <p class="field-hint" id={`ha-${h.id}-h`}>
                        {h.allowance.text.trim() === '' ? <strong>{tr.t('sim.allowanceUnknown')}</strong> : tr.t('sim.allowanceKnown')}
                      </p>
                      {err(`hire:${h.id}:allowance`) && <p class="field-error">{tr.t('sim.hireAllowanceError')}</p>}
                    </div>
                    <button type="button" class="btn btn-quiet btn-small" aria-label={tr.t('sim.hireRemove', { id: h.id })} onClick={() => change({ ...form, hires: form.hires.filter((_, j) => j !== i) })}>
                      <Icon name="trash" />
                    </button>
                  </li>
                ))}
              </ol>
            )}
            <button
              type="button"
              class="btn btn-small"
              data-testid="hire-add"
              disabled={form.hires.length >= 200}
              onClick={() => change({ ...form, hires: [...form.hires, { id: nextHireId(form.hires), groupKey: form.groups[0]!, base: fieldOf('', lang), allowance: fieldOf('', lang) }] })}
            >
              {tr.t('sim.hireAdd')}
            </button>
          </div>
        )}

        <div class="sim-commit">
          {issues.length > 0 && (
            <Notice kind="error" title={tr.t('sim.saveFailed')}>
              <ul>
                {[...new Set(issues)].map((c) => (
                  <li key={c}>{tr.code(c)}</li>
                ))}
              </ul>
            </Notice>
          )}
          <div class="actions">
            <button class="btn btn-primary" data-testid="sim-save" disabled={!fieldOk || status !== 'current'} onClick={save}>
              {tr.t('sim.save')}
            </button>
            {confirmDiscard ? (
              <>
                <button class="btn btn-danger" data-testid="sim-discard-confirm" onClick={discard}>
                  {tr.t('sim.discardConfirm')}
                </button>
                <button class="btn btn-quiet" onClick={() => setConfirmDiscard(false)}>
                  {tr.t('sim.cancel')}
                </button>
              </>
            ) : (
              <button class="btn btn-quiet" data-testid="sim-discard" onClick={() => setConfirmDiscard(true)}>
                {tr.t('sim.discard')}
              </button>
            )}
          </div>
          <p class="hint">{tr.t('sim.explicitNote')}</p>
        </div>
      </section>

      <section class="sim-result" aria-labelledby="sim-res-h">
        {result ? (
          <Results result={result} spec={p.draft.spec} name={form.name.trim() || tr.t('sim.unnamed')} headingId="sim-res-h" />
        ) : (
          <>
            <h2 id="sim-res-h" class="headline">
              {tr.t('sim.resultTitlePending')}
            </h2>
            <p class="hint" data-testid="sim-pending">
              {form.groups.length === 0 ? tr.t('sim.pendingGroups') : status !== 'current' ? tr.t('sim.pendingChanged') : tr.t('sim.pendingInvalid')}
            </p>
          </>
        )}
      </section>
    </>
  );
}

// ---------------------------------------------------------------- Ergebnisse

function Results(p: { result: SimulationResult; spec: ScenarioSpec; name: string; headingId: string }): JSX.Element {
  const { tr, lang, groups, ws } = useApp();
  const r = p.result;
  // RPBD INSIGHT: deterministische Interpretation desselben Ergebnisses (AP03.1)
  const interp = useMemo(() => interpretScenario(r, p.spec, ws.settings), [r, p.spec, ws.settings]);
  const slotOf = (k: string): number => {
    const i = groups.findIndex((g) => g.key === k);
    return groups[i]?.slot ?? i;
  };
  // Gemeinsamer Maßstab aller Schichten (nur Geometrie und Beschriftung des Maßstabs)
  const maxR = r.groups.flatMap((g) => [g.baseline.rpbd, g.scenario.rpbd]).reduce<Rational | null>((m, x) => (x !== null && (m === null || cmp(x, m) > 0) ? x : m), null);
  const max = maxR === null ? 1 : Math.max(0.0001, toNumber(maxR));
  const reasons = (codes: readonly string[]): string => [...new Set(codes)].map((c) => tr.code(c)).join(' ');
  const basisName = tr.t(`basisName.${r.basis}`);
  return (
    <>
      <h2 id={p.headingId} class="headline">
        {tr.t('sim.resultTitle', { year: r.baselineYear, name: p.name })}
      </h2>
      <p class="panel-basis" data-testid="sim-basis-line">
        <Icon name="info" />
        <span>{tr.t('sim.basisLine', { year: r.baselineYear, basis: basisName, policy: r.basis === 'TOTAL' ? tr.t(`sim.policy.${r.totalPolicy}`) : '' })}</span>
      </p>

      <div class="cores sim-cores" data-testid="sim-cores">
        {r.groups.map((g) => (
          <ScenarioCore key={g.groupKey} g={g} slot={slotOf(g.groupKey)} max={max} year={r.baselineYear} />
        ))}
      </div>
      {maxR !== null && <p class="scale-note">{tr.t('sim.scaleNote', { max: fmtPercent(maxR, lang, 2) })}</p>}

      <InsightPanel
        interp={interp}
        kind="scenario"
        slotOf={slotOf}
        sides={() => ({ a: tr.t('insight.side.baseline', { year: r.baselineYear }), b: tr.t('insight.side.scenario') })}
        basis={
          <p class="panel-basis" data-testid="insight-basis">
            <Icon name="info" />
            <span>{tr.t('insight.basis.scenario', { year: r.baselineYear, basis: basisName })}</span>
          </p>
        }
      />

      <section class="panel" aria-labelledby="sim-tab-h">
        <h3 id="sim-tab-h">{tr.t('sim.tableTitle')}</h3>
        <p class="panel-sub confidential-line">
          <Icon name="lock" /> {tr.t('analysis.tableSub')}
        </p>
        <TableScroll label={tr.t('sim.tableTitle')}>
          <table class="data sim-table" data-testid="sim-table">
            <thead>
              <tr>
                <th scope="col">{tr.t('sim.col.group')}</th>
                <th scope="col">{tr.t('sim.col.metric')}</th>
                <th scope="col" class="num">
                  {tr.t('sim.col.baselineYear', { year: r.baselineYear })}
                </th>
                <th scope="col" class="num hypo-col">
                  {tr.t('sim.col.scenario')}
                </th>
                <th scope="col" class="num">
                  {tr.t('sim.col.change')}
                </th>
              </tr>
            </thead>
            {r.groups.map((g) => {
              const b = g.baseline;
              const s = g.scenario;
              const rows: [string, string, string, string, string][] = [
                ['n', tr.t('sim.metric.n'), fmtInt(b.n, lang) + (b.nExcluded > 0 ? ` (${tr.t('sim.excluded', { n: b.nExcluded })})` : ''), fmtInt(s.n, lang) + (s.nExcluded > 0 ? ` (${tr.t('sim.excluded', { n: s.nExcluded })})` : ''), g.deltaN === 0 ? '±0' : `${g.deltaN > 0 ? '+' : ''}${fmtInt(g.deltaN, lang)}`],
                ['median', tr.t('sim.metric.median'), fmtEuroExact(b.median, lang), fmtEuroExact(s.median, lang), signedExact(g.deltaMedian, lang)],
                ['range', tr.t('sim.metric.range'), fmtEuro(b.rangeCents, lang), fmtEuro(s.rangeCents, lang), g.deltaRangeCents !== null ? signedEuro(g.deltaRangeCents, lang) : '–'],
                ['rpbd', 'RPBD', fmtPercent(b.rpbd, lang, 2), fmtPercent(s.rpbd, lang, 2), fmtPp(g.deltaRpbd, lang, 2)],
                ['quantile', tr.t('sim.metric.quantile'), fmtPercent(b.quantile.value, lang, 2), fmtPercent(s.quantile.value, lang, 2), fmtPp(g.deltaQuantile, lang, 2)],
                ['sum', tr.t('sim.metric.sum'), fmtEuro(g.sum.baselineCents, lang), fmtEuro(g.sum.scenarioCents, lang), g.sum.diffCents !== null ? `${signedEuro(g.sum.diffCents, lang)}${g.sum.relative !== null ? ` (${relPercent(g.sum.relative, lang)})` : ''}` : '–']
              ];
              // RPBD_Q-Mindestgröße steht als Fußnote unter der Tabelle; hier nur Gründe, die n, Median oder RPBD betreffen
              const notes = reasons([...b.reasons, ...s.reasons].filter((c) => c !== 'QUANTILE_N_TOO_SMALL'));
              return (
                <tbody key={g.groupKey} data-group={g.groupKey}>
                  {rows.map(([k, label, bv, sv, dv], i) => (
                    <tr key={k} data-metric={k}>
                      {i === 0 && (
                        <th scope="rowgroup" rowSpan={rows.length + (notes ? 1 : 0)} class="group-cell">
                          <Swatch slot={slotOf(g.groupKey)} />
                          {g.label}
                          <span class="rule-summary">{ruleText(g, tr.t, lang)}</span>
                        </th>
                      )}
                      <th scope="row" class="metric">
                        {label}
                      </th>
                      <td class="num" data-col="baseline">
                        {bv}
                      </td>
                      <td class="num hypo-col" data-col="scenario">
                        {sv}
                      </td>
                      <td class="num" data-col="change">
                        {k === 'rpbd' && g.direction ? (
                          <span class="dir">
                            <strong>{dv}</strong> <Direction d={g.direction} />
                          </span>
                        ) : (
                          dv
                        )}
                      </td>
                    </tr>
                  ))}
                  {notes && (
                    <tr class="notes">
                      <td colSpan={4} class="note-cell">
                        {notes}
                      </td>
                    </tr>
                  )}
                </tbody>
              );
            })}
          </table>
        </TableScroll>
        <p class="hint">{tr.t('sim.tableNote')}</p>
        <div class="sim-total" data-testid="sim-total">
          <p class="hh-inline">
            <strong>{tr.t('sim.totalTitle')}</strong>
            <Help topic="fteModel" />
          </p>
          {r.total.baselineCents !== null && r.total.scenarioCents !== null ? (
            <p>
              {tr.t('sim.totalText', {
                from: fmtEuro(r.total.baselineCents, lang),
                to: fmtEuro(r.total.scenarioCents, lang),
                diff: signedEuro(r.total.diffCents!, lang),
                rel: r.total.relative !== null ? relPercent(r.total.relative, lang) : '–'
              })}
            </p>
          ) : (
            <p>{tr.t('sim.totalMissing', { n: r.total.groupsMissing })}</p>
          )}
          <p class="hint">{tr.t('sim.fteDisclaimer')}</p>
        </div>
      </section>

      <section class="panel sim-method" aria-labelledby="sim-m-h">
        <div class="hh">
          <h3 id="sim-m-h">{tr.t('sim.methodTitle')}</h3>
          <Help topic="simRounding" />
        </div>
        <ol class="method-steps">
          <li>{tr.t('sim.method.1', { year: r.baselineYear })}</li>
          <li>{tr.t('sim.method.2')}</li>
          <li>{tr.t('sim.method.3')}</li>
          <li>{tr.t('sim.method.4', { basis: basisName })}</li>
        </ol>
        <p class="hint">{tr.t('sim.method.limits', { version: r.methodVersion })}</p>
      </section>
    </>
  );
}

function ScenarioCore(p: { g: GroupSimulation; slot: number; max: number; year: number }): JSX.Element {
  const { tr, lang } = useApp();
  const g = p.g;
  const share = (x: GroupSimulation['baseline']['rpbd']): number => (x === null ? 0 : Math.max(0.02, toNumber(x) / p.max));
  const layer = (kind: 'base' | 'hypo', v: GroupSimulation['baseline']): JSX.Element =>
    v.rpbd !== null ? <span class={`layer ${kind === 'base' ? 'current' : 'hypo'}`} style={{ width: `${(share(v.rpbd) * 100).toFixed(2)}%` }} /> : <span class="layer hatched">{tr.t('overview.notComputableShort')}</span>;
  return (
    <article class="core sim-core" aria-labelledby={`sc-${g.groupKey}`} style={{ '--slot': `var(--s${(p.slot % 6) + 1})` } as Record<string, string>} data-group={g.groupKey}>
      <header>
        <Swatch slot={p.slot} />
        <h3 id={`sc-${g.groupKey}`}>{g.label}</h3>
        <span class="key">{ruleText(g, tr.t, lang)}</span>
      </header>
      <ol class="strata pair" aria-label={tr.t('sim.coreAria', { group: g.label, base: fmtPercent(g.baseline.rpbd, lang, 2), scen: fmtPercent(g.scenario.rpbd, lang, 2) })}>
        <li>
          <span class="yr">{tr.t('sim.coreBaseline', { year: p.year })}</span>
          <span class="track">{layer('base', g.baseline)}</span>
          <span class="val">{fmtPercent(g.baseline.rpbd, lang, 2)}</span>
        </li>
        <li>
          <span class="yr">{tr.t('sim.coreScenario')}</span>
          <span class="track">{layer('hypo', g.scenario)}</span>
          <span class="val">{fmtPercent(g.scenario.rpbd, lang, 2)}</span>
        </li>
      </ol>
      <div class="core-figure">
        {g.deltaRpbd !== null ? (
          <p class="figure-delta">
            <strong>{fmtPp(g.deltaRpbd, lang, 2)}</strong> {g.direction && <Direction d={g.direction} />}
          </p>
        ) : (
          <p class="figure-label" data-testid="sim-not-computable">
            {tr.t('sim.notComputable', { reason: [...new Set([...g.baseline.reasons, ...g.scenario.reasons].filter((c) => c !== 'QUANTILE_N_TOO_SMALL'))].map((c) => tr.code(c)).join(' ') })}
          </p>
        )}
        <p class="figure-label">
          {tr.t('sim.coreN', { b: fmtInt(g.baseline.n, lang), s: fmtInt(g.scenario.n, lang) })}
        </p>
      </div>
    </article>
  );
}

function Direction(p: { d: 'lower' | 'unchanged' | 'higher' }): JSX.Element {
  const { tr } = useApp();
  return (
    <span class={`cls dir-${p.d}`}>
      <Icon name={p.d === 'lower' ? 'converge' : p.d === 'higher' ? 'diverge' : 'stable'} />
      {tr.t(`sim.direction.${p.d}`)}
    </span>
  );
}

function ruleText(g: GroupSimulation, t: (k: string, p?: Record<string, string | number>) => string, lang: Lang): string {
  const r = g.rule;
  const rule = r.kind === 'none' ? t('sim.ruleShort.none') : r.kind === 'percent' ? t('sim.ruleShort.percent', { v: bpText(r.basisPoints, lang) }) : t('sim.ruleShort.absolute', { v: fmtEuro(r.cents, lang) });
  return g.hires > 0 ? `${rule} · ${t('sim.coreHires', { n: g.hires })}` : rule;
}

const signedEuro = (c: bigint, lang: Lang): string => (c === 0n ? fmtEuro(0n, lang) : c > 0n ? `+${fmtEuro(c, lang)}` : fmtEuro(c, lang));

/** Vorzeichen nur zur Darstellung; der Wert kommt aus der Simulationsschicht. */
function signedExact(r: Rational | null, lang: Lang): string {
  if (r === null) return '–';
  const s = fmtEuroExact(r, lang);
  return r.n > 0n ? `+${s}` : s;
}

const relPercent = (r: { n: bigint; d: bigint }, lang: Lang): string => {
  const s = fmtPercent(rat(r.n, r.d), lang, 2);
  return r.n > 0n ? `+${s}` : s;
};
