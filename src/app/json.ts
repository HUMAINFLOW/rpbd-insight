/**
 * Strikter JSON-Parser für Projektdateien (AP02.1, F-08). Unterschiede zu JSON.parse:
 *  - doppelte Schlüssel in einem Objekt sind ein Fehler (JSON.parse überschreibt still),
 *  - Objekte ohne Prototyp (kein __proto__-, toString- oder valueOf-Verhalten aus der Datei),
 *  - begrenzte Verschachtelungstiefe, nur endliche Zahlen, nur RFC-8259-Syntax.
 * Wirft ausschließlich JsonError; Aufrufer wandeln das in strukturierte Meldungen um.
 */
export type JsonErrorKind = 'syntax' | 'duplicateKey' | 'depth' | 'number';

export class JsonError extends Error {
  constructor(
    readonly kind: JsonErrorKind,
    readonly position: number
  ) {
    super(`json: ${kind} at ${position}`);
  }
}

export type JsonValue = null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };

const NUMBER = /-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?/y;

export function parseStrictJson(text: string, maxDepth = 16): JsonValue {
  let i = 0;
  const n = text.length;
  const fail = (kind: JsonErrorKind, at = i): never => {
    throw new JsonError(kind, at);
  };
  const ws = (): void => {
    while (i < n) {
      const c = text.charCodeAt(i);
      if (c === 0x20 || c === 0x0a || c === 0x0d || c === 0x09) i++;
      else break;
    }
  };
  const str = (): string => {
    // text[i] === '"'
    const start = i;
    let j = i + 1;
    let escaped = false;
    for (;;) {
      if (j >= n) fail('syntax', start);
      const c = text.charCodeAt(j);
      if (c === 0x22) break;
      if (c === 0x5c) {
        escaped = true;
        j += 2;
        continue;
      }
      if (c < 0x20) fail('syntax', j); // Steuerzeichen sind in JSON-Zeichenketten unzulässig
      j++;
    }
    i = j + 1;
    if (!escaped) return text.slice(start + 1, j);
    // Escapes exakt nach JSON-Regeln auflösen (wirft bei ungültigen Escapes)
    try {
      return JSON.parse(text.slice(start, j + 1)) as string;
    } catch {
      return fail('syntax', start);
    }
  };
  const value = (depth: number): JsonValue => {
    ws();
    if (i >= n) fail('syntax');
    const c = text[i]!;
    if (c === '{') {
      if (depth >= maxDepth) fail('depth');
      i++;
      const obj = Object.create(null) as { [key: string]: JsonValue };
      const seen = new Set<string>();
      ws();
      if (text[i] === '}') {
        i++;
        return obj;
      }
      for (;;) {
        ws();
        if (text[i] !== '"') fail('syntax');
        const at = i;
        const key = str();
        if (seen.has(key)) fail('duplicateKey', at);
        seen.add(key);
        ws();
        if (text[i] !== ':') fail('syntax');
        i++;
        obj[key] = value(depth + 1);
        ws();
        if (text[i] === ',') {
          i++;
          continue;
        }
        if (text[i] === '}') {
          i++;
          return obj;
        }
        fail('syntax');
      }
    }
    if (c === '[') {
      if (depth >= maxDepth) fail('depth');
      i++;
      const arr: JsonValue[] = [];
      ws();
      if (text[i] === ']') {
        i++;
        return arr;
      }
      for (;;) {
        arr.push(value(depth + 1));
        ws();
        if (text[i] === ',') {
          i++;
          continue;
        }
        if (text[i] === ']') {
          i++;
          return arr;
        }
        fail('syntax');
      }
    }
    if (c === '"') return str();
    if (text.startsWith('true', i)) return (i += 4), true;
    if (text.startsWith('false', i)) return (i += 5), false;
    if (text.startsWith('null', i)) return (i += 4), null;
    NUMBER.lastIndex = i;
    const m = NUMBER.exec(text);
    if (!m) return fail('syntax');
    const num = Number(m[0]);
    if (!Number.isFinite(num)) fail('number');
    i += m[0].length;
    return num;
  };
  const result = value(0);
  ws();
  if (i !== n) fail('syntax');
  return result;
}
