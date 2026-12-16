/** AP03.1 – E2E-Nachweise: F-10 bis F-12 (Vorabkorrekturen), Guide, Interpretation, sieben Sprachen (Nachtrag N6). */
import { expect, test, type Page } from '@playwright/test';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { clean, nav, open } from './helpers';

const cell = (page: Page, group: string, metric: string, col: 'baseline' | 'scenario' | 'change') =>
  page.locator(`[data-testid="sim-table"] tbody[data-group="${group}"] tr[data-metric="${metric}"] td[data-col="${col}"]`);

async function switchLang(page: Page, code: string): Promise<void> {
  const sel = page.locator('[data-testid="lang-select"]');
  if ((await sel.count()) > 0) await sel.selectOption(code);
  else await page.getByRole('button', { name: code.toUpperCase(), exact: true }).click();
}

test.describe('F-10 – Sprachwechsel verwirft keine Szenarien', () => {
  test('gespeichertes Szenario, offener Entwurf, Ist-Daten und Einstellungen bleiben beim Sprachwechsel erhalten', async ({ page }) => {
    const w = await open(page);
    await page.getByTestId('start-demo').click();
    await nav(page, 'Simulation');
    await page.getByTestId('sim-new').click();
    await page.locator('#sim-name').fill('Tarifrunde');
    await page.getByRole('checkbox', { name: 'Kundenservice' }).check({ force: true });
    await page.locator('#rv-uniform').fill('3');
    await page.getByTestId('sim-save').click();
    await expect(page.locator('[data-testid="scenario-list"] tr[data-scenario="S1"]')).toContainText('Tarifrunde');
    // zweiter Entwurf bleibt offen
    await page.getByTestId('sim-new').click();
    await page.locator('#sim-name').fill('Offener Entwurf');
    await page.getByRole('checkbox', { name: 'Laboranalytik' }).check({ force: true });
    await page.locator('#rv-uniform').fill('2');
    // fachliche Einstellung ändern (Basis)
    await page.locator('.sim-basis').getByRole('radio', { name: 'Grundgehalt' }).check({ force: true });
    const before = await cell(page, 'DEMO-LAB', 'rpbd', 'scenario').textContent();
    await switchLang(page, 'en');
    await expect(page.locator('h1')).toHaveText('Simulation');
    await expect(page.locator('[data-testid="scenario-list"] tr[data-scenario="S1"]')).toContainText('Tarifrunde');
    await expect(page.locator('#sim-name')).toHaveValue('Offener Entwurf');
    await expect(page.locator('.sim-basis').getByRole('radio', { name: 'Base pay' })).toBeChecked();
    // gleiche Zahl, nur englisch formatiert
    await expect(cell(page, 'DEMO-LAB', 'rpbd', 'scenario')).toHaveText(before!.replace(',', '.').replace(' %', '%'));
    await switchLang(page, 'de');
    await expect(page.locator('[data-testid="scenario-list"] tr[data-scenario="S1"]')).toContainText('Tarifrunde');
    await expect(page.locator('#sim-name')).toHaveValue('Offener Entwurf');
    clean(w);
  });
});

test.describe('F-11 – lokalisierte Eingaben bleiben synchron', () => {
  test('Szenario der Gegenprüfung: 1.000 € → EN „1,50“ (ungültig) → DE: bleibt ungültig, Ergebnis/Speichern gesperrt, Übernahme nur ausdrücklich', async ({ page }) => {
    const w = await open(page);
    await page.getByTestId('start-demo').click();
    await nav(page, 'Simulation');
    await page.getByTestId('sim-new').click();
    await page.locator('#sim-name').fill('Betrag');
    await page.getByRole('checkbox', { name: 'Kundenservice' }).check({ force: true });
    await page.getByRole('radio', { name: 'Betrag je Person' }).check({ force: true });
    await page.locator('#rv-uniform').fill('1.000');
    const ruleCell = page.locator('[data-testid="sim-table"] tbody[data-group="DEMO-SVC"] .rule-summary');
    await expect(ruleCell).toContainText('+1.000,00 € je Person');
    const rpbd1000 = await cell(page, 'DEMO-SVC', 'rpbd', 'scenario').textContent();
    // Englisch: gültiger Wert unverändert, nur neu formatiert
    await switchLang(page, 'en');
    await expect(page.locator('#rv-uniform')).toHaveValue('1000.00');
    await expect(ruleCell).toContainText('+€1,000.00 per person');
    // Im englischen Modus ungültiger Wert
    await page.locator('#rv-uniform').fill('1,50');
    await expect(page.getByTestId('sim-table')).toHaveCount(0);
    await expect(page.getByTestId('sim-save')).toBeDisabled();
    // Zurück auf Deutsch: Text bleibt, bleibt aber ungültig (in Englisch eingegeben); keine Berechnung mit 1.000 €
    await switchLang(page, 'de');
    await expect(page.locator('#rv-uniform')).toHaveValue('1,50');
    await expect(page.getByTestId('foreign-format')).toContainText('Zahlenformat „English“');
    await expect(page.getByTestId('sim-table')).toHaveCount(0);
    await expect(page.getByTestId('sim-save')).toBeDisabled();
    // Ausdrückliche Übernahme im deutschen Format
    await page.getByTestId('adopt-value').click();
    await expect(ruleCell).toContainText('+1,50 € je Person');
    const rpbd150 = await cell(page, 'DEMO-SVC', 'rpbd', 'scenario').textContent();
    expect(rpbd150).not.toBe(rpbd1000);
    await page.getByTestId('sim-save').click();
    await expect(page.locator('[data-testid="scenario-list"] tr[data-scenario="S1"]')).toContainText('Betrag');
    await expect(ruleCell).toContainText('+1,50 € je Person');
    clean(w);
  });
});

test.describe('F-11 – weitere lokalisierte Formulare', () => {
  test('Manuelle Erfassung: gültiger Betrag wird beim Sprachwechsel neu formatiert, ungültiger bleibt ungültig', async ({ page }) => {
    const w = await open(page);
    await page.getByTestId('start-manual').click();
    await page.getByLabel('Grundgehalt p. a.', { exact: true }).first().fill('55.000,00');
    await page.getByLabel('Zulagen p. a.', { exact: true }).first().fill('1.5');
    await switchLang(page, 'en');
    await expect(page.getByLabel('Base pay p.a.', { exact: true }).first()).toHaveValue('55000.00');
    await expect(page.getByLabel('Allowances p.a.', { exact: true }).first()).toHaveValue('1.5');
    // „1.5“ war im deutschen Format ungültig und bleibt es – obwohl es im englischen Format gültig wäre
    await expect(page.getByTestId('foreign-format')).toContainText('“Deutsch” number format');
    await page.getByLabel('Group', { exact: true }).first().fill('G');
    await page.getByLabel('Employee ID', { exact: true }).first().fill('P1');
    await page.getByLabel('Year', { exact: true }).first().fill('2026');
    await page.getByTestId('add-observation').click();
    await expect(page.locator('section.changes')).toHaveCount(0);
    await page.getByTestId('adopt-value').click();
    await page.getByTestId('add-observation').click();
    await expect(page.locator('table.editable')).toContainText('€1.50');
    clean(w);
  });
});

// ---------------------------------------------------------------- RPBD INSIGHT und RPBD GUIDE

async function scenarioDraft(page: Page): Promise<void> {
  await nav(page, 'Simulation');
  await page.getByTestId('sim-new').click();
  await page.locator('#sim-name').fill('Tarifrunde 2026');
  for (const g of ['Logistikplanung', 'Kundenservice']) await page.getByRole('checkbox', { name: g }).check({ force: true });
  await page.getByRole('radio', { name: 'Betrag je Person' }).check({ force: true });
  await page.locator('#rv-uniform').fill('1.500');
  await page.getByTestId('hire-add').click();
  await page.locator('#hg-H1').selectOption('DEMO-SVC');
  await page.locator('#hb-H1').fill('41.000');
  await page.locator('#ha-H1').fill('0');
}

test.describe('RPBD INSIGHT – Interpretation in Analyse und Simulation', () => {
  test('Analyse: Zusammenfassung je Gruppe, Vertiefung mit Belegen und Guide-Verweisen, Regelwerk-Version', async ({ page }) => {
    const w = await open(page);
    await page.getByTestId('start-demo').click();
    await nav(page, 'Analyse');
    const ins = page.getByTestId('insight-analysis');
    await expect(ins).toBeVisible();
    await expect(ins.getByTestId('insight-basis')).toContainText('Interpretiert wird die RPBD der dynamischen Kohorte von 2022 bis 2026');
    await expect(ins).toContainText('RPBD-INSIGHT-RULES-2');
    // Jede Gruppe beginnt mit der Beobachtung; Teile sind beschriftet
    const sw = ins.locator('article[data-group="DEMO-SWE"]');
    await expect(sw.locator('li').first()).toHaveAttribute('data-rule', 'C-DIR');
    await expect(sw.locator('li').first()).toContainText('als Konvergenz eingestuft');
    await expect(sw.locator('li[data-rule="C-REL-DOWN"]')).toContainText('Rechnerisch ist das nur möglich');
    // Zusammenfassung ohne Belege; Vertiefung mit Belegen und Guide-Verweis
    await expect(sw.locator('.ins-evidence')).toHaveCount(0);
    await sw.getByRole('button', { name: /Vertiefung/ }).click();
    await expect(sw.getByRole('button', { name: 'Vertiefung ausblenden' })).toHaveAttribute('aria-expanded', 'true');
    await expect(sw.locator('li[data-rule="C-DECOMP"]')).toContainText('Spannweiteneffekt');
    await expect(sw.locator('li[data-rule="C-DIR"] .ins-evidence')).toHaveText('Grundlage: RPBD 2022 · RPBD 2026');
    await sw.locator('li[data-rule="C-DIR"] .help-btn').click();
    await expect(sw.locator('li[data-rule="C-DIR"] .help-panel')).toContainText('Konvergenz, Divergenz, stabil');
    // Methodische Hinweise: keine Gleichsetzung sinkender RPBD mit Gerechtigkeit
    await expect(ins.locator('.ins-general')).toContainText('Eine niedrigere RPBD bedeutet nicht mehr Gehaltsgerechtigkeit');
    // Auswahl ändern → Interpretation folgt (ein Jahr: nur Niveau, keine Entwicklungsaussage)
    await page.getByRole('combobox', { name: 'von', exact: true }).selectOption('2026');
    await expect(ins.getByTestId('insight-basis')).toContainText('im Jahr 2026');
    await expect(ins.locator('li[data-rule="C-DIR"]')).toHaveCount(0);
    await expect(ins.locator('li[data-rule="L-LEVEL"]').first()).toContainText('Im Jahr 2026 beträgt die RPBD');
    clean(w);
  });

  test('Simulation: Interpretation des hypothetischen Vergleichs, Richtung statt Einstufung, Szenariohinweis', async ({ page }) => {
    const w = await open(page);
    await page.getByTestId('start-demo').click();
    await scenarioDraft(page);
    const ins = page.getByTestId('insight-scenario');
    await expect(ins).toBeVisible();
    await expect(ins.getByTestId('insight-basis')).toContainText('Ist 2026 → Szenario');
    const log = ins.locator('article[data-group="DEMO-LOG"]');
    await expect(log.locator('li[data-rule="C-DIR"]')).toContainText('niedriger als Ist');
    await expect(log.locator('li[data-rule="S-ABS"]')).toContainText('Ein gleicher Betrag für alle');
    const svc = ins.locator('article[data-group="DEMO-SVC"]');
    await expect(svc.locator('li[data-rule="S-ABS"]')).toHaveCount(0); // Neueinstellung: Spannweite nicht mehr allein durch die Regel bestimmt
    await expect(ins.locator('li[data-rule="C-DIR"]').first()).not.toContainText('Konvergenz');
    await expect(ins.locator('.ins-general [data-rule="G-SCEN"]')).toContainText('keine Empfehlung für einzelne Gehälter');
    // Ungültige Eingabe → kein Ergebnis und keine Interpretation (keine Interpretation unzureichender Ergebnisse)
    await page.locator('#rv-uniform').fill('1,5,0');
    await expect(page.getByTestId('sim-pending')).toBeVisible();
    await expect(page.getByTestId('insight-scenario')).toHaveCount(0);
    clean(w);
  });

  test('Guide: Verzeichnis aller Themen mit berechneten Rechenbeispielen; Glossar in sieben Sprachen', async ({ page }) => {
    const w = await open(page);
    await nav(page, 'Methode');
    const idx = page.getByTestId('guide-index');
    await expect(idx.locator('details.guide-topic')).toHaveCount(32);
    const rpbd = idx.locator('details[data-topic="rpbd"]');
    await rpbd.locator('summary').click();
    await expect(rpbd).toContainText('RPBD = 27.000 € / 56.000 € = 48,21 %');
    const q = idx.locator('details[data-topic="rpbdQ"]');
    await q.locator('summary').click();
    await expect(q).toContainText('P10 = 41.800 €, P90 = 59.400 €');
    await expect(page.getByTestId('glossary').locator('tbody tr')).toHaveCount(24);
    await expect(page.getByTestId('glossary').locator('thead th')).toHaveCount(7);
    clean(w);
  });
});

// ---------------------------------------------------------------- Sieben Sprachen

const LANGS = ['en', 'de', 'hr', 'es', 'nl', 'fr', 'it'] as const;
const num = (s: string | null): number => Number((s ?? '').replace(/[\s  %]/g, '').replace(/[.](?=\d{3}\b)/g, '').replace(',', '.'));

test.describe('Sieben Sprachen – vollständig, ohne Datenverlust, barrierefrei', () => {
  test.use({ bypassCSP: true }); // nur zum Einspielen von axe-core; die App selbst läuft mit CSP
  const axeSource = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
  const axe = async (page: Page): Promise<unknown[]> => {
    await page.addScriptTag({ content: axeSource });
    return page.evaluate(async () => {
      const r = await (window as unknown as { axe: { run(c: unknown, o: unknown): Promise<{ violations: { id: string; nodes: { target: string[] }[] }[] }> } }).axe.run(document, {
        runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] }
      });
      return r.violations.map((v) => ({ id: v.id, nodes: v.nodes.slice(0, 3).map((n) => n.target.join(' ')) }));
    });
  };

  for (const lang of LANGS) {
    test(`${lang}: alle Bereiche ohne fehlende Texte, 390 px ohne Überlauf, Interpretation und Guide vorhanden, axe ohne Befund`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await open(page, lang);
      await expect(page.locator('html')).toHaveAttribute('lang', lang);
      await expect(page.getByTestId('lang-select')).toHaveValue(lang);
      await page.getByTestId('start-demo').click();
      for (const r of ['overview', 'analysis', 'data', 'simulation', 'method', 'settings']) {
        await page.locator(`a[href="#${r}"]`).first().click();
        await page.waitForTimeout(100);
        const text = await page.locator('body').innerText();
        expect(text, `${lang} ${r}: fehlende Übersetzungsschlüssel`).not.toContain('⟦');
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow, `${lang} ${r}: horizontaler Überlauf`).toBeLessThanOrEqual(1);
        if (r === 'analysis') {
          await expect(page.getByTestId('insight-analysis').locator('article')).toHaveCount(4);
          await page.getByTestId('insight-analysis').screenshot({ path: `out/screenshots/ap03_1-${lang}-390-insight-analysis.png`, animations: 'disabled' });
          expect(await axe(page), `${lang} analysis`).toEqual([]);
        }
        if (r === 'method') {
          await expect(page.getByTestId('guide-index').locator('details')).toHaveCount(32);
          await expect(page.getByTestId('glossary').locator('thead th').first()).toHaveAttribute('lang', lang);
        }
      }
      await page.locator('a[href="#simulation"]').first().click();
      await page.getByTestId('sim-new').click();
      await page.locator('fieldset.groups-filter input[type="checkbox"]').first().check({ force: true });
      await page.locator('#rv-uniform').fill('3');
      await expect(page.getByTestId('insight-scenario')).toBeVisible();
      await page.getByTestId('insight-scenario').screenshot({ path: `out/screenshots/ap03_1-${lang}-390-insight-scenario.png`, animations: 'disabled' });
      expect(await page.locator('body').innerText()).not.toContain('⟦');
      expect(await axe(page), `${lang} simulation`).toEqual([]);
    });
  }

  test('F-11 über alle sieben Sprachen: Eingabe verlustfrei umformatiert, Ergebnis und gespeicherter Wert unverändert', async ({ page }) => {
    const w = await open(page, 'de');
    await page.getByTestId('start-demo').click();
    await nav(page, 'Simulation');
    await page.getByTestId('sim-new').click();
    await page.locator('#sim-name').fill('Sprachtest');
    await page.getByRole('checkbox', { name: 'Laboranalytik' }).check({ force: true });
    await page.locator('#rv-uniform').fill('1,5');
    const ref = num(await cell(page, 'DEMO-LAB', 'rpbd', 'scenario').textContent());
    const sumRef = await cell(page, 'DEMO-LAB', 'sum', 'scenario').textContent();
    expect(ref).toBeGreaterThan(0);
    for (const lang of ['en', 'hr', 'es', 'nl', 'fr', 'it', 'de'] as const) {
      await switchLang(page, lang);
      await expect(page.locator('html')).toHaveAttribute('lang', lang);
      await expect(page.locator('#rv-uniform')).toHaveValue(lang === 'en' ? '1.5' : '1,5');
      await expect(page.locator('#sim-name')).toHaveValue('Sprachtest');
      expect(num(await cell(page, 'DEMO-LAB', 'rpbd', 'scenario').textContent()), lang).toBe(ref);
      // Betrag: gleiche Ziffern, nur sprachgerecht gruppiert
      expect((await cell(page, 'DEMO-LAB', 'sum', 'scenario').textContent())!.replace(/\D/g, ''), lang).toBe(sumRef!.replace(/\D/g, ''));
      await expect(page.getByTestId('foreign-format')).toHaveCount(0);
    }
    await switchLang(page, 'it');
    await page.getByTestId('sim-save').click();
    // Gespeicherte Regel: derselbe Wert, in jeder Sprache sprachgerecht dargestellt
    await page.locator('[data-testid="scenario-list"] tr[data-scenario="S1"] button').first().click();
    await switchLang(page, 'nl');
    await expect(page.locator('[data-testid="sim-table"] tbody[data-group="DEMO-LAB"] .rule-summary')).toContainText('+1,5%');
    await switchLang(page, 'en');
    await expect(page.locator('[data-testid="sim-table"] tbody[data-group="DEMO-LAB"] .rule-summary')).toContainText('+1.5%');
    expect(num(await cell(page, 'DEMO-LAB', 'rpbd', 'scenario').textContent())).toBe(ref);
    clean(w);
  });
});
