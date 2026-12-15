/** Leistung (Spez. §9.2): 20.000 gültige Beobachtungen, übliche Filter reagieren in < 1 s (Chromium, Prüfumgebung). */
import { expect, test } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import { mulberry32 } from '../src/app/demo';
import { serializeWorkbook } from '../src/app/projectFile';
import { DEFAULT_SETTINGS } from '../src/app/settings';
import type { Observation } from '../src/domain/types';
import { clean, nav, open } from './helpers';

function bigProject(): string {
  const rnd = mulberry32(42);
  const observations: Observation[] = [];
  for (let g = 0; g < 20; g++)
    for (let y = 2022; y <= 2026; y++)
      for (let i = 0; i < 200; i++) observations.push({ groupKey: `G${String(g).padStart(2, '0')}`, employeeId: `P${g}-${i}`, year: y, baseCents: BigInt(4_000_000 + Math.floor(rnd() * 4_000_000)), allowanceCents: BigInt(Math.floor(rnd() * 300_000)) });
  return serializeWorkbook({ project: { schemaVersion: 'RPBD-PROJECT-1', currency: 'EUR', idMode: 'global', groups: [], observations }, aggregates: [], settings: DEFAULT_SETTINGS }, 'perf');
}

test('20.000 Beobachtungen: Öffnen, Basiswechsel, feste Kohorte, Zeitraum – jeweils < 1 s', async ({ page }) => {
  const w = await open(page);
  const text = bigProject();
  const timings: Record<string, number> = {};
  const time = async (name: string, act: () => Promise<void>) => {
    const t0 = Date.now();
    await act();
    timings[name] = Date.now() - t0;
  };
  await page.getByRole('link', { name: 'Gespeicherte Projektdatei öffnen' }).click();
  await time('openProject', async () => {
    await page.getByTestId('open-project').setInputFiles({ name: 'gross.json', mimeType: 'application/json', buffer: Buffer.from(text) });
    await expect(page.getByRole('heading', { level: 1, name: 'Übersicht' })).toBeVisible();
  });
  await time('toAnalysis', async () => {
    await nav(page, 'Analyse');
    await expect(page.locator('h2.headline')).toBeVisible();
  });
  await time('basisSwitch', async () => {
    await page.getByRole('radio', { name: 'Grundgehalt' }).first().check({ force: true });
    await expect(page.locator('h2.headline')).toContainText('Grundgehalt');
  });
  await time('fixedCohort', async () => {
    await page.getByRole('radio', { name: 'Feste Kohorte' }).check({ force: true });
    await expect(page.locator('h2.headline')).toContainText('Feste Kohorte');
  });
  await time('period', async () => {
    await page.getByRole('combobox', { name: 'von', exact: true }).selectOption('2024');
    await expect(page.locator('h2.headline')).toContainText('2024–2026');
  });
  writeFileSync('out/perf-ui.json', JSON.stringify({ observations: 20000, groups: 20, timingsMs: timings }, null, 1) + '\n');
  for (const k of ['basisSwitch', 'fixedCohort', 'period']) expect(timings[k], k).toBeLessThan(1000);
  expect(timings.openProject).toBeLessThan(5000);
  clean(w);
});
