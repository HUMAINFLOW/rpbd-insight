/**
 * Neutrales Dokumentmodell für Berichte und Kommunikationsansicht (AP04). Es kennt keine Daten, keine Engine und keine
 * Privacy-Schicht: Inhalte sind Nachrichtenschlüssel mit typisierten Argumenten. Geschützte Berichte entstehen in
 * src/protected ausschließlich aus PrivacySafeResult, Analystenberichte in src/app; beide werden über dasselbe Modell
 * dargestellt (Vorschau = Datei) und mit einem `Localizer` in Text übersetzt.
 */
import type { SvgNode } from './svg';

export type StatusCode = 'BELOW_RESOLUTION' | 'STABLE' | 'CONVERGENCE' | 'DIVERGENCE';
export type DirectionCode = 'BELOW_RESOLUTION' | 'LOWER' | 'HIGHER';

/** Typisierte Argumente; Formatierung je Sprache übernimmt der Localizer. */
export type Arg =
  /** Ganze Prozent (veröffentlichte RPBD). */
  | { readonly t: 'pct'; readonly v: number }
  /** Ganze Prozentpunkte (veröffentlichtes Δ); 0 = unterhalb der Auflösung, nie „0“. */
  | { readonly t: 'dpp'; readonly v: number }
  /** Zahl mit Nachkommastellen und Einheit (Analystenbericht). */
  | { readonly t: 'num'; readonly v: number; readonly digits: number; readonly unit: 'pct' | 'pp' | 'eur' | 'none'; readonly signed?: boolean }
  /** F-19: exakte Dezimalzahl als Text („-12.50“), z. B. aus Brüchen oder Cent-Beträgen; nie über eine Gleitkommazahl. */
  | { readonly t: 'dec'; readonly v: string; readonly unit: 'pct' | 'pp' | 'eur' | 'none'; readonly signed?: boolean }
  | { readonly t: 'int'; readonly v: number }
  | { readonly t: 'year'; readonly v: number }
  | { readonly t: 'years'; readonly v: readonly number[] }
  | { readonly t: 'period'; readonly from: number; readonly to: number }
  | { readonly t: 'bp'; readonly v: number }
  | { readonly t: 'status'; readonly v: StatusCode }
  | { readonly t: 'dir'; readonly v: DirectionCode }
  | { readonly t: 'basis'; readonly v: 'BASE' | 'TOTAL' }
  | { readonly t: 'view'; readonly v: 'dynamic' | 'fixed' | 'aggregate' }
  /** Kennungen und freigegebene Bezeichnungen (Codes, Freigabe-ID, Versionen) – unverändert ausgegeben. */
  | { readonly t: 'str'; readonly v: string }
  | { readonly t: 'withheld' }
  | { readonly t: 'na' }
  | { readonly t: 'msg'; readonly m: Msg };

export interface Msg {
  readonly key: string;
  readonly args?: Readonly<Record<string, Arg>>;
}
export const msg = (key: string, args?: Readonly<Record<string, Arg>>): Msg => (args ? { key, args } : { key });

export interface Localizer {
  readonly lang: string;
  msg(m: Msg): string;
  arg(a: Arg): string;
}

export type Part = 'observation' | 'relation' | 'explanation' | 'limitation';

export type DocBlock =
  | { readonly t: 'banner'; readonly tone: 'protected' | 'confidential'; readonly title: Msg; readonly text: Msg }
  | { readonly t: 'h'; readonly level: 2 | 3; readonly text: Msg; readonly id?: string }
  | { readonly t: 'p'; readonly text: Msg; readonly tone?: 'lead' | 'note' | 'hint' }
  | { readonly t: 'meta'; readonly items: readonly { readonly label: Msg; readonly value: Arg }[] }
  | { readonly t: 'list'; readonly items: readonly Msg[] }
  | { readonly t: 'table'; readonly id: string; readonly caption: Msg; readonly head: readonly Msg[]; readonly rows: readonly (readonly Arg[])[] }
  | { readonly t: 'chart'; readonly id: string; readonly title: Msg; readonly svg: SvgNode; readonly alt: Msg }
  | { readonly t: 'statements'; readonly group: Arg; readonly items: readonly { readonly part: Part; readonly text: Msg }[] };

export interface ReportDoc {
  readonly kind: 'protected' | 'analyst';
  readonly title: Msg;
  readonly blocks: readonly DocBlock[];
}

// ------------------------------------------------------------------ Dargestellte Fassung (nur Text)

export type RenderedBlock =
  | { readonly t: 'banner'; readonly tone: 'protected' | 'confidential'; readonly title: string; readonly text: string }
  | { readonly t: 'h'; readonly level: 2 | 3; readonly text: string; readonly id?: string }
  | { readonly t: 'p'; readonly text: string; readonly tone?: 'lead' | 'note' | 'hint' }
  | { readonly t: 'meta'; readonly items: readonly { readonly label: string; readonly value: string }[] }
  | { readonly t: 'list'; readonly items: readonly string[] }
  | { readonly t: 'table'; readonly id: string; readonly caption: string; readonly head: readonly string[]; readonly rows: readonly (readonly string[])[]; readonly numeric: readonly boolean[] }
  | { readonly t: 'chart'; readonly id: string; readonly title: string; readonly svg: SvgNode; readonly alt: string }
  | { readonly t: 'statements'; readonly group: string; readonly items: readonly { readonly part: Part; readonly partLabel: string; readonly text: string }[] };

export interface RenderedDoc {
  readonly kind: 'protected' | 'analyst';
  readonly lang: string;
  readonly title: string;
  readonly blocks: readonly RenderedBlock[];
}

const NUMERIC: readonly Arg['t'][] = ['pct', 'dpp', 'num', 'int', 'bp'];

/** Übersetzt ein Dokument in Text (Vorschau, HTML-Datei, Tabellenexport verwenden dasselbe Ergebnis). */
export function renderDoc(doc: ReportDoc, loc: Localizer): RenderedDoc {
  const m = (x: Msg): string => loc.msg(x);
  const blocks: RenderedBlock[] = doc.blocks.map((b): RenderedBlock => {
    switch (b.t) {
      case 'banner':
        return { t: 'banner', tone: b.tone, title: m(b.title), text: m(b.text) };
      case 'h':
        return b.id ? { t: 'h', level: b.level, text: m(b.text), id: b.id } : { t: 'h', level: b.level, text: m(b.text) };
      case 'p':
        return b.tone ? { t: 'p', text: m(b.text), tone: b.tone } : { t: 'p', text: m(b.text) };
      case 'meta':
        return { t: 'meta', items: b.items.map((i) => ({ label: m(i.label), value: loc.arg(i.value) })) };
      case 'list':
        return { t: 'list', items: b.items.map(m) };
      case 'table': {
        const numeric = b.head.map((_, c) => b.rows.length > 0 && b.rows.every((r) => r[c] !== undefined && (NUMERIC.includes(r[c]!.t) || r[c]!.t === 'withheld' || r[c]!.t === 'na')) && b.rows.some((r) => NUMERIC.includes(r[c]!.t)));
        return { t: 'table', id: b.id, caption: m(b.caption), head: b.head.map(m), rows: b.rows.map((r) => r.map((a) => loc.arg(a))), numeric };
      }
      case 'chart':
        return { t: 'chart', id: b.id, title: m(b.title), svg: b.svg, alt: m(b.alt) };
      case 'statements':
        return { t: 'statements', group: loc.arg(b.group), items: b.items.map((i) => ({ part: i.part, partLabel: m({ key: `insight.part.${i.part}` }), text: m(i.text) })) };
    }
  });
  return { kind: doc.kind, lang: loc.lang, title: m(doc.title), blocks };
}

/**
 * F-19: Zahl, wenn die Dezimalzahl als JavaScript-Zahl exakt wiedergegeben wird; sonst der exakte Text (keine stille
 * Verfälschung großer oder sehr genauer Werte in CSV und XLSX).
 */
export function exactCell(dec: string): number | string {
  const norm = (s: string): string => {
    let t = s.startsWith('+') ? s.slice(1) : s;
    if (t.includes('.')) t = t.replace(/0+$/, '').replace(/\.$/, '');
    return t === '-0' ? '0' : t;
  };
  const n = Number(dec);
  return Number.isFinite(n) && Math.abs(n) < 1e21 && norm(String(n)) === norm(dec) ? n + 0 : dec;
}

/** Zellen einer Tabelle für Tabellenexporte: Zahlen als Zahlen, alles andere als Text (nie 0 für „nicht freigegeben“). */
export function tableCells(b: Extract<DocBlock, { t: 'table' }>, loc: Localizer): { readonly head: string[]; readonly rows: (string | number)[][] } {
  const cell = (a: Arg): string | number => {
    if (a.t === 'pct' || a.t === 'int' || a.t === 'year' || a.t === 'bp') return a.v;
    if (a.t === 'dpp') return a.v === 0 ? loc.arg(a) : a.v;
    if (a.t === 'num') return Number(a.v.toFixed(a.digits));
    if (a.t === 'dec') return exactCell(a.v);
    return loc.arg(a);
  };
  return { head: b.head.map((h) => loc.msg(h)), rows: b.rows.map((r) => r.map(cell)) };
}
