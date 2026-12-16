/**
 * Übersetzung (Spez. §5.2: vollständige Übersetzungsdateien, keine hart codierten UI-Texte).
 * Fehlende Schlüssel werden sichtbar als ⟦key⟧ ausgegeben – die E2E-Tests prüfen, dass keiner erscheint.
 */
import codesDe from '../i18n/codes.de.json';
import codesEn from '../i18n/codes.en.json';
import codesEs from '../i18n/codes.es.json';
import codesFr from '../i18n/codes.fr.json';
import codesHr from '../i18n/codes.hr.json';
import codesIt from '../i18n/codes.it.json';
import codesNl from '../i18n/codes.nl.json';
import uiDe from '../i18n/ui.de.json';
import uiEn from '../i18n/ui.en.json';
import uiEs from '../i18n/ui.es.json';
import uiFr from '../i18n/ui.fr.json';
import uiHr from '../i18n/ui.hr.json';
import uiIt from '../i18n/ui.it.json';
import uiNl from '../i18n/ui.nl.json';
import type { Lang } from './format';

export type Dict = Readonly<Record<string, string>>;
export type Params = Readonly<Record<string, string | number>>;

export const DICTS: Readonly<Record<Lang, { ui: Dict; codes: Dict }>> = {
  en: { ui: uiEn, codes: codesEn },
  de: { ui: uiDe, codes: codesDe },
  hr: { ui: uiHr, codes: codesHr },
  es: { ui: uiEs, codes: codesEs },
  nl: { ui: uiNl, codes: codesNl },
  fr: { ui: uiFr, codes: codesFr },
  it: { ui: uiIt, codes: codesIt }
};

export function translate(dict: Dict, key: string, params?: Params): string {
  const s = dict[key];
  if (s === undefined) return `⟦${key}⟧`;
  if (!params) return s;
  // Endet ein eingesetzter Wert mit einem Punkt (Prozentpunkt-Kürzel „p. b.“, „p. p.“, „p.p.“, Jahreszahl „2026.“) und
  // folgt im Text ein Satzpunkt, entfällt der doppelte Punkt (Typografie; Bedeutung unverändert).
  return s.replace(/\{(\w+)\}(\.?)/g, (m, k: string, dot: string) => {
    if (params[k] === undefined) return m;
    const v = String(params[k]);
    return dot && v.endsWith('.') ? v : v + dot;
  });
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
