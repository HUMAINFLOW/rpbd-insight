/** Gemeinsame Bausteine der SVG-Diagramme (E-02: eigene Diagramme, keine Bibliothek). */
import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';

/** Validierte Gruppenpalette (6 Plätze, Prüfung siehe docs/ADR-0003): Farbe folgt der Gruppe, nie dem Rang. */
export const slotVar = (slot: number): string => `var(--s${(slot % 6) + 1})`;

/** Breite eines Containers (ResizeObserver); Diagramme rendern in echter Pixelbreite für scharfe Schrift. */
export function useWidth<T extends HTMLElement>(fallback = 720): [{ current: T | null }, number] {
  const ref = useRef<T | null>(null);
  const [w, setW] = useState(fallback);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = (): void => setW(Math.max(260, Math.floor(el.getBoundingClientRect().width)));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

/** „Schöne“ Achsenteilung (1, 2, 2,5, 5 × 10^k). */
export function niceStep(span: number, count: number): number {
  const raw = span / Math.max(1, count);
  const mag = 10 ** Math.floor(Math.log10(raw));
  const f = raw / mag;
  const nice = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
  return nice * mag;
}
export function ticks(lo: number, hi: number, count: number): { ticks: number[]; step: number; lo: number; hi: number } {
  const step = niceStep(hi - lo || Math.abs(hi) || 1, count);
  const a = Math.floor(lo / step) * step;
  const b = Math.ceil(hi / step) * step;
  const out: number[] = [];
  for (let v = a; v <= b + step / 2; v += step) out.push(Math.round(v / step) * step);
  return { ticks: out, step, lo: a, hi: b };
}

export const usePrefersReducedMotion = (): boolean => {
  const [r, setR] = useState(false);
  useEffect(() => {
    const m = window.matchMedia('(prefers-reduced-motion: reduce)');
    setR(m.matches);
    const on = (): void => setR(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  return r;
};

export function Legend(props: { items: readonly { key: string; label: string; slot: number }[]; kind: 'line' | 'bar' }): JSX.Element | null {
  if (props.items.length < 2) return null;
  return (
    <ul class="legend">
      {props.items.map((s) => (
        <li key={s.key}>
          <svg width="18" height="10" aria-hidden="true">
            {props.kind === 'line' ? <line x1="1" y1="5" x2="17" y2="5" stroke={slotVar(s.slot)} stroke-width="2.5" stroke-linecap="round" /> : <rect x="4" y="0" width="10" height="10" rx="2" fill={slotVar(s.slot)} />}
          </svg>
          {s.label}
        </li>
      ))}
    </ul>
  );
}

export function TooltipBox(props: { x: number; width: number; children: ComponentChildren; id: string }): JSX.Element {
  const tw = Math.min(280, props.width - 16);
  const left = Math.max(8, Math.min(props.x + 14, props.width - tw - 8));
  return (
    <div class="tooltip" id={props.id} role="status" style={{ left: `${left}px`, width: `${tw}px` }}>
      {props.children}
    </div>
  );
}

/** Kurze Linie als Reihen-Schlüssel im Tooltip. */
export const LineKey = (p: { slot: number }): JSX.Element => (
  <svg width="14" height="8" aria-hidden="true" class="tkey">
    <line x1="1" y1="4" x2="13" y2="4" stroke={slotVar(p.slot)} stroke-width="3" stroke-linecap="round" />
  </svg>
);
