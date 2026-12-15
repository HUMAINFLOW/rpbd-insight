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

test.describe('F-11 – lokalisierte Eingaben bleiben synchron', () => {
  test('Szenario der Gegenprüfung: 1.000 € → EN „1,50“ (ungültig) → DE: bleibt ungültig, Ergebnis/Speichern gesperrt, Übernahme nur ausdrücklich', async ({ page }) => {
    const w = await open(page);
    await page.getByTestId('start-demo').click();
    await nav(page, 'Simulation');
    await page.getByTestId('sim-new').click();
    await page.locator('#sim-name').fill('Betrag');
    await page.getByRole('checkbox', { name: 'Kundenservice' }).check({ force: true });
    await page.getByRole('radio', { name: 'Betrag je Person' }).check({ force: true });
    await page.locator('#rv-uniform').fill('1.000');
    const ruleCell = page.locator('[data-testid="sim-table"] tbody[data-group="DEMO-SVC"] .rule-summary');
    await expect(ruleCell).toContainText('+1.000,00 € je Person');
    const rpbd1000 = await cell(page, 'DEMO-SVC', 'rpbd', 'scenario').textContent();
    // Englisch: gültiger Wert unverändert, nur neu formatiert
    await switchLang(page, 'en');
    await expect(page.locator('#rv-uniform')).toHaveValue('1000.00');
    await expect(ruleCell).toContainText('+€1,000.00 per person');
    // Im englischen Modus ungültiger Wert
    await page.locator('#rv-uniform').fill('1,50');
    await expect(page.getByTestId('sim-table')).toHaveCount(0);
    await expect(page.getByTestId('sim-save')).toBeDisabled();
    // Zurück auf Deutsch: Text bleibt, bleibt aber ungültig (in Englisch eingegeben); keine Berechnung mit 1.000 €
    await switchLang(page, 'de');
    await expect(page.locator('#rv-uniform')).toHaveValue('1,50');
    await expect(page.getByTestId('foreign-format')).toContainText('Zahlenformat „English“');
    await expect(page.getByTestId('sim-table')).toHaveCount(0);
    await expect(page.getByTestId('sim-save')).toBeDisabled();
    // Ausdrückliche Übernahme im deutschen Format
    await page.getByTestId('adopt-value').click();
    await expect(ruleCell).toContainText('+1,50 € je Person');
    const rpbd150 = await cell(page, 'DEMO-SVC', 'rpbd', 'scenario').textContent();
    expect(rpbd150).not.toBe(rpbd1000);
    await page.getByTestId('sim-save').click();
    await expect(page.locator('[data-testid="scenario-list"] tr[data-scenario="S1"]')).toContainText('Betrag');
    await expect(ruleCell).toContainText('+1,50 € je Person');
    clean(w);
  });
});

test.describe('F-11 – weitere lokalisierte Formulare', () => {
  test('Manuelle Erfassung: gültiger Betrag wird beim Sprachwechsel neu formatiert, ungültiger bleibt ungültig', async ({ page }) => {
    const w = await open(page);
    await page.getByTestId('start-manual').click();
    await page.getByLabel('Grundgehalt p. a.', { exact: true }).first().fill('55.000,00');
    await page.getByLabel('Zulagen p. a.', { exact: true }).first().fill('1.5');
    await switchLang(page, 'en');
    await expect(page.getByLabel('Base pay p.a.', { exact: true }).first()).toHaveValue('55000.00');
    await expect(page.getByLabel('Allowances p.a.', { exact: true }).first()).toHaveValue('1.5');
    // „1.5“ war im deutschen Format ungültig und bleibt es – obwohl es im englischen Format gültig wäre
    await expect(page.getByTestId('foreign-format')).toContainText('“Deutsch” number format');
    await page.getByLabel('Group', { exact: true }).first().fill('G');
    await page.getByLabel('Employee ID', { exact: true }).first().fill('P1');
    await page.getByLabel('Year', { exact: true }).first().fill('2026');
    await page.getByTestId('add-observation').click();
    await expect(page.locator('section.changes')).toHaveCount(0);
    await page.getByTestId('adopt-value').click();
    await page.getByTestId('add-observation').click();
    await expect(page.locator('table.editable')).toContainText('€1.50');
    clean(w);
  });
});
