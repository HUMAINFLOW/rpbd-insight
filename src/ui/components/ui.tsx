/** Gemeinsame Bedienelemente der Analystenansicht. Texte ausschließlich über den Übersetzer. */
import type { ComponentChildren, JSX } from 'preact';
import { useRef } from 'preact/hooks';
import type { ImportIssue } from '../../domain/codes';
import type { Classification } from '../../domain/types';
import { slotVar } from '../charts/common';
import { useApp } from '../context';

/** Horizontal scrollbarer Tabellenbereich: per Tastatur erreichbar und benannt (WCAG 2.1.1). */
export function TableScroll(p: { label: string; children: ComponentChildren }): JSX.Element {
  return (
    <div class="table-wrap" tabIndex={0} role="region" aria-label={p.label}>
      {p.children}
    </div>
  );
}

export type IconName = 'info' | 'warning' | 'error' | 'check' | 'diverge' | 'converge' | 'stable' | 'lock' | 'break' | 'gap' | 'file' | 'trash' | 'undo' | 'help' | 'insight';

const PATHS: Record<IconName, string> = {
  info: 'M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13Zm0 3.2v.1M8 7v4.4',
  warning: 'M8 1.8 14.6 13.6H1.4L8 1.8Zm0 4.2v3.6m0 1.9v.1',
  error: 'M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM5.6 5.6l4.8 4.8m0-4.8-4.8 4.8',
  check: 'M3 8.5 6.4 12 13 4.5',
  diverge: 'M6 8H1.5m0 0 2.6-2.6M1.5 8l2.6 2.6M10 8h4.5m0 0-2.6-2.6M14.5 8l-2.6 2.6',
  converge: 'M1 8h5m0 0L3.4 5.4M6 8l-2.6 2.6M15 8h-5m0 0 2.6-2.6M10 8l2.6 2.6',
  stable: 'M3 6h10M3 10h10',
  lock: 'M4.5 7V5a3.5 3.5 0 0 1 7 0v2M3.5 7h9v6.5h-9z',
  break: 'M1 8 3.5 5 6 11 8.5 5 11 11 13.5 5 15 8',
  gap: 'M2 8h2.5m3 0h1m3 0H14',
  file: 'M4 1.5h5.5L13 5v9.5H4zM9.5 1.5V5H13',
  trash: 'M2.5 4h11M6 4V2.5h4V4m-6 0 .7 10h6.6L12 4',
  undo: 'M5.5 3.5 2.5 6.5l3 3M2.5 6.5H10a3.5 3.5 0 0 1 0 7H7',
  help: 'M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM6.1 6.2a1.95 1.95 0 1 1 2.7 1.8c-.5.2-.8.6-.8 1.1v.5M8 11.3v.1',
  insight: 'M6.8 2a4.8 4.8 0 1 0 0 9.6 4.8 4.8 0 0 0 0-9.6Zm3.5 8.3 3.7 3.7M4.3 8.3l1.7-1.9 1.4 1.1 1.9-2.4'
};

export function Icon(p: { name: IconName; title?: string }): JSX.Element {
  return (
    <svg class={`icon icon-${p.name}`} width="16" height="16" viewBox="0 0 16 16" aria-hidden={p.title ? undefined : 'true'} role={p.title ? 'img' : undefined}>
      {p.title && <title>{p.title}</title>}
      <path d={PATHS[p.name]} fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
  );
}

export function Notice(p: { kind: 'info' | 'warning' | 'error' | 'success'; children: ComponentChildren; title?: string }): JSX.Element {
  const icon: IconName = p.kind === 'success' ? 'check' : p.kind;
  return (
    <div class={`notice notice-${p.kind}`} role={p.kind === 'error' ? 'alert' : undefined}>
      <Icon name={icon} />
      <div>
        {p.title && <p class="notice-title">{p.title}</p>}
        {p.children}
      </div>
    </div>
  );
}

export function Swatch(p: { slot: number | null }): JSX.Element | null {
  if (p.slot === null) return null;
  return <span class="swatch" style={{ background: slotVar(p.slot) }} aria-hidden="true" />;
}

/** Einstufung mit neutraler Glyphe und Text – nie über Farbe allein, nie Rot/Grün (Spez. §5.2). */
export function Classified(p: { c: Classification | null }): JSX.Element | null {
  const { tr } = useApp();
  if (p.c === null) return null;
  const icon: IconName = p.c === 'DIVERGENCE' ? 'diverge' : p.c === 'CONVERGENCE' ? 'converge' : 'stable';
  return (
    <span class={`cls cls-${p.c.toLowerCase()}`}>
      <Icon name={icon} />
      {tr.t(`class.${p.c}`)}
    </span>
  );
}

export interface SegOption<T extends string> {
  readonly value: T;
  readonly label: string;
  readonly disabled?: boolean;
}

/** Segmentschalter als echte Radiogruppe (Tastatur: Pfeiltasten nativ). */
export function Segmented<T extends string>(p: { name: string; legend: string; value: T; options: readonly SegOption<T>[]; onChange(v: T): void; hint?: string; legendExtra?: JSX.Element }): JSX.Element {
  return (
    <fieldset class="seg">
      <legend>
        {p.legend}
        {p.legendExtra}
      </legend>
      <div class="seg-row">
        {p.options.map((o) => (
          <label key={o.value} class={`${o.value === p.value ? 'on' : ''}${o.disabled ? ' disabled' : ''}`}>
            <input type="radio" name={p.name} value={o.value} checked={o.value === p.value} disabled={o.disabled} onChange={() => p.onChange(o.value)} />
            <span>{o.label}</span>
          </label>
        ))}
      </div>
      {p.hint && <p class="hint">{p.hint}</p>}
    </fieldset>
  );
}

/** Tabs nach WAI-ARIA (Pfeiltasten wechseln, Home/End). */
export function Tabs<T extends string>(p: { label: string; tabs: readonly { id: T; label: string }[]; active: T; onSelect(id: T): void; idPrefix: string }): JSX.Element {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const onKey = (e: KeyboardEvent, i: number): void => {
    const n = p.tabs.length;
    const next = e.key === 'ArrowRight' ? (i + 1) % n : e.key === 'ArrowLeft' ? (i - 1 + n) % n : e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : -1;
    if (next < 0) return;
    e.preventDefault();
    p.onSelect(p.tabs[next]!.id);
    refs.current[next]?.focus();
  };
  return (
    <div class="tabs" role="tablist" aria-label={p.label}>
      {p.tabs.map((t, i) => (
        <button
          key={t.id}
          ref={(el) => {
            refs.current[i] = el;
          }}
          role="tab"
          id={`${p.idPrefix}-tab-${t.id}`}
          aria-selected={t.id === p.active}
          aria-controls={`${p.idPrefix}-panel`}
          tabIndex={t.id === p.active ? 0 : -1}
          onClick={() => p.onSelect(t.id)}
          onKeyDown={(e) => onKey(e, i)}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

/** Befundliste aus Import, Projektdatei oder Validierung: Schweregrad als Symbol + Text, Ort, Meldung. Keine Beträge. */
export function IssueTable(p: { issues: readonly (ImportIssue & { index?: number })[]; limit?: number; locate?: (i: ImportIssue & { index?: number }) => string }): JSX.Element {
  const { tr } = useApp();
  const shown = p.issues.slice(0, p.limit ?? 200);
  return (
    <TableScroll label={tr.t('issues.tableLabel')}>
      <table class="data issues">
        <thead>
          <tr>
            <th scope="col">{tr.t('issues.severity')}</th>
            <th scope="col">{tr.t('issues.location')}</th>
            <th scope="col">{tr.t('issues.message')}</th>
          </tr>
        </thead>
        <tbody>
          {shown.map((i, k) => (
            <tr key={k} class={`sev-${i.severity}`}>
              <td>
                <span class="sev">
                  <Icon name={i.severity === 'error' ? 'error' : i.severity === 'warning' ? 'warning' : 'info'} />
                  {tr.t(`severity.${i.severity}`)}
                </span>
              </td>
              <td class="loc">{p.locate ? p.locate(i) : location(tr.t, i)}</td>
              <td>
                {tr.code(i.code)}
                {i.code === 'ISSUES_TRUNCATED' && i.params ? ` ${tr.t('issues.truncated', i.params as Record<string, number>)}` : ''}
                {i.params?.validIn !== undefined ? ` ${tr.t('issues.validIn', { locale: tr.t(`locale.${String(i.params.validIn)}`) })}` : ''}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {p.issues.length > shown.length && <p class="hint">{tr.t('issues.more', { n: p.issues.length - shown.length })}</p>}
    </TableScroll>
  );
}

function location(t: (k: string, p?: Record<string, string | number>) => string, i: ImportIssue): string {
  const parts: string[] = [];
  if (i.sheet) parts.push(t('issues.sheet', { sheet: i.sheet }));
  if (i.row !== undefined) parts.push(t('issues.row', { row: i.row }));
  if (i.column) parts.push(t('issues.column', { column: i.column }));
  return parts.length ? parts.join(', ') : '–';
}
