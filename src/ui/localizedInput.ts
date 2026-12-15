/**
 * Lokalisierte Zahlenfelder (F-11, Nachtrag N6). Jedes Feld kennt die Sprache, in der sein Text eingegeben wurde;
 * gelesen wird immer in dieser Sprache. Beim Sprachwechsel gilt:
 *  - gültiger Wert → derselbe Wert, verlustfrei im Format der neuen Sprache neu geschrieben;
 *  - leeres Feld → bleibt leer (bei Zulagen weiterhin „unbekannt“);
 *  - ungültiger Text → bleibt unverändert und damit erkennbar ungültig; er wird erst durch Neueingabe oder ausdrückliche
 *    Übernahme („als … übernehmen“) im neuen Format gültig. Nichts wird still umgedeutet.
 * Die Oberfläche rechnet und speichert nur mit Werten, die aus genau diesen Feldern gelesen wurden.
 */
import { parseInputCents, parseInputHalfCents, parseInputMicroPp, parseInputPercentBp, type InputNumberFormat, type InputParse } from '../app/numberInput';
import { languageInfo, type LangCode } from '../i18n/languages';
import { rat, toFixed } from '../math/rational';
import { localizeDecimal } from './format';

export interface LocalizedField {
  readonly text: string;
  /** Sprache, in deren Zahlenformat der Text eingegeben wurde. */
  readonly lang: LangCode;
}

/** cents: Euro mit 2 Nachkommastellen · halfCents: 2 × Cent (Median) · percentBp: Prozent in Basispunkten · microPp: Prozentpunkte × 10⁴ */
export type NumberKind = 'cents' | 'halfCents' | 'percentBp' | 'microPp';
type ValueOf<K extends NumberKind> = K extends 'percentBp' ? number : bigint;

/** Eingabeformat einer Sprache: Dezimaltrennzeichen und zulässige Gruppentrennzeichen (Französisch: Leerzeichenarten). */
export function inputFormat(lang: LangCode): InputNumberFormat {
  const nf = languageInfo(lang).number;
  const spaces = [' ', ' ', ' '];
  return { decimal: nf.decimal, groups: spaces.includes(nf.group) ? spaces : [nf.group] };
}

export const fieldOf = (text: string, lang: LangCode): LocalizedField => ({ text, lang });

export function parseValue<K extends NumberKind>(text: string, kind: K, lang: LangCode): InputParse<ValueOf<K>> {
  const fmt = inputFormat(lang);
  const r = kind === 'cents' ? parseInputCents(text, fmt) : kind === 'halfCents' ? parseInputHalfCents(text, fmt) : kind === 'percentBp' ? parseInputPercentBp(text, fmt) : parseInputMicroPp(text, fmt);
  return r as InputParse<ValueOf<K>>;
}

/** Wert → Eingabetext in einer Sprache (ohne Gruppierung, eindeutig und verlustfrei wieder lesbar). */
export function formatValue(value: bigint | number, kind: NumberKind, lang: LangCode): string {
  const trim = (s: string): string => (s.includes('.') ? s.replace(/0+$/, '').replace(/\.$/, '') : s);
  let s: string;
  if (kind === 'cents') s = toFixed(rat(BigInt(value), 100n), 2);
  else if (kind === 'halfCents') s = BigInt(value) % 2n === 0n ? toFixed(rat(BigInt(value), 200n), 2) : toFixed(rat(BigInt(value), 200n), 3);
  else if (kind === 'percentBp') s = trim(toFixed(rat(BigInt(value), 100n), 2));
  else s = trim(toFixed(rat(BigInt(value), 10_000n), 4));
  return localizeDecimal(s, lang, false);
}

/** Sprachwechsel eines Felds nach den oben beschriebenen Regeln. */
export function relocalize(f: LocalizedField, kind: NumberKind, to: LangCode): LocalizedField {
  if (f.lang === to) return f;
  if (f.text.trim() === '') return { text: '', lang: to };
  const r = parseValue(f.text, kind, f.lang);
  return r.ok ? { text: formatValue(r.value, kind, to), lang: to } : f;
}

/** Ungültig UND in einer anderen Sprache eingegeben: Hinweis auf das Format und ggf. ausdrückliche Übernahme anbieten. */
export function foreignInvalid(f: LocalizedField, kind: NumberKind, current: LangCode): { readonly adoptable: boolean } | null {
  if (f.lang === current || f.text.trim() === '' || parseValue(f.text, kind, f.lang).ok) return null;
  return { adoptable: parseValue(f.text, kind, current).ok };
}

/** Ausdrückliche Übernahme: der Text gilt ab jetzt im Format der aktuellen Sprache. */
export const adopt = (f: LocalizedField, current: LangCode): LocalizedField => ({ text: f.text, lang: current });
