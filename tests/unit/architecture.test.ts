/**
 * Architekturregeln (ADR-0001, ADR-0003, Spez. §9.2, §7.3):
 *  - Engine/Import/App ohne DOM, Netzwerk, Speicher-APIs, Uhr, Zufall, eval, Konsolenausgaben.
 *  - UI ohne Netzwerk, eval, Worker, Service Worker, HTML-Strings (innerHTML u. ä.) und Konsolenausgaben;
 *    Web Storage ausschließlich in ui/prefs.ts (nur UI-Präferenzen, Spez. §5.3).
 *  - Schichtrichtung: math ← domain ← engine ← simulate ← app ← ui; import → domain/math; privacy → domain/math;
 *    insight (Interpretation) → nur math: kennt weder Engine noch App noch UI, sondern nur Fakten.
 *    Die UI greift nie direkt auf die Engine zu, sondern über src/app.
 *  - Laufzeitabhängigkeiten: fflate nur in src/import/zip.ts, preact nur in src/ui.
 *  - Künftige Ausgabemodule (reports, advisor, ui/communication) dürfen nicht aus engine importieren.
 *  - Jeder Code hat DE- und EN-Text (keine hart codierten UI-Texte in der Engine).
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { IMPORT_CODES, REASON_CODES } from '../../src/domain/codes';
import de from '../../src/i18n/codes.de.json';
import en from '../../src/i18n/codes.en.json';

const SRC = new URL('../../src', import.meta.url).pathname;
function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(p) ? [p] : [];
  });
}
const all = files(SRC).map((p) => ({ path: relative(SRC, p), code: readFileSync(p, 'utf8') }));
const stripComments = (s: string): string => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
const imports = (s: string): string[] => [...s.matchAll(/^\s*(?:import|export)[^'"]*?from\s+['"]([^'"]+)['"]/gm)].map((m) => m[1]!);
const layer = (path: string): string => path.split('/')[0]!;

describe('Architekturregeln', () => {
  it('keine verbotenen Laufzeit-APIs in src/ (außerhalb der UI)', () => {
    const forbidden = /\b(window|document|fetch|XMLHttpRequest|WebSocket|EventSource|localStorage|sessionStorage|indexedDB|caches|navigator|importScripts|eval|Date\.now|Math\.random|console)\b|new\s+(Date|Function|Worker)\b/;
    const hits = all
      .filter((f) => layer(f.path) !== 'ui')
      .filter((f) => forbidden.test(stripComments(f.code)))
      .map((f) => `${f.path}: ${stripComments(f.code).match(forbidden)![0]}`);
    expect(hits).toEqual([]);
  });
  it('UI: kein Netzwerk, kein eval, keine Worker/Service Worker, keine HTML-Strings, keine Konsolenausgaben', () => {
    const forbidden = /\b(fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|serviceWorker|indexedDB|caches|importScripts|eval|console|innerHTML|outerHTML|insertAdjacentHTML|dangerouslySetInnerHTML|Math\.random)\b|document\.write|new\s+(Function|Worker|SharedWorker|Image)\b|\bimport\(/;
    const hits = all
      .filter((f) => layer(f.path) === 'ui')
      .filter((f) => forbidden.test(stripComments(f.code)))
      .map((f) => `${f.path}: ${stripComments(f.code).match(forbidden)![0]}`);
    expect(hits).toEqual([]);
  });
  it('Web Storage nur in ui/prefs.ts und dort nur der Sprachschlüssel', () => {
    const users = all.filter((f) => /\b(localStorage|sessionStorage)\b/.test(stripComments(f.code))).map((f) => f.path);
    expect(users).toEqual(['ui/prefs.ts']);
    const prefs = all.find((f) => f.path === 'ui/prefs.ts')!.code;
    expect(prefs).not.toMatch(/sessionStorage/);
    expect(prefs).toMatch(/lang/);
  });
  it('Schichtrichtung wird eingehalten', () => {
    const allowed: Record<string, string[]> = {
      math: ['math'],
      domain: ['domain', 'math'],
      engine: ['engine', 'domain', 'math'],
      import: ['import', 'domain', 'math'],
      privacy: ['privacy', 'domain', 'math'],
      simulate: ['simulate', 'engine', 'domain', 'math'],
      insight: ['insight', 'math'],
      app: ['app', 'domain', 'math', 'engine', 'import', 'simulate', 'insight', 'privacy', 'i18n'],
      ui: ['ui', 'app', 'domain', 'math', 'import', 'privacy', 'i18n'],
      i18n: ['i18n'],
      'index.ts': ['domain', 'math', 'engine', 'import', 'privacy']
    };
    const violations: string[] = [];
    for (const f of all) {
      const from = layer(f.path);
      for (const imp of imports(f.code)) {
        if (!imp.startsWith('.')) {
          const ok = (imp === 'fflate' && f.path === 'import/zip.ts') || (/^preact(\/hooks)?$/.test(imp) && layer(f.path) === 'ui');
          if (!ok) violations.push(`${f.path} → Paket ${imp}`);
          continue;
        }
        const target = layer(relative(SRC, join(SRC, f.path, '..', imp)));
        if (!(allowed[from] ?? []).includes(target)) violations.push(`${f.path} → ${target}`);
      }
    }
    expect(violations).toEqual([]);
  });
  it('Ausgabemodule importieren nie aus der Engine (Regel für AP02–AP04 vorbereitet)', () => {
    const outputs = all.filter((f) => /^(reports|advisor|ui\/communication)\//.test(f.path));
    const bad = outputs.filter((f) => imports(f.code).some((i) => /\/engine\//.test(i)));
    expect(bad.map((f) => f.path)).toEqual([]);
  });
  it('genau eine Stelle erzeugt ein PrivacySafeResult: der versionierte Filter in privacy/filter.ts (P-09)', () => {
    const creators = all.filter((f) => /as\s+(unknown\s+as\s+)?PrivacySafeResult|:\s*PrivacySafeResult\s*=/.test(stripComments(f.code)));
    expect(creators.map((f) => f.path)).toEqual(['privacy/filter.ts']);
  });
});

describe('Lokalisierung der Codes', () => {
  const codes = [...REASON_CODES, ...IMPORT_CODES];
  it('jeder Code hat einen deutschen und englischen Text; keine verwaisten Texte', () => {
    for (const c of codes) {
      expect((de as Record<string, string>)[c], `DE ${c}`).toBeTruthy();
      expect((en as Record<string, string>)[c], `EN ${c}`).toBeTruthy();
    }
    expect(Object.keys(de).sort()).toEqual([...codes].sort());
    expect(Object.keys(en).sort()).toEqual([...codes].sort());
  });
});
