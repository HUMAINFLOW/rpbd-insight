/** 1.0.0: Download-Verweise – feste, relative Pfade derselben Herkunft; Offline-Kennung aus dem Seitenkopf. */
import { describe, expect, it } from 'vitest';
import { CHECKSUMS_PATH, GUIDE_PDFS, OFFLINE_PACKAGE_PATH, isOfflineFile } from '../../src/ui/downloads';
import { APP_VERSION } from '../../src/ui/version';

describe('Downloads', () => {
  it('sieben PDFs, Offline-Paket mit Version, Prüfsummen – nur relative Pfade ohne Abfrageteil', () => {
    expect(GUIDE_PDFS.map((d) => d.path)).toEqual(['EN', 'DE', 'HR', 'ES', 'NL', 'FR', 'IT'].map((l) => `guide/RPBD_INSIGHT_User_Guide_${l}.pdf`));
    expect(OFFLINE_PACKAGE_PATH).toBe(`download/RPBD_INSIGHT_${APP_VERSION}_offline.zip`);
    expect(CHECKSUMS_PATH).toBe('download/SHA256SUMS.txt');
    for (const p of [...GUIDE_PDFS.map((d) => d.path), OFFLINE_PACKAGE_PATH, CHECKSUMS_PATH]) expect(p).toMatch(/^[a-z]+\/[A-Za-z0-9._-]+$/);
  });
  it('Offline-Kennung nur bei content="offline"', () => {
    const doc = (v: string | null) => ({ querySelector: () => (v === null ? null : { getAttribute: () => v }) }) as unknown as Pick<Document, 'querySelector'>;
    expect(isOfflineFile(doc('offline'))).toBe(true);
    expect(isOfflineFile(doc('online'))).toBe(false);
    expect(isOfflineFile(doc(null))).toBe(false);
  });
});
