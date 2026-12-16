/**
 * Dateizugriff ausschließlich auf ausdrückliche Nutzeraktion: Lesen über <input type="file">, Speichern über
 * einen lokalen Blob-Download. Kein Netzwerk, kein automatischer Download (Spez. §5.3, §7.3).
 */
export async function readBytes(file: File): Promise<Uint8Array> {
  return new Uint8Array(await file.arrayBuffer());
}

/**
 * Liest eine Textdatei streng als UTF-8 (F-08): zu große Dateien werden nicht gelesen, ungültige Bytefolgen
 * werden abgewiesen statt still durch Ersatzzeichen ersetzt.
 */
export async function readText(file: File, maxBytes: number): Promise<{ ok: true; text: string } | { ok: false; reason: 'tooLarge' | 'encoding' }> {
  if (file.size > maxBytes) return { ok: false, reason: 'tooLarge' };
  try {
    return { ok: true, text: new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer()) };
  } catch {
    return { ok: false, reason: 'encoding' };
  }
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

/** Speichert Bytes als Datei (z. B. XLSX, PNG); Blob-URL wird sofort wieder freigegeben. */
export function downloadBytes(fileName: string, bytes: Uint8Array, mime: string): void {
  const url = URL.createObjectURL(new Blob([bytes as Uint8Array<ArrayBuffer>], { type: mime }));
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Rastert ein eigenständiges SVG (ohne externe Verweise) lokal zu PNG: SVG → Blob-URL → Bild → Canvas → PNG.
 * Der Canvas-Encoder schreibt keine Textmetadaten; die E2E-Prüfung kontrolliert die PNG-Chunks.
 */
export async function svgToPng(svg: string, width: number, height: number, scale = 2): Promise<Uint8Array> {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    const img = document.createElement('img');
    img.width = width;
    img.height = height;
    img.src = url;
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('canvas');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('png'))), 'image/png'));
    return new Uint8Array(await blob.arrayBuffer());
  } finally {
    URL.revokeObjectURL(url);
  }
}
