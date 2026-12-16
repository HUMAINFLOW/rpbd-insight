/**
 * RPBD AI ADVISOR, Stufe 1: Prompt-Export (Spez. §8.2; Policy A-01/A-02; Freigabe AP04 §10).
 *
 * Der Prompt entsteht lokal und ausschließlich aus PrivacySafeResult. Enthalten: verbindlicher Prompt-Kern (DE, englische
 * Fassung in der Übersetzungsdatei), versionierte Ergänzung, freigegebene gerundete Werte mit neutralen, stabilen Codes.
 * Nicht enthalten: IDs, Beträge, Dateinamen, Gruppenbezeichnungen und andere Freitexte (auch nach Freigabe der
 * Bezeichnungen), Gruppengrößen, Zu- und Abgänge, unterdrückte Werte (nur „nicht freigegeben“), Gründe von Unterdrückungen,
 * Modellbeträge. Ohne freigegebene Daten entsteht ein allgemeiner Methodenprompt. Keine Übermittlung: Die Oberfläche
 * zeigt den Prompt vollständig und kopiert ihn nur auf ausdrückliche Aktion.
 */
import { msg, type Arg, type Localizer } from '../export/doc';
import type { PrivacySafeResult, Released, SafeGroup } from '../privacy/types';
import { deltaOf, levelOf, type Selection } from './insight';

export const PROMPT_VERSION = 'RPBD-PROMPT-1' as const;
export const PROMPT_LANGS = ['de', 'en'] as const;
export type PromptLang = (typeof PROMPT_LANGS)[number];

export interface PromptOptions {
  readonly selection: Selection;
  /** Antwortsprache (eine der sieben Sprachen der Oberfläche). */
  readonly answerLang: string;
  /** Jahreswerte und Vorjahresveränderungen zusätzlich zur Veränderung im gewählten Zeitraum. */
  readonly includeSeries: boolean;
}

const rel = (r: Released, kind: 'pct' | 'dpp'): Arg => (r.s === 'released' ? { t: kind, v: r.v } : { t: 'withheld' });

function viewText(r: PrivacySafeResult, g: SafeGroup, loc: Localizer): string {
  if (r.mode === 'aggregate') return loc.msg(msg('prompt.view.aggregate'));
  return g.view === 'fixed' && g.fixedPeriod ? loc.msg(msg('prompt.view.fixed', { period: { t: 'period', from: g.fixedPeriod.from, to: g.fixedPeriod.to } })) : loc.msg(msg('prompt.view.dynamic'));
}

/** Baut den vollständigen Prompt-Text; `loc` ist der Localizer der Prompt-Sprache (DE oder EN). */
export function buildPrompt(r: PrivacySafeResult | null, opts: PromptOptions, loc: Localizer): string {
  const L = (key: string, args?: Record<string, Arg>): string => loc.msg(msg(key, args));
  const out: string[] = [L('prompt.core'), '', L('prompt.supplement', { version: { t: 'str', v: PROMPT_VERSION } }), L('prompt.answerLanguage', { lang: { t: 'str', v: L(`prompt.lang.${opts.answerLang}`) } }), ''];
  const sel = opts.selection;
  const groups = r ? sel.groups.flatMap((c) => r.groups.filter((g) => g.code === c)) : [];
  if (r === null || groups.length === 0) {
    out.push(L('prompt.general'));
    return out.join('\n') + '\n';
  }
  const from = Math.max(sel.from, r.period.from);
  const to = Math.min(sel.to, r.period.to);
  out.push(L('prompt.data.begin'));
  out.push(
    L('prompt.data.header', {
      release: { t: 'str', v: r.releaseId },
      policy: { t: 'str', v: r.policyId },
      methods: { t: 'str', v: r.mode === 'aggregate' ? `${r.methodVersions.core}, ${r.methodVersions.aggregate}` : `${r.methodVersions.core}, ${r.methodVersions.cohort}` },
      basis: { t: 'basis', v: r.basis },
      eps: { t: 'num', v: r.epsilonPp, digits: 0, unit: 'pp' },
      period: { t: 'period', from, to }
    })
  );
  for (const g of groups) {
    out.push(L('prompt.data.group', { code: { t: 'str', v: g.code }, view: { t: 'str', v: viewText(r, g, loc) } }));
    if (opts.includeSeries || from === to) {
      const items: string[] = [];
      for (let y = from; y <= to; y++) items.push(L('prompt.data.item', { year: { t: 'year', v: y }, value: rel(levelOf(g, y), 'pct') }));
      out.push(L('prompt.data.levels', { list: { t: 'str', v: items.join('; ') } }));
    }
    if (from < to) {
      const d = deltaOf(g, from, to);
      if (d && d.value.s === 'released' && d.status) out.push(L('prompt.data.delta', { from: { t: 'year', v: from }, to: { t: 'year', v: to }, delta: { t: 'dpp', v: d.value.v }, status: { t: 'status', v: d.status } }));
      else out.push(L('prompt.data.deltaWithheld', { from: { t: 'year', v: from }, to: { t: 'year', v: to } }));
      if (opts.includeSeries && to - from > 1) {
        const items: string[] = [];
        for (let y = from; y < to; y++) {
          const yd = deltaOf(g, y, y + 1);
          items.push(L('prompt.data.yoyItem', { from: { t: 'year', v: y }, to: { t: 'year', v: y + 1 }, value: yd ? rel(yd.value, 'dpp') : { t: 'withheld' } }));
        }
        out.push(L('prompt.data.yoy', { list: { t: 'str', v: items.join('; ') } }));
      }
    }
    const breaks = g.breaks.filter((b) => b > from && b <= to);
    if (breaks.length > 0) out.push(L('prompt.data.breaks', { years: { t: 'years', v: breaks } }));
  }
  const scen = r.scenarios.filter((s) => sel.scenarios.includes(s.id));
  const scenLines: string[] = [];
  for (const s of scen)
    for (const sg of s.groups) {
      if (!sel.groups.includes(sg.code)) continue;
      if (sg.delta.s === 'released' && sg.direction) scenLines.push(L('prompt.data.scenario', { id: { t: 'str', v: s.id }, code: { t: 'str', v: sg.code }, bp: { t: 'bp', v: sg.bp }, year: { t: 'year', v: s.baselineYear }, level: rel(sg.level, 'pct'), delta: { t: 'dpp', v: sg.delta.v }, dir: { t: 'dir', v: sg.direction } }));
      else scenLines.push(L('prompt.data.scenarioWithheld', { id: { t: 'str', v: s.id }, code: { t: 'str', v: sg.code } }));
    }
  if (scenLines.length > 0) out.push(L('prompt.data.scenarios'), ...scenLines);
  out.push(L('prompt.data.notes'));
  out.push(L('prompt.data.end'));
  return out.join('\n') + '\n';
}
