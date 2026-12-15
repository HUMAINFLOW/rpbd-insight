/**
 * Übersetzung (Spez. §5.2: vollständige Übersetzungsdateien, keine hart codierten UI-Texte).
 * Fehlende Schlüssel werden sichtbar als ⟦key⟧ ausgegeben – die E2E-Tests prüfen, dass keiner erscheint.
 */
import codesDe from '../i18n/codes.de.json';
import codesEn from '../i18n/codes.en.json';
import uiDe from '../i18n/ui.de.json';
import uiEn from '../i18n/ui.en.json';
import type { Lang } from './format';

export type Dict = Readonly<Record<string, string>>;
export type Params = Readonly<Record<string, string | number>>;

export const DICTS: Readonly<Record<Lang, { ui: Dict; codes: Dict }>> = {
  de: { ui: uiDe, codes: codesDe },
  en: { ui: uiEn, codes: codesEn }
};

export function translate(dict: Dict, key: string, params?: Params): string {
  const s = dict[key];
  if (s === undefined) return `⟦${key}⟧`;
  return params ? s.replace(/\{(\w+)\}/g, (m, k: string) => (params[k] !== undefined ? String(params[k]) : m)) : s;
}

export interface Translator {
  readonly lang: Lang;
  t(key: string, params?: Params): string;
  /** Text zu einem reason code oder Importcode. */
  code(code: string): string;
}

export function translator(lang: Lang): Translator {
  const d = DICTS[lang];
  return { lang, t: (k, p) => translate(d.ui, k, p), code: (c) => translate(d.codes, c) };
}
