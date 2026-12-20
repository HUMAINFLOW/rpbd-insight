/** Dauerhafter Footer auf allen Seiten (AP05 §6): Marke, Rechtsinformationen, Dokumentation, Lizenzen, Versionen. */
import type { JSX } from 'preact';
import { METHOD_VERSIONS } from '../../domain/types';
import { PRIVACY_POLICY_ID } from '../../privacy/types';
import { useApp } from '../context';
import { APP_VERSION } from '../version';
import { ExtLink, IMPRINT_URL, PRIVACY_URL, WithLab } from './ExtLink';

export function Footer(): JSX.Element {
  const { tr, go } = useApp();
  const internal = (route: 'guide' | 'method' | 'licenses', label: string): JSX.Element => (
    <a href={`#${route}`} onClick={(e) => (e.preventDefault(), go(route))} data-testid={`footer-${route}`}>
      {label}
    </a>
  );
  return (
    <footer class="colophon" data-testid="footer">
      <div class="colophon-inner">
        <div class="colophon-about">
          <p>
            <strong>RPBD INSIGHT</strong> {tr.t('app.version', { version: APP_VERSION })}
          </p>
          <p>
            <WithLab text={tr.t('footer.byline')} testid="footer-lab" />
          </p>
          <p class="colophon-meta">
            {tr.t('app.methodVersion', { version: METHOD_VERSIONS.core })} · {PRIVACY_POLICY_ID}
          </p>
          <p class="colophon-meta">{tr.t('app.localOnly')}</p>
        </div>
        <nav class="colophon-links" aria-label={tr.t('footer.nav')}>
          <ul>
            <li>
              <ExtLink href={IMPRINT_URL} testid="footer-imprint">
                {tr.t('footer.legal')}
              </ExtLink>
            </li>
            <li>
              <ExtLink href={PRIVACY_URL} testid="footer-privacy">
                {tr.t('footer.privacy')}
              </ExtLink>
            </li>
            <li>{internal('guide', tr.t('footer.guide'))}</li>
            <li>{internal('method', tr.t('footer.method'))}</li>
            <li>{internal('licenses', tr.t('footer.licenses'))}</li>
          </ul>
        </nav>
      </div>
    </footer>
  );
}
