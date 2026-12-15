/**
 * Dateizugriff ausschließlich auf ausdrückliche Nutzeraktion: Lesen über <input type="file">, Speichern über
 * einen lokalen Blob-Download. Kein Netzwerk, kein automatischer Download (Spez. §5.3, §7.3).
 */
export async function readBytes(file: File): Promise<Uint8Array> {
  return new Uint8Array(await file.arrayBuffer());
}

export async function readText(file: File, maxChars: number): Promise<string | null> {
  if (file.size > maxChars * 4) return null;
  return new TextDecoder('utf-8', { fatal: false }).decode(await file.arrayBuffer());
}

/** Speichert Text als Datei (Blob-URL wird sofort wieder freigegeben). */
export function downloadText(fileName: string, text: string, mime = 'application/json'): void {
  const url = URL.createObjectURL(new Blob([text], { type: `${mime};charset=utf-8` }));
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Dateiname aus Nutzereingabe: nur unbedenkliche Zeichen, Endung erzwungen. */
export function safeFileName(input: string, ext: string): string {
  const base = input
    .normalize('NFC')
    .replace(/[^\p{L}\p{N} ._-]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^\.+/, '')
    .replace(/\.+$/, '')
    .slice(0, 80);
  const name = base === '' ? 'RPBD-Projekt' : base;
  return name.toLowerCase().endsWith(ext) ? name : `${name}${ext}`;
}
