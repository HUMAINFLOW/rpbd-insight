/** Start (Spez. §5.1): vier Einstiege, Methode in einem Satz, lokale Verarbeitung, Hinweis auf synthetische Demodaten. */
import type { JSX } from 'preact';
import { loadDemo, startAggregate, startImport, startManual } from '../../app/workspace';
import { useApp } from '../context';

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

export function Start(): JSX.Element {
  const { tr, lang, update, go, announce } = useApp();
  const entries = [
    {
      id: 'demo',
      title: tr.t('start.demo.title'),
      text: tr.t('start.demo.text'),
      action: tr.t('start.demo.action'),
      primary: true,
      run: () => {
        update((w) => loadDemo(w, lang));
        go('overview');
        announce(tr.t('status.demoLoaded'));
      }
    },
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
  return (
    <div class="page start">
      <section class="hero">
        <h1 tabIndex={-1}>{tr.t('start.claim')}</h1>
        <p class="lead">{tr.t('start.lead')}</p>
        <Formula large />
      </section>
      <section class="entries" aria-labelledby="entries-h">
        <h2 id="entries-h" class="visually-quiet">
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
        </p>
      </section>
      <section class="principles" aria-labelledby="principles-h">
        <h2 id="principles-h">{tr.t('start.principles')}</h2>
        <dl>
          <div>
            <dt>{tr.t('start.p.local.t')}</dt>
            <dd>{tr.t('start.p.local.d')}</dd>
          </div>
          <div>
            <dt>{tr.t('start.p.confidential.t')}</dt>
            <dd>{tr.t('start.p.confidential.d')}</dd>
          </div>
          <div>
            <dt>{tr.t('start.p.science.t')}</dt>
            <dd>{tr.t('start.p.science.d')}</dd>
          </div>
          <div>
            <dt>{tr.t('start.p.limits.t')}</dt>
            <dd>{tr.t('start.p.limits.d')}</dd>
          </div>
        </dl>
      </section>
    </div>
  );
}
