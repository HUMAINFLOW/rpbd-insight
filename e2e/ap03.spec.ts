/** AP03 – E2E-Nachweise: F-09 (Diagrammzustand), Simulation, Startsprache, Bandstandard (Nachtrag N5). */
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { demoProject } from '../src/app/demo';
import { DEFAULT_SETTINGS, toOptions } from '../src/app/settings';
import { simulate } from '../src/simulate/simulate';
import type { ScenarioSpec } from '../src/simulate/types';
import { fmtEuro, fmtPercent, fmtPp } from '../src/ui/format';
import { APP_URL, clean, nav, open } from './helpers';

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

// ---------------------------------------------------------------------------------------------
// Simulation (AP03): vollständiger Ablauf, S04, Baseline-Bindung, Projektdatei, Aggregatmodus, unbekannte Zulagen


const cell = (page: Page, group: string, metric: string, col: 'baseline' | 'scenario' | 'change') =>
  page.locator(`[data-testid="sim-table"] tbody[data-group="${group}"] tr[data-metric="${metric}"] td[data-col="${col}"]`);

/** Szenario: Kundenservice + Logistikplanung, +1.500 € je Person, eine Neueinstellung (Zulagen 0) in Kundenservice. */
const SPEC: ScenarioSpec = {
  baselineYear: 2026,
  groups: [
    { groupKey: 'DEMO-LOG', rule: { kind: 'absolute', cents: 150_000n } },
    { groupKey: 'DEMO-SVC', rule: { kind: 'absolute', cents: 150_000n } }
  ],
  hires: [{ id: 'H1', groupKey: 'DEMO-SVC', baseCents: 4_100_000n, allowanceCents: 0n }]
};

async function buildScenario(page: Page, name = 'Tarifrunde 2026'): Promise<void> {
  await nav(page, 'Simulation');
  await page.getByTestId('sim-new').click();
  await page.locator('#sim-name').fill(name);
  for (const g of ['Logistikplanung', 'Kundenservice']) await page.getByRole('checkbox', { name: g }).check({ force: true });
  await page.getByRole('radio', { name: 'Betrag je Person' }).check({ force: true });
  await page.locator('#rv-uniform').fill('1.500');
  await page.getByTestId('hire-add').click();
  await page.locator('#hg-H1').selectOption('DEMO-SVC');
  await page.locator('#hb-H1').fill('41.000');
  await page.locator('#ha-H1').fill('0');
}

test.describe('Simulation – vollständiger Ablauf', () => {
  test('Entwurf → Gegenüberstellung (Werte = Simulationsschicht) → explizit speichern → Ist-Daten unverändert', async ({ page }) => {
    const w = await open(page);
    const ref = simulate(demoProject('de'), SPEC, toOptions(DEFAULT_SETTINGS));
    const svc = ref.groups.find((g) => g.groupKey === 'DEMO-SVC')!;
    const log = ref.groups.find((g) => g.groupKey === 'DEMO-LOG')!;
    await page.getByTestId('start-demo').click();
    await buildScenario(page);
    // Kennzeichnung: hypothetisch in Grundlage, Spaltenkopf, Neueinstellung
    await expect(page.getByTestId('sim-basis-line')).toContainText('Ist-Jahr 2026 als unveränderte Baseline');
    await expect(page.getByTestId('sim-basis-line')).toContainText('Alle Szenariowerte sind hypothetisch');
    await expect(page.getByTestId('sim-table').locator('thead')).toContainText('Szenario (hypothetisch)');
    await expect(page.locator('[data-hire="H1"]')).toContainText('Neueinstellung H1 (hypothetisch)');
    // Werte exakt wie die Simulationsschicht (Oberfläche formatiert nur)
    await expect(cell(page, 'DEMO-SVC', 'n', 'scenario')).toHaveText(String(svc.scenario.n));
    await expect(cell(page, 'DEMO-SVC', 'n', 'change')).toHaveText('+1');
    await expect(cell(page, 'DEMO-SVC', 'rpbd', 'baseline')).toHaveText(fmtPercent(svc.baseline.rpbd, 'de', 2));
    await expect(cell(page, 'DEMO-SVC', 'rpbd', 'scenario')).toHaveText(fmtPercent(svc.scenario.rpbd, 'de', 2));
    await expect(cell(page, 'DEMO-SVC', 'rpbd', 'change')).toContainText(fmtPp(svc.deltaRpbd, 'de', 2));
    await expect(cell(page, 'DEMO-SVC', 'sum', 'scenario')).toHaveText(fmtEuro(svc.sum.scenarioCents, 'de'));
    await expect(cell(page, 'DEMO-LOG', 'range', 'change')).toHaveText(fmtEuro(0n, 'de'));
    await expect(cell(page, 'DEMO-LOG', 'rpbd', 'scenario')).toHaveText(fmtPercent(log.scenario.rpbd, 'de', 2));
    await expect(page.getByTestId('sim-total')).toContainText(fmtEuro(ref.total.scenarioCents, 'de'));
    await expect(page.getByTestId('sim-total')).toContainText('keine tatsächlichen Payroll-Kosten');
    // Speichern
    await page.getByTestId('sim-save').click();
    const row = page.locator('[data-testid="scenario-list"] tr[data-scenario="S1"]');
    await expect(row).toContainText('Tarifrunde 2026');
    await expect(row.locator('[data-col="status"]')).toHaveText('Baseline aktuell');
    await expect(cell(page, 'DEMO-SVC', 'rpbd', 'scenario')).toHaveText(fmtPercent(svc.scenario.rpbd, 'de', 2));
    // Ist-Daten unverändert: Übersicht und Datenbestand
    await nav(page, 'Übersicht');
    await expect(page.getByRole('article', { name: 'Kundenservice' }).locator('.figure-value')).toHaveText('44,8 %');
    await nav(page, 'Daten');
    await page.getByRole('tab', { name: 'Erfassen und bearbeiten' }).click();
    await expect(page.locator('#tbl-h')).toContainText('408');
    await page.getByRole('searchbox').fill('hyp');
    await expect(page.locator('table.editable')).not.toContainText('hyp:');
    clean(w);
  });

  test('S04: Szenario verwerfen – Baseline, Historie und Quelldaten unverändert', async ({ page }) => {
    const w = await open(page);
    await page.getByTestId('start-demo').click();
    await buildScenario(page, 'Wird verworfen');
    await expect(page.getByTestId('sim-table')).toBeVisible();
    await page.getByTestId('sim-discard').click();
    await page.getByTestId('sim-discard-confirm').click();
    await expect(page.getByTestId('sim-table')).toHaveCount(0);
    await expect(page.getByTestId('scenario-list')).toHaveCount(0);
    await expect(page.getByTestId('sim-new')).toBeVisible();
    await nav(page, 'Analyse');
    const svc26 = page.locator('[data-testid="results-table"] tr[data-group="DEMO-SVC"][data-year="2026"]');
    await expect(svc26.locator('[data-col="value"]')).toHaveText('44,8 %');
    await expect(svc26.locator('[data-col="n"]')).toHaveText('17');
    await expect(page.locator('.basis')).toContainText('Demodaten (synthetisch)');
    await expect(page.locator('.basis')).not.toContainText('geändert');
    clean(w);
  });

  test('Änderung der Ist-Daten: gespeichertes Szenario „Baseline geändert“, keine Ergebnisse; ausdrücklich neu beziehen', async ({ page }) => {
    const w = await open(page);
    await page.getByTestId('start-demo').click();
    await buildScenario(page);
    await page.getByTestId('sim-save').click();
    // Ist-Beobachtung im Baseline-Jahr einer Szenariogruppe entfernen
    await nav(page, 'Daten');
    await page.getByRole('tab', { name: 'Erfassen und bearbeiten' }).click();
    await page.locator('.table-filters select').nth(0).selectOption('DEMO-SVC');
    await page.locator('.table-filters select').nth(1).selectOption('2026');
    await page.getByRole('button', { name: /^Entfernen: .*, 2026$/ }).first().click();
    await page.getByTestId('draft-confirm').click();
    await nav(page, 'Simulation');
    const row = page.locator('[data-testid="scenario-list"] tr[data-scenario="S1"]');
    await expect(row.locator('[data-col="status"]')).toHaveText('Baseline geändert');
    await expect(page.getByTestId('baseline-changed')).toContainText('seit dem Speichern des Szenarios geändert');
    await expect(page.getByTestId('sim-table')).toHaveCount(0);
    await expect(row.getByRole('button', { name: 'Bearbeiten' })).toHaveCount(0);
    await page.getByTestId('baseline-changed').getByRole('button', { name: 'Auf aktuelle Ist-Daten beziehen' }).click();
    await expect(page.getByRole('heading', { name: 'Szenario bearbeiten' })).toBeVisible();
    await expect(cell(page, 'DEMO-SVC', 'n', 'baseline')).toHaveText('16');
    await page.getByTestId('sim-save').click();
    await expect(row.locator('[data-col="status"]')).toHaveText('Baseline aktuell');
    clean(w);
  });

  test('Projektdatei: Szenario wird gespeichert und vollständig wieder geöffnet (seit AP04.1 Formatversion 4)', async ({ page }) => {
    const w = await open(page);
    await page.getByTestId('start-demo').click();
    await buildScenario(page);
    await page.getByTestId('sim-save').click();
    await nav(page, 'Daten');
    await page.getByRole('tab', { name: 'Projektdatei' }).click();
    await page.getByTestId('save-ack').check();
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('save-project').click()]);
    const text = readFileSync((await download.path())!, 'utf8');
    const json = JSON.parse(text);
    expect(json.formatVersion).toBe(4);
    expect(json.scenarios).toHaveLength(1);
    expect(json.scenarios[0].hypothetical).toBe(true);
    expect(json.project.observations).toHaveLength(408);
    await page.getByRole('button', { name: 'Alles löschen' }).click();
    await page.getByTestId('clear-confirm').click();
    await page.getByRole('link', { name: 'Gespeicherte Projektdatei öffnen' }).click();
    await page.getByTestId('open-project').setInputFiles({ name: 'mit-szenario.json', mimeType: 'application/json', buffer: Buffer.from(text) });
    await nav(page, 'Simulation');
    await expect(page.locator('[data-testid="scenario-list"] tr[data-scenario="S1"] [data-col="status"]')).toHaveText('Baseline aktuell');
    await expect(cell(page, 'DEMO-SVC', 'n', 'scenario')).toHaveText('18');
    clean(w);
  });

  test('Unbekannte Zulagen einer Neueinstellung: TOTAL nicht berechenbar und sichtbar begründet; BASE berechenbar', async ({ page }) => {
    const w = await open(page);
    await page.getByTestId('start-demo').click();
    await buildScenario(page);
    await page.locator('#ha-H1').fill('');
    await expect(page.locator('[data-hire="H1"]')).toContainText('Leer bedeutet unbekannt, nicht 0');
    await expect(page.locator('[data-testid="sim-cores"] [data-group="DEMO-SVC"] [data-testid="sim-not-computable"]')).toContainText('Zulagen unbekannt');
    await expect(cell(page, 'DEMO-SVC', 'rpbd', 'scenario')).toHaveText('–');
    await expect(page.getByTestId('sim-total')).toContainText('Nicht verfügbar');
    await page.locator('.sim-basis').getByRole('radio', { name: 'Grundgehalt' }).check({ force: true });
    await expect(page.getByTestId('sim-basis-line')).toContainText('Grundgehalt');
    await expect(cell(page, 'DEMO-SVC', 'rpbd', 'scenario')).not.toHaveText('–');
    await expect(page.getByTestId('sim-total')).not.toContainText('Nicht verfügbar');
    clean(w);
  });

  test('Aggregatmodus: Simulation als nicht verfügbar markiert (keine Individualsimulation aus Aggregatdaten)', async ({ page }) => {
    const w = await open(page);
    await page.getByTestId('start-aggregate').click();
    await page.getByLabel('Gruppe', { exact: true }).fill('Team A');
    await page.getByLabel('Jahr', { exact: true }).fill('2026');
    await page.getByLabel('n', { exact: true }).fill('12');
    await page.getByLabel('Minimum', { exact: true }).fill('40.000,00');
    await page.getByLabel('Median', { exact: true }).fill('50.000,00');
    await page.getByLabel('Maximum', { exact: true }).fill('60.000,00');
    await page.getByTestId('add-aggregate').click();
    await nav(page, 'Simulation');
    await expect(page.getByTestId('sim-unavailable')).toContainText('Aus Aggregatdaten lassen sich keine Einzelanpassungen');
    await expect(page.getByTestId('sim-new')).toHaveCount(0);
    clean(w);
  });

  test('Hilfe: per Tastatur öffnen, Rechenbeispiel, Esc schließt und gibt den Fokus zurück', async ({ page }) => {
    const w = await open(page);
    await page.getByTestId('start-demo').click();
    await buildScenario(page);
    const btn = page.getByRole('button', { name: 'Hilfe: Anpassungsregeln' });
    await btn.focus();
    await page.keyboard.press('Enter');
    await expect(btn).toHaveAttribute('aria-expanded', 'true');
    const panel = page.getByRole('group', { name: 'Anpassungsregeln' });
    await expect(panel).toContainText('Je Gruppe höchstens eine allgemeine Erhöhung');
    await panel.getByRole('button', { name: 'Rechenbeispiel zeigen' }).click();
    await expect(panel).toContainText('30,77 %');
    await panel.getByRole('button', { name: 'Schließen' }).focus();
    await page.keyboard.press('Escape');
    await expect(panel).toHaveCount(0);
    await expect(btn).toBeFocused();
    clean(w);
  });
});

test.describe('Zustand nach Seitenwechsel (gleiche Klasse wie F-09)', () => {
  test('Einstellungen: unmittelbar nach dem Öffnen getippte Toleranz wird nicht vom ersten Effekt überschrieben (10 Durchläufe)', async ({ page }) => {
    const w = await open(page);
    await page.getByTestId('start-demo').click();
    for (let i = 0; i < 10; i++) {
      await nav(page, 'Übersicht');
      await page.getByRole('link', { name: 'Einstellungen' }).click();
      await page.getByTestId('epsilon').fill('abc');
      await page.getByRole('button', { name: 'Übernehmen' }).click();
      await expect(page.getByText('Bitte eine Zahl zwischen 0 und 100 eingeben.')).toBeVisible();
    }
    clean(w);
  });
});

test.describe('Startsprache und Diagrammstandard (Abnahme AP02.1 §4)', () => {
  test('Erstaufruf ohne gespeicherte Wahl: Englisch, auch bei deutscher Browsersprache; ausdrückliche Wahl bleibt erhalten', async ({ browser }) => {
    const ctx = await browser.newContext({ locale: 'de-DE' });
    const page = await ctx.newPage();
    await page.goto(APP_URL);
    await expect(page.locator('h1')).toContainText('Understand how pay structures evolve.');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await page.getByTestId('lang-select').selectOption('de');
    await expect(page.locator('h1')).toContainText('Verstehen, wie sich Vergütungsstrukturen entwickeln.');
    await page.reload();
    await expect(page.locator('h1')).toContainText('Verstehen, wie sich Vergütungsstrukturen entwickeln.');
    await ctx.close();
  });

  test('Normiertes Band in der Analystenansicht standardmäßig an, abschaltbar; bei fester Kohorte nicht verfügbar', async ({ page }) => {
    const w = await open(page);
    await page.getByTestId('start-demo').click();
    await nav(page, 'Analyse');
    const toggle = page.getByRole('checkbox', { name: /Normiertes Band anzeigen/ });
    await expect(toggle).toBeChecked();
    await expect(page.getByRole('img', { name: /Banddiagramm/ })).toBeVisible();
    await toggle.uncheck();
    await expect(page.getByRole('img', { name: /Banddiagramm/ })).toHaveCount(0);
    await page.getByRole('radio', { name: 'Feste Kohorte' }).check({ force: true });
    await expect(page.getByTestId('band-unavailable')).toBeVisible();
    clean(w);
  });
});
