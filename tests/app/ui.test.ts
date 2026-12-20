/** UI-Hilfen ohne DOM: exakte, lokalisierte Formatierung; vollständige DE/EN-Wörterbücher; Version. */
import { GENERAL, RULES } from '../../src/insight/rules';
import { WITHHELD_REASONS } from '../../src/privacy/types';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { REASON_CODES } from '../../src/domain/codes';
import { rat } from '../../src/math/rational';
import uiDe from '../../src/i18n/ui.de.json';
import uiEn from '../../src/i18n/ui.en.json';
import { fmtEuro, fmtInt, fmtPercent, fmtPp, localizeDecimal } from '../../src/ui/format';
import { safeFileName } from '../../src/ui/files';
import { translate, translator } from '../../src/ui/translate';
import { HELP_SECTIONS, HELP_TOPICS, helpKeys } from '../../src/ui/help/topics';
import { APP_VERSION } from '../../src/ui/version';

const NB = ' ';

describe('Formatierung (exakt, kaufmännisch gerundet, lokalisiert)', () => {
  it('Prozent und Prozentpunkte aus Brüchen, Grenze bei ,05 korrekt (keine Gleitkommarundung)', () => {
    expect(fmtPercent(rat(1n, 3n), 'de')).toBe(`33,3${NB}%`);
    expect(fmtPercent(rat(1n, 3n), 'en')).toBe('33.3%');
    expect(fmtPercent(rat(13n, 10n), 'de')).toBe(`130,0${NB}%`);
    // 0,00345 → 0,345 % → 0,3 % ; 0,0035 → 0,35 → 0,4 (half away from zero) ; −0,0035 → −0,4
    expect(fmtPercent(rat(35n, 10000n), 'de')).toBe(`0,4${NB}%`);
    expect(fmtPp(rat(-35n, 10000n), 'de')).toBe(`−0,4${NB}Pp`);
    expect(fmtPp(rat(947058824n, 1000000000n), 'de', 2)).toBe(`+94,71${NB}Pp`);
    expect(fmtPp(rat(-4n, 100000n), 'en')).toBe(`0.0${NB}pp`);
    expect(fmtPp(rat(0n), 'de')).toBe(`0,0${NB}Pp`);
    expect(fmtPp(null, 'de')).toBe('–');
  });
  it('Euro aus Cent und aus halben Cent (Median), Gruppierung', () => {
    expect(fmtEuro(5_500_000n, 'de')).toBe(`55.000,00${NB}€`);
    expect(fmtEuro(5_500_000n, 'en')).toBe('€55,000.00');
    expect(fmtEuro(rat(11n, 2n), 'de')).toBe(`0,06${NB}€`);
    expect(fmtEuro(123_456_789_00n, 'de', 0)).toBe(`123.456.789${NB}€`);
    expect(localizeDecimal('-1234.5', 'de')).toBe('−1.234,5');
    expect(localizeDecimal('1234', 'de')).toBe('1.234');
    expect(localizeDecimal('1234.5', 'de', false)).toBe('1234,5');
    expect(fmtInt(50000, 'de')).toBe('50.000');
  });
  it('Dateinamen für Projektdateien: nur unbedenkliche Zeichen, Endung erzwungen', () => {
    expect(safeFileName('../../etc/passwd', '.json')).toBe('etcpasswd.json');
    expect(safeFileName('Projekt „Q4“ 2026', '.json')).toBe('Projekt Q4 2026.json');
    expect(safeFileName('', '.json')).toBe('RPBD-Projekt.json');
    expect(safeFileName('x.json', '.json')).toBe('x.json');
  });
});

describe('Lokalisierung (Spez. §5.2, vollständige Übersetzungsdateien)', () => {
  const de = uiDe as Record<string, string>;
  const en = uiEn as Record<string, string>;
  const ph = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
  it('DE und EN haben dieselben Schlüssel, keine leeren Texte, dieselben Platzhalter', () => {
    expect(Object.keys(de).sort()).toEqual(Object.keys(en).sort());
    for (const k of Object.keys(de)) {
      expect(de[k]!.trim(), k).not.toBe('');
      expect(en[k]!.trim(), k).not.toBe('');
      expect(ph(en[k]!), k).toEqual(ph(de[k]!));
    }
  });
  it('jeder im UI-Code verwendete Schlüssel existiert; dynamische Schlüssel vollständig', () => {
    const SRC = new URL('../../src/ui', import.meta.url).pathname;
    const files = (d: string): string[] => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? files(join(d, f)) : /\.tsx?$/.test(f) ? [join(d, f)] : []));
    const code = files(SRC).map((f) => readFileSync(f, 'utf8')).join('\n');
    const used = new Set([...code.matchAll(/\bt\(\s*'([^']+)'/g)].map((m) => m[1]!));
    // AP04: Nachrichtenschlüssel des Dokumentmodells (msg('…')) in geschützten Ausgaben, Analystenberichten und UI
    const msgCode = [new URL('../../src/protected', import.meta.url).pathname, new URL('../../src/app', import.meta.url).pathname, SRC].flatMap(files).map((f) => readFileSync(f, 'utf8')).join('\n');
    // (Prompt-Texte stehen in src/i18n/prompt.<de|en>.json; eigener Test in tests/protected/prompt-catalog.test.ts)
    for (const m of msgCode.matchAll(/\bmsg\(\s*'([^']+)'/g)) if (!m[1]!.startsWith('prompt.')) used.add(m[1]!);
    for (const m of msgCode.matchAll(/'((?:protected|pinsight|release|reports|advisor)\.[A-Za-z0-9_.-]+)'/g)) if (m[1]! in de) used.add(m[1]!);
    // Schlüssel in Bedingungsketten (cond ? 'a.b' : cond2 ? 'c.d' : 'e.f') als Zeichenkettenliterale
    for (const m of code.matchAll(/[?:]\s*'([a-z]+(?:\.[A-Za-z0-9_]+)+)'/g)) if (m[1]! in de) used.add(m[1]!);
    const dynamic: Record<string, readonly string[]> = {
      basisName: ['BASE', 'TOTAL'],
      class: ['DIVERGENCE', 'CONVERGENCE', 'STABLE'],
      cohort: ['dynamic', 'fixed'],
      'edit.state': ['added', 'updated', 'removed'],
      change: ['add', 'update', 'remove'],
      idMode: ['global', 'perGroup'],
      locale: ['de', 'en'],
      severity: ['error', 'warning', 'info'],
      source: ['demo', 'import', 'manual', 'file', 'aggregate'],
      adjust: ['FIXED_NEEDS_TWO_YEARS', 'FIXED_NOT_IN_AGGREGATE', 'QUANTILE_NOT_FOR_FIXED', 'QUANTILE_NOT_IN_AGGREGATE', 'PERIOD_ADJUSTED'],
      basisLine: ['dynamic', 'fixed', 'aggregate'],
      'basisLine.indicator': ['original', 'quantile'],
      'sim.direction': ['lower', 'unchanged', 'higher'],
      'sim.policy': ['block', 'excludeRows'],
      // AP04: Einstufung, Richtung und Sicht geschützter Ausgaben (Localizer)
      'protected.status': ['BELOW_RESOLUTION', 'STABLE', 'CONVERGENCE', 'DIVERGENCE'],
      'protected.dir': ['BELOW_RESOLUTION', 'LOWER', 'HIGHER'],
      'protected.view': ['dynamic', 'fixed', 'aggregate'],
      'release.item': ['level', 'delta', 'scenarioLevel', 'scenarioDelta'],
      'release.scenario': ['RULE', 'HIRES', 'STALE'],
      'release.reason': WITHHELD_REASONS,
      'release.refused': ['CONFIG_INVALID', 'NO_GROUPS', 'LABELS_UNCONFIRMED', 'BASIS_LOCKED', 'LEDGER_FULL'],
      'release.warning': ['EARLIER_RELEASES', 'LEDGER_CHANGED', 'LEGACY_EXPOSURE', 'OVERLAP_UNDETECTABLE'],
      'reports.contents': ['overview', 'charts', 'changes', 'interpretation', 'scenarios', 'limitations'],
      'raw.col': ['group', 'id', 'year', 'base', 'allowance', 'basis', 'n', 'min', 'median', 'max'],
      // AP05: Startseite (vier Bereiche, Beispieltabelle, Grundsätze) und Lizenzen-Seite
      'start.areas': ['analyze', 'simulate', 'understand', 'learn'].flatMap((a) => [`${a}.t`, `${a}.d`]),
      'start.example': ['min', 'median', 'max', 'range', 'rpbd'],
      'start.p': ['local', 'confidential', 'science', 'limits'].flatMap((a) => [`${a}.t`, `${a}.d`]),
      'licenses.use': ['ui', 'zip', 'fontSerif', 'fontSans']
    };
    for (const [prefix, values] of Object.entries(dynamic)) for (const v of values) used.add(`${prefix}.${v}`);
    // Hilfethemen (AP03): Schlüssel aus dem Themenregister
    for (const t of HELP_TOPICS) for (const k of helpKeys(t)) used.add(k);
    for (const sec of HELP_SECTIONS) used.add(`method.guide.section.${sec}`);
    // Interpretation (AP03.1): ein Text je Regel (C-DIR/C-EXCL je Analyse/Szenario), Teile, Belege, Kohortennamen
    const VARIANTS: Record<string, readonly string[]> = { 'C-DIR': ['analysis', 'scenario'], 'C-EXCL': ['analysis', 'scenario'], 'L-LEVEL': ['', 'noN'], 'A-STAB': ['', 'abs'] };
    for (const id of [...RULES.map((r) => r.id), ...GENERAL.map((g) => g.id), 'NA', 'L-LEVEL', 'L-SMALLN', 'L-EXCL'])
      for (const v of VARIANTS[id] ?? ['']) used.add(v ? `insight.${id}.${v}` : `insight.${id}`);
    for (const part of ['observation', 'relation', 'explanation', 'limitation']) used.add(`insight.part.${part}`);
    for (const r of RULES) for (const f of [...r.requires, ...(r.cites ?? [])]) used.add(`insight.fact.${f.split('.')[1]}`);
    for (const c of ['dynamic', 'fixed', 'aggregate']) used.add(`insight.cohortName.${c}`);
    const missing = [...used].filter((k) => !(k in de));
    expect(missing).toEqual([]);
    const unused = Object.keys(de).filter((k) => !used.has(k));
    expect(unused).toEqual([]);
  });
  it('Übersetzer: Platzhalter, fehlende Schlüssel sichtbar, Codes in beiden Sprachen', () => {
    expect(translate({ a: 'Hallo {n}' }, 'a', { n: 3 })).toBe('Hallo 3');
    expect(translate({}, 'fehlt')).toBe('⟦fehlt⟧');
    for (const c of REASON_CODES) {
      expect(translator('de').code(c)).not.toContain('⟦');
      expect(translator('en').code(c)).not.toContain('⟦');
    }
  });
  it('Versionskennung der Oberfläche entspricht package.json', () => {
    const pkg = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));
    expect(APP_VERSION).toBe(pkg.version);
  });
});
