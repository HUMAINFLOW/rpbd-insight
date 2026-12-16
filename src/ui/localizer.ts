/**
 * Localizer für das neutrale Dokumentmodell (src/export/doc.ts): Nachrichtenschlüssel und typisierte Argumente → Text
 * in einer der sieben Sprachen. Ohne JSX, damit Tests und Werkzeuge Berichte, Dateien und Prompts erzeugen können.
 * Der Prompt-Localizer ergänzt die Prompt-Texte (DE/EN, src/i18n/prompt.<sprache>.json).
 */
import type { Arg, Localizer, Msg } from '../export/doc';
import { languageInfo } from '../i18n/languages';
import promptDe from '../i18n/prompt.de.json';
import promptEn from '../i18n/prompt.en.json';
import { fmtInt, localizeDecimal, type Lang } from './format';
import { DICTS, translate, type Dict } from './translate';

const NBSP = ' ';
export const PROMPT_DICTS: Readonly<Record<'de' | 'en', Dict>> = { de: promptDe, en: promptEn };

export function makeLocalizer(lang: Lang, extra?: Dict): Localizer {
  const dict: Dict = extra ? { ...DICTS[lang].ui, ...extra } : DICTS[lang].ui;
  const nf = languageInfo(lang).number;
  const t = (key: string, params?: Readonly<Record<string, string>>): string => translate(dict, key, params);
  const num = (v: number, digits: number): string => localizeDecimal(v.toFixed(digits), lang);
  const signed = (v: number, digits: number): string => {
    const s = num(v, digits);
    return v > 0 && /[1-9]/.test(s) ? `+${s}` : s;
  };
  const arg = (a: Arg): string => {
    switch (a.t) {
      case 'pct':
        return `${localizeDecimal(String(a.v), lang)}${nf.percentGap}%`;
      case 'dpp':
        return a.v === 0 ? t('protected.belowResolution') : `${signed(a.v, 0)}${NBSP}${nf.percentPoint}`;
      case 'dec': {
        const neg = a.v.startsWith('-');
        const v = localizeDecimal(a.v, lang);
        const s = a.signed && !neg && /[1-9]/.test(a.v) ? `+${v}` : v;
        if (a.unit === 'pct') return `${s}${nf.percentGap}%`;
        if (a.unit === 'pp') return `${s}${NBSP}${nf.percentPoint}`;
        if (a.unit === 'eur') return nf.currency === 'suffixSpaced' ? `${s}${NBSP}€` : nf.currency === 'prefixSpaced' ? `€${NBSP}${s}` : `€${s}`;
        return s;
      }
      case 'num': {
        const v = a.signed ? signed(a.v, a.digits) : num(a.v, a.digits);
        if (a.unit === 'pct') return `${v}${nf.percentGap}%`;
        if (a.unit === 'pp') return `${v}${NBSP}${nf.percentPoint}`;
        if (a.unit === 'eur') return nf.currency === 'suffixSpaced' ? `${v}${NBSP}€` : nf.currency === 'prefixSpaced' ? `€${NBSP}${v}` : `€${v}`;
        return v;
      }
      case 'int':
        return fmtInt(a.v, lang);
      case 'year':
        return String(a.v);
      case 'years':
        return a.v.map(String).join(', ');
      case 'period':
        return a.from === a.to ? String(a.to) : `${a.from}–${a.to}`;
      case 'bp': {
        const p = (a.v / 100).toFixed(2).replace(/\.?0+$/, '');
        return `+${localizeDecimal(p, lang)}${nf.percentGap}%`;
      }
      case 'status':
        return t(`protected.status.${a.v}`);
      case 'dir':
        return t(`protected.dir.${a.v}`);
      case 'basis':
        return t(`basisName.${a.v}`);
      case 'view':
        return t(`protected.view.${a.v}`);
      case 'str':
        return a.v;
      case 'withheld':
        return t('protected.withheld');
      case 'na':
        return '–';
      case 'msg':
        return msgText(a.m);
    }
  };
  const msgText = (m: Msg): string => (m.args ? t(m.key, Object.fromEntries(Object.entries(m.args).map(([k, v]) => [k, arg(v)]))) : t(m.key));
  return { lang, msg: msgText, arg };
}

/** Localizer der Prompt-Sprache (DE oder EN): UI-Texte der Sprache plus Prompt-Texte. */
export const promptLocalizer = (lang: 'de' | 'en'): Localizer => makeLocalizer(lang, PROMPT_DICTS[lang]);
