/**
 * Minimaler SVG-Baum: dieselbe Grafik wird in der Oberfläche (Preact) dargestellt und für HTML-/PNG-Export als
 * eigenständige Zeichenkette serialisiert. Nur feste Element- und Attributnamen, Text wird maskiert; keine Skripte,
 * keine Verweise, keine Metadaten.
 */
export type SvgTag = 'svg' | 'g' | 'line' | 'rect' | 'path' | 'circle' | 'text' | 'title';
export interface SvgNode {
  readonly tag: SvgTag;
  readonly attrs: Readonly<Record<string, string | number>>;
  readonly children?: readonly SvgNode[];
  readonly text?: string;
}

const ATTR = /^[a-zA-Z][a-zA-Z0-9-]*$/;
const TAGS: readonly SvgTag[] = ['svg', 'g', 'line', 'rect', 'path', 'circle', 'text', 'title'];

export const escapeXml = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

/** Serialisiert einen Baum; das Wurzelelement erhält den SVG-Namensraum. */
export function svgToString(node: SvgNode, root = true): string {
  if (!TAGS.includes(node.tag)) throw new Error('svg: tag');
  const attrs = Object.entries(node.attrs)
    .map(([k, v]) => {
      if (!ATTR.test(k) || /^on/i.test(k) || /href/i.test(k) || k === 'style') throw new Error('svg: attribute');
      return ` ${k}="${escapeXml(typeof v === 'number' ? String(Math.round(v * 100) / 100) : v)}"`;
    })
    .join('');
  const ns = root && node.tag === 'svg' ? ' xmlns="http://www.w3.org/2000/svg"' : '';
  const inner = (node.text !== undefined ? escapeXml(node.text) : '') + (node.children ?? []).map((c) => svgToString(c, false)).join('');
  return `<${node.tag}${ns}${attrs}>${inner}</${node.tag}>`;
}
