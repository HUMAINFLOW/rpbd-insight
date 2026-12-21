/**
 * Release-Pakete (1.0.0; 1.0.1: Lizenzdateien, englische Betriebsanleitung): setzt aus den Build-Ergebnissen reproduzierbar zusammen (ZIP mit festem Zeitstempel,
 * sortierte Einträge). Voraussetzung: `npm run build` und `npm run build:guide`.
 *
 * release/site/                                 Webauftritt = Inhalt des Document Root
 *   index.html, assets/…                         Anwendung (dist/)
 *   guide/RPBD_INSIGHT_User_Guide_<LANG>.pdf     Benutzerhandbuch, sieben Sprachen
 *   download/RPBD_INSIGHT_<v>_offline.zip        vollständiges Offline-Paket
 *   download/SHA256SUMS.txt                      Prüfsummen aller Dateien der Website (Pfade relativ zum Document Root)
 * release/RPBD_INSIGHT_<v>_offline.zip          dasselbe Offline-Paket
 * release/RPBD_INSIGHT_<v>_web.zip              site/ + deploy/headers.json + DEPLOYMENT.md + Lizenzen
 * release/SHA256SUMS.txt                        Prüfsummen der Release-Dateien
 */
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { zipSync, type Zippable } from 'fflate';
import { LANG_CODES } from '../src/i18n/languages';
import { CHECKSUMS_PATH, OFFLINE_PACKAGE_FILE, OFFLINE_PACKAGE_PATH, guidePdfFile, guidePdfPath } from '../src/ui/downloads';
import { APP_VERSION } from '../src/ui/version';
import { RELEASE_DATE } from './release-info';

const OUT = 'release';
const MTIME = new Date(`${RELEASE_DATE}T00:00:00Z`);
const sha = (b: Uint8Array): string => createHash('sha256').update(b).digest('hex');
const walk = (dir: string): string[] => readdirSync(dir).sort().flatMap((n) => (statSync(join(dir, n)).isDirectory() ? walk(join(dir, n)) : [join(dir, n)]));

/** Deterministisches ZIP: Einträge sortiert, fester Zeitstempel, feste Kompression. */
function zip(entries: Record<string, Uint8Array>): Uint8Array {
  const z: Zippable = {};
  for (const name of Object.keys(entries).sort()) z[name] = [entries[name]!, { mtime: MTIME, level: 9 }];
  return zipSync(z, { mtime: MTIME });
}
const read = (p: string): Uint8Array => new Uint8Array(readFileSync(p));
const text = (s: string): Uint8Array => new TextEncoder().encode(s.replace(/\n/g, '\r\n'));

for (const l of LANG_CODES) statSync(join('dist-guide', guidePdfFile(l))); // fehlt → Abbruch
rmSync(OUT, { recursive: true, force: true });

// 1. Offline-Paket
const offRoot = `RPBD_INSIGHT_${APP_VERSION}_offline/`;
const off: Record<string, Uint8Array> = {
  [`${offRoot}RPBD_INSIGHT.html`]: read('dist-offline/RPBD_INSIGHT.html'),
  [`${offRoot}LICENSE`]: read('LICENSE'),
  [`${offRoot}LICENSE-docs`]: read('LICENSE-docs'),
  [`${offRoot}TRADEMARKS.md`]: read('TRADEMARKS.md'),
  [`${offRoot}THIRD_PARTY_LICENSES.md`]: read('THIRD_PARTY_LICENSES.md'),
  [`${offRoot}README.txt`]: text(`RPBD INSIGHT ${APP_VERSION} – offline package

EN  Open RPBD_INSIGHT.html in a current web browser. No installation and no internet connection are needed;
    all calculations run locally and no data is transmitted.
    guide/      User guide as PDF in English, German, Croatian, Spanish, Dutch, French and Italian
                (the same guide is available offline inside the application: "User guide").
    templates/  Synthetic input templates (individual records: XLSX, CSV; collection sheet for aggregate data).
    licenses/   Third-party licence texts (also shown in the application: "Licenses").
    Tested with Chromium/Google Chrome 158 on Linux. Firefox, Safari, Edge, real mobile devices, screen readers,
    Excel, Google Sheets and Numbers have not been tested (see the release notes).

DE  RPBD_INSIGHT.html in einem aktuellen Browser öffnen. Keine Installation und keine Internetverbindung nötig;
    alle Berechnungen laufen lokal, es werden keine Daten übertragen.
    guide/      Benutzerhandbuch als PDF in sieben Sprachen (auch offline in der Anwendung: „Benutzerhandbuch“).
    templates/  Synthetische Eingabevorlagen.   licenses/  Lizenztexte von Drittanbietern (in der Anwendung: „Lizenzen“).
    Geprüft mit Chromium/Google Chrome 158 unter Linux. Firefox, Safari, Edge, echte Mobilgeräte, Bildschirmleser,
    Excel, Google Sheets und Numbers sind nicht geprüft (siehe Release Notes).

RPBD INSIGHT is a free research tool by HUMAINFLOW Research Lab – https://www.humainflow.com
Copyright (c) 2026 Tomislav Logara. Source code: MIT License (LICENSE). Documentation and user guide: CC BY 4.0
(LICENSE-docs). The names HUMAINFLOW, HUMAINFLOW Research Lab and RPBD INSIGHT and the logo are not licensed
(TRADEMARKS.md). Third-party components: THIRD_PARTY_LICENSES.md and licenses/.
Method: Logara, T. (2026), doi:10.58257/IJPREMS50931. Project website: https://rpbd.humainflow.com/
`)
};
for (const l of LANG_CODES) off[`${offRoot}${guidePdfPath(l)}`] = read(join('dist-guide', guidePdfFile(l)));
for (const f of readdirSync('templates').sort()) off[`${offRoot}templates/${f}`] = read(join('templates', f));
for (const f of readdirSync('licenses').sort()) off[`${offRoot}licenses/${f}`] = read(join('licenses', f));
const offZip = zip(off);

// 2. Website
const SITE = join(OUT, 'site');
mkdirSync(SITE, { recursive: true });
cpSync('dist', SITE, { recursive: true });
mkdirSync(join(SITE, 'guide'), { recursive: true });
for (const l of LANG_CODES) cpSync(join('dist-guide', guidePdfFile(l)), join(SITE, guidePdfPath(l)));
mkdirSync(join(SITE, 'download'), { recursive: true });
writeFileSync(join(SITE, OFFLINE_PACKAGE_PATH), offZip);
const siteSums = walk(SITE).map((f) => `${sha(read(f))}  ${relative(SITE, f).split('\\').join('/')}`).join('\n') + '\n';
writeFileSync(join(SITE, CHECKSUMS_PATH), siteSums);

// 3. Webpaket
const webRoot = `RPBD_INSIGHT_${APP_VERSION}_web/`;
const web: Record<string, Uint8Array> = {
  [`${webRoot}deploy/headers.json`]: read('deploy/headers.json'),
  [`${webRoot}DEPLOYMENT.md`]: read('docs/DEPLOYMENT.md'),
  [`${webRoot}LICENSE`]: read('LICENSE'),
  [`${webRoot}LICENSE-docs`]: read('LICENSE-docs'),
  [`${webRoot}TRADEMARKS.md`]: read('TRADEMARKS.md'),
  [`${webRoot}THIRD_PARTY_LICENSES.md`]: read('THIRD_PARTY_LICENSES.md'),
  [`${webRoot}README.txt`]: text(`RPBD INSIGHT ${APP_VERSION} – static web package
Upload the CONTENTS of site/ to the document root (e.g. https://rpbd.humainflow.com/).
site/ contains the application, the user guide PDFs (guide/) and the offline package with checksums (download/).
Configure HTTPS and the headers in deploy/headers.json as described in DEPLOYMENT.md.
No database, no server-side code, no accounts. Publication requires the final approval of the project owner
and a check of the hosting environment.
Copyright (c) 2026 Tomislav Logara. Source code: MIT License (LICENSE); documentation: CC BY 4.0 (LICENSE-docs);
names and logo are not licensed (TRADEMARKS.md). Third-party components: THIRD_PARTY_LICENSES.md and licenses/.
`)
};
for (const f of walk(SITE)) web[`${webRoot}site/${relative(SITE, f).split('\\').join('/')}`] = read(f);
for (const f of readdirSync('licenses').sort()) web[`${webRoot}licenses/${f}`] = read(join('licenses', f));
const webZip = zip(web);

writeFileSync(join(OUT, OFFLINE_PACKAGE_FILE), offZip);
const webFile = `RPBD_INSIGHT_${APP_VERSION}_web.zip`;
writeFileSync(join(OUT, webFile), webZip);
const preview = `RPBD_INSIGHT_${APP_VERSION}.html`;
cpSync('dist-offline/RPBD_INSIGHT.html', join(OUT, preview));
const sums = [webFile, OFFLINE_PACKAGE_FILE, preview].map((f) => `${sha(read(join(OUT, f)))}  ${f}`).join('\n') + '\n';
writeFileSync(join(OUT, 'SHA256SUMS.txt'), sums);
console.log(sums + `site/: ${walk(SITE).length} Dateien, ${CHECKSUMS_PATH} geschrieben`);
