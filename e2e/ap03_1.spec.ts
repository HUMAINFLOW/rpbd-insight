/** AP03.1 – E2E-Nachweise: F-10 bis F-12 (Vorabkorrekturen), Guide, Interpretation, sieben Sprachen (Nachtrag N6). */
import { expect, test, type Page } from '@playwright/test';
import { clean, nav, open } from './helpers';

const cell = (page: Page, group: string, metric: string, col: 'baseline' | 'scenario' | 'change') =>
  page.locator(`[data-testid="sim-table"] tbody[data-group="${group}"] tr[data-metric="${metric}"] td[data-col="${col}"]`);

async function switchLang(page: Page, code: string): Promise<void> {
  const sel = page.locator('[data-testid="lang-select"]');
  if ((await sel.count()) > 0) await sel.selectOption(code);
  else await page.getByRole('button', { name: code.toUpperCase(), exact: true }).click();
}

test.describe('F-10 – Sprachwechsel verwirft keine Szenarien', () => {
  test('gespeichertes Szenario, offener Entwurf, Ist-Daten und Einstellungen bleiben beim Sprachwechsel erhalten', async ({ page }) => {
    const w = await open(page);
    await page.getByTestId('start-demo').click();
    await nav(page, 'Simulation');
    await page.getByTestId('sim-new').click();
    await page.locator('#sim-name').fill('Tarifrunde');
    await page.getByRole('checkbox', { name: 'Kundenservice' }).check({ force: true });
    await page.locator('#rv-uniform').fill('3');
    await page.getByTestId('sim-save').click();
    await expect(page.locator('[data-testid="scenario-list"] tr[data-scenario="S1"]')).toContainText('Tarifrunde');
    // zweiter Entwurf bleibt offen
    await page.getByTestId('sim-new').click();
    await page.locator('#sim-name').fill('Offener Entwurf');
    await page.getByRole('checkbox', { name: 'Laboranalytik' }).check({ force: true });
    await page.locator('#rv-uniform').fill('2');
    // fachliche Einstellung ändern (Basis)
    await page.locator('.sim-basis').getByRole('radio', { name: 'Grundgehalt' }).check({ force: true });
    const before = await cell(page, 'DEMO-LAB', 'rpbd', 'scenario').textContent();
    await switchLang(page, 'en');
    await expect(page.locator('h1')).toHaveText('Simulation');
    await expect(page.locator('[data-testid="scenario-list"] tr[data-scenario="S1"]')).toContainText('Tarifrunde');
    await expect(page.locator('#sim-name')).toHaveValue('Offener Entwurf');
    await expect(page.locator('.sim-basis').getByRole('radio', { name: 'Base pay' })).toBeChecked();
    // gleiche Zahl, nur englisch formatiert
    await expect(cell(page, 'DEMO-LAB', 'rpbd', 'scenario')).toHaveText(before!.replace(',', '.').replace(' %', '%'));
    await switchLang(page, 'de');
    await expect(page.locator('[data-testid="scenario-list"] tr[data-scenario="S1"]')).toContainText('Tarifrunde');
    await expect(page.locator('#sim-name')).toHaveValue('Offener Entwurf');
    clean(w);
  });
});
