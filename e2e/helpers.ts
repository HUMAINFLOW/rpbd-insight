import { expect, type Page } from '@playwright/test';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

export const APP_URL = pathToFileURL(resolve('dist-offline/RPBD_INSIGHT.html')).href;

export interface Watch {
  readonly external: string[];
  readonly errors: string[];
}

/** Öffnet die App, zählt jede Anfrage außerhalb von file:/data:/blob: und sammelt Konsolen-/Seitenfehler (inkl. CSP). */
export async function open(page: Page, lang: 'de' | 'en' = 'de'): Promise<Watch> {
  const w: Watch = { external: [], errors: [] };
  await page.route('**/*', (route) => {
    const u = route.request().url();
    if (/^(file|data|blob):/.test(u)) return route.continue();
    w.external.push(u);
    return route.abort();
  });
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') w.errors.push(m.text());
  });
  page.on('pageerror', (e) => w.errors.push(e.message));
  await page.addInitScript((l) => {
    try {
      localStorage.setItem('rpbd-insight.ui-prefs', JSON.stringify({ lang: l }));
    } catch {
      /* file:// ohne Storage */
    }
  }, lang);
  await page.goto(APP_URL);
  await expect(page.locator('h1')).toBeVisible();
  return w;
}

export async function noMissingKeys(page: Page): Promise<void> {
  const text = await page.locator('body').innerText();
  expect(text, 'fehlende Übersetzungsschlüssel').not.toContain('⟦');
}

export async function nav(page: Page, name: string): Promise<void> {
  await page.getByRole('navigation', { name: /Hauptnavigation|Main navigation/ }).getByRole('link', { name, exact: true }).click();
}

export const clean = (w: Watch): void => {
  expect(w.external, 'externe Anfragen').toEqual([]);
  expect(w.errors, 'Konsolen-/Seitenfehler').toEqual([]);
};
