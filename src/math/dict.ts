/**
 * Wörterbücher mit frei gewählten Schlüsseln (Gruppenschlüssel aus Nutzerdaten, F-18): Objekte ohne Prototyp und
 * Zugriffe nur auf eigene Eigenschaften. Schlüssel wie „constructor“, „toString“ oder „__proto__“ sind gewöhnliche Daten.
 */
export type Dict<T> = Readonly<Record<string, T>>;

/** Neues Objekt ohne Prototyp, optional aus Einträgen. */
export function dict<T>(entries: Iterable<readonly [string, T]> = []): Record<string, T> {
  const o = Object.create(null) as Record<string, T>;
  for (const [k, v] of entries) Object.defineProperty(o, k, { value: v, enumerable: true, writable: true, configurable: true });
  return o;
}

/** Wert einer eigenen Eigenschaft oder undefined (nie aus der Prototypkette). */
export const own = <T>(o: Dict<T>, key: string): T | undefined => (Object.prototype.hasOwnProperty.call(o, key) ? o[key] : undefined);

export const hasOwn = (o: object, key: string): boolean => Object.prototype.hasOwnProperty.call(o, key);

/** Kopie mit einem gesetzten oder ersetzten Eintrag (ohne Prototyp). */
export const withEntry = <T>(o: Dict<T>, key: string, value: T): Record<string, T> => dict([...Object.entries(o).filter(([k]) => k !== key), [key, value] as const]);
