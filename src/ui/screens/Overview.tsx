/**
 * Übersicht (Spez. §5.1): wichtigste Trendwerte je Gruppe mit Bezugsperiode und n, neutral gekennzeichnete Richtung,
 * Strukturbrüche, Datenqualität und Analysebasis. Keine Gehälter. Jede Gruppe zeigt ihr eigenes letztes Intervall –
 * Gruppen mit unterschiedlichen letzten Jahren werden nicht zu einer gemeinsamen „aktuellen Entwicklung“ verdichtet.
 */
import type { JSX } from 'preact';
import type { GroupView, YearCell } from '../../app/viewmodel';
import { toNumber } from '../../math/rational';
import { Strata } from '../charts/Strata';
import { AnalysisBasis } from '../components/basis';
import { Help } from '../components/Help';
import { Classified, Icon, Notice, Swatch } from '../components/ui';
import { useApp } from '../context';
import { fmtInt, fmtPercent, fmtPp, localizeDecimal } from '../format';

function GroupCore(p: { g: GroupView; slot: number; max: number }): JSX.Element {
  const { tr, lang, ws } = useApp();
  const g = p.g;
  const d = g.latestDelta;
  const reasonsText = (c: YearCell): string => [...new Set(c.reasons)].map((r) => tr.code(r)).join(' ');
  const cellLabel = (c: YearCell): string =>
    c.status === 'ok'
      ? tr.t('overview.cellOk', { year: c.year, value: fmtPercent(c.rpbd, lang), n: c.n })
      : c.status === 'missing'
        ? tr.t('overview.cellMissing', { year: c.year })
        : tr.t('overview.cellNotComputable', { year: c.year, reason: reasonsText(c) });
  const gaps = g.years.filter((c, i) => c.status === 'missing' && g.years.slice(0, i).some((x) => x.status !== 'missing') && g.years.slice(i + 1).some((x) => x.status !== 'missing'));
  const notComp = g.years.filter((c) => c.status === 'notComputable');
  const small = g.years.filter((c) => c.status !== 'missing' && c.n < 10);
  return (
    <article class="core" aria-labelledby={`core-${g.key}`}>
      <header>
        <Swatch slot={p.slot} />
        <h2 id={`core-${g.key}`}>{g.label}</h2>
        <span class="key">{g.label !== g.key ? g.key : '\u00a0'}</span>
      </header>
      <Strata
        group={g}
        slot={p.slot}
        max={p.max}
        fmt={(c) => fmtPercent(c.rpbd, lang)}
        cellLabel={cellLabel}
        missingLabel={tr.t('overview.noData')}
        notComputableLabel={tr.t('overview.notComputableShort')}
        breakLabel={tr.t('overview.break')}
      />
      <div class="core-figure">
        {g.latest ? (
          <>
            <p class="figure-value">{fmtPercent(g.latest.rpbd, lang)}</p>
            <p class="figure-label">{tr.t('overview.latest', { year: g.latest.year, n: fmtInt(g.latest.n, lang) })}</p>
          </>
        ) : (
          <p class="figure-label">{tr.t('overview.noValue')}</p>
        )}
        {d && (
          <p class="figure-delta">
            {d.value !== null ? (
              <>
                <strong>{fmtPp(d.value, lang)}</strong> {tr.t('overview.vs', { year: d.fromYear })} <Classified c={d.classification} />
              </>
            ) : (
              <span class="muted">{tr.t('overview.noDelta', { from: d.fromYear, to: d.toYear, reason: [...new Set(d.reasons)].map((r) => tr.code(r)).join(' ') })}</span>
            )}
          </p>
        )}
      </div>
      {(g.breaks.length > 0 || gaps.length > 0 || notComp.length > 0 || small.length > 0 || (d?.composition && (d.composition.joined > 0 || d.composition.left > 0))) && (
        <ul class="flags">
          {g.breaks.map((b) => (
            <li key={`b${b}`}>
              <Icon name="break" />
              {tr.t('flag.break', { year: b })}
            </li>
          ))}
          {gaps.map((c) => (
            <li key={`g${c.year}`}>
              <Icon name="gap" />
              {tr.t('flag.gap', { year: c.year })}
            </li>
          ))}
          {notComp.map((c) => (
            <li key={`n${c.year}`}>
              <Icon name="warning" />
              {tr.t('flag.notComputable', { year: c.year, reason: reasonsText(c) })}
            </li>
          ))}
          {d?.composition && (d.composition.joined > 0 || d.composition.left > 0) && (
            <li>
              <Icon name="info" />
              {tr.t('flag.composition', { joined: d.composition.joined, left: d.composition.left, year: d.toYear })}
            </li>
          )}
          {small.length > 0 && ws.mode === 'individual' && (
            <li>
              <Icon name="info" />
              {tr.t('flag.small', { years: small.map((c) => c.year).join(', ') })}
            </li>
          )}
        </ul>
      )}
    </article>
  );
}

export function OverviewScreen(): JSX.Element {
  const { tr, lang, groups, overview, ws, go } = useApp();
  const max = Math.max(0, ...groups.flatMap((g) => g.years.map((c) => (c.rpbd ? toNumber(c.rpbd) : 0))));
  const q = overview?.quality;
  return (
    <div class="page overview">
      <div class="page-head">
        <h1 tabIndex={-1}>{tr.t('overview.title')}</h1>
        <p class="lead">
          {tr.t('overview.lead')} <Help topic="chartLayers" />
        </p>
      </div>
      <AnalysisBasis />
      {ws.mode === 'aggregate' && <Notice kind="info">{tr.code('AGGREGATE_MODE_LIMITATION')} {tr.t('aggregate.limitation')}</Notice>}
      <section class="cores" aria-label={tr.t('overview.groupsLabel')}>
        {groups.map((g, i) => (
          <GroupCore key={g.key} g={g} slot={g.slot ?? i} max={max} />
        ))}
      </section>
      {max > 0 && <p class="scale-note">{tr.t('overview.scaleNote', { max: localizeDecimal((max * 100).toFixed(1), lang) })}</p>}
      {q && (
        <section class="quality" aria-labelledby="q-h">
          <h2 id="q-h">{tr.t('quality.title')}</h2>
          <dl class="facts">
            <div>
              <dt>{tr.t('quality.observations')}</dt>
              <dd>{fmtInt(q.observations, lang)}</dd>
            </div>
            <div>
              <dt>{tr.t('quality.persons')}</dt>
              <dd>{fmtInt(q.persons, lang)}</dd>
            </div>
            <div>
              <dt>{tr.t('quality.groups')}</dt>
              <dd>{fmtInt(q.groups, lang)}</dd>
            </div>
            <div>
              <dt>{tr.t('quality.years')}</dt>
              <dd>{q.years.length ? `${q.years[0]}–${q.years[q.years.length - 1]}` : '–'}</dd>
            </div>
            <div>
              <dt>{tr.t('quality.unknownAllowances')}</dt>
              <dd>{fmtInt(q.unknownAllowances, lang)}</dd>
            </div>
            <div>
              <dt>{tr.t('quality.compositionChanges')}</dt>
              <dd>{fmtInt(q.compositionChanges, lang)}</dd>
            </div>
          </dl>
          <ul class="quality-list">
            {q.notComputable.map((x) => (
              <li key={`nc${x.group}${x.year}`}>
                <Icon name="warning" />
                {tr.t('quality.notComputable', { group: labelOf(groups, x.group), year: x.year, reason: [...new Set(x.reasons)].map((r) => tr.code(r)).join(' ') })}
              </li>
            ))}
            {q.gaps.map((x) => (
              <li key={`gap${x.group}${x.year}`}>
                <Icon name="gap" />
                {tr.t('quality.gap', { group: labelOf(groups, x.group), year: x.year })}
              </li>
            ))}
            {q.breaks.map((x) => (
              <li key={`br${x.group}${x.year}`}>
                <Icon name="break" />
                {tr.t('quality.break', { group: labelOf(groups, x.group), year: x.year })}
              </li>
            ))}
            {q.unknownAllowances > 0 && (
              <li>
                <Icon name="info" />
                {tr.t(ws.settings.totalPolicy === 'block' ? 'quality.unknownBlock' : 'quality.unknownExclude', { n: q.unknownAllowances })}
              </li>
            )}
            {q.smallGroups.length > 0 && (
              <li>
                <Icon name="info" />
                {tr.t('quality.small', { n: q.smallGroups.length })}
              </li>
            )}
            {q.notComputable.length === 0 && q.gaps.length === 0 && q.breaks.length === 0 && q.unknownAllowances === 0 && (
              <li>
                <Icon name="check" />
                {tr.t('quality.clean')}
              </li>
            )}
          </ul>
          <p>
            <a
              href="#data"
              onClick={(e) => {
                e.preventDefault();
                go('data', 'groups');
              }}
            >
              {tr.t('quality.toData')}
            </a>
          </p>
        </section>
      )}
      <section class="reading" aria-labelledby="read-h">
        <h2 id="read-h">{tr.t('reading.title')}</h2>
        <ul>
          <li>{tr.t('reading.1')}</li>
          <li>{tr.t('reading.2')}</li>
          <li>{tr.t('reading.3')}</li>
          <li>{tr.t('reading.4')}</li>
        </ul>
      </section>
    </div>
  );
}

const labelOf = (groups: readonly GroupView[], key: string): string => groups.find((g) => g.key === key)?.label ?? key;
