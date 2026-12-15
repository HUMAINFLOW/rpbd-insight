/**
 * ΔRPBD in Prozentpunkten (Spez. §5.1 Analyse Nr. 3): Säulen je Gruppe ab einer Null-Linie, Toleranzbereich ±ε als
 * neutrale Fläche. Richtung wird nie über Rot/Grün kodiert (Spez. §5.2); Einstufung steht als Text im Tooltip.
 * Nicht berechenbare Δ: hohle Raute auf der Null-Linie mit Grund im Tooltip.
 */
import type { JSX } from 'preact';
import type { Series, SeriesDelta } from '../../app/viewmodel';
import { Legend, LineKey, slotVar, ticks, TooltipBox, useWidth } from './common';
import { hoverKey, useHoverIndex } from './hover';

export interface DeltaChartProps {
  readonly id: string;
  readonly series: readonly Series[];
  /** Zieljahre der Vorjahresvergleiche (x-Achse). */
  readonly years: readonly number[];
  readonly epsilon: number;
  readonly label: string;
  readonly toleranceLabel: string;
  readonly axis: (v: number, step: number) => string;
  readonly value: (d: SeriesDelta) => string;
  readonly status: (d: SeriesDelta) => string;
  readonly reason: (d: SeriesDelta) => string;
  readonly periodLabel: (to: number) => string;
}

function bar(x: number, w: number, y0: number, y1: number): string {
  // 4px abgerundetes Datenende, rechtwinklig an der Grundlinie
  const h = Math.abs(y1 - y0);
  const r = Math.min(4, w / 2, h);
  if (h < 0.5) return `M${x},${y0}h${w}`;
  if (y1 < y0) return `M${x},${y0}V${y1 + r}Q${x},${y1} ${x + r},${y1}H${x + w - r}Q${x + w},${y1} ${x + w},${y1 + r}V${y0}Z`;
  return `M${x},${y0}V${y1 - r}Q${x},${y1} ${x + r},${y1}H${x + w - r}Q${x + w},${y1} ${x + w},${y1 - r}V${y0}Z`;
}

export function DeltaChart(p: DeltaChartProps): JSX.Element {
  const [ref, width] = useWidth<HTMLDivElement>();
  // F-09: Index gilt nur für diese Zieljahre und Reihen
  const [hover, setHover] = useHoverIndex(p.years.length, hoverKey(p.years, p.series.map((s) => s.key)));
  const H = width < 520 ? 220 : 260;
  const M = { l: 52, r: 20, t: 16, b: 34 };
  const iw = width - M.l - M.r;
  const ih = H - M.t - M.b;
  const n = p.years.length;
  const band = n > 0 ? iw / n : iw;
  const k = Math.max(1, p.series.length);
  const bw = Math.max(4, Math.min(24, (band * 0.72 - (k - 1) * 2) / k));
  const vals = p.series.flatMap((s) => s.deltas.map((d) => d.num).filter((v): v is number => v !== null));
  const ext = Math.max(p.epsilon * 1.6, 0.01, ...vals.map(Math.abs));
  const ax = ticks(-ext, ext, width < 520 ? 4 : 6);
  const y = (v: number): number => M.t + ((ax.hi - v) / (ax.hi - ax.lo)) * ih;
  const deltaAt = (s: Series, yr: number): SeriesDelta | undefined => s.deltas.find((d) => d.toYear === yr);

  const move = (clientX: number, rect: DOMRect): void => {
    if (n === 0) return;
    setHover(Math.floor((clientX - rect.left - M.l) / band));
  };
  const key = (e: KeyboardEvent): void => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      setHover((h) => (h ?? (e.key === 'ArrowRight' ? -1 : n)) + (e.key === 'ArrowRight' ? 1 : -1));
    } else if (e.key === 'Escape') setHover(null);
  };

  return (
    <div class="chart" ref={ref}>
      <Legend items={p.series} kind="bar" />
      <div class="chart-frame">
        <svg
          width={width}
          height={H}
          role="img"
          aria-label={p.label}
          tabIndex={0}
          aria-describedby={hover !== null ? `${p.id}-tip` : undefined}
          onPointerMove={(e) => move(e.clientX, (e.currentTarget as SVGSVGElement).getBoundingClientRect())}
          onPointerLeave={() => setHover(null)}
          onKeyDown={key}
          onBlur={() => setHover(null)}
        >
          {p.epsilon > 0 && (
            <g>
              <rect x={M.l} width={iw} y={y(p.epsilon)} height={Math.max(1, y(-p.epsilon) - y(p.epsilon))} class="tolerance" />
              <text x={M.l + 6} y={y(p.epsilon) - 5} class="tick tolerance-label">
                {p.toleranceLabel}
              </text>
            </g>
          )}
          {ax.ticks.map((tv) => (
            <g key={tv}>
              {tv !== 0 && <line x1={M.l} x2={M.l + iw} y1={y(tv)} y2={y(tv)} class="grid" />}
              <text x={M.l - 8} y={y(tv) + 4} class="tick" text-anchor="end">
                {p.axis(tv, ax.step)}
              </text>
            </g>
          ))}
          {hover !== null && <rect x={M.l + hover * band} width={band} y={M.t} height={ih} class="hoverband" />}
          {p.years.map((yr, i) => {
            const x0 = M.l + i * band + (band - (k * bw + (k - 1) * 2)) / 2;
            return (
              <g key={yr}>
                {p.series.map((s, si) => {
                  const d = deltaAt(s, yr);
                  const bx = x0 + si * (bw + 2);
                  if (!d) return null;
                  if (d.num === null) {
                    const cx = bx + bw / 2;
                    const cy = y(0);
                    return <path key={s.key} d={`M${cx},${cy - 4}L${cx + 4},${cy}L${cx},${cy + 4}L${cx - 4},${cy}Z`} fill="var(--paper)" stroke={slotVar(s.slot)} stroke-width="1.5" />;
                  }
                  return <path key={s.key} d={bar(bx, bw, y(0), y(d.num))} fill={slotVar(s.slot)} opacity={hover === null || hover === i ? 1 : 0.55} />;
                })}
                <text x={M.l + i * band + band / 2} y={H - 10} class="tick" text-anchor="middle">
                  {width < 420 && n > 5 && i % 2 === 1 ? '' : p.periodLabel(yr)}
                </text>
              </g>
            );
          })}
          <line x1={M.l} x2={M.l + iw} y1={y(0)} y2={y(0)} class="axis" />
        </svg>
        {hover !== null && (
          <TooltipBox id={`${p.id}-tip`} x={M.l + hover * band + band / 2} width={width}>
            <p class="tt-head">{p.periodLabel(p.years[hover]!)}</p>
            <ul>
              {p.series.map((s) => {
                const d = deltaAt(s, p.years[hover]!);
                return (
                  <li key={s.key}>
                    <LineKey slot={s.slot} />
                    {d && d.num !== null ? (
                      <>
                        <strong>{p.value(d)}</strong>
                        <span>
                          {s.label}
                          {p.status(d) ? `, ${p.status(d)}` : ''}
                        </span>
                      </>
                    ) : (
                      <>
                        <em>{d ? p.reason(d) : '–'}</em>
                        <span>{s.label}</span>
                      </>
                    )}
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
