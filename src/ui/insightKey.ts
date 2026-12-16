/** Katalogschlüssel einer Interpretationsaussage (ohne JSX, damit Tests und Werkzeuge die Texte erzeugen können). */
import type { Statement } from '../app/insightFacts';

/** Katalogschlüssel einer Aussage (C-DIR hat eine Analyse- und eine Szenariofassung). */
export function insightKey(s: Pick<Statement, 'rule' | 'params'>): string {
  if (s.rule === 'C-DIR' || s.rule === 'C-EXCL') return `insight.${s.rule}.${'from' in s.params ? 'analysis' : 'scenario'}`;
  if (s.rule === 'L-LEVEL' && !('n' in s.params)) return 'insight.L-LEVEL.noN';
  if (s.rule === 'A-STAB' && !('rangeRel' in s.params)) return 'insight.A-STAB.abs';
  return `insight.${s.rule}`;
}

