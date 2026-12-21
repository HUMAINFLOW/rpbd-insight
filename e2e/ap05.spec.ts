/**
 * AP05: Startseite (Problem zuerst, synthetisches Beispiel aus der Engine), Marke und externe Verweise, Footer auf
 * allen Seiten, Lizenzen-Seite, Englisch als Standardsprache.
 */
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { APP_URL, clean, nav, noMissingKeys, open } from './helpers';

const LANGS = ['en', 'de', 'hr', 'es', 'nl', 'fr', 'it'] as const;
const EXTERNAL = ['https://www.humainflow.com', 'https://humainflow.com/impressum.html', 'https://humainflow.com/privacy.html', 'https://doi.org/10.58257/IJPREMS50931', 'https://www.ijprems.com/downloads/papers/6960b49b7d63e.pdf'];

// Hermetisch: Namensauflösung im Testbrowser ausgeschaltet, damit der Klicktest auf einen externen Verweis keine
// Verbindung aufbaut (auch keine spekulative Vorverbindung des neuen Tabs).
test.use({ launchOptions: { args: ['--host-resolver-rules=MAP * ~NOTFOUND'] } });

test.describe('AP05 – Startseite, Marke, Footer', () => {
  test('Erstaufruf ohne gespeicherte Wahl: englische Leitbotschaft, Beispielwerte aus der Engine, synthetisch gekennzeichnet', async ({ browser }) => {
    const ctx = await browser.newContext({ locale: 'de-DE' });
    const page = await ctx.newPage();
    await page.goto(APP_URL);
    await expect(page.locator('h1')).toHaveText('Understand how pay structures evolve.');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.getByTestId('example-badge')).toHaveText('Synthetic method example');
    const table = page.locator('.rx-table');
    for (const v of ['€40,000', '€50,000', '€60,000', '€70,000', '€20,000', '40.0%', '33.3%']) await expect(table).toContainText(v);
    await expect(page.locator('.rx-takeaway')).toContainText('−6.7 pp');
    await expect(page.locator('.rx-takeaway')).toContainText('does not show that pay has become fairer');
    // Reihenfolge: Anwendungsproblem und Beispiel vor Methode und Publikation
    const order = await page.evaluate(() => ['.hero', '.start-example', '.start-areas', '.entries', '.start-method'].map((s) => document.querySelector(s)!.getBoundingClientRect().top));
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    await ctx.close();
  });

  test('Externe Verweise: nur feste Ziele, neuer Tab, noopener/noreferrer, kein Referrer, sichtbarer Hinweis für Screenreader', async ({ page }) => {
    const w = await open(page, 'en');
    const check = async (): Promise<string[]> => {
      const links = await page.locator('a[target="_blank"]:not([download])').evaluateAll((as) => as.map((a) => ({ href: a.getAttribute('href')!, rel: a.getAttribute('rel'), rp: a.getAttribute('referrerpolicy'), sr: a.querySelector('.sr-only')?.textContent ?? '' })));
      for (const l of links) {
        expect(EXTERNAL).toContain(l.href);
        expect(l.rel).toBe('noopener noreferrer external');
        expect(l.rp).toBe('no-referrer');
        expect(l.sr).toContain('opens in a new tab');
      }
      // jeder Verweis nach außen öffnet einen neuen Tab (kein anderes http(s)-Ziel im Dokument)
      const all = await page.locator('a[href^="http"]').count();
      expect(all).toBe(links.length);
      return links.map((l) => l.href);
    };
    const onStart = await check();
    expect(onStart).toContain('https://www.humainflow.com');
    expect(onStart).toContain('https://humainflow.com/impressum.html');
    expect(onStart).toContain('https://humainflow.com/privacy.html');
    expect(onStart).toContain('https://www.ijprems.com/downloads/papers/6960b49b7d63e.pdf');
    // Kopfzeile: Marke ohne Verweis nach außen
    expect(await page.locator('header.masthead a[href^="http"]').count()).toBe(0);
    await page.getByTestId('start-demo').click();
    for (const r of ['Overview', 'Analysis', 'Simulation', 'Reports', 'AI Advisor', 'Method']) {
      await nav(page, r);
      await expect(page.getByTestId('footer')).toBeVisible();
      await expect(page.getByTestId('footer-lab')).toHaveAttribute('href', 'https://www.humainflow.com');
      await check();
    }
    await expect(page.getByTestId('method-lab').locator('a')).toHaveAttribute('href', 'https://www.humainflow.com');
    // Klick auf einen externen Verweis öffnet einen neuen Tab; die Anwendung bleibt unverändert geladen
    // (im Test wird der Abruf des neuen Tabs abgebrochen; geprüft werden Ziel und fehlender Referrer)
    const reqs: { url: string; referer: string | undefined }[] = [];
    await page.context().route('https://**', (r) => r.abort());
    page.context().on('request', (r) => {
      if (r.url().startsWith('https://')) reqs.push({ url: r.url(), referer: r.headers()['referer'] });
    });
    const [popup] = await Promise.all([page.waitForEvent('popup'), page.getByTestId('footer-imprint').click()]);
    await expect.poll(() => reqs.length).toBeGreaterThan(0);
    expect(reqs[0]).toEqual({ url: 'https://humainflow.com/impressum.html', referer: undefined });
    expect(await popup.evaluate(() => window.opener)).toBeNull();
    await popup.close();
    await expect(page.locator('h1')).toHaveText('Method');
    // Der Abrufversuch des neuen Tabs ist kein Datenabruf der Anwendung: Seite selbst ohne externe Anfragen
    expect(w.external.filter((u) => !EXTERNAL.includes(u))).toEqual([]);
    expect(w.errors).toEqual([]);
  });

  test('Footer-Verweise nach innen: Benutzerhandbuch, Methodik, Lizenzen – ohne Daten erreichbar', async ({ page }) => {
    const w = await open(page, 'en');
    await page.getByTestId('footer-licenses').click();
    await expect(page.locator('h1')).toHaveText('Licenses');
    for (const n of ['Preact', 'fflate', 'Source Serif 4', 'Source Sans 3']) await expect(page.locator('.licenses table')).toContainText(n);
    await expect(page.getByTestId('licenses-own')).toContainText('open-source software under the MIT License. Copyright (c) 2026 Tomislav Logara');
    await expect(page.getByTestId('licenses-own-section')).toContainText('CC BY 4.0');
    await expect(page.getByTestId('licenses-own-section')).toContainText('not covered by these licences');
    await page.getByTestId('licenses-own-section').locator('details.license-text summary').click();
    await expect(page.getByTestId('licenses-own-section').locator('pre')).toContainText('Copyright (c) 2026 Tomislav Logara');
    await expect(page.getByTestId('licenses-own-section').locator('pre')).toContainText('Permission is hereby granted');
    await page.locator('details.license-text summary').nth(1).click();
    await expect(page.locator('details.license-text pre').nth(1)).toContainText('Permission is hereby granted');
    await page.getByTestId('footer-method').click();
    await expect(page.locator('h1')).toHaveText('Method');
    await page.getByTestId('footer-guide').click();
    await expect(page.locator('h1')).toHaveText('User guide');
    await page.getByTestId('nav-guide').click();
    await expect(page.locator('h1')).toHaveText('User guide');
    clean(w);
  });

  for (const lang of LANGS) {
    test(`${lang}: Startseite und Lizenzen ohne fehlende Texte, Footer-Beschriftungen übersetzt, 390 px ohne Überlauf`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      const w = await open(page, lang);
      await noMissingKeys(page);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(0);
      const labels = await page.locator('[data-testid="footer"] nav li').allInnerTexts();
      expect(labels).toHaveLength(5);
      if (lang !== 'en') expect(labels.join('|')).not.toContain('Licenses');
      await page.getByTestId('footer-licenses').click();
      await noMissingKeys(page);
      const overflow2 = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow2).toBeLessThanOrEqual(0);
      clean(w);
    });
  }
});

test.describe('AP05 – Benutzerhandbuch in sieben Sprachen', () => {
  test.use({ bypassCSP: true }); // nur zum Einspielen von axe-core
  const axeSource = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
  const axe = async (page: Page): Promise<unknown[]> => {
    await page.addScriptTag({ content: axeSource });
    return page.evaluate(async () => {
      const r = await (window as unknown as { axe: { run(c: unknown, o: unknown): Promise<{ violations: { id: string; nodes: { target: string[] }[] }[] }> } }).axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } });
      return r.violations.map((v) => ({ id: v.id, nodes: v.nodes.slice(0, 3).map((n) => n.target.join(' ')) }));
    });
  };
  for (const lang of LANGS) {
    test(`${lang}: Handbuch ohne Daten offline erreichbar, Sprache der Oberfläche, 19 Abschnitte, Inhaltsverzeichnis, 390 px, axe ohne Befund`, async ({ page }) => {
      const w = await open(page, lang);
      await page.getByTestId('footer-guide').click();
      await expect(page.locator('.page.guide')).toHaveAttribute('lang', lang);
      await expect(page.locator('[data-testid="guide-body"] h2')).toHaveCount(19);
      await noMissingKeys(page);
      // Inhaltsverzeichnis: letzter Eintrag springt zum Abschnitt „Häufige Probleme“ und setzt den Fokus
      await page.locator('.guide-toc a').last().click();
      await expect(page.locator('#g-errors')).toBeFocused();
      expect(await axe(page), `${lang} desktop`).toEqual([]);
      await page.setViewportSize({ width: 390, height: 844 });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(0);
      expect(await axe(page), `${lang} 390`).toEqual([]);
      clean(w);
    });
  }
  test('Handbuch auch mit geladenen Daten erreichbar (Kopfzeile), Druckansicht ohne Kopfzeile, Footer und Vertraulichkeitsleiste', async ({ page }) => {
    const w = await open(page, 'en');
    await page.getByTestId('start-demo').click();
    await page.getByTestId('nav-guide').click();
    await expect(page.locator('h1')).toHaveText('User guide');
    await page.emulateMedia({ media: 'print' });
    for (const sel of ['header.masthead', '[data-testid="footer"]', '.guide-toc', '[data-testid="guide-print"]', '.confidential']) {
      const n = await page.locator(sel).count();
      if (n) await expect(page.locator(sel).first()).toBeHidden();
    }
    await expect(page.locator('[data-testid="guide-body"]')).toBeVisible();
    clean(w);
  });
});

test.describe('1.0.0 – Downloads im Benutzerhandbuch', () => {
  test('Offline-Datei: sieben PDF-Verweise auf guide/, aktuelle Sprache markiert, kein Offline-Paket, Hinweis; nicht im Druck', async ({ page }) => {
    const w = await open(page, 'de');
    await page.getByTestId('footer-guide').click();
    const box = page.getByTestId('guide-downloads');
    await expect(box.locator('h2')).toHaveText('Downloads');
    for (const [lang, code] of [['en', 'EN'], ['de', 'DE'], ['hr', 'HR'], ['es', 'ES'], ['nl', 'NL'], ['fr', 'FR'], ['it', 'IT']] as const) {
      const a = page.getByTestId(`dl-pdf-${lang}`);
      await expect(a).toHaveAttribute('href', `guide/RPBD_INSIGHT_User_Guide_${code}.pdf`);
      await expect(a).toHaveAttribute('download', `RPBD_INSIGHT_User_Guide_${code}.pdf`);
      await expect(a).toHaveAttribute('target', '_blank');
      await expect(a).toHaveAttribute('rel', 'noopener');
    }
    await expect(page.getByTestId('dl-pdf-de')).toHaveAttribute('aria-current', 'true');
    await expect(page.getByTestId('dl-offline')).toHaveCount(0);
    await expect(page.getByTestId('dl-offline-note')).toHaveText('Sie verwenden bereits die Offline-Fassung.');
    await page.emulateMedia({ media: 'print' });
    await expect(box).toBeHidden();
    clean(w);
  });
  test('Offline-Datei ist als solche gekennzeichnet und nicht indexierbar', async ({ page }) => {
    const w = await open(page, 'en');
    await expect(page.locator('meta[name="rpbd-distribution"]')).toHaveAttribute('content', 'offline');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
    clean(w);
  });
});

test.describe('AP05 – Tablet-Breiten', () => {
  for (const vp of [{ width: 768, height: 1024 }, { width: 1024, height: 768 }]) {
    test(`${vp.width}×${vp.height}: alle Seiten ohne horizontalen Überlauf`, async ({ page }) => {
      await page.setViewportSize(vp);
      const w = await open(page, 'en');
      const over = async (where: string): Promise<void> => {
        const o = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(o, where).toBeLessThanOrEqual(0);
      };
      await over('start');
      await page.getByTestId('start-demo').click();
      for (const r of ['overview', 'data', 'analysis', 'simulation', 'reports', 'advisor', 'method']) {
        await page.locator(`nav.mainnav a[href="#${r}"]`).click();
        await over(r);
      }
      await page.locator('nav.mainnav a[href="#reports"]').click();
      await page.getByTestId('release-create').click();
      for (const tab of ['Communication view', 'Reports and exports']) {
        await page.getByRole('tab', { name: tab }).click();
        await over(tab);
      }
      await page.getByTestId('nav-guide').click();
      await over('guide');
      await page.getByTestId('footer-licenses').click();
      await over('licenses');
      clean(w);
    });
  }
});
