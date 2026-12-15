/** Kernabläufe (Gate AP02: „Kernflows E2E; Datenqualität sichtbar; keine externen Aufrufe“). */
import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { buildXlsx, sheetXml } from '../tests/helpers/build';
import { clean, nav, noMissingKeys, open } from './helpers';

test('Demodaten: Übersicht mit Werten, Datenqualität und Analysebasis; keine externen Aufrufe', async ({ page }) => {
  const w = await open(page);
  await page.getByTestId('start-demo').click();
  await expect(page.getByRole('heading', { level: 1, name: 'Übersicht' })).toBeVisible();
  const lab = page.getByRole('article', { name: 'Laboranalytik' });
  await expect(lab.locator('.figure-value')).toHaveText('28,5 %');
  await expect(lab).toContainText('RPBD 2026, n = 25');
  await expect(lab).toContainText('−0,6 Pp');
  await expect(lab).toContainText('stabil');
  // Datenqualität sichtbar: Lücke, Strukturbruch, blockierte Gesamtvergütung
  const q = page.locator('section.quality');
  await expect(q).toContainText('Logistikplanung: keine Daten für 2024.');
  await expect(q).toContainText('Kundenservice: Strukturbruch ab 2025.');
  await expect(q).toContainText('Logistikplanung 2023: nicht berechenbar.');
  await expect(page.locator('.basis')).toContainText('Demodaten (synthetisch)');
  await expect(page.locator('.confidential')).toContainText('Analystenansicht, vertraulich');
  await noMissingKeys(page);
  clean(w);
});

test('Analyse: Filter, Basis, feste Kohorte, Quantilkontrolle, normiertes Band, Diagramm per Tastatur', async ({ page }) => {
  const w = await open(page);
  await page.getByTestId('start-demo').click();
  await nav(page, 'Analyse');
  await expect(page.locator('h2.headline')).toHaveText('RPBD 2022–2026: Gesamtvergütung, Dynamische Kohorte');
  // Diagramm per Tastatur: Fokus, Pfeiltaste → Tooltip mit Werten aller Reihen
  const chart = page.getByRole('img', { name: /Liniendiagramm/ });
  await chart.focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#ts-tip')).toContainText('2022');
  await expect(page.locator('#ts-tip')).toContainText('30,4 %');
  await page.keyboard.press('Escape');
  await expect(page.locator('#ts-tip')).toHaveCount(0);
  // Basis wechseln (gilt global)
  await page.getByRole('radio', { name: 'Grundgehalt' }).first().check({ force: true });
  await expect(page.locator('h2.headline')).toContainText('Grundgehalt');
  // feste Kohorte
  await page.getByRole('radio', { name: 'Feste Kohorte' }).check({ force: true });
  await expect(page.locator('h2.headline')).toContainText('Feste Kohorte');
  await expect(page.getByRole('radio', { name: 'Quantilkontrolle (experimentell)' })).toBeDisabled();
  await page.getByRole('radio', { name: 'Dynamische Kohorte' }).check({ force: true });
  await page.getByRole('radio', { name: 'Quantilkontrolle (experimentell)' }).check({ force: true });
  await expect(page.locator('h2.headline')).toContainText('RPBD_Q');
  // Gruppe abwählen → verschwindet aus Diagrammen und Tabellen
  await page.getByRole('checkbox', { name: 'Softwareentwicklung' }).uncheck({ force: true });
  await expect(page.locator('table.results')).not.toContainText('Softwareentwicklung');
  // Zeitraum: nur ein Jahr → kein Vorjahresvergleich, keine Kohortensicht
  await page.getByRole('combobox', { name: 'von', exact: true }).selectOption('2026');
  await expect(page.getByText('Für Vorjahresvergleiche wählen Sie mindestens zwei Jahre.')).toBeVisible();
  await page.getByRole('combobox', { name: 'von', exact: true }).selectOption('2022');
  await page.getByRole('radio', { name: 'Original-RPBD' }).check({ force: true });
  await page.getByRole('checkbox', { name: /Normiertes Band anzeigen/ }).check();
  await expect(page.getByRole('img', { name: /Banddiagramm/ })).toBeVisible();
  await expect(page.locator('section.summary')).toContainText('Laboranalytik: Die RPBD 2026 beträgt');
  await noMissingKeys(page);
  clean(w);
});

test('Import: Original-Eingabevorlage (XLSX) → Vorschau → Übernehmen → Referenzwerte §10.1', async ({ page }) => {
  const w = await open(page);
  await page.getByTestId('start-import').click();
  await page.getByTestId('import-file').setInputFiles('tests/fixtures/RPBD_Eingabevorlage.xlsx');
  // Vorschlag aus dem Dateiinhalt ist vorausgewählt; Übernahme erst nach ausdrücklicher Bestätigung (E-07, E-12)
  await expect(page.getByRole('radio', { name: 'Je Gruppe eindeutig' })).toBeChecked();
  await expect(page.getByTestId('import-errors')).toHaveText('0');
  await expect(page.getByTestId('import-commit')).toBeDisabled();
  await page.getByTestId('import-confirm').check();
  await page.getByTestId('import-commit').click();
  await expect(page.getByRole('heading', { level: 1, name: 'Übersicht' })).toBeVisible();
  await expect(page.locator('.figure-value').first()).toHaveText('33,3 %');
  await nav(page, 'Analyse');
  const rows = page.locator('table.results tbody tr');
  await expect(rows.nth(1)).toContainText('130,0 %');
  await expect(rows.nth(1)).toContainText('+94,71 Pp');
  clean(w);
});

test('Import mit Fehlern: Steuerzeichen in ID, negatives Grundgehalt → Übernahme gesperrt, Arbeitsbereich unverändert', async ({ page }) => {
  const w = await open(page);
  await page.getByTestId('start-demo').click();
  await nav(page, 'Daten');
  const csv = 'Gruppe;Mitarbeiter-ID;Jahr;Grundgehalt p.a.;Zulagen p.a.\nA;P\u00011;2026;50.000,00;0\nA;P2;2026;-5.000,00;0\nA;P3;2026;60.000,00;0\n';
  await page.getByTestId('import-file').setInputFiles({ name: 'fehler.csv', mimeType: 'text/csv', buffer: Buffer.from(csv, 'utf8') });
  await expect(page.getByTestId('import-errors')).toHaveText('2');
  await expect(page.getByTestId('import-commit')).toBeDisabled();
  await expect(page.locator('table.issues')).toContainText('Zeile 2');
  await expect(page.locator('table.issues')).toContainText('Zeile 3');
  await page.getByRole('button', { name: 'Abbrechen' }).click();
  await nav(page, 'Übersicht');
  await expect(page.locator('.basis')).toContainText('Demodaten (synthetisch)');
  clean(w);
});

test('F-05 über die Oberfläche: <si/> verschiebt keine Shared Strings', async ({ page }) => {
  const w = await open(page);
  const ss = '<?xml version="1.0" encoding="UTF-8"?><sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><si><t>Gruppe</t></si><si><t>Mitarbeiter-ID</t></si><si><t>Jahr</t></si><si><t>Grundgehalt p.a.</t></si><si><t>Zulagen p.a.</t></si><si/><si><t>X</t></si><si><t>A</t></si><si><t>MA1</t></si><si><t>MA2</t></si></sst>';
  const s = (i: number) => ({ t: 's', v: String(i) });
  const xml = sheetXml([[s(0), s(1), s(2), s(3), s(4)], [s(7), s(8), 2026, 50000, 0], [s(7), s(9), 2026, 70000, 0]]);
  await page.getByTestId('start-import').click();
  await page.getByTestId('import-file').setInputFiles({ name: 'f05.xlsx', mimeType: 'application/octet-stream', buffer: Buffer.from(buildXlsx({ sheets: [{ name: 'Daten', xml }], sharedStrings: ss })) });
  await expect(page.getByTestId('import-errors')).toHaveText('0');
  await page.getByTestId('import-confirm').check();
  await page.getByTestId('import-commit').click();
  await expect(page.getByRole('article', { name: 'A' })).toBeVisible();
  await nav(page, 'Daten');
  await page.getByRole('tab', { name: 'Erfassen und bearbeiten' }).click();
  const body = page.locator('table.editable tbody');
  await expect(body).toContainText('MA1');
  await expect(body).toContainText('MA2');
  await expect(body).not.toContainText('X');
  clean(w);
});

test('Manuelle Erfassung: Entwurf, Verstoß sichtbar, Rücknahme, Übernahme nach zentraler Validierung', async ({ page }) => {
  const w = await open(page);
  await page.getByTestId('start-manual').click();
  const add = async (g: string, id: string, y: string, base: string, allowance = '') => {
    await page.getByLabel('Gruppe', { exact: true }).first().fill(g);
    await page.getByLabel('Mitarbeiter-ID', { exact: true }).first().fill(id);
    await page.getByLabel('Jahr', { exact: true }).first().fill(y);
    await page.getByLabel('Grundgehalt p. a.', { exact: true }).first().fill(base);
    await page.getByLabel('Zulagen p. a.', { exact: true }).first().fill(allowance);
    await page.getByTestId('add-observation').click();
  };
  // Feldprüfung: mehrdeutiger Betrag wird abgewiesen, bevor er in den Entwurf gelangt
  await add('Team', 'P1', '2025', '50,000.00');
  await expect(page.locator('.field-error')).toContainText(/Betrag|mehrdeutig|ungültig/i);
  await add('Team', 'P1', '2025', '50.000,00', '0');
  await add('Team', 'P2', '2025', '70.000,00', '0');
  await add('Team', 'P2', '2025', '71.000,00', '0');
  await expect(page.locator('section.changes')).toContainText('Entwurf: 4 Änderungen');
  await page.getByTestId('draft-confirm').click();
  await expect(page.locator('section.changes')).toContainText('Nicht übernommen');
  await expect(page.locator('section.changes table.issues')).toContainText('Team, P2, 2025');
  await page.getByRole('button', { name: 'Rückgängig: Neu: Team, P2, 2025' }).last().click();
  await page.getByTestId('draft-confirm').click();
  await expect(page.locator('section.changes')).toHaveCount(0);
  await nav(page, 'Übersicht');
  await expect(page.locator('.figure-value')).toHaveText('33,3 %');
  await expect(page.locator('.basis')).toContainText('Manuelle Erfassung');
  clean(w);
});

test('Einstieg „Daten importieren“, dann Erfassen: leeres Projekt, Erfassung und Übernahme funktionieren', async ({ page }) => {
  const w = await open(page);
  await page.getByTestId('start-import').click();
  await page.getByRole('tab', { name: 'Erfassen und bearbeiten' }).click();
  await expect(page.locator('table.editable')).toContainText('Noch keine Beobachtungen');
  for (const [id, base] of [['P1', '40.000'], ['P2', '60.000']] as const) {
    await page.getByLabel('Gruppe', { exact: true }).first().fill('G');
    await page.getByLabel('Mitarbeiter-ID', { exact: true }).first().fill(id);
    await page.getByLabel('Jahr', { exact: true }).first().fill('2026');
    await page.getByLabel('Grundgehalt p. a.', { exact: true }).first().fill(base);
    await page.getByLabel('Zulagen p. a.', { exact: true }).first().fill('0');
    await page.getByTestId('add-observation').click();
  }
  await page.getByTestId('draft-confirm').click();
  await nav(page, 'Übersicht');
  await expect(page.locator('.figure-value')).toHaveText('40,0\u00a0%');
  clean(w);
});

test('Projektdatei: Speichern nur nach Bestätigung, Öffnen mit Prüfung, manipulierte Datei abgelehnt', async ({ page }) => {
  const w = await open(page);
  await page.getByTestId('start-demo').click();
  await nav(page, 'Daten');
  await page.getByRole('tab', { name: 'Projektdatei' }).click();
  await expect(page.getByTestId('save-project')).toBeDisabled();
  await page.getByTestId('save-ack').check();
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('save-project').click()]);
  expect(download.suggestedFilename()).toBe('rpbd-projekt.json');
  const text = readFileSync((await download.path())!, 'utf8');
  const json = JSON.parse(text);
  expect(json.confidentiality).toBe('CONFIDENTIAL');
  expect(json.project.observations).toHaveLength(408);
  // Alles löschen, dann wieder öffnen
  await page.getByRole('button', { name: 'Alles löschen' }).click();
  await page.getByTestId('clear-confirm').click();
  await expect(page.getByTestId('start-demo')).toBeVisible();
  await page.getByRole('link', { name: 'Gespeicherte Projektdatei öffnen' }).click();
  await page.getByTestId('open-project').setInputFiles({ name: 'rpbd-projekt.json', mimeType: 'application/json', buffer: Buffer.from(text) });
  await expect(page.getByRole('heading', { level: 1, name: 'Übersicht' })).toBeVisible();
  await expect(page.getByRole('article', { name: 'Laboranalytik' }).locator('.figure-value')).toHaveText('28,5 %');
  // Manipulierte Datei (Duplikat) → zentrale Validierung lehnt ab, Arbeitsbereich bleibt
  json.project.observations.push(json.project.observations[0]);
  await nav(page, 'Daten');
  await page.getByRole('tab', { name: 'Projektdatei' }).click();
  await page.getByTestId('open-project').setInputFiles({ name: 'kaputt.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(json)) });
  await expect(page.locator('table.issues')).toContainText('Doppelter');
  await nav(page, 'Übersicht');
  await expect(page.locator('.basis')).toContainText('Projektdatei (rpbd-projekt.json)');
  clean(w);
});

test('Aggregatmodus: Erfassung, Konsistenzprüfung, Übersicht und Analyse ohne Kohorten', async ({ page }) => {
  const w = await open(page);
  await page.getByTestId('start-aggregate').click();
  const row = async (y: string, n: string, mn: string, md: string, mx: string) => {
    await page.getByLabel('Gruppe', { exact: true }).fill('Aggregat A');
    await page.getByLabel('Jahr', { exact: true }).fill(y);
    await page.getByLabel('n', { exact: true }).fill(n);
    await page.getByLabel('Minimum', { exact: true }).fill(mn);
    await page.getByLabel('Median', { exact: true }).fill(md);
    await page.getByLabel('Maximum', { exact: true }).fill(mx);
    await page.getByRole('radio', { name: 'Gesamtvergütung' }).check({ force: true });
    await page.getByTestId('add-aggregate').click();
  };
  await row('2025', '12', '40.000', '50.000', '65.000');
  await row('2026', '12', '41.000', '52.000', '66.000');
  await row('2024', '12', '60.000', '50.000', '65.000');
  await expect(page.locator('tbody')).toContainText('Aggregatwerte widersprüchlich');
  await nav(page, 'Übersicht');
  await expect(page.locator('.figure-value')).toHaveText('48,1 %');
  await nav(page, 'Analyse');
  await expect(page.getByRole('radio', { name: 'Feste Kohorte' })).toBeDisabled();
  await expect(page.locator('h2.headline')).toContainText('Aggregatwerte');
  clean(w);
});

test('Einstellungen: Toleranz ε = 0 ändert die Einstufung; ungültige Eingabe wird abgewiesen', async ({ page }) => {
  const w = await open(page);
  await page.getByTestId('start-demo').click();
  await page.getByRole('link', { name: 'Einstellungen' }).click();
  await page.getByTestId('epsilon').fill('abc');
  await page.getByRole('button', { name: 'Übernehmen' }).click();
  await expect(page.getByText('Bitte eine Zahl zwischen 0 und 100 eingeben.')).toBeVisible();
  await page.getByTestId('epsilon').fill('0');
  await page.getByRole('button', { name: 'Übernehmen' }).click();
  await nav(page, 'Übersicht');
  await expect(page.locator('.basis')).toContainText('±0 Pp');
  await expect(page.getByRole('article', { name: 'Laboranalytik' })).toContainText('Konvergenz');
  clean(w);
});

test('Sprache: vollständige englische Oberfläche ohne fehlende Schlüssel; Demodaten-Bezeichnungen übersetzt', async ({ page }) => {
  const w = await open(page, 'en');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await noMissingKeys(page);
  await page.getByTestId('start-demo').click();
  await expect(page.getByRole('heading', { level: 1, name: 'Overview' })).toBeVisible();
  await expect(page.getByRole('article', { name: 'Laboratory analysis' }).locator('.figure-value')).toHaveText('28.5%');
  for (const n of ['Data', 'Analysis', 'Method', 'Overview']) {
    await nav(page, n);
    await noMissingKeys(page);
  }
  await page.getByRole('link', { name: 'Settings' }).click();
  await noMissingKeys(page);
  await page.getByRole('button', { name: 'DE', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'de');
  await nav(page, 'Übersicht');
  await expect(page.getByRole('article', { name: 'Laboranalytik' })).toBeVisible();
  clean(w);
});
