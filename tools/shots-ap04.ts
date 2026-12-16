// Bildschirmfotos AP04 (Deutsch, Demodaten) aus der gebauten Offline-Datei: npx tsx tools/shots-ap04.ts (nach npm run build).
import { chromium } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
  const errors: string[] = [];
  p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(m.text()); });
  p.on('pageerror', (e) => errors.push(e.message));
  await p.addInitScript(() => localStorage.setItem('rpbd-insight.ui-prefs', JSON.stringify({ lang: 'de' })));
  await p.goto(pathToFileURL(resolve('dist-offline/RPBD_INSIGHT.html')).href);
  await p.getByTestId('start-demo').click();
  await p.locator('nav.mainnav a[href="#reports"]').click();
  await p.screenshot({ path: 'out/screenshots/ap04_release_before.png', fullPage: true });
  await p.getByTestId('release-create').click();
  await p.screenshot({ path: 'out/screenshots/ap04_release_after.png', fullPage: true });
  await p.getByRole('tab', { name: 'Kommunikationsansicht' }).click();
  await p.screenshot({ path: 'out/screenshots/ap04_communication.png', fullPage: true });
  await p.getByRole('tab', { name: 'Berichte und Exporte' }).click();
  await p.screenshot({ path: 'out/screenshots/ap04_reports.png', fullPage: true });
  await p.locator('nav.mainnav a[href="#advisor"]').click();
  await p.getByTestId('advisor-generate').click();
  await p.screenshot({ path: 'out/screenshots/ap04_advisor.png', fullPage: true });
  console.log('errors', errors);
  await b.close();
})();
