/**
 * Kennungen für Szenarien (S…) und hypothetische Neueinstellungen (H…) – F-12, Nachtrag N6.
 * Format und Erzeugung haben EINE Quelle: Nummern 1 bis 9999 ohne führende Null. Die Erzeugung ist kollisionsfrei und
 * bleibt immer im Format (Nachfolger der höchsten Nummer, sonst die kleinste freie Nummer). Bei den Projektgrenzen
 * (20 Szenarien, 200 Neueinstellungen) ist stets eine Nummer frei.
 */
export const MAX_ID_NUMBER = 9999;

const pattern = (prefix: string): RegExp => new RegExp(`^${prefix}[1-9][0-9]{0,3}$`);
export const SCENARIO_ID_PATTERN = pattern('S');
export const HIRE_ID_PATTERN = pattern('H');

export function nextFreeId(prefix: 'S' | 'H', existing: readonly string[]): string {
  const re = pattern(prefix);
  const used = new Set(existing.filter((id) => re.test(id)).map((id) => Number(id.slice(1))));
  const max = used.size === 0 ? 0 : Math.max(...used);
  if (max < MAX_ID_NUMBER) return `${prefix}${max + 1}`;
  for (let n = 1; n <= MAX_ID_NUMBER; n++) if (!used.has(n)) return `${prefix}${n}`;
  throw new RangeError(`no free ${prefix} id`);
}
