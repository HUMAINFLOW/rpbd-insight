/** AP03 – E2E-Nachweise: F-09 (Diagrammzustand), Simulation, Startsprache, Bandstandard (Nachtrag N5). */
import { expect, test, type Page } from '@playwright/test';
import { clean, nav, open } from './helpers';

/** Bewegt die Maus auf den rechten Rand eines Diagramms (letztes Jahr) und wartet auf den Tooltip. */
async function hoverLast(page: Page, chart: RegExp, tip: string): Promise<void> {
  const svg = page.getByRole('img', { name: chart });
  await svg.scrollIntoViewIfNeeded();
  const box = (await svg.boundingBox())!;
  await page.mouse.move(box.x + box.width - 40, box.y + box.height / 2);
  await expect(page.locator(tip)).toBeVisible();
}

test.describe('F-09 – Hover-Zustand nach Zeitraumwechsel', () => {
  test('Liniendiagramm: aktiver Tooltip, Zeitraum auf ein Jahr verkürzt → kein Fehler, kein veralteter Tooltip', async ({ page }) => {
    const w = await open(page);
    await page.getByTestId('start-demo').click();
    await nav(page, 'Analyse');
    await hoverLast(page, /Liniendiagramm/, '#ts-tip');
    await expect(page.locator('#ts-tip .tt-head')).toHaveText('2026');
    // Maus bleibt über dem Diagramm; der Zeitraum wird ohne Mausbewegung geändert (Tastatur/Auswahl)
    await page.getByRole('combobox', { name: 'von', exact: true }).selectOption('2026');
    await expect(page.locator('h2.headline')).toContainText('2026');
    expect(w.errors, 'Seitenfehler nach Zeitraumwechsel').toEqual([]);
    await expect(page.locator('#ts-tip')).toHaveCount(0);
    // Erneutes Bewegen zeigt das einzige verbleibende Jahr
    await hoverLast(page, /Liniendiagramm/, '#ts-tip');
    await expect(page.locator('#ts-tip .tt-head')).toHaveText('2026');
    clean(w);
  });

  test('Δ- und Banddiagramm: aktiver Tooltip, Zeitraum verkürzt → Tooltip verfällt statt falsches Jahr', async ({ page }) => {
    const w = await open(page);
    await page.getByTestId('start-demo').click();
    await nav(page, 'Analyse');
    await hoverLast(page, /Säulendiagramm: Veränderung/, '#delta-tip');
    await page.getByRole('combobox', { name: 'von', exact: true }).selectOption('2025');
    await expect(page.locator('#delta-tip')).toHaveCount(0);
    await page.getByRole('combobox', { name: 'von', exact: true }).selectOption('2022');
    const band = page.getByRole('img', { name: /Banddiagramm/ });
    if ((await band.count()) === 0) await page.getByRole('checkbox', { name: /Normiertes Band anzeigen/ }).check({ force: true });
    await hoverLast(page, /Banddiagramm/, '#band-tip');
    await expect(page.locator('#band-tip .tt-head')).toHaveText('2026');
    await page.getByRole('combobox', { name: 'bis', exact: true }).selectOption('2023');
    await expect(page.locator('#band-tip')).toHaveCount(0);
    clean(w);
  });
});
