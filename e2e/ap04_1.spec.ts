/** AP04.1 – E2E: Projektdatei Version 4 mit geprüftem Protokoll (F-15), Migrationsvermerk, Hinweis beim Ersetzen (F-17). */
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { clean, nav, open } from './helpers';

test('Projektdatei: Version 4 mit Prüfsumme; beschädigtes Protokoll abgewiesen ohne Änderung; Version 2 mit Migrationsvermerk', async ({ page }) => {
  const w = await open(page);
  await page.getByTestId('start-demo').click();
  await page.locator('nav.mainnav a[href="#reports"]').click();
  await page.getByTestId('release-create').click();
  await expect(page.getByTestId('release-status')).toContainText(/R1-[0-9a-f]{8}/);
  await nav(page, 'Daten');
  await page.getByRole('tab', { name: 'Projektdatei' }).click();
  await page.getByTestId('save-ack').check();
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('save-project').click()]);
  const text = readFileSync((await download.path())!, 'utf8');
  const json = JSON.parse(text);
  expect(json.formatVersion).toBe(4);
  expect(json.privacy.ledger.digest).toMatch(/^[0-9a-f]{64}$/);

  // beschädigt: Knoten fehlen → abgewiesen, Arbeitsbereich und Freigabe unverändert
  const broken = { ...json, privacy: { ...json.privacy, ledger: { ...json.privacy.ledger, nodes: [] } } };
  await page.getByTestId('open-project').setInputFiles({ name: 'beschaedigt.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(broken)) });
  await expect(page.getByText('Die Datei wurde nicht geöffnet')).toBeVisible();
  await page.locator('nav.mainnav a[href="#reports"]').click();
  await expect(page.getByTestId('release-status')).toContainText(/R1-[0-9a-f]{8}/);

  // Version 2 (ohne Freigabehistorie): Hinweis beim Ersetzen nennt das Protokoll; danach Migrationsvermerk
  await nav(page, 'Daten');
  await page.getByRole('tab', { name: 'Projektdatei' }).click();
  const v2 = { ...json, formatVersion: 2 };
  delete (v2 as Record<string, unknown>).privacy;
  await page.getByTestId('open-project').setInputFiles({ name: 'alt.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(v2)) });
  await expect(page.getByTestId('release-log-note')).toContainText('Anzahl: 1');
  await page.getByTestId('open-confirm').click();
  await page.locator('nav.mainnav a[href="#reports"]').click();
  await expect(page.getByTestId('ledger-migrated')).toContainText('Formatversion 2');
  await expect(page.getByTestId('ledger-migrated')).toContainText('nicht erfasst');
  expect(w.external).toEqual([]);
  clean(w);
});

test('Bezeichnungen: Bestätigung gilt nur für die bestätigten Bezeichnungen (Datei mit fremder Bestätigung)', async ({ page }) => {
  const w = await open(page);
  await page.getByTestId('start-demo').click();
  await nav(page, 'Daten');
  await page.getByRole('tab', { name: 'Projektdatei' }).click();
  await page.getByTestId('save-ack').check();
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('save-project').click()]);
  const json = JSON.parse(readFileSync((await download.path())!, 'utf8'));
  json.privacy.config = { k: 10, epsilonPp: 1, from: 2022, to: 2026, groups: json.project.groups.map((g: { key: string }) => g.key), views: {}, labelMode: 'labels', labelsConfirmed: 'a'.repeat(64), aggregateConfirmed: [], scenarios: [] };
  await page.getByTestId('open-project').setInputFiles({ name: 'fremd.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(json)) });
  await page.getByTestId('open-confirm').click();
  await page.locator('nav.mainnav a[href="#reports"]').click();
  await expect(page.getByTestId('release-labels-confirm')).not.toBeChecked();
  await expect(page.getByTestId('release-labels-changed')).toBeVisible();
  await expect(page.getByTestId('release-create')).toBeDisabled();
  await page.getByTestId('release-labels-confirm').check();
  await expect(page.getByTestId('release-labels-changed')).toHaveCount(0);
  await page.getByTestId('release-create').click();
  await expect(page.getByTestId('release-status')).toContainText(/R1-[0-9a-f]{8}/);
  clean(w);
});
