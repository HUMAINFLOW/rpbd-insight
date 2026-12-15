/**
 * Strikter, minimaler XML-Scanner für die XLSX-Teilmenge (ADR-0002).
 *
 * - Keine DTD-Verarbeitung: jedes <!DOCTYPE …> bzw. <!ENTITY …> führt zum Abbruch (XML_DTD_NOT_ALLOWED).
 * - Nur die fünf vordefinierten Entitäten und numerische Zeichenreferenzen; alles andere: XML_ENTITY_UNKNOWN.
 * - Wohlgeformtheit (passende End-Tags, ein Wurzelelement, eindeutige Attribute) wird geprüft.
 * - Verschachtelungstiefe und Attributanzahl sind begrenzt.
 * - Ereignisbasiert (kein DOM), damit große Tabellenblätter speicherschonend gelesen werden.
 * Läuft identisch in Node und im Browser (keine DOMParser-Abhängigkeit).
 */
import { ImportError, LIMITS, decodeUtf8Strict, hasUtf16Bom, type Limits } from './base';

export interface XmlHandler {
  open?(name: string, attrs: Readonly<Record<string, string>>, selfClosing: boolean): void;
  close?(name: string): void;
  text?(text: string): void;
}

export const localName = (qname: string): string => {
  const i = qname.indexOf(':');
  return i < 0 ? qname : qname.slice(i + 1);
};

/** Attribut nach lokalem Namen (Präfix egal), z. B. r:id → "id". */
export function attrLocal(attrs: Readonly<Record<string, string>>, local: string): string | undefined {
  if (local in attrs) return attrs[local];
  for (const k of Object.keys(attrs)) if (localName(k) === local) return attrs[k];
  return undefined;
}

const NAME_START = /[A-Za-z_:À-￿]/;
const NAME_CHAR = /[A-Za-z0-9_:.\-·À-￿]/;

function decodeEntities(s: string): string {
  if (s.indexOf('&') < 0) return s;
  let out = '';
  let i = 0;
  while (i < s.length) {
    const amp = s.indexOf('&', i);
    if (amp < 0) {
      out += s.slice(i);
      break;
    }
    out += s.slice(i, amp);
    const semi = s.indexOf(';', amp);
    if (semi < 0 || semi - amp > 12) throw new ImportError('XML_MALFORMED');
    const ent = s.slice(amp + 1, semi);
    let ch: string;
    if (ent === 'lt') ch = '<';
    else if (ent === 'gt') ch = '>';
    else if (ent === 'amp') ch = '&';
    else if (ent === 'quot') ch = '"';
    else if (ent === 'apos') ch = "'";
    else if (/^#[0-9]{1,7}$/.test(ent) || /^#x[0-9A-Fa-f]{1,6}$/.test(ent)) {
      const cp = ent[1] === 'x' ? parseInt(ent.slice(2), 16) : parseInt(ent.slice(1), 10);
      const valid = cp === 0x9 || cp === 0xa || cp === 0xd || (cp >= 0x20 && cp <= 0xd7ff) || (cp >= 0xe000 && cp <= 0xfffd) || (cp >= 0x10000 && cp <= 0x10ffff);
      if (!valid) throw new ImportError('XML_MALFORMED');
      ch = String.fromCodePoint(cp);
    } else throw new ImportError('XML_ENTITY_UNKNOWN');
    out += ch;
    i = semi + 1;
  }
  return out;
}

/** Dekodiert die Bytes eines XML-Teils (nur UTF-8). */
export function decodeXmlBytes(bytes: Uint8Array): string {
  if (hasUtf16Bom(bytes)) throw new ImportError('XML_ENCODING_UNSUPPORTED');
  try {
    return decodeUtf8Strict(bytes);
  } catch {
    throw new ImportError('XML_ENCODING_UNSUPPORTED');
  }
}

export function scanXml(xml: string, h: XmlHandler, limits: Limits = LIMITS): void {
  const stack: string[] = [];
  let i = 0;
  let rootSeen = false;
  const len = xml.length;
  const expect = (cond: boolean): void => {
    if (!cond) throw new ImportError('XML_MALFORMED');
  };
  while (i < len) {
    const lt = xml.indexOf('<', i);
    const textEnd = lt < 0 ? len : lt;
    if (textEnd > i) {
      const raw = xml.slice(i, textEnd);
      if (stack.length === 0) {
        expect(raw.trim() === '');
      } else {
        if (raw.indexOf('>') >= 0 && raw.indexOf(']]>') >= 0) throw new ImportError('XML_MALFORMED');
        // Immer dekodieren (und damit validieren), auch ohne Text-Handler
        const decoded = decodeEntities(raw);
        h.text?.(decoded);
      }
    }
    if (lt < 0) break;
    i = lt;
    if (xml.startsWith('<?', i)) {
      const end = xml.indexOf('?>', i + 2);
      expect(end > 0);
      const pi = xml.slice(i + 2, end);
      if (/^xml\s/.test(pi)) {
        const enc = /encoding\s*=\s*["']([^"']+)["']/.exec(pi);
        if (enc && !/^utf-?8$/i.test(enc[1]!)) throw new ImportError('XML_ENCODING_UNSUPPORTED');
      }
      i = end + 2;
      continue;
    }
    if (xml.startsWith('<!--', i)) {
      const end = xml.indexOf('-->', i + 4);
      expect(end > 0);
      i = end + 3;
      continue;
    }
    if (xml.startsWith('<![CDATA[', i)) {
      expect(stack.length > 0);
      const end = xml.indexOf(']]>', i + 9);
      expect(end > 0);
      h.text?.(xml.slice(i + 9, end));
      i = end + 3;
      continue;
    }
    if (xml.startsWith('<!', i)) throw new ImportError('XML_DTD_NOT_ALLOWED');
    if (xml.startsWith('</', i)) {
      const end = xml.indexOf('>', i + 2);
      expect(end > 0);
      const name = xml.slice(i + 2, end).trim();
      const top = stack.pop();
      expect(top === name);
      h.close?.(name);
      i = end + 1;
      continue;
    }
    // Start-Tag
    let j = i + 1;
    expect(j < len && NAME_START.test(xml[j]!));
    while (j < len && NAME_CHAR.test(xml[j]!)) j++;
    const name = xml.slice(i + 1, j);
    const attrs: Record<string, string> = Object.create(null) as Record<string, string>;
    let nAttrs = 0;
    let selfClosing = false;
    for (;;) {
      while (j < len && /\s/.test(xml[j]!)) j++;
      expect(j < len);
      if (xml[j] === '>') {
        j++;
        break;
      }
      if (xml[j] === '/' && xml[j + 1] === '>') {
        selfClosing = true;
        j += 2;
        break;
      }
      const an0 = j;
      expect(NAME_START.test(xml[j]!));
      while (j < len && NAME_CHAR.test(xml[j]!)) j++;
      const an = xml.slice(an0, j);
      while (j < len && /\s/.test(xml[j]!)) j++;
      expect(xml[j] === '=');
      j++;
      while (j < len && /\s/.test(xml[j]!)) j++;
      const q = xml[j];
      expect(q === '"' || q === "'");
      const vend = xml.indexOf(q!, j + 1);
      expect(vend > 0);
      const rawVal = xml.slice(j + 1, vend);
      expect(rawVal.indexOf('<') < 0);
      expect(!(an in attrs));
      if (++nAttrs > limits.xmlAttributes) throw new ImportError('XML_MALFORMED');
      attrs[an] = decodeEntities(rawVal);
      j = vend + 1;
    }
    if (stack.length === 0) {
      expect(!rootSeen);
      rootSeen = true;
    }
    if (stack.length + 1 > limits.xmlDepth) throw new ImportError('XML_TOO_DEEP', { limit: limits.xmlDepth });
    h.open?.(name, attrs, selfClosing);
    if (selfClosing) h.close?.(name);
    else stack.push(name);
    i = j;
  }
  expect(stack.length === 0 && rootSeen);
}
