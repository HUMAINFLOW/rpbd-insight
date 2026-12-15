/**
 * Minimaler, defensiver ZIP-Leser für XLSX (Nachtrag N1.3 Nr. 2, ADR-0002).
 *
 * Unterstützt: ein Datenträger, Methoden 0 (stored) und 8 (deflate), UTF-8/CP437-Namen.
 * Abgelehnt: Verschlüsselung, ZIP64, mehrteilige Archive, andere Methoden, doppelte Namen.
 * Sicherheit:
 *  - Limits gelten für die TATSÄCHLICH entpackten Bytes (gezählt beim Inflate), nicht für Kopfangaben.
 *  - Entpackt wird nur, was der Aufrufer anfordert, in 16-KiB-Blöcken; Abbruch bei Überschreitung.
 *  - Zentralverzeichnis und lokaler Kopf werden gegeneinander geprüft; CRC-32 und Größe werden verifiziert.
 */
import { Inflate } from 'fflate';
import { ImportError, LIMITS, type Limits } from './base';

export interface ZipEntry {
  readonly name: string;
  readonly method: number;
  readonly flags: number;
  readonly crc32: number;
  readonly compressedSize: number;
  readonly uncompressedSize: number;
  readonly dataStart: number;
}

export interface ZipArchive {
  readonly bytes: Uint8Array;
  readonly entries: ReadonlyMap<string, ZipEntry>;
}

/** Gemeinsames Budget der entpackten Bytes eines Imports. */
export interface InflateBudget {
  remaining: number;
}

const SIG_EOCD = 0x06054b50;
const SIG_CDIR = 0x02014b50;
const SIG_LOCAL = 0x04034b50;
const SIG_ZIP64_LOCATOR = 0x07064b50;
const CHUNK = 16 * 1024;

const u16 = (b: Uint8Array, o: number): number => {
  if (o + 2 > b.length) throw new ImportError('ZIP_CORRUPT');
  return b[o]! | (b[o + 1]! << 8);
};
const u32 = (b: Uint8Array, o: number): number => {
  if (o + 4 > b.length) throw new ImportError('ZIP_CORRUPT');
  return (b[o]! | (b[o + 1]! << 8) | (b[o + 2]! << 16) | (b[o + 3]! << 24)) >>> 0;
};

let CRC_TABLE: Uint32Array | null = null;
export function crc32(data: Uint8Array): number {
  if (!CRC_TABLE) {
    CRC_TABLE = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      CRC_TABLE[i] = c >>> 0;
    }
  }
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i++) crc = CRC_TABLE[(crc ^ data[i]!) & 0xff]! ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function decodeName(raw: Uint8Array, utf8: boolean): string {
  if (utf8) {
    try {
      return new (globalThis as unknown as { TextDecoder: new (l: string, o: { fatal: boolean }) => { decode(i: Uint8Array): string } }).TextDecoder('utf-8', { fatal: true }).decode(raw);
    } catch {
      throw new ImportError('ZIP_CORRUPT');
    }
  }
  let s = '';
  for (const c of raw) s += String.fromCharCode(c); // CP437-Teilmenge; XLSX-Teilnamen sind ASCII
  return s;
}

export function isZip(b: Uint8Array): boolean {
  return b.length >= 4 && b[0] === 0x50 && b[1] === 0x4b && (b[2] === 0x03 || b[2] === 0x05) && (b[3] === 0x04 || b[3] === 0x06);
}

export function readZip(bytes: Uint8Array, limits: Limits = LIMITS): ZipArchive {
  if (bytes.length > limits.fileBytes) throw new ImportError('FILE_TOO_LARGE', { limit: limits.fileBytes });
  if (bytes.length < 22) throw new ImportError('ZIP_CORRUPT');
  // End of Central Directory: rückwärts suchen (max. 64 KiB Kommentar)
  let eocd = -1;
  const stop = Math.max(0, bytes.length - 22 - 0xffff);
  for (let i = bytes.length - 22; i >= stop; i--) {
    if (u32(bytes, i) === SIG_EOCD) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new ImportError('ZIP_CORRUPT');
  if (eocd >= 20 && u32(bytes, eocd - 20) === SIG_ZIP64_LOCATOR) throw new ImportError('ZIP64_UNSUPPORTED');
  const diskNo = u16(bytes, eocd + 4);
  const cdDisk = u16(bytes, eocd + 6);
  const entriesDisk = u16(bytes, eocd + 8);
  const entriesTotal = u16(bytes, eocd + 10);
  const cdSize = u32(bytes, eocd + 12);
  const cdOffset = u32(bytes, eocd + 16);
  if (entriesTotal === 0xffff || cdSize === 0xffffffff || cdOffset === 0xffffffff) throw new ImportError('ZIP64_UNSUPPORTED');
  if (diskNo !== 0 || cdDisk !== 0 || entriesDisk !== entriesTotal) throw new ImportError('ZIP_MULTIDISK_UNSUPPORTED');
  if (entriesTotal > limits.zipEntries) throw new ImportError('ZIP_TOO_MANY_ENTRIES', { limit: limits.zipEntries });
  if (cdOffset + cdSize > eocd) throw new ImportError('ZIP_CORRUPT');

  const entries = new Map<string, ZipEntry>();
  let p = cdOffset;
  for (let i = 0; i < entriesTotal; i++) {
    if (u32(bytes, p) !== SIG_CDIR) throw new ImportError('ZIP_CORRUPT');
    const flags = u16(bytes, p + 8);
    const method = u16(bytes, p + 10);
    const crc = u32(bytes, p + 16);
    const csize = u32(bytes, p + 20);
    const usize = u32(bytes, p + 24);
    const nlen = u16(bytes, p + 28);
    const xlen = u16(bytes, p + 30);
    const clen = u16(bytes, p + 32);
    const disk = u16(bytes, p + 34);
    const lho = u32(bytes, p + 42);
    if (p + 46 + nlen + xlen + clen > cdOffset + cdSize) throw new ImportError('ZIP_CORRUPT');
    const name = decodeName(bytes.subarray(p + 46, p + 46 + nlen), (flags & 0x800) !== 0);
    p += 46 + nlen + xlen + clen;

    if (csize === 0xffffffff || usize === 0xffffffff || lho === 0xffffffff) throw new ImportError('ZIP64_UNSUPPORTED');
    if (disk !== 0) throw new ImportError('ZIP_MULTIDISK_UNSUPPORTED');
    if (flags & 0x41) throw new ImportError('ZIP_ENCRYPTED'); // Bit 0 verschlüsselt, Bit 6 strong encryption
    if (method !== 0 && method !== 8) throw new ImportError('ZIP_UNSUPPORTED_METHOD', { method });
    if (entries.has(name)) throw new ImportError('ZIP_DUPLICATE_ENTRY');

    // Lokalen Kopf prüfen
    if (u32(bytes, lho) !== SIG_LOCAL) throw new ImportError('ZIP_CORRUPT');
    const lMethod = u16(bytes, lho + 8);
    const lnlen = u16(bytes, lho + 26);
    const lxlen = u16(bytes, lho + 28);
    const lname = decodeName(bytes.subarray(lho + 30, lho + 30 + lnlen), (u16(bytes, lho + 6) & 0x800) !== 0);
    if (lMethod !== method || lname !== name) throw new ImportError('ZIP_HEADER_MISMATCH');
    const dataStart = lho + 30 + lnlen + lxlen;
    if (dataStart + csize > cdOffset) throw new ImportError('ZIP_CORRUPT');
    if (method === 0 && csize !== usize) throw new ImportError('ZIP_SIZE_MISMATCH');
    entries.set(name, { name, method, flags, crc32: crc, compressedSize: csize, uncompressedSize: usize, dataStart });
  }
  return { bytes, entries };
}

/** Entpackt einen Eintrag; zählt die tatsächlichen Bytes gegen das gemeinsame Budget. */
export function extractEntry(zip: ZipArchive, name: string, budget: InflateBudget): Uint8Array {
  const e = zip.entries.get(name);
  if (!e) throw new ImportError('XLSX_PART_MISSING', { part: name });
  const src = zip.bytes.subarray(e.dataStart, e.dataStart + e.compressedSize);
  let out: Uint8Array;
  if (e.method === 0) {
    if (src.length > budget.remaining) throw new ImportError('ZIP_TOTAL_TOO_LARGE', { limit: LIMITS.totalUncompressedBytes });
    budget.remaining -= src.length;
    out = src.slice();
  } else {
    const parts: Uint8Array[] = [];
    let total = 0;
    let overflow = false;
    const inf = new Inflate((data) => {
      total += data.length;
      if (total > budget.remaining) {
        overflow = true;
        throw new ImportError('ZIP_ENTRY_TOO_LARGE', { limit: LIMITS.totalUncompressedBytes });
      }
      parts.push(data);
    });
    try {
      for (let off = 0; off < src.length; off += CHUNK) {
        const end = Math.min(src.length, off + CHUNK);
        inf.push(src.subarray(off, end), end === src.length);
        if (overflow) break;
      }
      if (src.length === 0) inf.push(new Uint8Array(0), true);
    } catch (err) {
      if (err instanceof ImportError) throw err;
      throw new ImportError('ZIP_CORRUPT');
    }
    budget.remaining -= total;
    out = new Uint8Array(total);
    let o = 0;
    for (const part of parts) {
      out.set(part, o);
      o += part.length;
    }
  }
  if (out.length !== e.uncompressedSize) throw new ImportError('ZIP_SIZE_MISMATCH');
  if (crc32(out) !== e.crc32) throw new ImportError('ZIP_CRC_MISMATCH');
  return out;
}
