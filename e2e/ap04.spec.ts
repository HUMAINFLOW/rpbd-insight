/** AP04 – E2E-Nachweise: Vorabkorrekturen F-13/F-14 (Regelwerk RPBD-INSIGHT-RULES-2) und Grundlage bei Quantilansicht. */
import { expect, test } from '@playwright/test';
import { clean, nav, open } from './helpers';

test.describe('F-13 – RPBD und RPBD_Q in der Oberfläche', () => {
  test('Softwareentwicklung 2024 → 2025: Beobachtung, mögliche Erklärung über die Ränder nur mit Zerlegung, Grenze der Heuristik', async ({ page }) => {
    const w = await open(page);
    await page.getByTestId('start-demo').click();
    await nav(page, 'Analyse');
    await page.getByRole('combobox', { name: 'von', exact: true }).selectOption('2024');
    await page.getByRole('combobox', { name: 'bis', exact: true }).selectOption('2025');
    const sw = page.getByTestId('insight-analysis').locator('article[data-group="DEMO-SWE"]');
    await expect(sw.locator('li[data-rule="C-QDIFF"]')).toContainText('RPBD und RPBD_Q entwickelten sich unterschiedlich');
    await expect(sw.locator('li[data-rule="C-QEDGE"]')).toContainText('lässt sich aus diesen Kennzahlen nicht feststellen');
    await expect(sw.locator('li[data-rule="C-QLIM"]')).toContainText('heuristischen Schwelle');
    await expect(sw.locator('li[data-rule="C-QCTRL"]')).toHaveCount(0);
    expect(w.external).toEqual([]);
    clean(w);
  });

  test('Quantilansicht: abweichende Grundlage der Interpretation als eigener Hinweis', async ({ page }) => {
    const w = await open(page);
    await page.getByTestId('start-demo').click();
    await nav(page, 'Analyse');
    const ins = page.getByTestId('insight-analysis');
    await expect(ins.getByTestId('insight-basis-note')).toHaveCount(0);
    await page.getByRole('radio', { name: 'Quantilkontrolle (experimentell)' }).check({ force: true });
    const note = ins.getByTestId('insight-basis-note');
    await expect(note).toBeVisible();
    await expect(note).toHaveAttribute('role', 'note');
    await expect(note).toContainText('Abweichende Grundlage');
    await expect(note).toContainText('diese Interpretation dagegen die ursprüngliche RPBD');
    clean(w);
  });
});
