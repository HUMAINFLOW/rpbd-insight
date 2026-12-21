/**
 * Prüfung des Offline-Pakets (1.0.0): release/RPBD_INSIGHT_<v>_offline.zip in ein leeres Verzeichnis entpacken,
 * RPBD_INSIGHT.html über file:// öffnen und bedienen. Geprüft: Inhalt vollständig, Offline-Kennung, kein Angebot des
 * Offline-Pakets, PDF-Verweise führen auf die Dateien im Ordner guide/ (Download oder neuer Tab, die Anwendung bleibt),
 * keine Anfrage außerhalb von file:/data:/blob:. Ergebnis: out/offline-check.txt
 */
import { chromium } from '@playwright/test';
import { createHash } from 'node:crypto';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { unzipSync } from 'fflate';
import { LANG_CODES } from '../src/i18n/languages';
import { OFFLINE_PACKAGE_FILE, guidePdfPath } from '../src/ui/downloads';
import { APP_VERSION } from '../src/ui/version';

(async () => {
  const log: string[] = [];
  const fail: string[] = [];
  const zip = readFileSync(join('release', OFFLINE_PACKAGE_FILE));
  log.push(`Paket: ${OFFLINE_PACKAGE_FILE} (${zip.length} Bytes, sha256 ${createHash('sha256').update(zip).digest('hex')})`);
  const files = unzipSync(new Uint8Array(zip));
  const dir = mkdtempSync(join(tmpdir(), 'rpbd-offline-'));
  for (const [name, bytes] of Object.entries(files)) {
    if (name.endsWith('/')) continue;
    mkdirSync(join(dir, dirname(name)), { recursive: true });
    writeFileSync(join(dir, name), bytes);
  }
  const root = join(dir, `RPBD_INSIGHT_${APP_VERSION}_offline`);
  const names = Object.keys(files).map((n) => n.slice(`RPBD_INSIGHT_${APP_VERSION}_offline/`.length)).sort();
  const required = ['RPBD_INSIGHT.html', 'README.txt', 'LICENSE', 'LICENSE-docs', 'TRADEMARKS.md', 'THIRD_PARTY_LICENSES.md', ...LANG_CODES.map(guidePdfPath)];
  const missing = required.filter((r) => !names.includes(r));
  if (missing.length) fail.push(`fehlt im Paket: ${missing.join(', ')}`);
  log.push(`Inhalt: ${names.length} Dateien (Anwendung, ${names.filter((n) => n.startsWith('guide/')).length} PDFs, ${names.filter((n) => n.startsWith('templates/')).length} Vorlagen, ${names.filter((n) => n.startsWith('licenses/')).length} Lizenztexte, README, Lizenzübersicht)`);

  const browser = await chromium.launch({ args: ['--host-resolver-rules=MAP * ~NOTFOUND'] });
  const ctx = await browser.newContext({ acceptDownloads: true });
  const page = await ctx.newPage();
  const foreign: string[] = [];
  ctx.on('request', (r) => {
    if (!/^(file|data|blob):/.test(r.url())) foreign.push(r.url());
  });
  const url = pathToFileURL(join(root, 'RPBD_INSIGHT.html')).href;
  await page.goto(url);
  await page.getByTestId('start-demo').click();
  await page.getByTestId('nav-guide').click();
  if (await page.getByTestId('dl-offline').count()) fail.push('Offline-Paket wird in der Offline-Datei angeboten');
  if (!(await page.getByTestId('dl-offline-note').count())) fail.push('Hinweis „bereits Offline-Fassung“ fehlt');
  let ok = 0;
  for (const lang of LANG_CODES) {
    const expected = createHash('sha256').update(readFileSync(join(root, guidePdfPath(lang)))).digest('hex');
    const dl = page.waitForEvent('download', { timeout: 5000 }).catch(() => null);
    const pop = ctx.waitForEvent('page', { timeout: 5000 }).catch(() => null);
    await page.getByTestId(`dl-pdf-${lang}`).click();
    const [d, p] = await Promise.all([dl, pop]);
    if (d) {
      const got = createHash('sha256').update(readFileSync((await d.path())!)).digest('hex');
      if (got === expected) ok++;
      else fail.push(`${lang}: heruntergeladene Datei weicht ab`);
    } else if (p) {
      await p.waitForLoadState().catch(() => undefined);
      if (p.url() === pathToFileURL(join(root, guidePdfPath(lang))).href) ok++;
      else fail.push(`${lang}: neuer Tab mit ${p.url()}`);
      await p.close();
    } else fail.push(`${lang}: weder Download noch neuer Tab`);
    if (page.url() !== url) fail.push(`${lang}: Anwendung verlassen (${page.url()})`);
  }
  const stillLoaded = (await page.locator('h1').innerText()) !== '';
  log.push(`PDF-Verweise in der Offline-Datei: ${ok}/${LANG_CODES.length} führen auf die Datei im Ordner guide/; Anwendung bleibt geöffnet: ${stillLoaded && page.url() === url ? 'ja' : 'nein'}`);
  if (foreign.length) fail.push(`Anfragen außerhalb file:/data:/blob: ${foreign.join(', ')}`);
  log.push(`Anfragen außerhalb file:/data:/blob:: ${foreign.length}`);
  await browser.close();
  log.push(fail.length ? `ERGEBNIS: FEHLER\n- ${fail.join('\n- ')}` : 'ERGEBNIS: bestanden');
  mkdirSync('out', { recursive: true });
  writeFileSync('out/offline-check.txt', log.join('\n') + '\n');
  console.log(log.join('\n'));
  if (fail.length) process.exit(1);
})();
