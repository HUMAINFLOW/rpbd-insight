/** AP02.1 – E2E-Nachweise zu F-06 bis F-08 und den ergänzenden Absicherungen (Nachtrag N4). */
import { expect, test, type Page } from '@playwright/test';
import { demoProject } from '../src/app/demo';
import { serializeWorkbook } from '../src/app/projectFile';
import { DEFAULT_SETTINGS } from '../src/app/settings';
import { fixedCohort } from '../src/engine/cohort';
import { fmtPercent, fmtPp } from '../src/ui/format';
import { APP_URL, clean, nav, open } from './helpers';

const svcRow = (page: Page, year: number) => page.locator(`[data-testid="results-table"] tr[data-group="DEMO-SVC"][data-year="${year}"]`);

test.describe('F-06 – Kohortendarstellung konsistent', () => {
  test('feste Kohorte: Diagramm, Δ, Tabelle, Intervall-Δ und Zusammenfassung zeigen dieselbe Grundlage (Kundenservice 2026)', async ({ page }) => {
    const w = await open(page);
    const ref = fixedCohort(demoProject('de'), 'DEMO-SVC', 2022, 2026);
    const y26 = ref.years.find((y) => y.year === 2026)!;
    const pct = fmtPercent(y26.rpbd, 'de');
    expect(pct).toBe('22,2 %');
    await page.getByTestId('start-demo').click();
    await nav(page, 'Analyse');
    for (const g of ['Laboranalytik', 'Logistikplanung', 'Softwareentwicklung']) await page.getByRole('checkbox', { name: g }).uncheck({ force: true });
    await page.getByRole('radio', { name: 'Feste Kohorte' }).check({ force: true });
    await expect(page.locator('h2.headline')).toContainText('Feste Kohorte');
    // Jede Darstellung nennt ihre Grundlage
    const lines = page.getByTestId('basis-line');
    expect(await lines.count()).toBeGreaterThanOrEqual(5);
    await expect(page.locator('.hh:has(#ts-h) + [data-testid="basis-line"]')).toContainText('feste Kohorte 2022–2026');
    // Diagramm (Tastatur bis 2026)
    await page.getByRole('img', { name: /Liniendiagramm/ }).focus();
    for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight');
    await expect(page.locator('#ts-tip')).toContainText(`${pct} (n = 11)`);
    // Ergebnistabelle
    await expect(svcRow(page, 2026).locator('[data-col="value"]')).toHaveText(pct);
    await expect(svcRow(page, 2026).locator('[data-col="n"]')).toHaveText('11');
    await expect(page.getByTestId('results-table')).not.toContainText('44,8');
    // Intervall-Δ der festen Kohorte
    const iv = page.getByTestId('interval-table');
    await expect(iv).toContainText(fmtPp(ref.cumulative, 'de'));
    await expect(iv).toContainText(String(ref.members));
    // Zusammenfassung
    const sum = page.locator('section.summary p[data-group="DEMO-SVC"]');
    await expect(sum).toContainText(`feste Kohorte (${ref.members} Personen)`);
    await expect(sum).toContainText(pct);
    await expect(sum).not.toContainText('44,8');
    // Bewusst abweichende Sichten weisen ihre Grundlage aus
    await expect(page.getByTestId('band-unavailable')).toBeVisible();
    await expect(page.locator('.hh:has(#coh-h) + [data-testid="basis-line"]')).toContainText('bewusst nebeneinander');
    clean(w);
  });

  test('Einjahreszeitraum: aktive feste Kohorte wird mit Hinweis auf die dynamische umgestellt', async ({ page }) => {
    const w = await open(page);
    await page.getByTestId('start-demo').click();
    await nav(page, 'Analyse');
    await page.getByRole('radio', { name: 'Feste Kohorte' }).check({ force: true });
    await page.getByRole('combobox', { name: 'von', exact: true }).selectOption('2026');
    await expect(page.getByTestId('selection-adjusted')).toContainText('Die feste Kohorte braucht mindestens zwei Jahre');
    await expect(page.getByRole('radio', { name: 'Dynamische Kohorte' })).toBeChecked();
    await expect(page.getByRole('radio', { name: 'Feste Kohorte' })).toBeDisabled();
    await expect(page.locator('h2.headline')).toContainText('Dynamische Kohorte');
    await expect(svcRow(page, 2026).locator('[data-col="value"]')).toHaveText('44,8 %');
    clean(w);
  });

  test('Quantilkontrolle: Tabelle, Δ und Zusammenfassung zeigen RPBD_Q; Intervall-Δ ausdrücklich nicht verfügbar', async ({ page }) => {
    const w = await open(page);
    await page.getByTestId('start-demo').click();
    await nav(page, 'Analyse');
    await page.getByRole('radio', { name: 'Quantilkontrolle (experimentell)' }).check({ force: true });
    const head = page.locator('[data-testid="results-table"] thead');
    await expect(head).toContainText('Δ RPBD_Q');
    await expect(head).toContainText('Original-RPBD (Vergleich)');
    await expect(head).not.toContainText('Einstufung');
    await expect(page.getByTestId('interval-unavailable')).toContainText('experimentellen Indikator');
    await expect(page.locator('section.summary p[data-group="DEMO-SWE"]')).toContainText('experimentelle Indikator RPBD_Q');
    await expect(page.locator('.hh:has(#band-h) ~ [data-testid="basis-line"]')).toContainText('unabhängig von der gewählten Kennzahl');
    clean(w);
  });
});

test.describe('F-07/F-08 – Projektgrenzen und Projektdatei', () => {
  test('1.001 Gruppen: Vorschau meldet die Grenze, Übernahme gesperrt', async ({ page }) => {
    const w = await open(page);
    let csv = 'Gruppe;Mitarbeiter-ID;Jahr;Grundgehalt p.a.;Zulagen p.a.\n';
    for (let g = 0; g <= 1000; g++) csv += `G${g};P${g};2026;50.000,00;0\n`;
    await page.getByTestId('start-import').click();
    await page.getByTestId('import-file').setInputFiles({ name: 'gruppen.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
    await expect(page.getByTestId('import-errors')).toHaveText('1');
    await expect(page.locator('table.issues')).toContainText('Zu viele Vergleichsgruppen');
    await page.getByTestId('import-confirm').check();
    await expect(page.getByTestId('import-commit')).toBeDisabled();
    clean(w);
  });

  test('fehlerhafte Projektdateien werden kontrolliert abgewiesen; der Arbeitsbereich bleibt unverändert', async ({ page }) => {
    const w = await open(page);
    const text = serializeWorkbook({ project: demoProject('de'), aggregates: [], settings: DEFAULT_SETTINGS }, 't');
    await page.getByTestId('start-demo').click();
    const files: [string, Buffer, string][] = [
      ['doppelt.json', Buffer.from(text.replace('"baseCents": "', '"baseCents": "1", "baseCents": "')), 'beschädigt'],
      // AP03 (N5): Formatversion jetzt 2 – Ersetzung über das Muster, damit sie tatsächlich greift
      ['tostring.json', Buffer.from(text.replace(/"formatVersion": \d+/, '"formatVersion": {"toString":0}')), 'nicht unterstützt'],
      ['utf8.json', Buffer.concat([Buffer.from(text.slice(0, 50)), Buffer.from([0xff, 0xfe, 0xfd]), Buffer.from(text.slice(50))]), 'beschädigt']
    ];
    for (const [name, buf, msg] of files) {
      await nav(page, 'Daten');
      await page.getByRole('tab', { name: 'Projektdatei' }).click();
      await page.getByTestId('open-project').setInputFiles({ name, mimeType: 'application/json', buffer: buf });
      await expect(page.locator('table.issues'), name).toContainText(msg);
      await nav(page, 'Übersicht');
      await expect(page.locator('.basis')).toContainText('Demodaten (synthetisch)');
      await expect(page.getByRole('article', { name: 'Laboranalytik' }).locator('.figure-value')).toHaveText('28,5 %');
    }
    clean(w); // u. a.: keine unbehandelte Ausnahme (pageerror)
  });
});

test.describe('Ergänzende Absicherungen', () => {
  test('Importbestätigung: ohne Bestätigung keine Übernahme; Änderung des Zahlformats setzt die Bestätigung zurück', async ({ page }) => {
    const w = await open(page);
    const csv = 'Gruppe;Mitarbeiter-ID;Jahr;Grundgehalt p.a.;Zulagen p.a.\nA;1;2026;50.000,00;0\nA;2;2026;60.000,00;0\n';
    await page.getByTestId('start-import').click();
    await page.getByTestId('import-file').setInputFiles({ name: 'a.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
    await expect(page.getByTestId('import-commit')).toBeDisabled();
    await expect(page.getByTestId('import-confirm').locator('..')).toContainText('„Deutsch (1.234,56)“');
    await page.getByTestId('import-confirm').check();
    await expect(page.getByTestId('import-commit')).toBeEnabled();
    await page.getByRole('radio', { name: 'Je Gruppe eindeutig' }).check({ force: true });
    await expect(page.getByTestId('import-confirm')).not.toBeChecked();
    await expect(page.getByTestId('import-commit')).toBeDisabled();
    await page.getByTestId('import-confirm').check();
    await page.getByTestId('import-commit').click();
    await expect(page.getByRole('heading', { level: 1, name: 'Übersicht' })).toBeVisible();
    clean(w);
  });

  test('Aggregatmodus: Median mit halbem Cent wird angenommen und exakt angezeigt', async ({ page }) => {
    const w = await open(page);
    await page.getByTestId('start-aggregate').click();
    await page.getByLabel('Gruppe', { exact: true }).fill('Team A');
    await page.getByLabel('Jahr', { exact: true }).fill('2026');
    await page.getByLabel('n', { exact: true }).fill('2');
    await page.getByLabel('Minimum', { exact: true }).fill('40.000,00');
    await page.getByLabel('Median', { exact: true }).fill('50.000,005');
    await page.getByLabel('Maximum', { exact: true }).fill('60.000,01');
    await page.getByTestId('add-aggregate').click();
    const body = page.locator('tbody');
    await expect(body).toContainText('50.000,005 €');
    await expect(body).toContainText('RPBD 40,0 %');
    clean(w);
  });

  // Ersetzt durch Abnahme AP02.1 §4.1 (N5): ohne gespeicherte Wahl immer Englisch, auch bei deutscher Browsersprache
  for (const [locale, expected] of [
    ['fr-FR', 'Understand how pay structures evolve.'],
    ['de-AT', 'Understand how pay structures evolve.'],
    ['en-GB', 'Understand how pay structures evolve.']
  ] as const) {
    test(`Startsprache ohne gespeicherte Wahl: ${locale} → Englisch`, async ({ browser }) => {
      const ctx = await browser.newContext({ locale });
      const page = await ctx.newPage();
      await page.goto(APP_URL);
      await expect(page.locator('h1')).toContainText(expected);
      await ctx.close();
    });
  }
});
