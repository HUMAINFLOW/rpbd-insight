/**
 * Reproduktion F-09 (Abnahme AP02.1 §2): aktiver Tooltip des Liniendiagramms, Zeitraum per Auswahl auf ein Jahr
 * verkürzt (Maus bleibt über dem Diagramm). Ausgabe: Seitenfehler und ob ein veralteter Tooltip stehen bleibt.
 * Aufruf: PLAYWRIGHT_BROWSERS_PATH=… node tools/repro-f09.mjs <Pfad zur Offline-HTML-Datei>
 * Funktioniert gegen den alten (AP02.1) und den neuen Stand.
 */
import { chromium } from '@playwright/test';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const file = resolve(process.argv[2] ?? 'dist-offline/RPBD_INSIGHT.html');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.addInitScript(() => localStorage.setItem('rpbd-insight.ui-prefs', JSON.stringify({ lang: 'de' })));
await page.goto(pathToFileURL(file).href);
await page.getByTestId('start-demo').click();
await page.getByRole('navigation', { name: 'Hauptnavigation' }).getByRole('link', { name: 'Analyse', exact: true }).click();
const svg = page.getByRole('img', { name: /Liniendiagramm/ });
await svg.scrollIntoViewIfNeeded();
const box = await svg.boundingBox();
await page.mouse.move(box.x + box.width - 40, box.y + box.height / 2);
const before = await page.locator('#ts-tip .tt-head').textContent();
await page.getByRole('combobox', { name: 'von', exact: true }).selectOption('2026');
await page.waitForTimeout(300);
const tip = await page.locator('#ts-tip').count();
console.log(`F-09 Liniendiagramm | Tooltip vor dem Wechsel: ${before} | Zeitraum 2026–2026 | Seitenfehler: ${errors.length ? errors.join(' / ') : 'keine'} | Tooltip danach: ${tip ? 'noch sichtbar (veraltet)' : 'verfallen'}`);
await browser.close();
