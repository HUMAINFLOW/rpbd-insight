/** Feste Angaben für reproduzierbare Release-Artefakte (PDF-Datumsfelder, ZIP-Zeitstempel). */
export const RELEASE_DATE = '2026-12-21';
/** PDF-Datum im Format D:YYYYMMDDHHmmSS+00'00' (gleiche Länge wie die Ausgabe von Chromium). */
export const PDF_DATE = `D:${RELEASE_DATE.replace(/-/g, '')}000000+00'00'`;
