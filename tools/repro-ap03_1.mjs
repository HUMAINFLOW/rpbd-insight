/**
 * Reproduktion F-10 und F-11 (AP03.1) im Browser gegen eine Offline-Datei; läuft gegen den alten (AP03) und den neuen
 * Stand. Aufruf: PLAYWRIGHT_BROWSERS_PATH=… node tools/repro-ap03_1.mjs <Pfad zur Offline-HTML-Datei>
 */
import { chromium } from '@playwright/test';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const file = resolve(process.argv[2] ?? 'dist-offline/RPBD_INSIGHT.html');
// F-11 „in einem geöffneten Projekt“: Projektdatei (Demodaten, Formatversion 2), erzeugt mit tools/repro-project.ts
const projectFile = resolve(process.argv[3] ?? 'out/repro_project.json');
const browser = await chromium.launch();
const out = [];
async function start(fromFile = false) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  await page.addInitScript(() => localStorage.setItem('rpbd-insight.ui-prefs', JSON.stringify({ lang: 'de' })));
  await page.goto(pathToFileURL(file).href);
  if (fromFile) {
    await page.locator('a[href="#open"], a:has-text("Gespeicherte Projektdatei öffnen")').first().click();
    await page.getByTestId('open-project').setInputFiles(projectFile);
    await page.waitForTimeout(300);
  } else await page.getByTestId('start-demo').click();
  await page.locator('nav.mainnav a[href="#simulation"]').click();
  return page;
}
async function part(name, fn) {
  try {
    await fn();
  } catch (e) {
    out.push(`${name} | Ablauf abgebrochen: ${String(e.message).split('\n')[0]}`);
  }
}
async function lang(page, code) {
  const sel = page.locator('[data-testid="lang-select"]');
  if ((await sel.count()) > 0) await sel.selectOption(code);
  else await page.locator(`.langswitch button[lang="${code}"]`).click();
  await page.waitForTimeout(200);
}
// F-10
await part('F-10', async () => {
  const page = await start();
  await page.getByTestId('sim-new').click();
  await page.locator('#sim-name').fill('Tarifrunde');
  await page.locator('.chips label:has-text("Kundenservice") input').check({ force: true });
  await page.locator('#rv-uniform').fill('3');
  await page.getByTestId('sim-save').click();
  await page.getByTestId('sim-new').click();
  await page.locator('#sim-name').fill('Offen');
  const savedBefore = await page.locator('[data-testid="scenario-list"] tbody tr').count();
  await lang(page, 'en');
  const savedAfter = await page.locator('[data-testid="scenario-list"] tbody tr').count();
  const draftAfter = (await page.locator('#sim-name').count()) > 0 ? await page.locator('#sim-name').inputValue() : '(kein Entwurf)';
  out.push(`F-10 Sprachwechsel DE→EN | gespeicherte Szenarien vorher ${savedBefore}, nachher ${savedAfter} | offener Entwurf nachher: ${draftAfter}`);
  await page.close();
});
// F-11
await part('F-11', async () => {
  const page = await start(true);
  await page.getByTestId('sim-new').click();
  await page.locator('.chips label:has-text("Kundenservice") input').check({ force: true });
  await page.locator('.rule input[type="radio"][value="absolute"]').first().check({ force: true });
  await page.locator('#rv-uniform').fill('1.000');
  await page.waitForTimeout(200);
  await lang(page, 'en');
  await page.locator('#rv-uniform').fill('1,50');
  await lang(page, 'de');
  const text = await page.locator('#rv-uniform').inputValue();
  const rule = (await page.locator('[data-testid="sim-table"] tbody[data-group="DEMO-SVC"] .rule-summary').count()) > 0 ? await page.locator('[data-testid="sim-table"] tbody[data-group="DEMO-SVC"] .rule-summary').textContent() : '(keine Ergebnisse)';
  const saveEnabled = await page.getByTestId('sim-save').isEnabled();
  const hint = (await page.getByTestId('foreign-format').count()) > 0 ? 'Hinweis „fremdes Zahlenformat“' : 'kein Hinweis';
  // Was würde gespeichert? (Szenario speichern, dann die Regel in der Liste/Anzeige lesen)
  let saved = '(nicht gespeichert)';
  if (saveEnabled) {
    await page.getByTestId('sim-save').click();
    await page.waitForTimeout(200);
    saved = (await page.locator('[data-testid="sim-table"] tbody[data-group="DEMO-SVC"] .rule-summary').textContent()) ?? '';
  }
  out.push(`F-11 Projektdatei; 1.000 € → EN „1,50“ → DE | Feld: „${text}“ | Ergebnis: ${rule} | Speichern möglich: ${saveEnabled} | gespeichert: ${saved} | ${hint}`);
  await page.close();
});
console.log(out.join('\n'));
await browser.close();
