/**
 * Manuelle Erfassung und Bearbeitung (Spez. §5.1; Nachtrag N2 Auflage AP02): alle Änderungen landen in einem Entwurf,
 * sind einzeln sichtbar und rücknehmbar und werden erst übernommen, wenn das Ergebnis die zentrale
 * Projektvalidierung besteht (confirmDraft → validateProject).
 */
import type { JSX } from 'preact';
import { useMemo, useState } from 'preact/hooks';
import type { LangCode } from '../../i18n/languages';
import { ForeignFormat, useOnLangChange } from '../components/NumberInput';
import { foreignInvalid, formatValue, inputFormat, relocalize } from '../localizedInput';
import { addObservation, applyDraft, confirmDraft, currentGroups, emptyProject, newDraft, parseObservationForm, removeObservation, revertChange, setGroup, updateAdded, updateObservation, type Change, type Draft, type FieldErrors, type ObservationForm } from '../../app/editor';
import { setConfirmed, setDraft } from '../../app/workspace';
import type { ImportIssue } from '../../domain/codes';
import type { GroupMeta, Observation, Project } from '../../domain/types';
import { isValidYear } from '../../domain/validate';
import { Help } from '../components/Help';
import { Icon, IssueTable, Notice, TableScroll } from '../components/ui';
import { useApp } from '../context';
import { fmtEuro, fmtInt, localizeDecimal } from '../format';

const PAGE = 25;
const EMPTY_FORM: ObservationForm = { groupKey: '', employeeId: '', year: '', base: '', allowance: '' };

/** Entwurf zum aktuellen Projekt; ohne Projekt (Einstieg über „Daten importieren“) beginnt die Erfassung leer. */
function useDraft(): { draft: Draft; project: Project; apply(f: (d: Draft) => Draft): void } {
  const { ws, update } = useApp();
  const project = ws.project ?? emptyProject();
  const draft = ws.draft ?? newDraft(project);
  return { draft, project, apply: (f) => update((w) => setDraft(w, f(w.draft ?? newDraft(w.project ?? emptyProject())))) };
}

const amountInput = (c: bigint | null, lang: LangCode): string => (c === null ? '' : formatValue(c, 'cents', lang));

/**
 * Formularzustand mit Eingabesprache der Betragsfelder (F-11): Beträge werden immer in der Sprache gelesen, in der sie
 * eingegeben wurden; beim Sprachwechsel werden gültige Beträge verlustfrei neu formatiert, ungültige bleiben ungültig.
 */
interface FormState {
  readonly form: ObservationForm;
  readonly langs: { readonly base: LangCode; readonly allowance: LangCode };
}
const formState = (form: ObservationForm, lang: LangCode): FormState => ({ form, langs: { base: lang, allowance: lang } });
const toForm = (o: Observation, lang: LangCode): FormState => formState({ groupKey: o.groupKey, employeeId: o.employeeId, year: String(o.year), base: amountInput(o.baseCents, lang), allowance: amountInput(o.allowanceCents, lang) }, lang);

function relocalizeState(s: FormState, to: LangCode): FormState {
  const b = relocalize({ text: s.form.base, lang: s.langs.base }, 'cents', to);
  const a = relocalize({ text: s.form.allowance, lang: s.langs.allowance }, 'cents', to);
  return { form: { ...s.form, base: b.text, allowance: a.text }, langs: { base: b.lang, allowance: a.lang } };
}

/** Liest das Formular im Format der Oberfläche; in einer anderen Sprache ungültige Beträge bleiben ungültig. */
function parseState(s: FormState, lang: LangCode): ReturnType<typeof parseObservationForm> {
  const foreign: FieldErrors = {};
  if (foreignInvalid({ text: s.form.base, lang: s.langs.base }, 'cents', lang)) foreign.base = 'AMOUNT_INVALID';
  if (foreignInvalid({ text: s.form.allowance, lang: s.langs.allowance }, 'cents', lang)) foreign.allowance = 'AMOUNT_INVALID';
  const r = parseObservationForm(s.form, inputFormat(lang));
  if (Object.keys(foreign).length === 0) return r;
  return { ok: false, errors: { ...(r.ok ? {} : r.errors), ...foreign } };
}

function ObservationFields(p: { state: FormState; errors: FieldErrors; onChange(s: FormState): void; groups: readonly GroupMeta[]; idPrefix: string; compact?: boolean }): JSX.Element {
  const { tr, lang } = useApp();
  const form = p.state.form;
  const set = (k: keyof ObservationForm, v: string): void =>
    p.onChange({ form: { ...form, [k]: v }, langs: k === 'base' || k === 'allowance' ? { ...p.state.langs, [k]: lang } : p.state.langs });
  // Beschriftung und Fehlermeldung getrennt: der Feldname bleibt stabil, der Fehler kommt über aria-describedby
  const field = (k: keyof ObservationForm, label: string, extra: Record<string, string> = {}): JSX.Element => (
    <div class={`field${p.errors[k] ? ' invalid' : ''}`}>
      <label for={`${p.idPrefix}-${k}`}>{label}</label>
      <input
        id={`${p.idPrefix}-${k}`}
        value={form[k]}
        aria-invalid={p.errors[k] ? 'true' : undefined}
        aria-describedby={p.errors[k] ? `${p.idPrefix}-${k}-err` : undefined}
        onInput={(e) => set(k, (e.currentTarget as HTMLInputElement).value)}
        {...extra}
      />
      {p.errors[k] && (
        <span class="field-error" id={`${p.idPrefix}-${k}-err`}>
          {tr.code(p.errors[k]!)}
        </span>
      )}
      {(k === 'base' || k === 'allowance') && (
        <ForeignFormat field={{ text: form[k], lang: p.state.langs[k] }} kind="cents" onAdopt={(f) => p.onChange({ form: { ...form, [k]: f.text }, langs: { ...p.state.langs, [k]: f.lang } })} />
      )}
    </div>
  );
  return (
    <div class={`obs-fields${p.compact ? ' compact' : ''}`}>
      {field('groupKey', tr.t('table.group'), { list: `${p.idPrefix}-groups`, autocomplete: 'off' })}
      <datalist id={`${p.idPrefix}-groups`}>
        {p.groups.map((g) => (
          <option key={g.key} value={g.key}>
            {g.label}
          </option>
        ))}
      </datalist>
      {field('employeeId', tr.t('table.id'), { autocomplete: 'off', spellcheck: 'false' })}
      {field('year', tr.t('table.year'), { inputmode: 'numeric', maxlength: '4' })}
      {field('base', tr.t('table.base'), { inputmode: 'decimal', placeholder: localizeDecimal('55000.00', lang) })}
      {field('allowance', tr.t('table.allowance'), { inputmode: 'decimal', placeholder: tr.t('edit.allowancePlaceholder') })}
    </div>
  );
}

/** Änderungsliste und Übernahme – gemeinsam für Beobachtungen und Gruppenmetadaten. */
export function ChangesBar(): JSX.Element | null {
  const { tr, lang, ws, update, announce } = useApp();
  const [violations, setViolations] = useState<readonly (ImportIssue & { index?: number })[] | null>(null);
  const d = ws.draft;
  if (!d || d.changes.length === 0) return null;
  const applied = applyDraft(d);
  const describe = (c: Change): string => {
    if (c.kind === 'group') return tr.t(c.before ? 'change.groupUpdated' : 'change.groupAdded', { group: c.key });
    const o = c.kind === 'add' ? c.obs : c.before;
    return tr.t(`change.${c.kind}`, { group: o.groupKey, id: o.employeeId, year: o.year });
  };
  const confirm = (): void => {
    const r = confirmDraft(d);
    if (!r.ok) {
      setViolations(r.violations);
      announce(tr.t('status.confirmBlocked', { n: r.violations.length }));
      return;
    }
    setViolations(null);
    update((w) => setConfirmed(w, r.project));
    announce(tr.t('status.confirmed', { n: d.changes.length }));
  };
  return (
    <section class="changes" aria-labelledby="chg-h">
      <h2 id="chg-h">{tr.t('edit.changesTitle', { n: d.changes.length })}</h2>
      <ul>
        {d.changes.map((c) => (
          <li key={c.id} class={`chg chg-${c.kind}`}>
            <span>{describe(c)}</span>
            <button class="btn btn-quiet btn-small" onClick={() => (setViolations(null), update((w) => setDraft(w, revertChange(w.draft!, c.id))))} aria-label={tr.t('edit.revertLabel', { change: describe(c) })}>
              <Icon name="undo" />
              {tr.t('edit.revert')}
            </button>
          </li>
        ))}
      </ul>
      {violations && (
        <Notice kind="error" title={tr.t('edit.violations')}>
          <IssueTable
            issues={violations}
            locate={(v) => {
              const o = v.index !== undefined ? applied.observations[v.index] : undefined;
              return o ? tr.t('edit.locate', { group: o.groupKey, id: o.employeeId, year: o.year }) : '–';
            }}
          />
        </Notice>
      )}
      <div class="actions sticky-actions">
        <button class="btn btn-primary" onClick={confirm} data-testid="draft-confirm">
          {tr.t('edit.confirm', { n: d.changes.length })}
        </button>
        <button class="btn btn-quiet" onClick={() => (setViolations(null), update((w) => setDraft(w, null)), announce(tr.t('status.discarded')))} data-testid="draft-discard">
          {tr.t('edit.discard')}
        </button>
      </div>
      <p class="hint">{tr.t('edit.confirmHint', { n: fmtInt(applied.observations.length, lang) })}</p>
    </section>
  );
}

export function DataEdit(): JSX.Element {
  const { tr, lang } = useApp();
  const { draft, project, apply } = useDraft();
  const [form, setForm] = useState<FormState>(() => formState(EMPTY_FORM, lang));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [filterGroup, setFilterGroup] = useState('');
  const [filterYear, setFilterYear] = useState('');
  const [search, setSearch] = useState('');
  const [pageState, setPage] = useState(0);
  const [editing, setEditing] = useState<{ index?: number; changeId?: number; form: FormState; errors: FieldErrors } | null>(null);
  // Sprachwechsel: Beträge in offenen Formularen verlustfrei neu formatieren, ungültige bleiben ungültig (F-11)
  useOnLangChange(lang, (to) => {
    setForm((f) => relocalizeState(f, to));
    setEditing((e) => (e ? { ...e, form: relocalizeState(e.form, to) } : e));
  });
  const groups = currentGroups(draft);
  const marks = useMemo(() => {
    const m = new Map<number, Change>();
    for (const c of draft.changes) if (c.kind === 'update' || c.kind === 'remove') m.set(c.index, c);
    return m;
  }, [draft]);
  const added = draft.changes.filter((c): c is Extract<Change, { kind: 'add' }> => c.kind === 'add');
  const years = [...new Set(project.observations.map((o) => o.year))].sort();
  const rows = useMemo(
    () =>
      project.observations
        .map((o, index) => ({ o, index }))
        .filter(({ o }) => (filterGroup === '' || o.groupKey === filterGroup) && (filterYear === '' || String(o.year) === filterYear) && (search === '' || o.employeeId.toLowerCase().includes(search.toLowerCase()))),
    [project, filterGroup, filterYear, search]
  );
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  // Seite bleibt gültig, auch wenn sich die Zeilen nach Übernahme ändern (F-09, gleiche Zustandsklasse)
  const page = Math.min(pageState, pages - 1);
  const shown = rows.slice(page * PAGE, page * PAGE + PAGE);

  const add = (e: Event): void => {
    e.preventDefault();
    const r = parseState(form, lang);
    if (!r.ok) return setErrors(r.errors);
    setErrors({});
    apply((d) => addObservation(d, r.obs));
    setForm(formState({ ...EMPTY_FORM, groupKey: form.form.groupKey, year: form.form.year }, lang));
  };
  const saveEdit = (): void => {
    if (!editing) return;
    const r = parseState(editing.form, lang);
    if (!r.ok) return setEditing({ ...editing, errors: r.errors });
    if (editing.changeId !== undefined) apply((d) => updateAdded(d, editing.changeId!, r.obs));
    else apply((d) => updateObservation(d, editing.index!, r.obs));
    setEditing(null);
  };

  const rowView = (o: Observation, opts: { index?: number; changeId?: number; mark?: Change }): JSX.Element => {
    const isEditing = editing && ((opts.index !== undefined && editing.index === opts.index) || (opts.changeId !== undefined && editing.changeId === opts.changeId));
    const cur = opts.mark?.kind === 'update' ? opts.mark.after : o;
    const removed = opts.mark?.kind === 'remove';
    const state = opts.changeId !== undefined ? 'added' : opts.mark?.kind === 'update' ? 'updated' : removed ? 'removed' : '';
    if (isEditing) {
      return (
        <tr class="editing">
          <td colSpan={7}>
            <ObservationFields state={editing.form} errors={editing.errors} onChange={(f) => setEditing({ ...editing, form: f })} groups={groups} idPrefix="edit-row" compact />
            <div class="actions">
              <button class="btn btn-primary btn-small" onClick={saveEdit}>
                {tr.t('edit.applyRow')}
              </button>
              <button class="btn btn-quiet btn-small" onClick={() => setEditing(null)}>
                {tr.t('edit.cancelRow')}
              </button>
            </div>
          </td>
        </tr>
      );
    }
    return (
      <tr class={state ? `row-${state}` : ''}>
        <td>{cur.groupKey}</td>
        <td>{cur.employeeId}</td>
        <td>{cur.year}</td>
        <td class="num">{fmtEuro(cur.baseCents, lang)}</td>
        <td class="num">{cur.allowanceCents === null ? <span class="muted">{tr.t('edit.unknown')}</span> : fmtEuro(cur.allowanceCents, lang)}</td>
        <td>{state && <span class={`state state-${state}`}>{tr.t(`edit.state.${state}`)}</span>}</td>
        <td class="row-actions">
          {!removed && (
            <button class="btn btn-quiet btn-small" onClick={() => setEditing({ ...(opts.changeId !== undefined ? { changeId: opts.changeId } : { index: opts.index! }), form: toForm(cur, lang), errors: {} })} aria-label={tr.t('edit.editLabel', { id: cur.employeeId, year: cur.year })}>
              {tr.t('edit.edit')}
            </button>
          )}
          {!removed && opts.index !== undefined && (
            <button class="btn btn-quiet btn-small" onClick={() => apply((d) => removeObservation(d, opts.index!))} aria-label={tr.t('edit.removeLabel', { id: cur.employeeId, year: cur.year })}>
              {tr.t('edit.remove')}
            </button>
          )}
          {opts.changeId !== undefined && (
            <button class="btn btn-quiet btn-small" onClick={() => apply((d) => revertChange(d, opts.changeId!))}>
              {tr.t('edit.remove')}
            </button>
          )}
          {removed && opts.mark && (
            <button class="btn btn-quiet btn-small" onClick={() => apply((d) => revertChange(d, opts.mark!.id))}>
              {tr.t('edit.revert')}
            </button>
          )}
        </td>
      </tr>
    );
  };

  return (
    <div class="stack">
      <Notice kind="info">{tr.t('edit.intro')}</Notice>
      <section aria-labelledby="add-h">
        <div class="hh">
          <h2 id="add-h">{tr.t('edit.addTitle')}</h2>
          <Help topic="numberInput" />
        </div>
        <form class="add-form" onSubmit={add} noValidate>
          <ObservationFields state={form} errors={errors} onChange={setForm} groups={groups} idPrefix="add" />
          <p class="hint">{tr.t('edit.formHint')}</p>
          <button class="btn btn-primary" type="submit" data-testid="add-observation">
            {tr.t('edit.add')}
          </button>
        </form>
      </section>
      <ChangesBar />
      <section aria-labelledby="tbl-h">
        <h2 id="tbl-h">{tr.t('edit.tableTitle', { n: fmtInt(project.observations.length, lang) })}</h2>
        <div class="table-filters">
          <label class="field">
            <span>{tr.t('table.group')}</span>
            <select value={filterGroup} onChange={(e) => (setFilterGroup((e.currentTarget as HTMLSelectElement).value), setPage(0))}>
              <option value="">{tr.t('edit.all')}</option>
              {groups.map((g) => (
                <option key={g.key} value={g.key}>
                  {g.label}
                </option>
              ))}
            </select>
          </label>
          <label class="field">
            <span>{tr.t('table.year')}</span>
            <select value={filterYear} onChange={(e) => (setFilterYear((e.currentTarget as HTMLSelectElement).value), setPage(0))}>
              <option value="">{tr.t('edit.all')}</option>
              {years.map((y) => (
                <option key={y} value={String(y)}>
                  {y}
                </option>
              ))}
            </select>
          </label>
          <label class="field">
            <span>{tr.t('edit.searchId')}</span>
            <input type="search" value={search} onInput={(e) => (setSearch((e.currentTarget as HTMLInputElement).value), setPage(0))} />
          </label>
        </div>
        <TableScroll label={tr.t('edit.tableLabel')}>
          <table class="data editable">
            <thead>
              <tr>
                <th scope="col">{tr.t('table.group')}</th>
                <th scope="col">{tr.t('table.id')}</th>
                <th scope="col">{tr.t('table.year')}</th>
                <th scope="col" class="num">{tr.t('table.base')}</th>
                <th scope="col" class="num">{tr.t('table.allowance')}</th>
                <th scope="col">{tr.t('edit.stateCol')}</th>
                <th scope="col">
                  <span class="sr-only">{tr.t('edit.actions')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {added.map((c) => rowView(c.obs, { changeId: c.id }))}
              {shown.map(({ o, index }) => rowView(o, { index, ...(marks.get(index) ? { mark: marks.get(index)! } : {}) }))}
              {rows.length === 0 && added.length === 0 && (
                <tr>
                  <td colSpan={7} class="empty">
                    {project.observations.length === 0 ? tr.t('edit.empty') : tr.t('edit.noMatch')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </TableScroll>
        {pages > 1 && (
          <nav class="pager" aria-label={tr.t('edit.pager')}>
            <button class="btn btn-quiet btn-small" disabled={page === 0} onClick={() => setPage(page - 1)}>
              {tr.t('edit.prev')}
            </button>
            <span>{tr.t('edit.page', { page: page + 1, pages })}</span>
            <button class="btn btn-quiet btn-small" disabled={page >= pages - 1} onClick={() => setPage(page + 1)}>
              {tr.t('edit.next')}
            </button>
          </nav>
        )}
      </section>
    </div>
  );
}

/** Vergleichsgruppen (Spez. §3.1): Metadaten, Zuordnungsgrundlage, Strukturbrüche; Datenvollständigkeit je Jahr. */
export function DataGroups(): JSX.Element {
  const { tr, lang, groups: views, years } = useApp();
  const { draft, apply } = useDraft();
  const groups = currentGroups(draft);
  const [open, setOpen] = useState<string | null>(null);
  const [form, setForm] = useState<{ label: string; description: string; basis: string; breaks: string; error: string | null }>({ label: '', description: '', basis: '', breaks: '', error: null });
  const start = (g: GroupMeta): void => {
    setOpen(g.key);
    setForm({ label: g.label, description: g.description ?? '', basis: g.assignmentBasis ?? '', breaks: (g.definitionBreaks ?? []).join(', '), error: null });
  };
  const save = (g: GroupMeta): void => {
    const parts = form.breaks.split(/[,;\s]+/).filter(Boolean);
    const breaks = parts.map(Number);
    if (parts.some((p) => !/^\d{4}$/.test(p)) || breaks.some((y) => !isValidYear(y)) || new Set(breaks).size !== breaks.length) return setForm({ ...form, error: tr.t('groups.breaksInvalid') });
    if (form.label.trim() === '') return setForm({ ...form, error: tr.code('GROUP_MISSING') });
    const meta: GroupMeta = {
      key: g.key,
      label: form.label.trim(),
      ...(form.description.trim() ? { description: form.description.trim() } : {}),
      ...(form.basis.trim() ? { assignmentBasis: form.basis.trim() } : {}),
      ...(breaks.length ? { definitionBreaks: [...breaks].sort((a, b) => a - b) } : {})
    };
    apply((d) => setGroup(d, meta));
    setOpen(null);
  };
  return (
    <div class="stack">
      <Notice kind="info">
        {tr.t('groups.intro')} <Help topic="groups" />
      </Notice>
      <ChangesBar />
      <div class="group-list">
        {groups.map((g) => {
          const v = views.find((x) => x.key === g.key);
          return (
            <section key={g.key} class="group-item" aria-labelledby={`grp-${g.key}`}>
              <header>
                <h2 id={`grp-${g.key}`}>{g.label}</h2>
                <span class="key">{g.key}</span>
                {open !== g.key && (
                  <button class="btn btn-quiet btn-small" onClick={() => start(g)}>
                    {tr.t('groups.edit')}
                  </button>
                )}
              </header>
              {open === g.key ? (
                <form
                  class="group-form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    save(g);
                  }}
                >
                  <label class="field">
                    <span>{tr.t('groups.label')}</span>
                    <input value={form.label} maxLength={120} onInput={(e) => setForm({ ...form, label: (e.currentTarget as HTMLInputElement).value })} />
                  </label>
                  <label class="field">
                    <span>{tr.t('groups.description')}</span>
                    <textarea rows={2} maxLength={2000} value={form.description} onInput={(e) => setForm({ ...form, description: (e.currentTarget as HTMLTextAreaElement).value })} />
                  </label>
                  <label class="field">
                    <span>{tr.t('groups.basis')}</span>
                    <input value={form.basis} maxLength={2000} onInput={(e) => setForm({ ...form, basis: (e.currentTarget as HTMLInputElement).value })} />
                  </label>
                  <div class={`field${form.error ? ' invalid' : ''}`}>
                    <span class="hh-inline">
                      <label for={`breaks-${g.key}`}>{tr.t('groups.breaks')}</label>
                      <Help topic="breaks" />
                    </span>
                    <input
                      id={`breaks-${g.key}`}
                      value={form.breaks}
                      placeholder="2025"
                      onInput={(e) => setForm({ ...form, breaks: (e.currentTarget as HTMLInputElement).value, error: null })}
                      aria-invalid={form.error ? 'true' : undefined}
                      aria-describedby={`breaks-${g.key}-hint${form.error ? ` breaks-${g.key}-err` : ''}`}
                    />
                    <span class="hint" id={`breaks-${g.key}-hint`}>
                      {tr.t('groups.breaksHint')}
                    </span>
                    {form.error && (
                      <span class="field-error" id={`breaks-${g.key}-err`}>
                        {form.error}
                      </span>
                    )}
                  </div>
                  <div class="actions">
                    <button class="btn btn-primary btn-small" type="submit">
                      {tr.t('groups.apply')}
                    </button>
                    <button class="btn btn-quiet btn-small" type="button" onClick={() => setOpen(null)}>
                      {tr.t('edit.cancelRow')}
                    </button>
                  </div>
                </form>
              ) : (
                <dl class="group-meta">
                  <div>
                    <dt>{tr.t('groups.description')}</dt>
                    <dd>{g.description || '–'}</dd>
                  </div>
                  <div>
                    <dt>{tr.t('groups.basis')}</dt>
                    <dd>{g.assignmentBasis || <span class="muted">{tr.t('groups.basisMissing')}</span>}</dd>
                  </div>
                  <div>
                    <dt>{tr.t('groups.breaks')}</dt>
                    <dd>{g.definitionBreaks?.length ? g.definitionBreaks.join(', ') : '–'}</dd>
                  </div>
                </dl>
              )}
              {v && (
                <TableScroll label={tr.t('groups.completeness', { group: g.label })}>
                  <table class="data compact completeness">
                    <caption class="sr-only">{tr.t('groups.completeness', { group: g.label })}</caption>
                    <thead>
                      <tr>
                        <th scope="col">{tr.t('table.year')}</th>
                        {years.map((y) => (
                          <th scope="col" class="num" key={y}>
                            {y}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <th scope="row">n</th>
                        {v.years.map((c) => (
                          <td class={`num${c.status === 'missing' ? ' muted' : ''}`} key={c.year}>
                            {c.status === 'missing' ? '–' : fmtInt(c.n, lang)}
                          </td>
                        ))}
                      </tr>
                    </tbody>
                  </table>
                </TableScroll>
              )}
            </section>
          );
        })}
        {groups.length === 0 && <p class="empty">{tr.t('groups.empty')}</p>}
      </div>
    </div>
  );
}
