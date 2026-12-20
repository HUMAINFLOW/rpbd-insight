/** Benutzerhandbuch (AP05 §7) – vorläufiger Rahmen; Inhalt folgt in AP05 Schritt 2. */
import type { JSX } from 'preact';
import { useApp } from '../context';

export function Guide(): JSX.Element {
  const { tr } = useApp();
  return (
    <div class="page guide">
      <header class="page-head">
        <h1 tabIndex={-1}>{tr.t('nav.guide')}</h1>
      </header>
    </div>
  );
}
