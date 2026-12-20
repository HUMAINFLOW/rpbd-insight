/**
 * Start (Spez. §5.1, AP05 §5): erst das Anwendungsproblem und der Erkenntnisgewinn, dann die Methode.
 * Reihenfolge: Leitbotschaft mit Einstiegen → synthetisches Rechenbeispiel (Engine) → vier Bereiche und geschützte
 * Weitergabe → Einstiege im Detail → Methode und Publikation → Grundsätze.
 */
import type { JSX } from 'preact';
import { startExample } from '../../app/startExample';
import { loadDemo, startAggregate, startImport, startManual } from '../../app/workspace';
import { toNumber } from '../../math/rational';
import { K_MIN } from '../../privacy/types';
import { ExtLink, PAPER_DOI_URL, PAPER_URL, WithLab } from '../components/ExtLink';
import { useApp } from '../context';
import { fmtEuro, fmtPercent, fmtPp } from '../format';

export function Formula(p: { large?: boolean }): JSX.Element {
  const { tr } = useApp();
  return (
    <figure class={`formula${p.large ? ' large' : ''}`} aria-label={tr.t('method.formulaAria')}>
      <div class="formula-body" aria-hidden="true">
        <span class="lhs">RPBD</span>
        <span class="eq">=</span>
        <span class="frac">
          <span class="num">Max − Min</span>
          <span class="den">Median</span>
        </span>
      </div>
      <figcaption>{tr.t('start.formulaCaption')}</figcaption>
    </figure>
  );
}

/** Zwei Jahre einer synthetischen Dreiergruppe: absolute Spannweite gleich, Median höher, RPBD kleiner. */
function RangeExample(): JSX.Element {
  const { tr, lang } = useApp();
  const ex = startExample();
  const LO = 35_000;
  const HI = 75_000;
  const x = (cents: bigint | number): number => 58 + ((Number(cents) / 100 - LO) / (HI - LO)) * 300;
  const euro = (c: bigint) => fmtEuro(c, lang, 0);
  const rows = ex.years.map((y, i) => ({ ...y, cy: 46 + i * 66 }));
  return (
    <figure class="range-example" aria-labelledby="rx-title">
      <svg viewBox="0 0 440 176" role="img" aria-labelledby="rx-title rx-desc" class="range-svg">
        <title id="rx-title">{tr.t('start.example.chartTitle')}</title>
        <desc id="rx-desc">{tr.t('start.example.chartDesc', { a: fmtPercent(ex.years[0]!.rpbd, lang, 1), b: fmtPercent(ex.years[1]!.rpbd, lang, 1) })}</desc>
        {[40_000, 50_000, 60_000, 70_000].map((v) => (
          <g key={v}>
            <line x1={x(v * 100)} x2={x(v * 100)} y1={18} y2={150} class="rx-grid" />
            <text x={x(v * 100)} y={168} class="rx-axis" text-anchor="middle">
              {euro(BigInt(v) * 100n)}
            </text>
          </g>
        ))}
        {rows.map((r) => (
          <g key={r.year}>
            <text x={0} y={r.cy + 5} class="rx-year">
              {r.year}
            </text>
            <line x1={x(r.minCents)} x2={x(r.maxCents)} y1={r.cy} y2={r.cy} class="rx-range" />
            <circle cx={x(r.minCents)} cy={r.cy} r={5} class="rx-end" />
            <circle cx={x(r.maxCents)} cy={r.cy} r={5} class="rx-end" />
            <line x1={x(toNumber(r.median))} x2={x(toNumber(r.median))} y1={r.cy - 11} y2={r.cy + 11} class="rx-median" />
            <text x={(x(r.minCents) + x(r.maxCents)) / 2} y={r.cy - 16} class="rx-label" text-anchor="middle">
              {tr.t('start.example.rangeLabel', { v: euro(r.rangeCents) })}
            </text>
            <text x={438} y={r.cy + 7} class="rx-rpbd" text-anchor="end">
              {fmtPercent(r.rpbd, lang, 1)}
            </text>
          </g>
        ))}
        <text x={438} y={14} class="rx-axis" text-anchor="end">
          RPBD
        </text>
      </svg>
      <figcaption class="rx-legend">
        <span class="rx-key rx-key-range" aria-hidden="true" /> {tr.t('start.example.legendRange')}
        <span class="rx-key rx-key-median" aria-hidden="true" /> {tr.t('start.example.legendMedian')}
      </figcaption>
      <table class="data rx-table">
        <caption class="sr-only">{tr.t('start.example.chartTitle')}</caption>
        <thead>
          <tr>
            <th scope="col">{tr.t('start.example.measure')}</th>
            {ex.years.map((y) => (
              <th scope="col" key={y.year} class="num">
                {y.year}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {(
            [
              ['start.example.min', (y: (typeof ex.years)[number]) => euro(y.minCents)],
              ['start.example.median', (y: (typeof ex.years)[number]) => fmtEuro(y.median, lang, 0)],
              ['start.example.max', (y: (typeof ex.years)[number]) => euro(y.maxCents)],
              ['start.example.range', (y: (typeof ex.years)[number]) => euro(y.rangeCents)],
              ['start.example.rpbd', (y: (typeof ex.years)[number]) => fmtPercent(y.rpbd, lang, 1)]
            ] as const
          ).map(([k, f]) => (
            <tr key={k} class={k === 'start.example.rpbd' ? 'em' : ''}>
              <th scope="row">{tr.t(k)}</th>
              {ex.years.map((y) => (
                <td class="num" key={y.year}>
                  {f(y)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p class="rx-takeaway">{tr.t('start.example.takeaway', { delta: fmtPp(ex.delta, lang, 1) })}</p>
    </figure>
  );
}

export function Start(): JSX.Element {
  const { tr, lang, update, go, announce } = useApp();
  const ex = startExample();
  const loadDemoData = (): void => {
    update((w) => loadDemo(w, lang));
    go('overview');
    announce(tr.t('status.demoLoaded'));
  };
  const entries = [
    { id: 'demo', title: tr.t('start.demo.title'), text: tr.t('start.demo.text'), action: tr.t('start.demo.action'), primary: true, run: loadDemoData },
    {
      id: 'import',
      title: tr.t('start.import.title'),
      text: tr.t('start.import.text'),
      action: tr.t('start.import.action'),
      run: () => {
        update(startImport);
        go('data', 'import');
      }
    },
    {
      id: 'manual',
      title: tr.t('start.manual.title'),
      text: tr.t('start.manual.text'),
      action: tr.t('start.manual.action'),
      run: () => {
        update((w) => startManual(w));
        go('data', 'edit');
      }
    },
    {
      id: 'aggregate',
      title: tr.t('start.aggregate.title'),
      text: tr.t('start.aggregate.text'),
      action: tr.t('start.aggregate.action'),
      run: () => {
        update(startAggregate);
        go('data', 'aggregate');
      }
    }
  ];
  const areas = ['analyze', 'simulate', 'understand', 'learn'] as const;
  return (
    <div class="page start">
      <section class="hero" aria-labelledby="start-h1">
        <p class="hero-byline">
          <WithLab text={tr.t('start.byline')} testid="start-lab" />
        </p>
        <h1 id="start-h1" tabIndex={-1}>
          {tr.t('start.claim')}
        </h1>
        <p class="lead">{tr.t('start.lead')}</p>
        <p class="hero-audience">{tr.t('start.audience')}</p>
        <div class="hero-actions">
          <button class="btn btn-primary" onClick={loadDemoData} data-testid="hero-demo">
            {tr.t('start.cta.demo')}
          </button>
          <a
            class="btn"
            href="#entries-h"
            onClick={(e) => {
              e.preventDefault();
              const h = document.getElementById('entries-h');
              h?.scrollIntoView();
              h?.focus();
            }}
            data-testid="hero-own"
          >
            {tr.t('start.cta.own')}
          </a>
          <a class="hero-guide" href="#guide" onClick={(e) => (e.preventDefault(), go('guide'))} data-testid="hero-guide">
            {tr.t('start.cta.guide')}
          </a>
        </div>
      </section>

      <section class="start-example" aria-labelledby="example-h">
        <div class="example-text">
          <p class="badge-synthetic" data-testid="example-badge">
            {tr.t('start.example.badge')}
          </p>
          <h2 id="example-h">{tr.t('start.example.title')}</h2>
          <p>
            {tr.t('start.example.text', {
              inc: fmtEuro(ex.years[1]!.minCents - ex.years[0]!.minCents, lang, 0),
              range: fmtEuro(ex.years[0]!.rangeCents, lang, 0),
              a: fmtPercent(ex.years[0]!.rpbd, lang, 1),
              b: fmtPercent(ex.years[1]!.rpbd, lang, 1)
            })}
          </p>
          <p class="hint">{tr.t('start.example.note', { k: String(K_MIN) })}</p>
        </div>
        <RangeExample />
      </section>

      <section class="start-areas" aria-labelledby="areas-h">
        <h2 id="areas-h">{tr.t('start.areas.title')}</h2>
        <dl class="areas">
          {areas.map((a) => (
            <div key={a}>
              <dt>{tr.t(`start.areas.${a}.t`)}</dt>
              <dd>{tr.t(`start.areas.${a}.d`)}</dd>
            </div>
          ))}
        </dl>
        <div class="share-note">
          <h3>{tr.t('start.share.title')}</h3>
          <p>{tr.t('start.share.text')}</p>
        </div>
      </section>

      <section class="entries" aria-labelledby="entries-h">
        <h2 id="entries-h" tabIndex={-1}>
          {tr.t('start.entriesHeading')}
        </h2>
        <ul class="entry-list">
          {entries.map((e) => (
            <li key={e.id} class={e.primary ? 'primary' : ''}>
              <div>
                <h3>{e.title}</h3>
                <p>{e.text}</p>
              </div>
              <button class={e.primary ? 'btn btn-primary' : 'btn'} onClick={e.run} data-testid={`start-${e.id}`}>
                {e.action}
              </button>
            </li>
          ))}
        </ul>
        <p class="hint">
          <a
            href="#data"
            onClick={(e) => {
              e.preventDefault();
              update(startImport);
              go('data', 'project');
            }}
          >
            {tr.t('start.openProject')}
          </a>
          {' · '}
          <a href="#guide" onClick={(e) => (e.preventDefault(), go('guide'))}>
            {tr.t('start.templates')}
          </a>
        </p>
      </section>

      <section class="start-method" aria-labelledby="method-h">
        <div>
          <h2 id="method-h">{tr.t('start.method.title')}</h2>
          <p>{tr.t('start.method.text')}</p>
          <p class="paper">
            {tr.t('start.method.paper')}{' '}
            <ExtLink href={PAPER_DOI_URL} testid="start-doi">
              DOI 10.58257/IJPREMS50931
            </ExtLink>
            {' · '}
            <ExtLink href={PAPER_URL} testid="start-paper">
              {tr.t('start.method.pdf')}
            </ExtLink>
          </p>
          <p>
            <a href="#method" onClick={(e) => (e.preventDefault(), go('method'))}>
              {tr.t('start.method.more')}
            </a>
          </p>
        </div>
        <Formula large />
      </section>

      <section class="principles" aria-labelledby="principles-h">
        <h2 id="principles-h">{tr.t('start.principles')}</h2>
        <dl>
          {(['local', 'confidential', 'science', 'limits'] as const).map((p) => (
            <div key={p}>
              <dt>{tr.t(`start.p.${p}.t`)}</dt>
              <dd>{tr.t(`start.p.${p}.d`)}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
