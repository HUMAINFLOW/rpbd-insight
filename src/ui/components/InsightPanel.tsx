/**
 * RPBD INSIGHT in der Oberfläche (AP03.1): Interpretation der vorliegenden Ergebnisse – dort, wo sie entstehen.
 * Zusammenfassung je Gruppe (Ebene „summary“), Vertiefung mit allen Aussagen und Belegen auf Anforderung, methodische
 * Hinweise einmal je Panel. Texte kommen ausschließlich aus den Sprachkatalogen; Zahlen werden sprachgerecht formatiert.
 * Abgrenzung zum Guide: Der Guide (Fragezeichen) erklärt Begriffe und Methode; jede Aussage verweist auf ihr Thema.
 */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { INSIGHT_RULES_VERSION, type Interpretation, type Param, type Statement } from '../../app/insightFacts';
import { languageInfo } from '../../i18n/languages';
import { sign } from '../../math/rational';
import { useApp } from '../context';
import { fmtEuroExact, fmtInt, fmtPercent, fmtPp } from '../format';
import type { HelpTopicId } from '../help/topics';
import { formatValue } from '../localizedInput';
import { epsilonPpText } from './basis';
import { Help } from './Help';
import { Icon, Swatch } from './ui';

export interface InsightSides {
  /** Beschriftung von Zustand A und B (z. B. „2022“ / „2026“ oder „Ist 2026“ / „Szenario“). */
  readonly a: string;
  readonly b: string;
}

/** Katalogschlüssel einer Aussage (C-DIR hat eine Analyse- und eine Szenariofassung). */
export function insightKey(s: Statement): string {
  if (s.rule === 'C-DIR' || s.rule === 'C-EXCL') return `insight.${s.rule}.${'from' in s.params ? 'analysis' : 'scenario'}`;
  if (s.rule === 'L-LEVEL' && !('n' in s.params)) return 'insight.L-LEVEL.noN';
  return `insight.${s.rule}`;
}

export function InsightPanel(p: { interp: Interpretation; kind: 'analysis' | 'scenario'; basis: JSX.Element; sides: (group: string) => InsightSides; slotOf(group: string): number; note?: string | undefined }): JSX.Element {
  const { tr, lang } = useApp();
  const [open, setOpen] = useState<Readonly<Record<string, boolean>>>({});
  const digits = p.kind === 'scenario' ? 2 : 1;

  const fmt = (name: string, prm: Param): string => {
    switch (prm.t) {
      case 'ratio':
        return fmtPercent(prm.v, lang, digits);
      case 'pp':
        // ε ist eine Toleranz ohne Richtung (steht nach „±“); Veränderungen tragen ihr Vorzeichen
        return name === 'eps' ? `${epsilonPpText(prm.v, lang)}\u00a0${languageInfo(lang).number.percentPoint}` : fmtPp(prm.v, lang, digits === 2 ? 2 : 1);
      case 'eur':
        return fmtEuroExact(prm.v, lang);
      case 'eurDelta':
        return `${sign(prm.v) > 0 ? '+' : ''}${fmtEuroExact(prm.v, lang)}`;
      case 'rel': {
        const s = fmtPercent(prm.v, lang, 1);
        return sign(prm.v) > 0 ? `+${s}` : s;
      }
      case 'count':
        return fmtInt(prm.v, lang);
      case 'year':
        return String(prm.v);
      case 'years':
        return prm.v.join(', ');
      case 'class':
        return tr.t(`class.${prm.v}`);
      case 'dir':
        return tr.t(`sim.direction.${prm.v}`);
      case 'bp':
        return `${formatValue(prm.v, 'percentBp', lang)}${languageInfo(lang).number.percentGap}%`;
      case 'codes':
        return name === 'cohort' ? prm.v.map((c) => tr.t(`insight.cohortName.${c}`)).join(', ') : prm.v.map((c) => tr.code(c)).join(' ');
    }
  };
  const text = (s: Statement): string => tr.t(insightKey(s), Object.fromEntries(Object.entries(s.params).map(([k, v]) => [k, fmt(k, v)])));
  const evidence = (s: Statement, group: string): string => {
    const sd = p.sides(group);
    return s.evidence.map((e) => `${tr.t(`insight.fact.${e.fact}`)}${e.side === 'a' ? ` ${sd.a}` : e.side === 'b' ? ` ${sd.b}` : ''}`).join(' · ');
  };
  // Folgen mehrere Aussagen desselben Teils, steht dessen Name sichtbar nur bei der ersten (für Screenreader bei jeder)
  const item = (s: Statement, group: string | null, withEvidence: boolean, repeat = false): JSX.Element => (
    <li key={s.rule} class={`ins-item ins-${s.part}${repeat ? ' ins-repeat' : ''}`} data-rule={s.rule} data-part={s.part}>
      <span class="ins-part">{tr.t(`insight.part.${s.part}`)}</span>
      <p class="ins-text">
        {text(s)}
        {withEvidence && s.guide && <Help topic={s.guide as HelpTopicId} />}
      </p>
      {withEvidence && group !== null && s.evidence.length > 0 && <p class="ins-evidence">{tr.t('insight.evidence', { items: evidence(s, group) })}</p>}
    </li>
  );

  return (
    <section class="panel insight" aria-labelledby={`ins-${p.kind}-h`} data-testid={`insight-${p.kind}`}>
      <div class="hh">
        <h3 id={`ins-${p.kind}-h`}>
          <span class="ins-mark" aria-hidden="true">
            <Icon name="insight" />
          </span>
          {tr.t('insight.title')}
        </h3>
        <Help topic="insight" />
      </div>
      <p class="panel-sub">{tr.t('insight.lead')}</p>
      {p.basis}
      {p.note && <p class="hint">{p.note}</p>}
      <div class="ins-groups">
        {p.interp.groups.map((g) => {
          const summary = g.statements.filter((s) => s.level === 'summary');
          const detail = g.statements.filter((s) => s.level === 'detail');
          const isOpen = open[g.group] === true;
          return (
            <article key={g.group} class={`ins-group${g.interpretable ? '' : ' ins-na'}`} data-group={g.group} aria-labelledby={`ins-${p.kind}-${g.group}`}>
              <h4 id={`ins-${p.kind}-${g.group}`}>
                <Swatch slot={p.slotOf(g.group)} />
                {g.label}
              </h4>
              <ul class="ins-list">{(isOpen ? g.statements : summary).map((s, i, all) => item(s, g.group, isOpen, i > 0 && all[i - 1]!.part === s.part))}</ul>
              {g.interpretable && (detail.length > 0 || g.statements.some((s) => s.evidence.length > 0)) && (
                <button type="button" class="btn btn-quiet btn-small ins-toggle" aria-expanded={isOpen} onClick={() => setOpen({ ...open, [g.group]: !isOpen })}>
                  {isOpen ? tr.t('insight.hideDetail') : tr.t('insight.showDetail', { n: detail.length })}
                </button>
              )}
            </article>
          );
        })}
      </div>
      {p.interp.general.length > 0 && (
        <div class="ins-general">
          <h4>{tr.t('insight.generalTitle')}</h4>
          <ul class="ins-list ins-notes">
            {p.interp.general.map((s) => (
              <li key={s.rule} data-rule={s.rule}>
                <p class="ins-text">
                  {text(s)}
                  {s.guide && <Help topic={s.guide as HelpTopicId} />}
                </p>
              </li>
            ))}
          </ul>
        </div>
      )}
      <p class="ins-version">{tr.t('insight.version', { version: INSIGHT_RULES_VERSION })}</p>
    </section>
  );
}
