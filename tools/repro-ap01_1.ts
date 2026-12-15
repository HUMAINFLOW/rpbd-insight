/** Reproduktion der Befunde F-01–F-04 der Gegenprüfung; läuft gegen alten und neuen Stand. Aufruf: npx tsx tools/repro-ap01_1.ts */
// Reproduktion der Befunde der Gegenprüfung am Stand e4d4b20 (unverändert)
import { unzipSync, zipSync } from 'fflate';
import { readFileSync } from 'node:fs';
import { importFile, commitImport } from '../src/import/pipeline';
import { readXlsx } from '../src/import/xlsx';
import { intervalDelta, DEFAULT_OPTIONS } from '../src/engine/analyze';
const enc = (s: string) => new TextEncoder().encode(s);
const H = 'Gruppe;Mitarbeiter-ID;Jahr;Grundgehalt p.a.;Zulagen p.a.\n';
const opt = { fileName: 'x.csv', locale: 'de' as const, idMode: 'perGroup' as const };

// F-01: 1.000 Warnungen (500 € p.a.), danach negatives Grundgehalt
const rows = Array.from({ length: 1000 }, (_, i) => `A;P${i};2026;500;0`).join('\n') + '\nA;NEG;2026;-5000;0\n';
const f1 = importFile(enc(H + rows), opt);
console.log('F-01 ok =', f1.ok, '| Fehler in Meldungen:', f1.issues.filter(i => i.severity === 'error').length, '| Beobachtungen:', f1.observations.length, '| Commit ok =', commitImport(null, f1, 'replace').ok);

// F-02: A/MA1/2026 + B/MA1/2026, global
const a = importFile(enc(H + 'A;MA1;2026;50.000;0\nA;MA2;2026;60.000;0\n'), { ...opt, idMode: 'global' });
const b = importFile(enc(H + 'B;MA1;2026;55.000;0\nB;MA3;2026;65.000;0\n'), { ...opt, idMode: 'global' });
const ca = commitImport(null, a, 'replace');
const m = ca.ok ? commitImport(ca.project, b, 'merge') : null;
console.log('F-02 Einzelimporte ok =', a.ok, b.ok, '| Merge ok =', m?.ok);

// F-03: zusätzliche Zelle D2 in der Original-Eingabevorlage
const tpl = unzipSync(new Uint8Array(readFileSync(new URL('../tests/fixtures/RPBD_Eingabevorlage.xlsx', import.meta.url))));
const sheet = new TextDecoder().decode(tpl['xl/worksheets/sheet1.xml']);
const m2 = /<row r="2"[^>]*>([\s\S]*?)<\/row>/.exec(sheet)!;
const injected = sheet.replace(m2[0], m2[0].replace('</row>', '<c r="D2"><v>999999</v></c></row>'));
const f3bytes = zipSync({ ...tpl, 'xl/worksheets/sheet1.xml': enc(injected) });
const f3 = importFile(f3bytes, { ...opt, fileName: 'x.xlsx' });
const o = f3.observations.find(x => x.source?.row === 2);
console.log('F-03 ok =', f3.ok, '| Zeile 2 Grundgehalt (Cent) =', o?.baseCents?.toString());

// F-04: zusätzliche Zelle XFD2
const injected4 = sheet.replace(m2[0], m2[0].replace('</row>', '<c r="XFD2"><v>1</v></c></row>'));
const r4 = readXlsx(zipSync({ ...tpl, 'xl/worksheets/sheet1.xml': enc(injected4) }));
const row2 = r4.grid.rows[1] as unknown as { length?: number; size?: number };
console.log('F-04 interne Einträge Zeile 2 =', row2.length ?? row2.size);

// Jahresgrenzen bei direkten Aufrufen
const p = { schemaVersion: 'RPBD-PROJECT-1' as const, currency: 'EUR' as const, idMode: 'perGroup' as const, groups: [], observations: [] };
const t0 = performance.now();
const iv = intervalDelta(p, 'G', 2000, 2000 + 5_000_000, DEFAULT_OPTIONS);
console.log('Jahresgrenzen: intervalDelta(2000, 5.002.000) →', iv.reasons.join(',') || 'berechnet', 'in', Math.round(performance.now() - t0), 'ms');
