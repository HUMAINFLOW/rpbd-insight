/** Analysebasis: macht Basis, Kohorte, Toleranz, Methode und Datenquelle jeder Ansicht sichtbar (Spez. §5.1). */
import type { JSX } from 'preact';
import { mul, rat } from '../../math/rational';
import { useApp } from '../context';
import { localizeDecimal, type Lang } from '../format';
import { toFixed } from '../../math/rational';

export function epsilonPpText(e: { n: bigint; d: bigint }, lang: Lang): string {
  // bis zu 4 Nachkommastellen, ohne nachgestellte Nullen
  const s = toFixed(mul(e, rat(100n)), 4).replace(/\.?0+$/, '');
  return localizeDecimal(s === '' ? '0' : s, lang);
}

export function AnalysisBasis(p: { cohort?: 'dynamic' | 'fixed'; indicator?: 'original' | 'quantile' }): JSX.Element {
  const { tr, lang, ws, go } = useApp();
  const s = ws.settings;
  const src = ws.source;
  const source = src
    ? `${tr.t(`source.${src.kind}`)}${src.name ? ` (${src.name})` : ''}${src.modified ? `, ${tr.t('source.modified')}` : ''}`
    : tr.t('source.none');
  return (
    <div class="basis" aria-label={tr.t('basis.label')}>
      <dl>
        <div>
          <dt>{tr.t('basis.basis')}</dt>
          <dd>{tr.t(`basisName.${s.basis}`)}</dd>
        </div>
        <div>
          <dt>{tr.t('basis.cohort')}</dt>
          <dd>{ws.mode === 'aggregate' ? tr.t('basis.aggregate') : tr.t(`cohort.${p.cohort ?? 'dynamic'}`)}</dd>
        </div>
        <div>
          <dt>{tr.t('basis.tolerance')}</dt>
          <dd>{tr.t('basis.toleranceValue', { pp: epsilonPpText(s.epsilon, lang) })}</dd>
        </div>
        <div>
          <dt>{tr.t('basis.indicator')}</dt>
          <dd>{p.indicator === 'quantile' ? tr.t('indicator.quantile') : tr.t('indicator.original')}</dd>
        </div>
        <div>
          <dt>{tr.t('basis.source')}</dt>
          <dd>{source}</dd>
        </div>
      </dl>
      <a
        href="#settings"
        onClick={(e) => {
          e.preventDefault();
          go('settings');
        }}
      >
        {tr.t('basis.change')}
      </a>
    </div>
  );
}
