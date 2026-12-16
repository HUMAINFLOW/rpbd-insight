/**
 * Geschützte Kommunikationsansicht und geschützter Bericht (AP04 §5–7). Diese Komponenten erhalten ausschließlich ein
 * PrivacySafeResult und die Sprache – keinen Arbeitsbereich, keine Engine, keine Analystenwerte
 * (tests/unit/architecture.test.ts). Bericht, Vorschau und Dateien entstehen aus demselben Dokumentmodell.
 */
import type { JSX } from 'preact';
import { renderDoc, tableCells, type DocBlock, type RenderedDoc } from '../../export/doc';
import { docToHtml } from '../../export/html';
import { svgToString } from '../../export/svg';
import { toCsv, toXlsx } from '../../export/table';
import type { PrivacySafeResult } from '../../privacy/types';
import type { Selection } from '../../protected/insight';
import { buildProtectedDoc, clampSelection, type ReportContents } from '../../protected/report';
import { DocView } from '../components/DocView';
import type { Lang } from '../format';
import { makeLocalizer } from '../localizer';
import type { Translator } from '../translate';

export interface ProtectedFiles {
  readonly rendered: RenderedDoc;
  html(): string;
  csv(): string;
  xlsx(): Uint8Array;
  readonly charts: readonly { readonly id: string; readonly title: string; readonly svg: string; readonly width: number; readonly height: number }[];
  readonly baseName: string;
}

/** Alle geschützten Dateien einer Auswahl – ausschließlich aus dem PrivacySafeResult. */
export function protectedFiles(r: PrivacySafeResult, sel: Selection, contents: ReportContents, lang: Lang, variant: 'communication' | 'report'): ProtectedFiles {
  const loc = makeLocalizer(lang);
  const doc = buildProtectedDoc(r, sel, contents, loc, variant);
  const rendered = renderDoc(doc, loc);
  const tables = doc.blocks.filter((b): b is Extract<DocBlock, { t: 'table' }> => b.t === 'table');
  const sheets = tables.map((t) => {
    const c = tableCells(t, loc);
    return { name: loc.msg(t.caption), rows: [[loc.msg(t.caption)], c.head, ...c.rows] };
  });
  const s = clampSelection(r, sel);
  return {
    rendered,
    html: () => docToHtml(rendered),
    // eine CSV-Datei: alle Tabellen nacheinander, jeweils mit Titelzeile, getrennt durch eine Leerzeile
    csv: () => toCsv(sheets.flatMap((x, i) => (i === 0 ? x.rows : [[], ...x.rows]))),
    xlsx: () => toXlsx(sheets),
    charts: doc.blocks.flatMap((b) => (b.t === 'chart' ? [{ id: b.id, title: loc.msg(b.title), svg: svgToString(b.svg), width: Number(b.svg.attrs.width), height: Number(b.svg.attrs.height) }] : [])),
    baseName: `RPBD-protected-${r.releaseId}-${s.from === s.to ? s.to : `${s.from}-${s.to}`}`
  };
}

/** Auswahl in der geschützten Sicht: Gruppen (Code bzw. freigegebene Bezeichnung), Zeitraum, Szenarien. */
export function ProtectedSelectionControls(p: { result: PrivacySafeResult; sel: Selection; onChange(s: Selection): void; tr: Translator; idPrefix: string }): JSX.Element {
  const { result: r, sel, tr } = p;
  const years: number[] = [];
  for (let y = r.period.from; y <= r.period.to; y++) years.push(y);
  const toggle = <T,>(list: readonly T[], v: T): T[] => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const ordered = (codes: string[]): string[] => r.groups.map((g) => g.code).filter((c) => codes.includes(c));
  return (
    <div class="prot-controls" data-testid={`${p.idPrefix}-controls`}>
      <fieldset class="prot-field">
        <legend>{tr.t('reports.select.groups')}</legend>
        <div class="check-row">
          {r.groups.map((g) => (
            <label key={g.code} class="check">
              <input type="checkbox" checked={sel.groups.includes(g.code)} onChange={() => p.onChange({ ...sel, groups: ordered(toggle(sel.groups, g.code)) })} />
              <span>{g.label}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset class="prot-field">
        <legend>{tr.t('reports.select.period')}</legend>
        <div class="period-row">
          <label>
            <span>{tr.t('reports.select.from')}</span>
            <select value={String(sel.from)} onChange={(e) => p.onChange(clampSelection(r, { ...sel, from: Number((e.currentTarget as HTMLSelectElement).value), to: Math.max(sel.to, Number((e.currentTarget as HTMLSelectElement).value)) }))}>
              {years.map((y) => (
                <option key={y} value={String(y)}>
                  {y}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>{tr.t('reports.select.to')}</span>
            <select value={String(sel.to)} onChange={(e) => p.onChange(clampSelection(r, { ...sel, to: Number((e.currentTarget as HTMLSelectElement).value), from: Math.min(sel.from, Number((e.currentTarget as HTMLSelectElement).value)) }))}>
              {years.map((y) => (
                <option key={y} value={String(y)}>
                  {y}
                </option>
              ))}
            </select>
          </label>
        </div>
      </fieldset>
      {r.scenarios.length > 0 && (
        <fieldset class="prot-field">
          <legend>{tr.t('reports.select.scenarios')}</legend>
          <div class="check-row">
            {r.scenarios.map((s) => (
              <label key={s.id} class="check">
                <input type="checkbox" checked={sel.scenarios.includes(s.id)} onChange={() => p.onChange({ ...sel, scenarios: toggle(sel.scenarios, s.id) })} />
                <span>{tr.t('reports.select.scenario', { id: s.id, year: s.baselineYear })}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
    </div>
  );
}

export function ProtectedDocView(p: { files: ProtectedFiles; idPrefix: string }): JSX.Element {
  return (
    <div class="doc-paper doc-paper-protected" data-testid={`${p.idPrefix}-doc`}>
      <DocView doc={p.files.rendered} idPrefix={p.idPrefix} />
    </div>
  );
}
