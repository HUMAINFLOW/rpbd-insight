/**
 * Normiertes Band (nur Analystenansicht, Spez. §5.1 Analyse Nr. 4): je Gruppe und Jahr die Spanne von
 * Min/Median bis Max/Median, Median = 100 %. Die Höhe des Bandes entspricht der RPBD.
 * Enthält normierte Extremwerte und darf deshalb nie in geschützte Ausgaben übernommen werden (Policy P-04).
 */
import type { JSX } from 'preact';
import type { GroupView, YearCell } from '../../app/viewmodel';
import { div, rat, toNumber, type Rational } from '../../math/rational';
import { Legend, LineKey, slotVar, ticks, TooltipBox, useWidth } from './common';
import { hoverKey, useHoverIndex } from './hover';

export interface BandChartProps {
  readonly id: string;
  readonly groups: readonly (GroupView & { readonly slot: number })[];
  readonly years: readonly number[];
  readonly label: string;
  readonly axis: (v: number, step: number) => string;
  readonly fmt: (r: Rational) => string;
  readonly medianLabel: string;
  readonly missingLabel: string;
}

const ratio = (cents: bigint | null, median: Rational | null): Rational | null => (cents === null || median === null || median.n <= 0n ? null : div(rat(cents), median));

export function BandChart(p: BandChartProps): JSX.Element {
  const [ref, width] = useWidth<HTMLDivElement>();
  // F-09: Index gilt nur für diese Jahre und Gruppen
  const [hover, setHover] = useHoverIndex(p.years.length, hoverKey(p.years, p.groups.map((g) => g.key)));
  const H = width < 520 ? 240 : 280;
  const M = { l: 52, r: 20, t: 14, b: 34 };
  const iw = width - M.l - M.r;
  const ih = H - M.t - M.b;
  const n = p.years.length;
  const band = n > 0 ? iw / n : iw;
  const k = Math.max(1, p.groups.length);
  const bw = Math.max(5, Math.min(14, (band * 0.7 - (k - 1) * 4) / k));
  const cell = (g: GroupView, yr: number): YearCell | undefined => g.years.find((c) => c.year === yr && c.status === 'ok');
  const pts = p.groups.flatMap((g) => p.years.map((yr) => cell(g, yr)).filter((c): c is YearCell => !!c));
  const lows = pts.map((c) => toNumber(ratio(c.minCents, c.median)!));
  const highs = pts.map((c) => toNumber(ratio(c.maxCents, c.median)!));
  const ax = ticks(Math.min(0.8, ...lows), Math.max(1.2, ...highs), width < 520 ? 4 : 6);
  const y = (v: number): number => M.t + ((ax.hi - v) / (ax.hi - ax.lo)) * ih;

  return (
    <div class="chart" ref={ref}>
      <Legend items={p.groups} kind="bar" />
      <div class="chart-frame">
        <svg
          width={width}
          height={H}
          role="img"
          aria-label={p.label}
          tabIndex={0}
          aria-describedby={hover !== null ? `${p.id}-tip` : undefined}
          onPointerMove={(e) => {
            const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
            if (n > 0) setHover(Math.floor((e.clientX - r.left - M.l) / band));
          }}
          onPointerLeave={() => setHover(null)}
          onBlur={() => setHover(null)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
              e.preventDefault();
              setHover((h) => (h ?? (e.key === 'ArrowRight' ? -1 : n)) + (e.key === 'ArrowRight' ? 1 : -1));
            } else if (e.key === 'Escape') setHover(null);
          }}
        >
          {ax.ticks.map((tv) => (
            <g key={tv}>
              <line x1={M.l} x2={M.l + iw} y1={y(tv)} y2={y(tv)} class={Math.abs(tv - 1) < 1e-9 ? 'ref-median' : 'grid'} />
              <text x={M.l - 8} y={y(tv) + 4} class="tick" text-anchor="end">
                {p.axis(tv, ax.step)}
              </text>
            </g>
          ))}
          {hover !== null && <rect x={M.l + hover * band} width={band} y={M.t} height={ih} class="hoverband" />}
          {p.years.map((yr, i) => {
            const x0 = M.l + i * band + (band - (k * bw + (k - 1) * 4)) / 2;
            return (
              <g key={yr}>
                {p.groups.map((g, gi) => {
                  const c = cell(g, yr);
                  if (!c) return null;
                  const lo = toNumber(ratio(c.minCents, c.median)!);
                  const hi = toNumber(ratio(c.maxCents, c.median)!);
                  return <rect key={g.key} x={x0 + gi * (bw + 4)} width={bw} y={y(hi)} height={Math.max(1.5, y(lo) - y(hi))} rx={Math.min(4, bw / 2)} fill={slotVar(g.slot)} />;
                })}
                <text x={M.l + i * band + band / 2} y={H - 10} class="tick" text-anchor="middle">
                  {yr}
                </text>
              </g>
            );
          })}
          <text x={M.l + iw - 4} y={y(1) - 6} class="tick" text-anchor="end">
            {p.medianLabel}
          </text>
        </svg>
        {hover !== null && (
          <TooltipBox id={`${p.id}-tip`} x={M.l + hover * band + band / 2} width={width}>
            <p class="tt-head">{p.years[hover]}</p>
            <ul>
              {p.groups.map((g) => {
                const c = cell(g, p.years[hover]!);
                return (
                  <li key={g.key}>
                    <LineKey slot={g.slot} />
                    {c ? <strong>{`${p.fmt(ratio(c.minCents, c.median)!)} – ${p.fmt(ratio(c.maxCents, c.median)!)}`}</strong> : <em>{p.missingLabel}</em>}
                    <span>{g.label}</span>
                  </li>
                );
              })}
            </ul>
          </TooltipBox>
        )}
      </div>
    </div>
  );
}
