/** Drittanbieter-Lizenzen (AP05 §6, §9): ausgelieferte Komponenten mit vollständigen Lizenztexten, offline verfügbar. */
import type { JSX } from 'preact';
import { TableScroll } from '../components/ui';
import { useApp } from '../context';
import { SHIPPED } from '../licenseTexts';

export function Licenses(): JSX.Element {
  const { tr } = useApp();
  return (
    <div class="page licenses">
      <header class="page-head">
        <h1 tabIndex={-1}>{tr.t('licenses.title')}</h1>
        <p class="lead">{tr.t('licenses.lead')}</p>
      </header>
      <section class="panel" aria-labelledby="lic-shipped">
        <h2 id="lic-shipped">{tr.t('licenses.shipped')}</h2>
        <TableScroll label={tr.t('licenses.shipped')}>
        <table class="data">
          <thead>
            <tr>
              <th scope="col">{tr.t('licenses.col.component')}</th>
              <th scope="col">{tr.t('licenses.col.version')}</th>
              <th scope="col">{tr.t('licenses.col.license')}</th>
              <th scope="col">{tr.t('licenses.col.use')}</th>
            </tr>
          </thead>
          <tbody>
            {SHIPPED.map((c) => (
              <tr key={c.file}>
                <th scope="row">{c.name}</th>
                <td>{c.version}</td>
                <td>{c.license}</td>
                <td>{tr.t(`licenses.use.${c.use}`)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        </TableScroll>
        <p class="hint">{tr.t('licenses.fonts')}</p>
        <p class="hint">{tr.t('licenses.dev')}</p>
        <p class="hint" data-testid="licenses-own">{tr.t('licenses.own')}</p>
      </section>
      {SHIPPED.map((c) => (
        <details class="panel license-text" key={c.file}>
          <summary>{tr.t('licenses.textOf', { name: c.name.split(' (')[0]! })}</summary>
          <pre lang="en">{c.text}</pre>
        </details>
      ))}
    </div>
  );
}
