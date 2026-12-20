/**
 * Markdown-Teilmenge des Benutzerhandbuchs (AP05 §7) → GuideDoc. Bewusst klein und streng: unbekannte Konstrukte
 * (HTML, Links, Bilder, Überschriftenebenen > 3) sind Fehler, damit keine ungeprüften Inhalte in die Anwendung gelangen.
 *   # Titel                 (genau einmal, erste Zeile)
 *   _Meta_                  (zweite Inhaltszeile, kursiv)
 *   ## Überschrift {#id}    (Abschnitt mit sprachunabhängiger ID)
 *   ### Unterüberschrift
 *   - Punkt / 1. Punkt      (Listen)
 *   | a | b |               (Tabelle, zweite Zeile |---|)
 *   > Hinweis
 *   **fett**, `Code`        (Inline)
 */
import type { GuideBlock, GuideDoc, GuideInline } from '../src/ui/guideTypes';

export function inline(s: string, where: string): GuideInline[] {
  if (/<[a-z/!]|\]\(|!\[/i.test(s)) throw new Error(`${where}: HTML, Links und Bilder sind nicht erlaubt: ${s.slice(0, 60)}`);
  const out: GuideInline[] = [];
  const re = /\*\*([^*]+)\*\*|`([^`]+)`/g;
  let last = 0;
  for (let m = re.exec(s); m; m = re.exec(s)) {
    if (m.index > last) out.push(s.slice(last, m.index));
    out.push(m[1] !== undefined ? { b: m[1] } : { c: m[2]! });
    last = m.index + m[0].length;
  }
  if (last < s.length) out.push(s.slice(last));
  if (out.some((x) => typeof x === 'string' && /\*\*|`/.test(x))) throw new Error(`${where}: unvollständige Auszeichnung: ${s.slice(0, 60)}`);
  return out;
}

export function parseGuide(md: string, file: string): GuideDoc {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  let i = 0;
  const at = (): string => `${file}:${i + 1}`;
  const skipBlank = (): void => {
    while (i < lines.length && lines[i]!.trim() === '') i++;
  };
  skipBlank();
  const t = /^# (.+)$/.exec(lines[i] ?? '');
  if (!t) throw new Error(`${at()}: Titel „# …“ erwartet`);
  i++;
  skipBlank();
  const meta = /^_(.+)_$/.exec(lines[i] ?? '');
  if (!meta) throw new Error(`${at()}: Metazeile „_…_“ erwartet`);
  i++;
  const blocks: GuideBlock[] = [];
  const ids = new Set<string>();
  while (i < lines.length) {
    skipBlank();
    if (i >= lines.length) break;
    const line = lines[i]!;
    let m: RegExpExecArray | null;
    if ((m = /^## (.+?) \{#([a-z][a-z0-9-]*)\}$/.exec(line))) {
      if (ids.has(m[2]!)) throw new Error(`${at()}: doppelte ID ${m[2]}`);
      ids.add(m[2]!);
      blocks.push({ t: 'h2', id: m[2]!, text: m[1]! });
      i++;
    } else if (/^##( |$)/.test(line)) {
      throw new Error(`${at()}: Abschnitt ohne {#id}`);
    } else if ((m = /^### (.+)$/.exec(line))) {
      blocks.push({ t: 'h3', text: m[1]! });
      i++;
    } else if (/^#/.test(line)) {
      throw new Error(`${at()}: Überschriftenebene nicht erlaubt`);
    } else if (/^[-*] /.test(line) || /^\d+\. /.test(line)) {
      const ordered = /^\d+\. /.test(line);
      const items: GuideInline[][] = [];
      while (i < lines.length && (ordered ? /^\d+\. /.test(lines[i]!) : /^[-*] /.test(lines[i]!))) {
        let text = lines[i]!.replace(/^([-*]|\d+\.) /, '');
        i++;
        while (i < lines.length && /^ {2,}\S/.test(lines[i]!)) text += ` ${lines[i++]!.trim()}`;
        items.push(inline(text, at()));
      }
      blocks.push({ t: ordered ? 'ol' : 'ul', items });
    } else if (line.startsWith('|')) {
      const rows: string[][] = [];
      while (i < lines.length && lines[i]!.startsWith('|')) {
        const r = lines[i]!.trim();
        if (!r.endsWith('|')) throw new Error(`${at()}: Tabellenzeile muss mit | enden`);
        rows.push(r.slice(1, -1).split('|').map((c) => c.trim()));
        i++;
      }
      if (rows.length < 3 || !rows[1]!.every((c) => /^:?-{3,}:?$/.test(c))) throw new Error(`${at()}: Tabelle braucht Kopf, Trennzeile und Daten`);
      const n = rows[0]!.length;
      if (rows.some((r) => r.length !== n)) throw new Error(`${at()}: ungleiche Spaltenzahl`);
      blocks.push({ t: 'table', head: rows[0]!.map((c) => inline(c, at())), rows: rows.slice(2).map((r) => r.map((c) => inline(c, at()))) });
    } else if (line.startsWith('> ')) {
      let text = '';
      while (i < lines.length && lines[i]!.startsWith('> ')) text += (text ? ' ' : '') + lines[i++]!.slice(2).trim();
      blocks.push({ t: 'note', c: inline(text, at()) });
    } else {
      let text = line.trim();
      i++;
      while (i < lines.length && lines[i]!.trim() !== '' && !/^(#|[-*] |\d+\. |\||> )/.test(lines[i]!)) text += ` ${lines[i++]!.trim()}`;
      blocks.push({ t: 'p', c: inline(text, at()) });
    }
  }
  if (blocks[0]?.t !== 'h2') throw new Error(`${file}: erster Block muss ein Abschnitt sein`);
  return { title: t[1]!, meta: meta[1]!, blocks };
}

/** Struktur, die in allen Sprachen gleich sein muss: Abschnitts-IDs in Reihenfolge, Tabellen je Abschnitt (Zeilen × Spalten). */
export function guideShape(d: GuideDoc): string[] {
  const out: string[] = [];
  for (const b of d.blocks) {
    if (b.t === 'h2') out.push(`#${b.id}`);
    else if (b.t === 'table') out.push(`table ${b.rows.length}x${b.head.length}`);
  }
  return out;
}
