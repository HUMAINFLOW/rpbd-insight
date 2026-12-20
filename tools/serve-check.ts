/**
 * Prüfung der gehosteten Fassung (AP05 §3, §10) ohne öffentlichen Server: dist/ wird lokal über HTTP mit den
 * empfohlenen Kopfzeilen aus deploy/headers.json ausgeliefert und mit Chromium bedient.
 * Geprüft: Kopfzeilen kommen an, App lädt ohne CSP-Verstoß und ohne Anfragen an andere Hosts, nach dem Laden keine
 * weiteren Anfragen (Bedienung offline möglich), Demo/Analyse/Freigabe/Handbuch funktionieren, Rahmenverbot greift.
 * Aufruf nach `npm run build`: npx tsx tools/serve-check.ts  → out/serve-check.txt
 */
import { chromium } from '@playwright/test';
import { readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { extname, join, normalize } from 'node:path';

const H = JSON.parse(readFileSync('deploy/headers.json', 'utf8')) as Record<string, Record<string, string>>;
const TYPES = H['types']!;
/** 1.0.0: bevorzugt das Release-Webverzeichnis (mit PDFs und Offline-Paket), sonst dist/. */
const ROOT = existsSync('release/site/index.html') ? 'release/site' : 'dist';
const server = createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://x');
  let rel = normalize(decodeURIComponent(url.pathname)).replace(/^([/\\])+/, '');
  if (rel === '' || rel.endsWith('/')) rel += 'index.html';
  const file = join(ROOT, rel);
  if (!file.startsWith(ROOT) || !existsSync(file) || statSync(file).isDirectory()) {
    res.writeHead(404, { ...H['all'], 'Content-Type': 'text/plain' });
    return res.end('not found');
  }
  const isHtml = extname(file) === '.html';
  const isDownload = /^(guide|download)[/\\]/.test(rel);
  res.writeHead(200, { ...H['all'], ...(isHtml ? H['html'] : isDownload ? H['downloads'] : H['assets']), 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream' });
  res.end(readFileSync(file));
});

(async () => {
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const port = (server.address() as { port: number }).port;
  const base = `http://127.0.0.1:${port}/`;
  const log: string[] = [`Basis: ${base} (${ROOT}/, Kopfzeilen aus deploy/headers.json)`];
  const fail: string[] = [];
  const browser = await chromium.launch({ args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'] });
  const ctx = await browser.newContext({ locale: 'de-DE', acceptDownloads: true });
  const page = await ctx.newPage();
  const requests: string[] = [];
  const errors: string[] = [];
  page.on('request', (r) => requests.push(r.url()));
  page.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  const resp = await page.goto(base);
  const headers = resp!.headers();
  for (const [k, v] of Object.entries(H['all']!)) if (headers[k.toLowerCase()] !== v) fail.push(`Kopfzeile fehlt/abweichend: ${k}`);
  log.push(`Kopfzeilen der Startseite: ${Object.keys(H['all']!).filter((k) => headers[k.toLowerCase()]).length}/${Object.keys(H['all']!).length} wie empfohlen`);
  if ((await page.locator('h1').innerText()) !== 'Understand how pay structures evolve.') fail.push('Startseite nicht englisch');
  const initial = requests.length;
  log.push(`Anfragen beim Laden: ${initial} (${[...new Set(requests.map((u) => new URL(u).host))].join(', ')})`);
  await ctx.setOffline(true);
  await page.getByTestId('start-demo').click();
  await page.locator('nav.mainnav a[href="#analysis"]').click();
  await page.locator('nav.mainnav a[href="#reports"]').click();
  await page.getByTestId('release-create').click();
  await page.getByTestId('nav-guide').click();
  await page.waitForSelector('[data-testid="guide-body"]');
  await page.getByTestId('footer-licenses').click();
  if (requests.length !== initial) fail.push(`Anfragen nach dem Laden: ${requests.slice(initial).join(', ')}`);
  await ctx.setOffline(false);
  // 1.0.0: Downloads (nur auf Klick; dieselbe Herkunft; Inhalt = Datei im Webverzeichnis bzw. Prüfsummenliste)
  if (ROOT === 'release/site') {
    const sums = new Map(readFileSync(join(ROOT, 'download/SHA256SUMS.txt'), 'utf8').trim().split('\n').map((l) => [l.slice(66), l.slice(0, 64)] as const));
    await page.getByTestId('nav-guide').click();
    await page.getByTestId('guide-downloads').screenshot({ path: 'out/screenshots/r100_downloads_online.png' });
    const ids = ['dl-pdf-en', 'dl-pdf-de', 'dl-pdf-hr', 'dl-pdf-es', 'dl-pdf-nl', 'dl-pdf-fr', 'dl-pdf-it', 'dl-offline', 'dl-sums'];
    let ok = 0;
    for (const id of ids) {
      const href = (await page.getByTestId(id).getAttribute('href'))!;
      const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId(id).click()]);
      const bytes = readFileSync((await dl.path())!);
      const digest = createHash('sha256').update(bytes).digest('hex');
      const expected = href === 'download/SHA256SUMS.txt' ? createHash('sha256').update(readFileSync(join(ROOT, href))).digest('hex') : sums.get(href);
      if (digest !== expected) fail.push(`Download ${href}: Prüfsumme weicht ab`);
      else ok++;
    }
    log.push(`Downloads (7 PDF, Offline-Paket, Prüfsummen): ${ok}/${ids.length} heruntergeladen und gegen download/SHA256SUMS.txt geprüft`);
    if (page.url() !== base) fail.push(`Download verließ die Anwendung: ${page.url()}`);
    if (ctx.pages().length !== 1) fail.push(`Download öffnete ${ctx.pages().length - 1} zusätzliche Tabs`);
  }
  log.push(`Bedienung offline (Demo, Analyse, Freigabe, Handbuch, Lizenzen): ${requests.length - initial} weitere Anfragen`);
  const foreign = requests.filter((u) => !u.startsWith(base) && !/^(data|blob):/.test(u));
  if (foreign.length) fail.push(`fremde Hosts: ${foreign.join(', ')}`);
  if (errors.length) fail.push(`Konsolen-/CSP-Fehler: ${errors.join(' | ')}`);
  // Rahmenverbot (frame-ancestors 'none' / X-Frame-Options DENY): Einbettung in fremde Seite wird blockiert
  const p2 = await ctx.newPage();
  await p2.setContent(`<iframe src="${base}" id="f" width="400" height="300"></iframe>`);
  await p2.waitForTimeout(800);
  const framed = await p2.frames()[1]?.evaluate(() => document.querySelector('h1')?.textContent ?? null).catch(() => null);
  if (framed) fail.push('Einbettung in einen Rahmen nicht blockiert');
  log.push(`Einbettung in fremden Rahmen: ${framed ? 'möglich (Fehler)' : 'blockiert'}`);
  await browser.close();
  server.close();
  log.push(fail.length ? `ERGEBNIS: FEHLER\n- ${fail.join('\n- ')}` : 'ERGEBNIS: bestanden');
  writeFileSync('out/serve-check.txt', log.join('\n') + '\n');
  console.log(log.join('\n'));
  if (fail.length) process.exit(1);
})();
