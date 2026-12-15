/**
 * E2E-Tests der Offline-Einzeldatei (dist-offline/RPBD_INSIGHT.html) über file://.
 * Browser: Chromium (in der Prüfumgebung verfügbar). Firefox/WebKit sind in AP05 nachzuweisen (Spez. §10.3).
 */
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list'], ['json', { outputFile: 'out/e2e-results.json' }]],
  use: { browserName: 'chromium', locale: 'de-DE', viewport: { width: 1440, height: 1000 }, acceptDownloads: true }
});
