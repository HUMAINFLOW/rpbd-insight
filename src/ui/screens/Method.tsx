/** Methode (Spez. §5.1): Originalformel, Erweiterungen, Beispiel, Grenzen, Versionen, Quelle. Kein Siegel, kein Compliance-Claim. */
import type { JSX } from 'preact';
import { INSIGHT_RULES_VERSION } from '../../app/insightFacts';
import { METHOD_VERSIONS, PROJECT_SCHEMA } from '../../domain/types';
import { GLOSSARY, GLOSSARY_VERSION } from '../../i18n/glossary';
import { LANGUAGES } from '../../i18n/languages';
import { rat } from '../../math/rational';
import { PRIVACY_FILTER_VERSION, PRIVACY_POLICY_ID } from '../../privacy/types';
import { PROTECTED_INSIGHT_VERSION } from '../../protected/insight';
import { PROMPT_VERSION } from '../../protected/prompt';
import { exampleText } from '../guideText';
import { ExtLink, PAPER_DOI_URL, PAPER_URL, WithLab } from '../components/ExtLink';
import { TableScroll } from '../components/ui';
import { useApp } from '../context';
import { HELP_SECTIONS, HELP_TOPICS } from '../help/topics';
import { fmtDecimal, fmtEuro, fmtPercent } from '../format';
import { APP_VERSION, IS_RELEASE_CANDIDATE } from '../version';
import { Formula } from './Start';

export function Method(): JSX.Element {
  const { tr, lang } = useApp();
  const example = rat(1n, 3n);
  const sections: { id: string; title: string; body: readonly string[] }[] = [
    { id: 'delta', title: tr.t('method.delta.t'), body: [tr.t('method.delta.1'), tr.t('method.delta.2')] },
    { id: 'class', title: tr.t('method.class.t'), body: [tr.t('method.class.1'), tr.t('method.class.2')] },
    { id: 'basis', title: tr.t('method.basis.t'), body: [tr.t('method.basis.1'), tr.t('method.basis.2')] },
    { id: 'cohort', title: tr.t('method.cohort.t'), body: [tr.t('method.cohort.1'), tr.t('method.cohort.2')] },
    { id: 'quantile', title: tr.t('method.quantile.t'), body: [tr.t('method.quantile.1'), tr.t('method.quantile.2')] },
    { id: 'aggregate', title: tr.t('method.aggregate.t'), body: [tr.t('method.aggregate.1')] },
    { id: 'limits', title: tr.t('method.limits.t'), body: [tr.t('method.limits.1'), tr.t('method.limits.2'), tr.t('method.limits.3'), tr.t('method.limits.4')] },
    { id: 'privacy', title: tr.t('method.privacy.t'), body: [tr.t('method.privacy.1'), tr.t('method.privacy.2')] }
  ];
  return (
    <div class="page method">
      <div class="page-head">
        <h1 tabIndex={-1}>{tr.t('method.title')}</h1>
        <p class="lead">{tr.t('method.lead')}</p>
      </div>
      <div class="method-grid">
        <nav class="toc" aria-label={tr.t('method.toc')}>
          <ul>
            <li>
              <a href="#m-formula">{tr.t('method.formula.t')}</a>
            </li>
            {sections.map((s) => (
              <li key={s.id}>
                <a href={`#m-${s.id}`}>{s.title}</a>
              </li>
            ))}
            <li>
              <a href="#m-guide">{tr.t('method.guide.t')}</a>
            </li>
            <li>
              <a href="#m-glossary">{tr.t('method.glossary.t')}</a>
            </li>
            <li>
              <a href="#m-versions">{tr.t('method.versions.t')}</a>
            </li>
            <li>
              <a href="#m-source">{tr.t('method.source.t')}</a>
            </li>
          </ul>
        </nav>
        <div class="prose">
          <section id="m-formula" aria-labelledby="m-formula-h">
            <h2 id="m-formula-h">{tr.t('method.formula.t')}</h2>
            <Formula />
            <p>{tr.t('method.formula.1')}</p>
            <div class="example">
              <p class="example-title">{tr.t('method.example.t')}</p>
              <p>
                {tr.t('method.example.1', {
                  a: fmtEuro(5_000_000n, lang, 0),
                  b: fmtEuro(7_000_000n, lang, 0),
                  median: fmtEuro(6_000_000n, lang, 0),
                  range: fmtEuro(2_000_000n, lang, 0),
                  dec: fmtDecimal(example, lang),
                  pct: fmtPercent(example, lang)
                })}
              </p>
            </div>
          </section>
          {sections.map((s) => (
            <section key={s.id} id={`m-${s.id}`} aria-labelledby={`m-${s.id}-h`}>
              <h2 id={`m-${s.id}-h`}>{s.title}</h2>
              {s.body.map((b, i) => (
                <p key={i}>{b}</p>
              ))}
            </section>
          ))}
          <section id="m-guide" aria-labelledby="m-guide-h" data-testid="guide-index">
            <h2 id="m-guide-h">{tr.t('method.guide.t')}</h2>
            <p>{tr.t('method.guide.1')}</p>
            {HELP_SECTIONS.map((sec) => (
              <div key={sec} class="guide-section">
                <h3>{tr.t(`method.guide.section.${sec}`)}</h3>
                {HELP_TOPICS.filter((t) => t.section === sec).map((t) => (
                  <details key={t.id} class="guide-topic" data-topic={t.id}>
                    <summary>{tr.t(`help.${t.id}.title`)}</summary>
                    <p>{tr.t(`help.${t.id}.short`)}</p>
                    {t.example && (
                      <div class="example">
                        <p class="example-title">{tr.t('method.example.t')}</p>
                        <p class="guide-example">{exampleText(t.id, tr, lang)}</p>
                      </div>
                    )}
                  </details>
                ))}
              </div>
            ))}
          </section>
          <section id="m-glossary" aria-labelledby="m-glossary-h" data-testid="glossary">
            <h2 id="m-glossary-h">{tr.t('method.glossary.t')}</h2>
            <p>{tr.t('method.glossary.1', { version: GLOSSARY_VERSION })}</p>
            <TableScroll label={tr.t('method.glossary.t')}>
              <table class="data compact glossary">
                <thead>
                  <tr>
                    {[lang, ...LANGUAGES.map((l) => l.code).filter((c) => c !== lang)].map((c) => (
                      <th key={c} scope="col" lang={c}>
                        {LANGUAGES.find((l) => l.code === c)!.native}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {GLOSSARY.map((g) => (
                    <tr key={g.id} data-term={g.id}>
                      {[lang, ...LANGUAGES.map((l) => l.code).filter((c) => c !== lang)].map((c, i) =>
                        i === 0 ? (
                          <th key={c} scope="row" lang={c}>
                            {g.terms[c]}
                          </th>
                        ) : (
                          <td key={c} lang={c}>
                            {g.terms[c]}
                          </td>
                        )
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </TableScroll>
          </section>
          <section id="m-versions" aria-labelledby="m-versions-h">
            <h2 id="m-versions-h">{tr.t('method.versions.t')}</h2>
            <table class="data compact versions">
              <tbody>
                <tr>
                  <th scope="row">{tr.t('method.versions.app')}</th>
                  <td>
                    {APP_VERSION}
                    {IS_RELEASE_CANDIDATE ? ` (${tr.t('method.versions.preview')})` : ''}
                  </td>
                </tr>
                <tr>
                  <th scope="row">{tr.t('method.versions.core')}</th>
                  <td>{METHOD_VERSIONS.core}</td>
                </tr>
                <tr>
                  <th scope="row">{tr.t('method.versions.cohort')}</th>
                  <td>{METHOD_VERSIONS.cohort}</td>
                </tr>
                <tr>
                  <th scope="row">{tr.t('method.versions.quantile')}</th>
                  <td>{METHOD_VERSIONS.quantile}</td>
                </tr>
                <tr>
                  <th scope="row">{tr.t('method.versions.aggregate')}</th>
                  <td>{METHOD_VERSIONS.aggregate}</td>
                </tr>
                <tr>
                  <th scope="row">{tr.t('method.versions.schema')}</th>
                  <td>{PROJECT_SCHEMA}</td>
                </tr>
                <tr>
                  <th scope="row">{tr.t('method.versions.privacy')}</th>
                  <td>{PRIVACY_POLICY_ID}</td>
                </tr>
                <tr>
                  <th scope="row">{tr.t('method.versions.filter')}</th>
                  <td>{PRIVACY_FILTER_VERSION}</td>
                </tr>
                <tr>
                  <th scope="row">{tr.t('method.versions.insight')}</th>
                  <td>{INSIGHT_RULES_VERSION}</td>
                </tr>
                <tr>
                  <th scope="row">{tr.t('method.versions.protectedInsight')}</th>
                  <td>{PROTECTED_INSIGHT_VERSION}</td>
                </tr>
                <tr>
                  <th scope="row">{tr.t('method.versions.prompt')}</th>
                  <td>{PROMPT_VERSION}</td>
                </tr>
                <tr>
                  <th scope="row">{tr.t('method.versions.glossary')}</th>
                  <td>{GLOSSARY_VERSION}</td>
                </tr>
              </tbody>
            </table>
          </section>
          <section id="m-source" aria-labelledby="m-source-h">
            <h2 id="m-source-h">{tr.t('method.source.t')}</h2>
            <p class="citation">{tr.t('method.source.1')}</p>
            <p class="paper">
              <ExtLink href={PAPER_DOI_URL} testid="method-doi">
                DOI 10.58257/IJPREMS50931
              </ExtLink>
              {' · '}
              <ExtLink href={PAPER_URL} testid="method-paper">
                {tr.t('start.method.pdf')}
              </ExtLink>
            </p>
            <p>{tr.t('method.source.2')}</p>
            <p data-testid="method-lab">
              <WithLab text={tr.t('method.lab')} />
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
