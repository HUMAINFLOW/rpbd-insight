/**
 * Architekturregeln (ADR-0001, ADR-0003, Spez. §9.2, §7.3):
 *  - Engine/Import/App ohne DOM, Netzwerk, Speicher-APIs, Uhr, Zufall, eval, Konsolenausgaben.
 *  - UI ohne Netzwerk, eval, Worker, Service Worker, HTML-Strings (innerHTML u. ä.) und Konsolenausgaben;
 *    Web Storage ausschließlich in ui/prefs.ts (nur UI-Präferenzen, Spez. §5.3).
 *  - Schichtrichtung: math ← domain ← engine ← simulate ← app ← ui; import → domain/math; privacy → domain/math;
 *    insight (Interpretation) → nur math: kennt weder Engine noch App noch UI, sondern nur Fakten.
 *    Die UI greift nie direkt auf die Engine zu, sondern über src/app.
 *  - Laufzeitabhängigkeiten: fflate nur in src/import/zip.ts, preact nur in src/ui.
 *  - Geschützte Ausgabemodule (src/protected, src/ui/protected) erhalten nur PrivacySafeResult (AP04, P-09).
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
const ALL = files(SRC).map((p) => ({ path: relative(SRC, p), code: readFileSync(p, 'utf8') }));
/**
 * AP05: generierte reine Datenmodule (Handbuchtexte, Lizenztexte) enthalten natürlichsprachlichen Text, in dem Wörter
 * wie „evalúan“ die Codemuster auslösen würden. Sie werden nicht nach Codemustern durchsucht, sondern darauf geprüft,
 * dass sie außer Typdeklarationen nur ein einziges JSON-Literal exportieren (siehe Test unten).
 */
const DATA_MODULES = ['ui/guideContent.ts', 'ui/licenseTexts.ts'];
const all = ALL.filter((f) => !DATA_MODULES.includes(f.path));
const stripComments = (s: string): string => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
const imports = (s: string): string[] => [...s.matchAll(/^\s*(?:import|export)[^'"]*?from\s+['"]([^'"]+)['"]/gm)].map((m) => m[1]!);
const layer = (path: string): string => path.split('/')[0]!;

describe('Architekturregeln', () => {
  it('generierte Datenmodule: nur Typen und JSON-Literale, kein ausführbarer Code', () => {
    for (const path of DATA_MODULES) {
      const code = stripComments(ALL.find((f) => f.path === path)!.code);
      const head = /^\s*(?:import type [^\n]+\n\s*)*(?:export interface \w+ \{[^}]*\}\s*)*/.exec(code)![0];
      const rest = code.slice(head.length);
      const starts = [...rest.matchAll(/export const \w+: [^=]+= /g)];
      expect(starts.length, path).toBeGreaterThan(0);
      expect(starts[0]!.index, path).toBe(0);
      starts.forEach((m, k) => {
        const end = k + 1 < starts.length ? starts[k + 1]!.index! : rest.length;
        const literal = rest.slice(m.index! + m[0].length, end).trim();
        expect(literal.endsWith(';'), path).toBe(true);
        expect(() => JSON.parse(literal.slice(0, -1)), path).not.toThrow();
      });
    }
  });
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
      // AP04: neutrales Dokument-/Exportmodell ohne Datenzugriff; geschützte Ausgaben nur aus PrivacySafeResult
      export: ['export', 'math'],
      protected: ['protected', 'privacy', 'export', 'math'],
      simulate: ['simulate', 'engine', 'domain', 'math'],
      insight: ['insight', 'math'],
      app: ['app', 'domain', 'math', 'engine', 'import', 'simulate', 'insight', 'privacy', 'export', 'i18n'],
      ui: ['ui', 'app', 'domain', 'math', 'import', 'privacy', 'export', 'protected', 'i18n'],
      i18n: ['i18n'],
      'index.ts': ['domain', 'math', 'engine', 'import', 'privacy']
    };
    const violations: string[] = [];
    for (const f of all) {
      const from = layer(f.path);
      for (const imp of imports(f.code)) {
        if (!imp.startsWith('.')) {
          const ok = (imp === 'fflate' && (f.path === 'import/zip.ts' || f.path === 'export/table.ts')) || (/^preact(\/hooks)?$/.test(imp) && layer(f.path) === 'ui');
          if (!ok) violations.push(`${f.path} → Paket ${imp}`);
          continue;
        }
        const target = layer(relative(SRC, join(SRC, f.path, '..', imp)));
        if (!(allowed[from] ?? []).includes(target)) violations.push(`${f.path} → ${target}`);
      }
    }
    expect(violations).toEqual([]);
  });
  it('geschützte Ausgabemodule (src/protected, src/ui/protected) sehen nur PrivacySafeResult (P-09, AP04 §3)', () => {
    // src/protected: nur privacy, export, math (Schichtregel oben). src/ui/protected: zusätzlich nur reine UI-Hilfen ohne
    // Arbeitsbereich – nie app, engine, simulate, insight, import, domain oder den Anwendungskontext (useApp → ws).
    const uiProtected = all.filter((f) => f.path.startsWith('ui/protected/'));
    expect(uiProtected.length).toBeGreaterThan(0);
    const allowed = /^(\.\.\/\.\.\/(export|protected|privacy)\/|\.\.\/(components\/DocView|format|localizer|translate)$|\.\/)/;
    const bad = uiProtected.flatMap((f) => imports(f.code).filter((i) => i.startsWith('.') && !allowed.test(i)).map((i) => `${f.path} → ${i}`));
    expect(bad).toEqual([]);
    for (const f of [...uiProtected, ...all.filter((x) => x.path.startsWith('protected/'))]) {
      expect(stripComments(f.code), f.path).not.toMatch(/\buseApp\b|\bWorkspace\b|from '[^']*\/(app|engine|simulate|insight|import)\//);
      // Keine anderen Datenquellen als PrivacySafeResult
      expect(stripComments(f.code), f.path).not.toMatch(/\b(Project|Observation|AnalysisView|ReleaseReport|PrivacyInput|Ledger)\b/);
    }
  });
  it('vertrauliche Analystenausgaben entstehen nie aus PrivacySafeResult und geschützte nie aus Analystendaten', () => {
    const analyst = all.find((f) => f.path === 'app/analystReport.ts')!;
    expect(stripComments(analyst.code)).not.toMatch(/PrivacySafeResult|from '\.\.\/protected\//);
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
