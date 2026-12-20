// Bildschirmfotos AP05 (Startseite, Footer, Lizenzen, Handbuch) aus der gebauten Offline-Datei:
// npx tsx tools/shots-ap05.ts [lang ...]  (nach npm run build)
import { chromium } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
(async () => {
  const langs = process.argv.slice(2).length ? process.argv.slice(2) : ['en'];
  const b = await chromium.launch();
  const errors: string[] = [];
  for (const lang of langs) {
    for (const [name, vp] of [['desktop', { width: 1280, height: 900 }], ['phone', { width: 390, height: 844 }]] as const) {
      const p = await b.newPage({ viewport: vp });
      p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`${lang}/${name}: ${m.text()}`); });
      p.on('pageerror', (e) => errors.push(`${lang}/${name}: ${e.message}`));
      if (lang !== 'en') await p.addInitScript((l) => localStorage.setItem('rpbd-insight.ui-prefs', JSON.stringify({ lang: l })), lang);
      await p.goto(pathToFileURL(resolve('dist-offline/RPBD_INSIGHT.html')).href);
      await p.waitForSelector('[data-testid="example-badge"]');
      await p.screenshot({ path: `out/screenshots/ap05_start_${lang}_${name}.png`, fullPage: true });
      if (name === 'desktop') {
        await p.getByTestId('footer-licenses').click();
        await p.screenshot({ path: `out/screenshots/ap05_licenses_${lang}.png`, fullPage: true });
        await p.getByTestId('footer-guide').click();
        await p.screenshot({ path: `out/screenshots/ap05_guide_${lang}.png`, fullPage: true });
      }
      await p.close();
    }
  }
  console.log('errors', errors);
  await b.close();
})();
