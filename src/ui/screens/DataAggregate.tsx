/**
 * Aggregatdaten (Spez. §3.4, RPBD-AGGREGATE-1): n, Minimum, Median und Maximum je Gruppe, Jahr und Basis.
 * Strukturprüfung zentral (validateAggregates), fachliche Konsistenz durch die Engine (Hinweis je Zeile).
 */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { parseMedian2, validateAggregates, type AggregateRow } from '../../app/aggregates';
import { setAggregates } from '../../app/workspace';
import type { ImportCode } from '../../domain/codes';
import type { Basis } from '../../domain/types';
import { isValidYear } from '../../domain/validate';
import type { LangCode } from '../../i18n/languages';
import { ForeignFormat, useOnLangChange } from '../components/NumberInput';
import { foreignInvalid, inputFormat, parseValue, relocalize, type NumberKind } from '../localizedInput';
import { Help } from '../components/Help';
import { Notice, Segmented, TableScroll } from '../components/ui';
import { useApp } from '../context';
import { fmtEuro, fmtEuroExact, fmtPercent } from '../format';
import { rat } from '../../math/rational';

interface Form {
  group: string;
  year: string;
  basis: Basis;
  n: string;
  min: string;
  median: string;
  max: string;
}
type Errors = Partial<Record<keyof Form, ImportCode>>;
type AmountKey = 'min' | 'median' | 'max';
const AMOUNTS: readonly AmountKey[] = ['min', 'median', 'max'];
const KIND: Readonly<Record<AmountKey, NumberKind>> = { min: 'cents', median: 'halfCents', max: 'cents' };

export function DataAggregate(): JSX.Element {
  const { tr, lang, ws, update, groups, announce } = useApp();
  const [f, setF] = useState<Form>({ group: '', year: '', basis: ws.settings.basis, n: '', min: '', median: '', max: '' });
  // Eingabesprache der Betragsfelder (F-11): Lesen immer in dieser Sprache; beim Sprachwechsel gültige Beträge neu formatieren
  const [langs, setLangs] = useState<Record<AmountKey, LangCode>>({ min: lang, median: lang, max: lang });
  useOnLangChange(lang, (to) => {
    const next = { ...langs };
    const nf: Partial<Form> = {};
    for (const k of AMOUNTS) {
      const r = relocalize({ text: f[k], lang: langs[k] }, KIND[k], to);
      nf[k] = r.text;
      next[k] = r.lang;
    }
    setF({ ...f, ...nf });
    setLangs(next);
  });
  const [err, setErr] = useState<Errors>({});
  const [rowError, setRowError] = useState<string | null>(null);

  const add = (e: Event): void => {
    e.preventDefault();
    const errors: Errors = {};
    const group = f.group.trim();
    if (!group) errors.group = 'GROUP_MISSING';
    const year = Number(f.year);
    if (!/^\d{4}$/.test(f.year.trim())) errors.year = 'YEAR_INVALID';
    else if (!isValidYear(year)) errors.year = 'YEAR_OUT_OF_RANGE';
    const n = Number(f.n);
    if (!/^\d{1,7}$/.test(f.n.trim()) || n < 1) errors.n = 'AGGREGATE_ROW_INVALID';
    const foreign = (k: AmountKey): boolean => foreignInvalid({ text: f[k], lang: langs[k] }, KIND[k], lang) !== null;
    const amt = (k: 'min' | 'max'): bigint | null => {
      if (foreign(k)) return (errors[k] = 'AMOUNT_INVALID'), null;
      const r = parseValue(f[k], 'cents', lang);
      if (!r.ok) return (errors[k] = r.code), null;
      if (r.value <= 0n) return (errors[k] = 'AMOUNT_INVALID'), null;
      return r.value;
    };
    const min = amt('min');
    const max = amt('max');
    // Median darf auf einen halben Cent fallen (z. B. 50.000,005 bei gerader Anzahl)
    const med = parseMedian2(f.median, inputFormat(lang));
    let median2: bigint | null = null;
    if (foreign('median')) errors.median = 'AMOUNT_INVALID';
    else if (!med.ok) errors.median = med.code;
    else if (med.median2 <= 0n) errors.median = 'AMOUNT_INVALID';
    else median2 = med.median2;
    setErr(errors);
    if (Object.keys(errors).length || min === null || median2 === null || max === null) return;
    const row: AggregateRow = { groupKey: group, year, basis: f.basis, n, minCents: min, median2Cents: median2, maxCents: max };
    const next = [...ws.aggregates, row];
    const issues = validateAggregates(next);
    if (issues.length) return setRowError(tr.code(issues[0]!.code));
    setRowError(null);
    update((w) => setAggregates(w, next));
    setF({ ...f, year: String(year + 1), n: '', min: '', median: '', max: '' });
    announce(tr.t('status.aggregateAdded'));
  };

  const field = (k: Exclude<keyof Form, 'basis'>, label: string, extra: Record<string, string> = {}): JSX.Element => (
    <div class={`field${err[k] ? ' invalid' : ''}`}>
      <label for={`agg-${k}`}>{label}</label>
      <input
        id={`agg-${k}`}
        value={f[k]}
        aria-invalid={err[k] ? 'true' : undefined}
        aria-describedby={err[k] ? `agg-${k}-err` : undefined}
        onInput={(e) => {
          setF({ ...f, [k]: (e.currentTarget as HTMLInputElement).value });
          if (k === 'min' || k === 'median' || k === 'max') setLangs({ ...langs, [k]: lang });
        }}
        {...extra}
      />
      {err[k] && (
        <span class="field-error" id={`agg-${k}-err`}>
          {tr.code(err[k]!)}
        </span>
      )}
      {(k === 'min' || k === 'median' || k === 'max') && (
        <ForeignFormat field={{ text: f[k], lang: langs[k] }} kind={KIND[k]} onAdopt={(v) => setLangs({ ...langs, [k]: v.lang })} />
      )}
    </div>
  );

  const status = (r: AggregateRow): string => {
    if (r.basis !== ws.settings.basis) return tr.t('aggregate.otherBasis');
    const c = groups.find((g) => g.key === r.groupKey)?.years.find((y) => y.year === r.year);
    if (!c) return '–';
    return c.status === 'ok' ? `RPBD ${fmtPercent(c.rpbd, lang)}` : [...new Set(c.reasons)].map((x) => tr.code(x)).join(' ');
  };

  return (
    <div class="stack">
      <Notice kind="info">
        {tr.code('AGGREGATE_MODE_LIMITATION')} {tr.t('aggregate.limitation')} <Help topic="aggregate" />
      </Notice>
      <section aria-labelledby="agg-add">
        <h2 id="agg-add">{tr.t('aggregate.addTitle')}</h2>
        <form class="add-form" onSubmit={add} noValidate>
          <div class="obs-fields">
            {field('group', tr.t('table.group'))}
            {field('year', tr.t('table.year'), { inputmode: 'numeric', maxlength: '4' })}
            {field('n', 'n', { inputmode: 'numeric' })}
            {field('min', tr.t('table.min'), { inputmode: 'decimal' })}
            {field('median', tr.t('table.median'), { inputmode: 'decimal' })}
            {field('max', tr.t('table.max'), { inputmode: 'decimal' })}
          </div>
          <Segmented
            name="aggbasis"
            legend={tr.t('analysis.basis')}
            value={f.basis}
            options={[
              { value: 'BASE', label: tr.t('basisName.BASE') },
              { value: 'TOTAL', label: tr.t('basisName.TOTAL') }
            ]}
            onChange={(b) => setF({ ...f, basis: b })}
          />
          {rowError && <Notice kind="error">{rowError}</Notice>}
          <button class="btn btn-primary" type="submit" data-testid="add-aggregate">
            {tr.t('aggregate.add')}
          </button>
        </form>
      </section>
      <section aria-labelledby="agg-rows">
        <h2 id="agg-rows">{tr.t('aggregate.rowsTitle', { n: ws.aggregates.length })}</h2>
        <TableScroll label={tr.t('aggregate.rowsTitle', { n: ws.aggregates.length })}>
          <table class="data">
            <thead>
              <tr>
                <th scope="col">{tr.t('table.group')}</th>
                <th scope="col">{tr.t('table.year')}</th>
                <th scope="col">{tr.t('analysis.basis')}</th>
                <th scope="col" class="num">n</th>
                <th scope="col" class="num">{tr.t('table.min')}</th>
                <th scope="col" class="num">{tr.t('table.median')}</th>
                <th scope="col" class="num">{tr.t('table.max')}</th>
                <th scope="col">{tr.t('aggregate.status')}</th>
                <th scope="col">
                  <span class="sr-only">{tr.t('edit.actions')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {ws.aggregates.map((r, i) => (
                <tr key={`${r.groupKey}${r.year}${r.basis}`}>
                  <td>{r.groupKey}</td>
                  <td>{r.year}</td>
                  <td>{tr.t(`basisName.${r.basis}`)}</td>
                  <td class="num">{r.n}</td>
                  <td class="num">{fmtEuro(r.minCents, lang)}</td>
                  <td class="num">{fmtEuroExact(rat(r.median2Cents, 2n), lang)}</td>
                  <td class="num">{fmtEuro(r.maxCents, lang)}</td>
                  <td>{status(r)}</td>
                  <td class="row-actions">
                    <button class="btn btn-quiet btn-small" onClick={() => update((w) => setAggregates(w, w.aggregates.filter((_, k) => k !== i)))}>
                      {tr.t('edit.remove')}
                    </button>
                  </td>
                </tr>
              ))}
              {ws.aggregates.length === 0 && (
                <tr>
                  <td colSpan={9} class="empty">
                    {tr.t('aggregate.empty')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </TableScroll>
      </section>
    </div>
  );
}
