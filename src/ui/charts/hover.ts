/**
 * Hover-Zustand der Diagramme (F-09): Der gewählte Index gilt nur für die Datenlage, in der er gesetzt wurde.
 * Ändern sich Jahre, Reihen oder Gruppen, verfällt er im selben Render-Durchlauf – ohne Effekt, ohne Zwischenzustand.
 * Damit kann kein Diagramm mit einem Index außerhalb seiner Achse oder für ein anderes Jahr rendern.
 */
import { useState } from 'preact/hooks';

export interface HoverState {
  readonly key: string;
  readonly index: number;
}

/** Gültiger Index oder null: gleiche Datenlage (key) und 0 ≤ index < count. */
export function resolveHover(state: HoverState | null, key: string, count: number): number | null {
  if (state === null || state.key !== key) return null;
  return Number.isInteger(state.index) && state.index >= 0 && state.index < count ? state.index : null;
}

/** Schlüssel der Datenlage eines Diagramms: Achse und Reihen in Reihenfolge. */
export const hoverKey = (axis: readonly (number | string)[], series: readonly string[]): string => `${axis.join(',')}|${series.join(',')}`;

export type HoverUpdate = number | null | ((current: number | null) => number | null);

/** Zustandsübergang: neuer Index wird auf die Achse begrenzt und an die aktuelle Datenlage gebunden. */
export function applyHover(prev: HoverState | null, next: HoverUpdate, key: string, count: number): HoverState | null {
  const v = typeof next === 'function' ? next(resolveHover(prev, key, count)) : next;
  return v === null || count === 0 || !Number.isFinite(v) ? null : { key, index: Math.max(0, Math.min(count - 1, Math.trunc(v))) };
}

export function useHoverIndex(count: number, key: string): readonly [number | null, (next: HoverUpdate) => void] {
  const [state, setState] = useState<HoverState | null>(null);
  const index = resolveHover(state, key, count);
  const set = (next: HoverUpdate): void => setState((prev) => applyHover(prev, next, key, count));
  return [index, set];
}
