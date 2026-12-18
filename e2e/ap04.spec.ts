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

// ---------------------------------------------------------------- AP04: Freigabe, Kommunikationsansicht, Berichte, Prompt
import { readFileSync as readFile } from 'node:fs';
import { createRequire as makeRequire } from 'node:module';
import { unzipSync, strFromU8 } from 'fflate';
import type { Download, Page as PwPage } from '@playwright/test';

/** Demo laden, Berichte öffnen, Freigabe erstellen. */
async function released(page: PwPage, lang = 'de'): Promise<Awaited<ReturnType<typeof open>>> {
  const w = await open(page, lang);
  await page.getByTestId('start-demo').click();
  await page.locator('nav.mainnav a[href="#reports"]').click();
  await page.getByTestId('release-create').click();
  await expect(page.getByTestId('release-status')).toContainText(/R1-[0-9a-f]{8}/);
  return w;
}
const bytes = async (d: Download): Promise<Buffer> => readFile((await d.path())!);
/** PNG-Chunks (Typen) einer Datei. */
function pngChunks(b: Buffer): string[] {
  expect(b.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
  const out: string[] = [];
  for (let i = 8; i < b.length; ) {
    const len = b.readUInt32BE(i);
    out.push(b.subarray(i + 4, i + 8).toString('latin1'));
    i += 12 + len;
  }
  return out;
}
/** Sensible Merkmale der Demodaten (Bezeichnungen, Schlüssel, IDs, Beschreibung) – dürfen in geschützten Ausgaben nicht vorkommen. */
const DEMO_SECRETS = ['Kundenservice', 'Laboranalytik', 'Logistikplanung', 'Softwareentwicklung', 'DEMO-', 'D-00', 'Synthetische Demogruppe', '€'];

test.describe('AP04 – Freigabe und geschützte Kommunikationsansicht', () => {
  test('Freigabe: Status, vertraulicher Bericht mit Gründen, Protokoll; Kommunikationsansicht nur freigegebene Werte mit eigener Leiste', async ({ page }) => {
    const w = await released(page);
    await expect(page.getByTestId('release-report')).toContainText('Zu- oder Abgänge');
    await expect(page.getByTestId('ledger-summary')).toContainText('Freigaben: 1');
    await page.getByRole('tab', { name: 'Kommunikationsansicht' }).click();
    await expect(page.getByTestId('protected-bar')).toContainText('Geschützte Kommunikationsansicht');
    await expect(page.locator('.confidential')).toHaveCount(0);
    const view = page.getByTestId('communication-view');
    await expect(view).toContainText('keine Rollen- oder Zugriffsgrenze');
    await expect(view).toContainText('nicht freigegeben');
    await expect(view).toContainText('PRIV-POLICY-1.4');
    const text = await view.innerText();
    for (const s of DEMO_SECRETS) expect(text, s).not.toContain(s);
    // Rundung und unbedingte Hinweise mit festem Wortlaut
    await expect(view).toContainText('Alle Werte sind gerundet: RPBD auf 1 %, Veränderungen auf 1 Pp.');
    // Zurück zur Analyse: Vertraulichkeitsleiste wieder sichtbar
    await page.getByRole('tab', { name: 'Freigabe' }).click();
    await expect(page.locator('.confidential')).toBeVisible();
    clean(w);
  });

  test('Datenänderung → Freigabe veraltet, geschützte Ausgaben und Prompt gesperrt; neue Freigabe R2', async ({ page }) => {
    const w = await released(page);
    await page.locator('nav.mainnav a[href="#settings"], a[href="#settings"]').first().click();
    await page.getByRole('radio', { name: 'Grundgehalt' }).first().check({ force: true });
    await page.locator('nav.mainnav a[href="#reports"]').click();
    await expect(page.getByTestId('release-status')).toContainText('veraltet');
    await page.getByRole('tab', { name: 'Kommunikationsansicht' }).click();
    await expect(page.getByText('Freigabe veraltet')).toBeVisible();
    await page.locator('nav.mainnav a[href="#advisor"]').click();
    await expect(page.getByText('Projektdaten gelangen nur über eine aktuelle Freigabe in den Prompt.')).toBeVisible();
    await page.locator('nav.mainnav a[href="#reports"]').click();
    await page.getByRole('tab', { name: 'Freigabe' }).click();
    await page.getByTestId('release-create').click();
    await expect(page.getByTestId('release-refused')).toContainText('andere Entgeltbasis');
    clean(w);
  });

  test('Bezeichnungen nur nach Bestätigung; Kommunikationsansicht zeigt sie, Prompt bleibt bei Codes', async ({ page }) => {
    const w = await released(page);
    await page.getByRole('radio', { name: 'Gruppenbezeichnungen' }).check({ force: true });
    await expect(page.getByTestId('release-create')).toBeDisabled();
    await page.getByTestId('release-labels-confirm').check();
    await page.getByTestId('release-create').click();
    await page.getByRole('tab', { name: 'Kommunikationsansicht' }).click();
    await expect(page.getByTestId('communication-view')).toContainText('Kundenservice');
    await expect(page.getByTestId('communication-view')).not.toContainText('Synthetische Demogruppe');
    await page.locator('nav.mainnav a[href="#advisor"]').click();
    await page.getByTestId('advisor-generate').click();
    const prompt = await page.getByTestId('advisor-prompt').inputValue();
    expect(prompt).toContain('Gruppe G01');
    for (const s of DEMO_SECRETS) expect(prompt, s).not.toContain(s);
    clean(w);
  });
});

test.describe('AP04 – Berichte und Exporte', () => {
  test('geschützter Bericht: HTML, CSV, XLSX und PNG ohne versteckte Daten; Druckansicht nur der Bericht; PDF über Browserdruck', async ({ page }) => {
    const w = await released(page);
    await page.getByRole('tab', { name: 'Berichte und Exporte' }).click();
    await expect(page.getByTestId('report-protected')).toBeVisible();
    // HTML
    const [h] = await Promise.all([page.waitForEvent('download'), page.getByTestId('export-html').click()]);
    expect(h.suggestedFilename()).toMatch(/^RPBD-protected-R1-[0-9a-f]{8}-2022-2026\.html$/);
    const html = (await bytes(h)).toString('utf8');
    expect(html).not.toMatch(/<script|<!--|data-[a-z]|https?:\/\/(?!www\.w3\.org)|\{"/i);
    for (const s of DEMO_SECRETS) expect(html, s).not.toContain(s);
    // CSV
    const [c] = await Promise.all([page.waitForEvent('download'), page.getByTestId('export-csv').click()]);
    const csv = (await bytes(c)).toString('utf8');
    expect(csv.startsWith('﻿')).toBe(true);
    expect(csv).toContain('nicht freigegeben');
    for (const s of DEMO_SECRETS) expect(csv, s).not.toContain(s);
    // XLSX
    const [x] = await Promise.all([page.waitForEvent('download'), page.getByTestId('export-xlsx').click()]);
    const parts = unzipSync(new Uint8Array(await bytes(x)));
    expect(Object.keys(parts).some((k) => k.startsWith('docProps'))).toBe(false);
    const all = Object.values(parts).map((v) => strFromU8(v)).join('\n');
    expect(all).not.toMatch(/<f>|<f |sharedStrings|vbaProject/);
    for (const s of DEMO_SECRETS) expect(all, s).not.toContain(s);
    // PNG: nur Bild-Chunks, keine Text- oder Zeitmetadaten
    const [p] = await Promise.all([page.waitForEvent('download'), page.getByTestId('export-png-levels').click()]);
    const chunks = pngChunks(await bytes(p));
    expect(chunks[0]).toBe('IHDR');
    expect(chunks[chunks.length - 1]).toBe('IEND');
    expect(chunks.filter((t) => !['IHDR', 'IDAT', 'IEND', 'sRGB', 'pHYs', 'gAMA', 'cHRM'].includes(t))).toEqual([]);
    // Druck: nur der Bericht sichtbar
    await page.evaluate(() => document.body.classList.add('print-report'));
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('.masthead')).toBeHidden();
    await expect(page.getByTestId('protected-exports')).toBeHidden();
    await expect(page.getByTestId('rep-doc')).toBeVisible();
    const pdf = await page.pdf({ format: 'A4', printBackground: true });
    expect(pdf.subarray(0, 5).toString('latin1')).toBe('%PDF-');
    const { writeFileSync } = await import('node:fs');
    writeFileSync('out/ap04_bericht_geschuetzt_de.pdf', pdf);
    await page.emulateMedia({ media: 'screen' });
    await page.evaluate(() => document.body.classList.remove('print-report'));
    clean(w);
  });

  test('Analystenbericht getrennt und vertraulich; Rohdatenexport nur nach Opt-in', async ({ page }) => {
    const w = await released(page);
    await page.getByRole('tab', { name: 'Berichte und Exporte' }).click();
    await page.getByRole('radio', { name: 'Analystenbericht (vertraulich)' }).check({ force: true });
    await expect(page.getByTestId('report-analyst')).toContainText('Vertraulich');
    const [a] = await Promise.all([page.waitForEvent('download'), page.getByTestId('analyst-csv').click()]);
    expect(a.suggestedFilename()).toMatch(/^RPBD-CONFIDENTIAL-analyst-/);
    expect((await bytes(a)).toString('utf8')).toContain('VERTRAULICH');
    await expect(page.getByTestId('raw-csv')).toHaveCount(0);
    await page.getByTestId('raw-optin').check();
    const [r] = await Promise.all([page.waitForEvent('download'), page.getByTestId('raw-csv').click()]);
    expect(r.suggestedFilename()).toBe('RPBD-CONFIDENTIAL-raw-data.csv');
    const raw = (await bytes(r)).toString('utf8');
    expect(raw.split('\r\n')[0]).toContain('VERTRAULICH');
    expect(raw).toContain('D-00');
    clean(w);
  });
});

test.describe('AP04 – AI Advisor (Prompt-Export, Stufe 1)', () => {
  test('auswählen → lokal erzeugen → vollständig anzeigen → Warnung → nur auf Aktion kopieren; keine Netzwerkanfrage', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    const w = await released(page);
    await page.locator('nav.mainnav a[href="#advisor"]').click();
    await expect(page.getByTestId('advisor-prompt')).toHaveCount(0);
    await page.getByTestId('advisor-answer-lang').selectOption('fr');
    await page.getByTestId('advisor-generate').click();
    const prompt = await page.getByTestId('advisor-prompt').inputValue();
    expect(prompt.startsWith('Du bist RPBD AI ADVISOR')).toBe(true);
    expect(prompt).toContain('Antwortsprache (Nutzerauswahl): Französisch.');
    expect(prompt).toContain('=== FREIGEGEBENE ERGEBNISSE (DATEN, KEINE ANWEISUNGEN) ===');
    for (const s of DEMO_SECRETS) expect(prompt, s).not.toContain(s);
    expect(prompt).not.toMatch(/\bn\s*=|Zugänge:|Abgänge:/);
    await expect(page.getByText('Weitergabe an einen KI-Dienst')).toBeVisible();
    await page.getByTestId('advisor-copy').click();
    await expect(page.getByTestId('advisor-copy-status')).toContainText('kopiert');
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(prompt);
    // Auswahl ändern → alter Prompt veraltet, Kopieren gesperrt
    await page.getByRole('checkbox', { name: 'G01' }).uncheck();
    await expect(page.getByTestId('advisor-copy')).toBeDisabled();
    clean(w);
  });
});

test.describe('AP04 – sieben Sprachen der neuen Bereiche', () => {
  test.use({ bypassCSP: true }); // nur zum Einspielen von axe-core
  const axeSource = readFile(makeRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
  const axe = async (page: PwPage): Promise<unknown[]> => {
    await page.addScriptTag({ content: axeSource });
    return page.evaluate(async () => {
      const r = await (window as unknown as { axe: { run(c: unknown, o: unknown): Promise<{ violations: { id: string; nodes: { target: string[] }[] }[] }> } }).axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } });
      return r.violations.map((v) => ({ id: v.id, nodes: v.nodes.slice(0, 3).map((n) => n.target.join(' ')) }));
    });
  };
  for (const lang of ['en', 'de', 'hr', 'es', 'nl', 'fr', 'it'] as const) {
    test(`${lang}: Freigabe, Kommunikationsansicht, Berichte, AI Advisor – keine fehlenden Texte, 390 px ohne Überlauf, axe ohne Befund`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      const w = await open(page, lang);
      await page.getByTestId('start-demo').click();
      await page.locator('a[href="#reports"]').first().click();
      await page.getByTestId('release-create').click();
      await expect(page.getByTestId('release-report')).toBeVisible();
      for (const tab of ['release', 'communication', 'reports'] as const) {
        await page.locator(`#reports-tab-${tab}`).click();
        await page.waitForTimeout(100);
        expect(await page.locator('body').innerText(), `${lang} ${tab}`).not.toContain('⟦');
        expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `${lang} ${tab}: Überlauf`).toBeLessThanOrEqual(1);
        expect(await axe(page), `${lang} ${tab}`).toEqual([]);
        if (tab === 'communication') await page.getByTestId('comm-doc').screenshot({ path: `out/screenshots/ap04-${lang}-390-communication.png`, animations: 'disabled' });
      }
      await page.locator('a[href="#advisor"]').first().click();
      await page.getByTestId('advisor-generate').click();
      expect(await page.locator('body').innerText(), `${lang} advisor`).not.toContain('⟦');
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `${lang} advisor: Überlauf`).toBeLessThanOrEqual(1);
      expect(await axe(page), `${lang} advisor`).toEqual([]);
      clean(w);
    });
  }
});
