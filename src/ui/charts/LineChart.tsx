/**
 * RPBD-Zeitreihe (Spez. §5.1 Analyse Nr. 2): Linien je Gruppe, fehlende Jahre als Lücke (keine Interpolation),
 * nicht berechenbare Jahre als hohler Marker auf der Grundlinie, Strukturbrüche als benannte Referenzlinie.
 * Fadenkreuz mit Tooltip für alle Reihen; Tastatur: Pfeiltasten wählen das Jahr, Esc schließt.
 */
import type { JSX } from 'preact';
import type { Series, SeriesPoint } from '../../app/viewmodel';
import { Legend, LineKey, slotVar, ticks, TooltipBox, useWidth } from './common';
import { hoverKey, useHoverIndex } from './hover';

export interface LineChartProps {
  readonly id: string;
  readonly series: readonly Series[];
  readonly years: readonly number[];
  readonly label: string;
  readonly axis: (v: number, step: number) => string;
  readonly value: (p: SeriesPoint) => string;
  readonly reason: (p: SeriesPoint) => string;
  readonly breakLabel: (year: number, groups: string) => string;
  readonly missingLabel: string;
  readonly height?: number;
}

export function LineChart(p: LineChartProps): JSX.Element {
  const [ref, width] = useWidth<HTMLDivElement>();
  // F-09: Index gilt nur für diese Jahre und Reihen
  const [hover, setHover] = useHoverIndex(p.years.length, hoverKey(p.years, p.series.map((s) => s.key)));
  const H = p.height ?? (width < 520 ? 240 : 300);
  const endLabels = p.series.length > 1 && p.series.length <= 4 && width >= 560;
  const M = { l: 52, r: endLabels ? 132 : 20, t: 18, b: 34 };
  const iw = width - M.l - M.r;
  const ih = H - M.t - M.b;
  const n = p.years.length;
  const x = (i: number): number => M.l + (n <= 1 ? iw / 2 : (i / (n - 1)) * iw);
  const values = p.series.flatMap((s) => s.points.map((q) => q.num).filter((v): v is number => v !== null));
  const max = Math.max(0.05, ...values);
  const ax = ticks(0, max * 1.08, width < 520 ? 4 : 5);
  const y = (v: number): number => M.t + ih - (v / ax.hi) * ih;

  // Strukturbrüche: zwischen Jahr-1 und Jahr, je Jahr zusammengefasst
  const breaks = new Map<number, string[]>();
  for (const s of p.series) for (const b of s.breaks) if (p.years.includes(b) && p.years.includes(b - 1)) breaks.set(b, [...(breaks.get(b) ?? []), s.label]);

  const paths = p.series.map((s) => {
    const segs: string[] = [];
    let cur = '';
    s.points.forEach((q, i) => {
      if (q.num === null) {
        if (cur) segs.push(cur);
        cur = '';
        return;
      }
      cur += `${cur ? 'L' : 'M'}${x(i).toFixed(1)},${y(q.num).toFixed(1)}`;
    });
    if (cur) segs.push(cur);
    return segs;
  });

  // Endbeschriftungen nur, wenn sie sich nicht überlagern (sonst Legende + Tooltip)
  const ends = p.series
    .map((s) => {
      const last = [...s.points].reverse().find((q) => q.num !== null);
      return last && last.num !== null ? { s, yy: y(last.num), xx: x(p.years.indexOf(last.year)) } : null;
    })
    .filter((e): e is NonNullable<typeof e> => e !== null)
    .sort((a, b) => a.yy - b.yy);
  const endsOk = endLabels && ends.every((e, i) => i === 0 || e.yy - ends[i - 1]!.yy >= 15);

  const move = (clientX: number, rect: DOMRect): void => {
    if (n === 0) return;
    const rel = clientX - rect.left - M.l;
    setHover(n <= 1 ? 0 : Math.round((rel / iw) * (n - 1)));
  };
  const key = (e: KeyboardEvent): void => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      setHover((h) => (h ?? (e.key === 'ArrowRight' ? -1 : n)) + (e.key === 'ArrowRight' ? 1 : -1));
    } else if (e.key === 'Escape') setHover(null);
  };

  return (
    <div class="chart" ref={ref}>
      <Legend items={p.series} kind="line" />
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
          {ax.ticks.map((tv) => (
            <g key={tv}>
              <line x1={M.l} x2={M.l + iw} y1={y(tv)} y2={y(tv)} class={tv === 0 ? 'axis' : 'grid'} />
              <text x={M.l - 8} y={y(tv) + 4} class="tick" text-anchor="end">
                {p.axis(tv, ax.step)}
              </text>
            </g>
          ))}
          {p.years.map((yr, i) => (
            <text key={yr} x={x(i)} y={H - 10} class="tick" text-anchor="middle">
              {width < 420 && n > 6 && i % 2 === 1 ? '' : yr}
            </text>
          ))}
          {[...breaks.entries()].map(([b, groups]) => {
            const i = p.years.indexOf(b);
            const bx = (x(i - 1) + x(i)) / 2;
            return (
              <g key={b} class="ref">
                <line x1={bx} x2={bx} y1={M.t} y2={M.t + ih} />
                <title>{p.breakLabel(b, groups.join(', '))}</title>
              </g>
            );
          })}
          {hover !== null && <line class="crosshair" x1={x(hover)} x2={x(hover)} y1={M.t} y2={M.t + ih} />}
          {p.series.map((s, si) => (
            <g key={s.key}>
              {paths[si]!.map((d, k) => (
                <path key={k} d={d} fill="none" stroke={slotVar(s.slot)} stroke-width="2" stroke-linejoin="round" stroke-linecap="round" />
              ))}
              {s.points.map((q, i) =>
                q.num !== null ? (
                  <circle key={i} cx={x(i)} cy={y(q.num)} r={hover === i ? 5.5 : 4} fill={slotVar(s.slot)} stroke="var(--paper)" stroke-width="2" />
                ) : q.status === 'notComputable' ? (
                  <circle key={i} cx={x(i)} cy={y(0)} r="4" fill="var(--paper)" stroke={slotVar(s.slot)} stroke-width="1.5" />
                ) : null
              )}
            </g>
          ))}
          {endsOk &&
            ends.map((e) => (
              <text key={e.s.key} x={e.xx + 10} y={e.yy + 4} class="endlabel">
                {e.s.label}
              </text>
            ))}
        </svg>
        {hover !== null && (
          <TooltipBox id={`${p.id}-tip`} x={x(hover)} width={width}>
            <p class="tt-head">{p.years[hover]}</p>
            <ul>
              {p.series.map((s) => {
                const q = s.points[hover];
                if (!q) return null;
                return (
                  <li key={s.key}>
                    <LineKey slot={s.slot} />
                    {q.num !== null ? <strong>{p.value(q)}</strong> : <em>{q.status === 'missing' ? p.missingLabel : p.reason(q)}</em>}
                    <span>{s.label}</span>
                  </li>
                );
              })}
            </ul>
            {breaks.has(p.years[hover]!) && <p class="tt-note">{p.breakLabel(p.years[hover]!, breaks.get(p.years[hover]!)!.join(', '))}</p>}
          </TooltipBox>
        )}
      </div>
    </div>
  );
}
