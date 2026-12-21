/**
 * Erzeugt aus dem Vite-Build zwei Varianten (ADR-0003):
 *  1. dist/index.html – Online-Build (Skript als Datei, CSP mit 'self').
 *  2. dist-offline/RPBD_INSIGHT.html – eine einzige, vollständig offline nutzbare Datei (Skript, Stile, Schriften inline),
 *     CSP mit SHA-256-Hash des Skripts und connect-src 'none'. Öffnen per Doppelklick (file://) möglich.
 * Bricht ab, wenn das Bundle externe URLs oder HTML-Endsequenzen enthält.
 */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const DIST = 'dist';
const OUT = 'dist-offline';
const assets = readdirSync(join(DIST, 'assets'));
const jsFile = assets.find((f) => f.endsWith('.js'));
const cssFile = assets.find((f) => f.endsWith('.css'));
if (!jsFile || !cssFile || assets.length !== 2) throw new Error(`build-offline: unerwartete Assets: ${assets.join(', ')}`);
// Für das Inline-Skript: '<' vor '!--' und '/script' als \x3C schreiben. Das ist in Zeichenketten, Template-Literalen
// und regulären Ausdrücken gleichwertig und verhindert, dass der HTML-Parser das Skript vorzeitig beendet.
// Der Minifier schreibt \u-Escapes aus Quelltext-Regexen (z. B. Steuerzeichenprüfung im Import) als echte Zeichen.
// Im HTML würde der Parser NUL durch U+FFFD ersetzen und damit die Regex verändern: deshalb alle Steuerzeichen
// sowie U+2028/U+2029 wieder als \uXXXX schreiben (gültig in Zeichenketten, Templates und regulären Ausdrücken).
const escapeControls = (s: string): string => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u2028\u2029]/g, (c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`);
const jsRaw = escapeControls(readFileSync(join(DIST, 'assets', jsFile), 'utf8'));
writeFileSync(join(DIST, 'assets', jsFile), jsRaw);
const js = jsRaw.replace(/<(!--|\/script)/gi, '\\x3C$1');
if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f]/.test(js)) throw new Error('build-offline: Steuerzeichen im Skript');
const css = readFileSync(join(DIST, 'assets', cssFile), 'utf8');

// Prüfungen: keine HTML-Endsequenzen im Inline-Skript, keine externen Ressourcen in Skript und Stilen
if (/<\/script|<!--|<script/i.test(js)) throw new Error('build-offline: Skript enthält </script, <script oder <!--');
if (/<\/style/i.test(css)) throw new Error('build-offline: Stile enthalten </style');
const external = /url\(\s*['"]?(?!data:)[a-z]+:/i;
if (external.test(css)) throw new Error('build-offline: externe URL in CSS');
if (/@import/i.test(css)) throw new Error('build-offline: @import in CSS');

const version = (JSON.parse(readFileSync('package.json', 'utf8')) as { version: string }).version;
const sha = (s: string): string => createHash('sha256').update(s, 'utf8').digest('base64');
const COMMON = "default-src 'none'; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-src 'none'; worker-src 'none'; manifest-src 'none'; media-src 'none'";
const cspOffline = `${COMMON}; script-src 'sha256-${sha(js)}'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:`;
const cspOnline = `${COMMON}; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:`;

/**
 * dist: Kennung der Auslieferungsform (vom UI gelesen: Offline-Datei bietet keinen Download des Offline-Pakets an).
 * E-15 (1.0.0): Online-Fassung indexierbar (mit Beschreibung); die Offline-Datei bleibt `noindex`.
 */
const head = (csp: string, extra: string, dist: 'online' | 'offline'): string => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="no-referrer">
<meta name="rpbd-distribution" content="${dist}">
${dist === 'offline' ? '<meta name="robots" content="noindex">' : '<meta name="description" content="RPBD INSIGHT – a free, browser-based research tool by HUMAINFLOW Research Lab to explore how salary ranges change over time and to simulate pay adjustments. All calculations run locally.">'}
<title>RPBD INSIGHT</title>
<!-- RPBD INSIGHT ${version}. Copyright (c) 2026 Tomislav Logara. Licensed under the MIT License; documentation under CC BY 4.0; the names HUMAINFLOW and RPBD INSIGHT and the logo are not licensed (LICENSE, LICENSE-docs, TRADEMARKS.md in the source code). Contains Preact (MIT, Copyright 2015-present Jason Miller), fflate (MIT, Copyright Arjun Barrett) and the unmodified Adobe typefaces Source Serif 4 and Source Sans 3 (SIL Open Font License 1.1, Reserved Font Name ‘Source’). Licence texts: page “Licenses” in the application, THIRD_PARTY_LICENSES.md and licenses/ in the package. -->
${extra}
</head>`;
const body = (script: string): string => `<body>
<div id="app"></div>
<noscript>RPBD INSIGHT requires JavaScript. All calculations run locally in this browser; no data is transmitted.</noscript>
${script}
</body>
</html>
`;

mkdirSync(OUT, { recursive: true });
const offline = head(cspOffline, `<style>${css}</style>`, 'offline') + '\n' + body(`<script type="module">${js}</script>`);
writeFileSync(join(OUT, 'RPBD_INSIGHT.html'), offline);
const online = head(cspOnline, `<link rel="stylesheet" href="./assets/${cssFile}">`, 'online') + '\n' + body(`<script type="module" src="./assets/${jsFile}"></script>`);
writeFileSync(join(DIST, 'index.html'), online);

const fileSha = createHash('sha256').update(offline).digest('hex');
writeFileSync(join(OUT, 'RPBD_INSIGHT.html.sha256'), `${fileSha}  RPBD_INSIGHT.html\n`);
process.stdout.write(`offline: ${OUT}/RPBD_INSIGHT.html (${(offline.length / 1024).toFixed(0)} KiB, sha256 ${fileSha.slice(0, 16)}…)\nonline:  ${DIST}/index.html + assets/${jsFile}, assets/${cssFile}\n`);
