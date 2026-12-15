/**
 * UI-Präferenzen (Spez. §5.3): getrennt von Projektdaten gespeichert, ausschließlich die Sprache.
 * Keine Gehalts-, Projekt- oder KI-Daten in Web Storage (Policy S-01, durch den Architekturtest abgesichert).
 * Speicher kann fehlen oder Fehler werfen (z. B. file:// oder private Fenster) – dann gilt die Standardsprache.
 */
import type { Lang } from './format';

const KEY = 'rpbd-insight.ui-prefs';

export function loadLang(): Lang | null {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw === null) return null;
    const v: unknown = JSON.parse(raw);
    const lang = typeof v === 'object' && v !== null ? (v as { lang?: unknown }).lang : null;
    return lang === 'de' || lang === 'en' ? lang : null;
  } catch {
    return null;
  }
}

export function saveLang(lang: Lang): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ lang }));
  } catch {
    // Speicher nicht verfügbar: Sprache gilt nur für diese Sitzung
  }
}

export function initialLang(): Lang {
  const stored = loadLang();
  if (stored) return stored;
  const nav = typeof navigator !== 'undefined' ? navigator.language : 'de';
  return /^en\b/i.test(nav) ? 'en' : 'de';
}
