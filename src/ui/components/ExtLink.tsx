/**
 * Externe Verweise (AP05 §2, §6): öffnen in einem neuen Tab, ohne Referrer und ohne Zugriff der Zielseite auf dieses
 * Fenster (noopener). Verweise tragen nie Projekt- oder Analysedaten: Adressen sind feste Konstanten.
 */
import type { ComponentChildren, JSX } from 'preact';
import { useApp } from '../context';
import { HUMAINFLOW_URL } from '../links';

export { EXTERNAL_URLS, HUMAINFLOW_URL, IMPRINT_URL, PAPER_DOI_URL, PAPER_URL, PRIVACY_URL } from '../links';

export function ExtLink(p: { href: string; children: ComponentChildren; class?: string; testid?: string | undefined }): JSX.Element {
  const { tr } = useApp();
  return (
    <a href={p.href} target="_blank" rel="noopener noreferrer external" referrerpolicy="no-referrer" class={`extlink${p.class ? ` ${p.class}` : ''}`} data-testid={p.testid}>
      {p.children}
      <svg class="ext-icon" viewBox="0 0 12 12" width="11" height="11" aria-hidden="true" focusable="false">
        <path d="M4.5 2.5h5v5M9.5 2.5 3 9" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
      <span class="sr-only"> {tr.t('link.newTab')}</span>
    </a>
  );
}

/** Text mit der verlinkten Marke an der Stelle von {lab} (die Marke wird nicht übersetzt). */
export function WithLab(p: { text: string; testid?: string | undefined }): JSX.Element {
  const [before, after] = p.text.split('{lab}');
  return (
    <>
      {before}
      <ExtLink href={HUMAINFLOW_URL} class="brandlink" testid={p.testid}>
        HUMAINFLOW Research Lab
      </ExtLink>
      {after ?? ''}
    </>
  );
}
