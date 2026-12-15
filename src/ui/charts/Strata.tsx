/**
 * „Bohrkern“ einer Vergleichsgruppe (Übersicht): jedes Jahr eine Schicht, deren Breite der RPBD entspricht
 * (gemeinsamer Maßstab für alle Gruppen). Das jüngste berechenbare Jahr ist voll gefärbt, frühere Jahre gedämpft.
 * Fehlende Jahre bleiben leer, nicht berechenbare Jahre sind schraffiert, Strukturbrüche als Bruchkante markiert.
 * Zeigt keine Gehälter, nur die relative Spreizung (Spez. §5.1 Übersicht).
 */
import type { JSX } from 'preact';
import type { GroupView } from '../../app/viewmodel';
import { toNumber } from '../../math/rational';
import { slotVar } from './common';

export interface StrataProps {
  readonly group: GroupView;
  readonly slot: number;
  readonly max: number;
  readonly fmt: (g: GroupView['years'][number]) => string;
  readonly cellLabel: (c: GroupView['years'][number]) => string;
  readonly missingLabel: string;
  readonly notComputableLabel: string;
  readonly breakLabel: string;
}

export function Strata(p: StrataProps): JSX.Element {
  const latest = p.group.latest?.year;
  return (
    <ol class="strata" style={{ '--slot': slotVar(p.slot) } as Record<string, string>}>
      {p.group.years.map((c, i) => {
        const brk = p.group.breaks.includes(c.year) && i > 0;
        const share = c.rpbd !== null && p.max > 0 ? Math.max(0.02, toNumber(c.rpbd) / p.max) : 0;
        return (
          <li key={c.year} class={brk ? 'has-break' : ''} aria-label={p.cellLabel(c)}>
            {brk && (
              <span class="break" title={p.breakLabel}>
                <svg viewBox="0 0 120 8" preserveAspectRatio="none" aria-hidden="true">
                  <path d="M0,4 L10,1 L20,7 L30,1 L40,7 L50,1 L60,7 L70,1 L80,7 L90,1 L100,7 L110,1 L120,4" />
                </svg>
                <span class="break-text">{p.breakLabel}</span>
              </span>
            )}
            <span class="yr" aria-hidden="true">
              {c.year}
            </span>
            <span class="track" aria-hidden="true">
              {c.status === 'ok' && <span class={`layer${c.year === latest ? ' current' : ''}`} style={{ width: `${(share * 100).toFixed(2)}%`, animationDelay: `${i * 45}ms` }} />}
              {c.status === 'notComputable' && <span class="layer hatched">{p.notComputableLabel}</span>}
              {c.status === 'missing' && <span class="void">{p.missingLabel}</span>}
            </span>
            <span class="val" aria-hidden="true">
              {c.status === 'ok' ? p.fmt(c) : ''}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
