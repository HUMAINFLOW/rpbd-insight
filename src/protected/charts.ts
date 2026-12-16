/**
 * Diagramme geschützter Ausgaben als SVG-Baum (Oberfläche, HTML-Bericht und PNG aus derselben Quelle).
 * Nur veröffentlichte Werte: Niveaus als Linie mit Lücken, Veränderungen als Balken. Nicht freigegebene Werte werden
 * nie als 0 gezeichnet – Lücke bzw. Beschriftung „nicht freigegeben“. Farben folgen der Gruppe (validierte Palette),
 * nie Rot/Grün für Konvergenz/Divergenz; Text in Tintenfarbe.
 */
import type { Localizer } from '../export/doc';
import type { SvgNode } from '../export/svg';
import type { PrivacySafeResult } from '../privacy/types';
import { deltaOf, levelOf } from './insight';

export const PALETTE = ['#00849e', '#d0640a', '#4a5bdb', '#b8407e', '#4f8a0b', '#8a56c9'] as const;
const INK = '#15242c';
const INK2 = '#4b5d67';
const AXIS = '#aebbc2';
const RULE = '#e6ecef';
const BAND = '#eef3f5';
const FONT = "'Source Sans 3','Segoe UI',system-ui,-apple-system,sans-serif";

const el = (tag: SvgNode['tag'], attrs: SvgNode['attrs'], children?: SvgNode[], text?: string): SvgNode => (text !== undefined ? { tag, attrs, children: children ?? [], text } : { tag, attrs, children: children ?? [] });
const txt = (x: number, y: number, s: string, extra: Record<string, string | number> = {}): SvgNode => el('text', { x, y, fill: INK2, 'font-size': 12, 'font-family': FONT, ...extra }, [], s);

function niceTicks(lo: number, hi: number, count: number): number[] {
  const span = Math.max(1, hi - lo);
  const raw = span / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const f = raw / mag;
  const step = Math.max(1, (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * mag);
  const a = Math.floor(lo / step) * step;
  const b = Math.ceil(hi / step) * step;
  const out: number[] = [];
  for (let v = a; v <= b + step / 2; v += step) out.push(Math.round(v));
  return [...new Set(out)];
}

export interface ChartGroup {
  readonly code: string;
  readonly label: string;
  readonly slot: number;
}

/** Linie der veröffentlichten RPBD-Niveaus je Jahr; Lücken bei nicht freigegebenen Jahren. */
export function levelChart(r: PrivacySafeResult, groups: readonly ChartGroup[], from: number, to: number, loc: Localizer): SvgNode {
  const W = 720;
  const H = 320;
  const m = { l: 56, r: 20, t: 48, b: 36 };
  const years: number[] = [];
  for (let y = from; y <= to; y++) years.push(y);
  const series = groups.map((g) => {
    const sg = r.groups.find((x) => x.code === g.code)!;
    return { g, pts: years.map((y) => ({ y, v: levelOf(sg, y) })) };
  });
  const vals = series.flatMap((s) => s.pts.flatMap((p) => (p.v.s === 'released' ? [p.v.v] : [])));
  const lo = vals.length ? Math.min(...vals) : 0;
  const hi = vals.length ? Math.max(...vals) : 100;
  const ticks = niceTicks(Math.max(0, lo - 5), hi + 5, 5);
  const y0 = ticks[0]!;
  const y1 = ticks[ticks.length - 1]!;
  const X = (y: number): number => m.l + (years.length === 1 ? (W - m.l - m.r) / 2 : ((y - from) / (to - from)) * (W - m.l - m.r));
  const Y = (v: number): number => m.t + (1 - (v - y0) / Math.max(1, y1 - y0)) * (H - m.t - m.b);
  const nodes: SvgNode[] = [el('rect', { x: 0, y: 0, width: W, height: H, fill: '#ffffff' })];
  for (const t of ticks) {
    nodes.push(el('line', { x1: m.l, x2: W - m.r, y1: Y(t), y2: Y(t), stroke: RULE, 'stroke-width': 1 }));
    nodes.push(txt(m.l - 8, Y(t) + 4, loc.arg({ t: 'pct', v: t }), { 'text-anchor': 'end' }));
  }
  nodes.push(el('line', { x1: m.l, x2: W - m.r, y1: H - m.b, y2: H - m.b, stroke: AXIS, 'stroke-width': 1 }));
  for (const y of years) nodes.push(txt(X(y), H - m.b + 18, String(y), { 'text-anchor': 'middle' }));
  // Legende
  let lx = m.l;
  for (const s of series) {
    const c = PALETTE[s.g.slot % PALETTE.length]!;
    nodes.push(el('line', { x1: lx, x2: lx + 18, y1: 18, y2: 18, stroke: c, 'stroke-width': 3, 'stroke-linecap': 'round' }));
    nodes.push(txt(lx + 24, 22, s.g.label, { fill: INK, 'font-size': 13 }));
    lx += 34 + Math.min(220, s.g.label.length * 7.2);
  }
  for (const s of series) {
    const c = PALETTE[s.g.slot % PALETTE.length]!;
    let d = '';
    let prev: { y: number; v: number } | null = null;
    for (const p of s.pts) {
      if (p.v.s !== 'released') {
        prev = null;
        continue;
      }
      d += `${prev && prev.y === p.y - 1 ? 'L' : 'M'}${X(p.y).toFixed(1)} ${Y(p.v.v).toFixed(1)} `;
      prev = { y: p.y, v: p.v.v };
    }
    if (d) nodes.push(el('path', { d: d.trim(), fill: 'none', stroke: c, 'stroke-width': 2.5, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
    for (const p of s.pts) if (p.v.s === 'released') nodes.push(el('circle', { cx: X(p.y), cy: Y(p.v.v), r: 3.5, fill: '#ffffff', stroke: c, 'stroke-width': 2 }));
  }
  return el('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H }, nodes);
}

/** Balken der veröffentlichten Veränderung from → to je Gruppe mit Toleranzband ±ε; nicht freigegeben = Beschriftung. */
export function deltaChart(r: PrivacySafeResult, groups: readonly ChartGroup[], from: number, to: number, loc: Localizer): SvgNode {
  const W = 720;
  const rowH = 34;
  const m = { l: 160, r: 90, t: 28, b: 30 };
  const H = m.t + m.b + Math.max(1, groups.length) * rowH;
  const rows = groups.map((g) => ({ g, d: deltaOf(r.groups.find((x) => x.code === g.code)!, from, to) }));
  const vals = rows.flatMap((x) => (x.d && x.d.value.s === 'released' ? [Math.abs(x.d.value.v)] : []));
  const span = niceTicks(0, Math.max(r.epsilonPp + 1, ...vals, 2), 3);
  const maxAbs = span[span.length - 1]!;
  const X = (v: number): number => m.l + ((v + maxAbs) / (2 * maxAbs)) * (W - m.l - m.r);
  const nodes: SvgNode[] = [el('rect', { x: 0, y: 0, width: W, height: H, fill: '#ffffff' })];
  if (r.epsilonPp > 0) nodes.push(el('rect', { x: X(-r.epsilonPp), y: m.t - 6, width: X(r.epsilonPp) - X(-r.epsilonPp), height: H - m.t - m.b + 12, fill: BAND }));
  const axis = [-maxAbs, ...(maxAbs % 2 === 0 ? [-maxAbs / 2] : []), 0, ...(maxAbs % 2 === 0 ? [maxAbs / 2] : []), maxAbs];
  for (const t of axis) {
    nodes.push(el('line', { x1: X(t), x2: X(t), y1: m.t - 6, y2: H - m.b + 6, stroke: t === 0 ? AXIS : RULE, 'stroke-width': 1 }));
    nodes.push(txt(X(t), H - m.b + 22, loc.arg({ t: 'num', v: t, digits: 0, unit: 'pp', signed: true }), { 'text-anchor': 'middle' }));
  }
  rows.forEach((x, i) => {
    const cy = m.t + i * rowH + rowH / 2;
    const c = PALETTE[x.g.slot % PALETTE.length]!;
    nodes.push(txt(m.l - 10, cy + 4, x.g.label, { 'text-anchor': 'end', fill: INK, 'font-size': 13 }));
    if (!x.d || x.d.value.s !== 'released') {
      nodes.push(txt(X(0) + 8, cy + 4, loc.arg({ t: 'withheld' }), { 'font-style': 'italic' }));
      return;
    }
    const v = x.d.value.v;
    if (v === 0) {
      nodes.push(el('circle', { cx: X(0), cy, r: 4, fill: '#ffffff', stroke: c, 'stroke-width': 2 }));
      nodes.push(txt(X(0) + 10, cy + 4, loc.arg({ t: 'dpp', v: 0 })));
      return;
    }
    const xa = Math.min(X(0), X(v));
    const w = Math.abs(X(v) - X(0));
    nodes.push(el('rect', { x: xa, y: cy - 9, width: Math.max(2, w), height: 18, rx: 3, fill: c }));
    nodes.push(txt(v > 0 ? X(v) + 6 : X(v) - 6, cy + 4, loc.arg({ t: 'dpp', v }), { 'text-anchor': v > 0 ? 'start' : 'end', fill: INK }));
  });
  return el('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H }, nodes);
}
