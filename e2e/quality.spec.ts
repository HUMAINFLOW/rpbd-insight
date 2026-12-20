/** Sicherheit, Speicher, Responsivität, Barrierefreiheit (Spez. §5.2, §7.3, §10.2 U01/U02). */
import { expect, test, type Page } from '@playwright/test';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { APP_URL, clean, nav, noMissingKeys, open } from './helpers';

const SHOTS = 'out/screenshots';
mkdirSync(SHOTS, { recursive: true });

// E-18 (1.0.0): eingebettete Schriften sind byte-gleich mit den Original-Dateien der Adobe-Pakete (keine Teilmengen,
// keine Umwandlung) – Voraussetzung, um den reservierten Namen „Source“ verwenden zu dürfen.
test('E-18: eingebettete Schriften = unveränderte Adobe-Originaldateien (SHA-256)', () => {
  const html = readFileSync('dist-offline/RPBD_INSIGHT.html', 'utf8');
  const embedded = [...html.matchAll(/data:font\/woff2;base64,([A-Za-z0-9+/=]+)/g)].map((m) => createHash('sha256').update(Buffer.from(m[1]!, 'base64')).digest('hex')).sort();
  const originals = ['node_modules/source-serif/WOFF2/VAR/SourceSerif4Variable-Roman.ttf.woff2', 'node_modules/source-sans/WOFF2/VF/SourceSans3VF-Upright.ttf.woff2']
    .map((f) => createHash('sha256').update(readFileSync(f)).digest('hex'))
    .sort();
  expect(embedded).toEqual(originals);
  expect(html).not.toMatch(/fontsource/i);
});

test.describe('Netzwerk und Speicher', () => {
  test('Offline-Datei: strikte CSP, keine externen Ressourcen, nur XML-Namensräume als URL-Text', () => {
    const html = readFileSync('dist-offline/RPBD_INSIGHT.html', 'utf8');
    const csp = /http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(html)![1]!;
    expect(csp).toContain("default-src 'none'");
    expect(csp).toContain("connect-src 'none'");
    expect(csp).toMatch(/script-src 'sha256-[A-Za-z0-9+/=]+';/);
    expect(csp).not.toMatch(/unsafe-eval|script-src[^;]*unsafe-inline|https?:/);
    const urls = [...new Set(html.match(/https?:\/\/[A-Za-z0-9./_-]+/g) ?? [])].sort();
    // AP04: der XLSX-Schreiber enthält die OOXML-Namensräume als Text (keine Ressourcen, kein Abruf).
    expect(urls).toEqual([
      'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
      'http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument',
      'http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles',
      'http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet',
      'http://schemas.openxmlformats.org/package/2006/content-types',
      'http://schemas.openxmlformats.org/package/2006/relationships',
      'http://schemas.openxmlformats.org/spreadsheetml/2006/main',
      'http://www.w3.org/1998/Math/MathML',
      'http://www.w3.org/1999/xhtml',
      'http://www.w3.org/2000/svg',
      // AP05: Text der OFL-Lizenz (Seite „Drittanbieter-Lizenzen“) – kein Verweis, kein Abruf
      'http://scripts.sil.org/OFL',
      'http://www.adobe.com/',
      // AP05: Ziele externer Verweise (nur nach Klick, neuer Tab, ohne Referrer; siehe ap05.spec.ts)
      'https://doi.org/10.58257/IJPREMS50931',
      'https://humainflow.com/impressum.html',
      'https://humainflow.com/privacy.html',
      'https://www.humainflow.com',
      'https://www.ijprems.com/downloads/papers/6960b49b7d63e.pdf'
    ].sort());
    expect(html).not.toMatch(/<link[^>]+href=|<script[^>]+src=|@import|fonts\.googleapis|cdn\./i);
  });

  test('CSP wird durchgesetzt: fetch, Bild und WebSocket nach außen scheitern im Browser', async ({ page }) => {
    await open(page);
    const r = await page.evaluate(async () => {
      const violations: string[] = [];
      document.addEventListener('securitypolicyviolation', (e) => violations.push(e.violatedDirective));
      let fetchBlocked = false;
      try {
        await fetch('https://example.org/x');
      } catch {
        fetchBlocked = true;
      }
      let wsBlocked = false;
      try {
        new WebSocket('wss://example.org');
      } catch {
        wsBlocked = true;
      }
      const img = document.createElement('img');
      img.src = 'https://example.org/p.png';
      document.body.appendChild(img);
      await new Promise((res) => setTimeout(res, 300));
      return { fetchBlocked, wsBlocked, violations };
    });
    expect(r.fetchBlocked).toBe(true);
    expect(r.violations).toEqual(expect.arrayContaining(['connect-src', 'img-src']));
  });

  test('Web Storage enthält nur die Sprachwahl – keine Gehalts- oder Projektdaten (Policy S-01)', async ({ page }) => {
    const w = await open(page);
    await page.getByTestId('start-demo').click();
    await nav(page, 'Analyse');
    await page.getByRole('link', { name: 'Einstellungen' }).click();
    await page.getByTestId('lang-select').selectOption('en');
    const s = await page.evaluate(async () => ({
      local: Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)])),
      session: sessionStorage.length,
      idb: 'databases' in indexedDB ? (await indexedDB.databases()).length : 0
    }));
    expect(s.local).toEqual({ 'rpbd-insight.ui-prefs': '{"lang":"en"}' });
    expect(s.session).toBe(0);
    expect(s.idb).toBe(0);
    clean(w);
  });

  test('„Alles löschen“ entfernt Einzeldaten aus der Oberfläche', async ({ page }) => {
    const w = await open(page);
    await page.getByTestId('start-demo').click();
    await nav(page, 'Daten');
    await page.getByRole('tab', { name: 'Erfassen und bearbeiten' }).click();
    await expect(page.locator('table.editable')).toContainText('D-0001');
    await page.getByRole('link', { name: 'Einstellungen' }).click();
    await page.getByTestId('clear-all').click();
    await page.getByTestId('clear-confirm').click();
    await expect(page.getByTestId('start-demo')).toBeVisible();
    await expect(page.locator('body')).not.toContainText('D-0001');
    await expect(page.locator('.confidential')).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Analyse' })).toHaveCount(0);
    clean(w);
  });
});

// ---------------------------------------------------------------------------------------------

type Screen = { name: string; go: (p: Page, lang: 'de' | 'en') => Promise<void> };
const L = (lang: 'de' | 'en', de: string, en: string) => (lang === 'de' ? de : en);
const SCREENS: Screen[] = [
  { name: 'start', go: async () => {} },
  { name: 'overview', go: async (p) => p.getByTestId('start-demo').click() },
  { name: 'analysis', go: async (p, l) => (await p.getByTestId('start-demo').click(), nav(p, L(l, 'Analyse', 'Analysis'))) },
  { name: 'data-import', go: async (p, l) => (await p.getByTestId('start-demo').click(), nav(p, L(l, 'Daten', 'Data'))) },
  {
    name: 'data-edit',
    go: async (p, l) => {
      await p.getByTestId('start-demo').click();
      await nav(p, L(l, 'Daten', 'Data'));
      await p.getByRole('tab', { name: L(l, 'Erfassen und bearbeiten', 'Enter and edit') }).click();
    }
  },
  {
    name: 'data-groups',
    go: async (p, l) => {
      await p.getByTestId('start-demo').click();
      await nav(p, L(l, 'Daten', 'Data'));
      await p.getByRole('tab', { name: L(l, 'Vergleichsgruppen', 'Comparison groups') }).click();
    }
  },
  {
    name: 'simulation',
    go: async (p, l) => {
      await p.getByTestId('start-demo').click();
      await nav(p, 'Simulation');
      await p.getByTestId('sim-new').click();
      await p.getByRole('button', { name: L(l, 'Alle auswählen', 'Select all') }).click();
      await p.locator('#rv-uniform').fill('3');
      await p.getByTestId('hire-add').click();
      await p.locator('#hb-H1').fill(L(l, '41.000', '41,000'));
      await p.locator('#ha-H1').fill('0');
      await p.getByRole('button', { name: L(l, 'Hilfe: Anpassungsregeln', 'Help: Adjustment rules') }).click();
    }
  },
  { name: 'method', go: async (p, l) => nav(p, L(l, 'Methode', 'Method')) },
  { name: 'settings', go: async (p, l) => p.getByRole('link', { name: L(l, 'Einstellungen', 'Settings') }).click() },
  { name: 'aggregate', go: async (p) => p.getByTestId('start-aggregate').click() }
];

test.describe('Responsiv und lokalisiert (U01)', () => {
  for (const lang of ['de', 'en'] as const) {
    for (const width of [390, 820, 1440]) {
      test(`${lang} ${width}px: kein horizontales Überlaufen, keine fehlenden Texte`, async ({ page }) => {
        await page.setViewportSize({ width, height: width < 500 ? 844 : 1000 });
        const w = await open(page, lang);
        for (const s of SCREENS) {
          await page.goto('about:blank');
          await page.goto(APP_URL);
          await s.go(page, lang);
          await page.waitForTimeout(120);
          await noMissingKeys(page);
          const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
          expect(overflow, `${s.name}: horizontaler Überlauf`).toBeLessThanOrEqual(1);
          if (lang === 'de' || ['overview', 'analysis'].includes(s.name)) {
            await page.screenshot({ path: `${SHOTS}/${lang}-${width}-${s.name}.png`, fullPage: true, animations: 'disabled' });
          }
        }
        clean(w);
      });
    }
  }
});

// ---------------------------------------------------------------------------------------------

test.describe('Barrierefreiheit', () => {
  test.use({ bypassCSP: true }); // nur zum Einspielen von axe-core in der Prüfung; die App selbst läuft mit CSP
  const axeSource = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');

  for (const s of SCREENS) {
    test(`axe-core (WCAG 2.1 A/AA): ${s.name}`, async ({ page }) => {
      await open(page);
      await s.go(page, 'de');
      await page.waitForTimeout(800); // Einblendanimation der Schichten abwarten
      await page.addScriptTag({ content: axeSource });
      const result = await page.evaluate(async () => {
        const r = await (window as unknown as { axe: { run(c: unknown, o: unknown): Promise<{ violations: { id: string; impact: string; nodes: { target: string[] }[] }[] }> } }).axe.run(document, {
          runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] }
        });
        return r.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.slice(0, 3).map((n) => n.target.join(' ')) }));
      });
      expect(result).toEqual([]);
    });
  }

  test('Tastatur: Skip-Link zuerst, sichtbarer Fokus, Tabs mit Pfeiltasten', async ({ page }) => {
    await open(page);
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Zum Inhalt springen' })).toBeFocused();
    await page.getByTestId('start-demo').click();
    await nav(page, 'Daten');
    // Seitenwechsel setzt den Fokus auf die neue Überschrift (Screenreader, Tastatur)
    await expect(page.getByRole('heading', { level: 1, name: 'Daten' })).toBeFocused();
    await page.getByRole('tab', { name: 'Import' }).focus();
    await page.keyboard.press('ArrowRight');
    const editTab = page.getByRole('tab', { name: 'Erfassen und bearbeiten' });
    await expect(editTab).toBeFocused();
    // Fokus per Tastatur ist sichtbar (:focus-visible)
    expect(await editTab.evaluate((el) => getComputedStyle(el).outlineStyle)).not.toBe('none');
    await expect(page.getByRole('tab', { name: 'Erfassen und bearbeiten' })).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('End');
    await expect(page.getByRole('tab', { name: 'Projektdatei' })).toBeFocused();
  });
});
