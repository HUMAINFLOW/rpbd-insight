/**
 * RPBD GUIDE – Text der Rechenbeispiele: Katalogtext mit Werten aus src/app/guideExamples (berechnet mit der Engine),
 * sprachgerecht formatiert. Ohne JSX, damit Tests die fertigen Texte in jeder Sprache prüfen können.
 */
import { guideExampleParams, type ExampleParam } from '../app/guideExamples';
import { sign } from '../math/rational';
import { fmtEuro, fmtInt, fmtPercent, fmtPp, type Lang } from './format';
import type { Translator } from './translate';

/** Beispielwert sprachgerecht formatieren (Werte stammen aus src/app/guideExamples, berechnet mit der Engine). */
export function fmtExampleParam(p: ExampleParam, tr: Translator, lang: Lang): string {
  switch (p.t) {
    case 'eur':
      return fmtEuro(p.v, lang, p.d);
    case 'eurSigned':
      return `${p.v > 0n ? '+' : ''}${fmtEuro(p.v, lang, p.d)}`;
    case 'pct':
      return fmtPercent(p.v, lang, p.d);
    case 'pctSigned':
      return `${sign(p.v) > 0 ? '+' : ''}${fmtPercent(p.v, lang, p.d)}`;
    case 'pp':
      return fmtPp(p.v, lang, p.d);
    case 'class':
      return tr.t(`class.${p.v}`);
    case 'int':
      return fmtInt(p.v, lang);
  }
}

/** Rechenbeispiel eines Themas: Katalogtext mit den berechneten, sprachgerecht formatierten Werten. */
export function exampleText(topic: string, tr: Translator, lang: Lang): string {
  const params = guideExampleParams(topic);
  return tr.t(`help.${topic}.example`, Object.fromEntries(Object.entries(params).map(([k, v]) => [k, fmtExampleParam(v, tr, lang)])));
}
