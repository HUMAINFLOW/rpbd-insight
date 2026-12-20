/**
 * E2E-Tests der Offline-Einzeldatei (dist-offline/RPBD_INSIGHT.html) über file://.
 * Browser: Chromium (Playwright). AP05: PW_CHANNEL=chrome führt dieselben Tests mit dem installierten Google Chrome aus.
 * Firefox und WebKit konnten in der Prüfumgebung nicht installiert werden (Download blockiert) – siehe Release Notes.
 */
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list'], ['json', { outputFile: process.env['PW_CHANNEL'] ? `out/e2e-results-${process.env['PW_CHANNEL']}.json` : 'out/e2e-results.json' }]],
  use: { browserName: 'chromium', ...(process.env['PW_CHANNEL'] ? { channel: process.env['PW_CHANNEL'] } : {}), locale: 'de-DE', viewport: { width: 1440, height: 1000 }, acceptDownloads: true }
});
