/**
 * Benutzerhandbuch als PDF je Sprache (AP05 §7) aus der Druckansicht der gebauten Offline-Datei – dieselbe Quelle
 * wie das Handbuch in der Anwendung. Aufruf nach `npm run build`:  npx tsx tools/build-guide-pdf.ts
 * Ergebnis: dist-guide/RPBD_INSIGHT_User_Guide_<LANG>.pdf. Keine Netzwerkzugriffe (Anfragen außer file:/data:/blob: werden abgebrochen).
 */
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { LANG_CODES } from '../src/i18n/languages';
import { GUIDE } from '../src/ui/guideContent';

const OUT = 'dist-guide';
const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

(async () => {
  mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ args: ['--host-resolver-rules=MAP * ~NOTFOUND'] });
  const external: string[] = [];
  for (const lang of LANG_CODES) {
    const page = await browser.newPage();
    await page.route('**/*', (r) => (/^(file|data|blob):/.test(r.request().url()) ? r.continue() : (external.push(r.request().url()), r.abort())));
    await page.addInitScript((l) => localStorage.setItem('rpbd-insight.ui-prefs', JSON.stringify({ lang: l })), lang);
    await page.goto(pathToFileURL(resolve('dist-offline/RPBD_INSIGHT.html')).href);
    await page.getByTestId('nav-guide').click();
    await page.waitForSelector('[data-testid="guide-body"]');
    await page.evaluate(() => document.fonts.ready);
    const title = GUIDE[lang].title;
    await page.evaluate((t) => (document.title = t), title);
    await page.emulateMedia({ media: 'print' });
    const file = `${OUT}/RPBD_INSIGHT_User_Guide_${lang.toUpperCase()}.pdf`;
    await page.pdf({
      path: file,
      format: 'A4',
      printBackground: true,
      margin: { top: '18mm', bottom: '18mm', left: '16mm', right: '16mm' },
      displayHeaderFooter: true,
      headerTemplate: '<span></span>',
      footerTemplate: `<div style="font-size:8px;width:100%;padding:0 16mm;color:#4b5d67;display:flex;justify-content:space-between"><span>${esc(title)}</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>`
    });
    console.log(file);
    await page.close();
  }
  await browser.close();
  if (external.length) throw new Error(`externe Anfragen: ${external.join(', ')}`);
})();
