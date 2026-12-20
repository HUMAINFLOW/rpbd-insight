/**
 * Downloads (1.0.0): Benutzerhandbuch als PDF je Sprache und vollständiges Offline-Paket. Reine Verweise auf statische
 * Dateien derselben Herkunft (keine Netzwerkanfrage der Anwendung, keine Daten). Ablage im Webpaket:
 *   guide/RPBD_INSIGHT_User_Guide_<LANG>.pdf · download/RPBD_INSIGHT_<version>_offline.zip · download/SHA256SUMS.txt
 * Im Offline-Paket liegen die PDFs im Ordner guide/ neben RPBD_INSIGHT.html; ein Offline-Paket wird dort nicht angeboten.
 */
import { LANG_CODES, type LangCode } from '../i18n/languages';
import { APP_VERSION } from './version';

export const guidePdfFile = (lang: LangCode): string => `RPBD_INSIGHT_User_Guide_${lang.toUpperCase()}.pdf`;
export const guidePdfPath = (lang: LangCode): string => `guide/${guidePdfFile(lang)}`;
export const OFFLINE_PACKAGE_FILE = `RPBD_INSIGHT_${APP_VERSION}_offline.zip`;
export const OFFLINE_PACKAGE_PATH = `download/${OFFLINE_PACKAGE_FILE}`;
export const CHECKSUMS_PATH = 'download/SHA256SUMS.txt';
export const GUIDE_PDFS: readonly { lang: LangCode; path: string; file: string }[] = LANG_CODES.map((lang) => ({ lang, path: guidePdfPath(lang), file: guidePdfFile(lang) }));

/** Auslieferungsform aus dem Kopf der Seite (tools/build-offline.ts); ohne Kennung (Entwicklung) wie online. */
export function isOfflineFile(doc: Pick<Document, 'querySelector'> = document): boolean {
  return doc.querySelector('meta[name="rpbd-distribution"]')?.getAttribute('content') === 'offline';
}
