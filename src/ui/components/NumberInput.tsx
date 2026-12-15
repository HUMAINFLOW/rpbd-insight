/** Bausteine für lokalisierte Zahlenfelder (F-11): Sprachwechsel-Hook und Hinweis auf fremdes Zahlenformat. */
import type { JSX } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { languageInfo, type LangCode } from '../../i18n/languages';
import { rat } from '../../math/rational';
import { useApp } from '../context';
import { fmtEuro, fmtEuroExact, localizeDecimal } from '../format';
import { adopt, foreignInvalid, parseValue, type LocalizedField, type NumberKind } from '../localizedInput';

/** Ruft `fn` nur bei einem tatsächlichen Sprachwechsel auf, nie beim ersten Rendern. */
export function useOnLangChange(lang: LangCode, fn: (to: LangCode) => void): void {
  const prev = useRef(lang);
  useEffect(() => {
    if (prev.current === lang) return;
    prev.current = lang;
    fn(lang);
  }, [lang]);
}

/** Anzeige eines gelesenen Werts in der aktuellen Sprache (für das Übernahme-Angebot). */
export function displayValue(value: bigint | number, kind: NumberKind, lang: LangCode): string {
  if (kind === 'cents') return fmtEuro(BigInt(value), lang);
  if (kind === 'halfCents') return fmtEuroExact(rat(BigInt(value), 2n), lang);
  if (kind === 'percentBp') return `${localizeDecimal((Number(value) / 100).toFixed(2), lang, false)}${languageInfo(lang).number.percentGap}%`;
  return `${localizeDecimal((Number(value) / 10_000).toFixed(4), lang, false)} ${languageInfo(lang).number.percentPoint}`;
}

/**
 * Hinweis für ein Feld, dessen Text in einer anderen Sprache eingegeben wurde und dort ungültig ist. Liest sich der Text
 * im aktuellen Format gültig, wird die ausdrückliche Übernahme angeboten – nie still.
 */
export function ForeignFormat(p: { field: LocalizedField; kind: NumberKind; onAdopt(f: LocalizedField): void; id?: string }): JSX.Element | null {
  const { tr, lang } = useApp();
  const fi = foreignInvalid(p.field, p.kind, lang);
  if (!fi) return null;
  const now = parseValue(p.field.text, p.kind, lang);
  return (
    <p class="field-error foreign-format" id={p.id} data-testid="foreign-format">
      {tr.t('input.foreignFormat', { language: languageInfo(p.field.lang).native })}
      {fi.adoptable && now.ok && (
        <button type="button" class="btn btn-quiet btn-small" data-testid="adopt-value" onClick={() => p.onAdopt(adopt(p.field, lang))}>
          {tr.t('input.adopt', { value: displayValue(now.value, p.kind, lang) })}
        </button>
      )}
    </p>
  );
}
