/**
 * Kontextsensitive Hilfe (RPBD GUIDE, Grundarchitektur AP03): kleine Schaltfläche neben einem Begriff, die eine
 * Erläuterung direkt im Kontext aufklappt (Disclosure-Muster, kein Modal). Tastatur: Enter/Leertaste öffnet,
 * Esc schließt und gibt den Fokus an die Schaltfläche zurück. Vertiefung mit Rechenbeispiel nur auf Anforderung.
 * Dauerhaft sichtbar ist nur das Symbol – die Oberfläche bleibt ruhig.
 */
import type { JSX } from 'preact';
import { useId, useRef, useState } from 'preact/hooks';
import { useApp } from '../context';
import { exampleText } from '../guideText';
import { helpTopic, type HelpTopicId } from '../help/topics';
import { Icon } from './ui';

export function Help(p: { topic: HelpTopicId }): JSX.Element | null {
  const { tr, lang } = useApp();
  const t = helpTopic(p.topic);
  const [open, setOpen] = useState(false);
  const [deep, setDeep] = useState(false);
  const btn = useRef<HTMLButtonElement>(null);
  const id = useId();
  if (t.status === 'planned') return null;
  const title = tr.t(`help.${t.id}.title`);
  const close = (): void => {
    setOpen(false);
    setDeep(false);
    btn.current?.focus();
  };
  return (
    <span class={`help${open ? ' open' : ''}`} data-help={t.id}>
      <button
        ref={btn}
        type="button"
        class="help-btn"
        aria-expanded={open}
        aria-controls={`${id}-panel`}
        aria-label={tr.t('help.button', { topic: title })}
        onClick={() => (open ? close() : setOpen(true))}
      >
        <Icon name="help" />
      </button>
      {open && (
        <span
          class="help-panel"
          id={`${id}-panel`}
          role="group"
          aria-label={title}
          onKeyDown={(e: KeyboardEvent) => {
            if (e.key === 'Escape') {
              e.stopPropagation();
              close();
            }
          }}
        >
          <span class="help-box">
            <strong class="help-title">{title}</strong>
            <span class="help-text">{tr.t(`help.${t.id}.short`)}</span>
            {t.example && !deep && (
              <button type="button" class="btn btn-quiet btn-small help-more" onClick={() => setDeep(true)}>
                {tr.t('help.showExample')}
              </button>
            )}
            {t.example && deep && <span class="help-example">{exampleText(t.id, tr, lang)}</span>}
            <button type="button" class="btn btn-quiet btn-small help-close" onClick={close}>
              {tr.t('help.close')}
            </button>
          </span>
        </span>
      )}
    </span>
  );
}

/** Begriff mit Hilfeschaltfläche (für Überschriften und Feldbeschriftungen). */
export function Term(p: { text: string; topic: HelpTopicId }): JSX.Element {
  return (
    <span class="term">
      {p.text}
      <Help topic={p.topic} />
    </span>
  );
}
