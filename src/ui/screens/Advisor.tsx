/**
 * RPBD AI ADVISOR, Stufe 1 – Prompt-Export (Spez. §8.2; AP04 §10). Ablauf: freigegebene Ergebnisse auswählen →
 * Prompt lokal erzeugen → vollständig anzeigen → Hinweis auf eigenverantwortliche Weitergabe → Kopieren nur auf
 * ausdrückliche Aktion. Keine Verbindung zu einem KI-Dienst, keine Speicherung von Schlüsseln, keine Übermittlung.
 */
import type { JSX } from 'preact';
import { useMemo, useState } from 'preact/hooks';
import { protectedResult, releaseStatus } from '../../app/release';
import { LANG_CODES, languageInfo } from '../../i18n/languages';
import type { Selection } from '../../protected/insight';
import { buildPrompt, PROMPT_LANGS, PROMPT_VERSION, type PromptLang } from '../../protected/prompt';
import { defaultSelection } from '../../protected/report';
import { Help } from '../components/Help';
import { Notice, Segmented } from '../components/ui';
import { useApp } from '../context';
import { promptLocalizer } from '../localizer';
import { ProtectedSelectionControls } from '../protected/ProtectedView';

interface Generated {
  readonly text: string;
  readonly key: string;
}

export function Advisor(): JSX.Element {
  const { tr, ws, lang, go, announce } = useApp();
  const result = protectedResult(ws);
  const st = releaseStatus(ws);
  const [sel, setSel] = useState<{ id: string | null; s: Selection | null }>(() => ({ id: result?.releaseId ?? null, s: result ? defaultSelection(result) : null }));
  const selection = sel.id === (result?.releaseId ?? null) ? sel.s : result ? defaultSelection(result) : null;
  const [promptLang, setPromptLang] = useState<PromptLang>(lang === 'de' ? 'de' : 'en');
  const [answerLang, setAnswerLang] = useState<string>(lang);
  const [series, setSeries] = useState(true);
  const [general, setGeneral] = useState(false);
  const [generated, setGenerated] = useState<Generated | null>(null);
  const [copied, setCopied] = useState<'idle' | 'ok' | 'manual'>('idle');
  const useData = result !== null && !general;
  const key = JSON.stringify([ws.revision, useData ? result!.releaseId : null, useData ? selection : null, promptLang, answerLang, series]);
  const stale = generated !== null && generated.key !== key;

  const generate = (): void => {
    const text = buildPrompt(useData ? result : null, { selection: useData && selection ? selection : { groups: [], from: 0, to: 0, scenarios: [] }, answerLang, includeSeries: series }, promptLocalizer(promptLang));
    setGenerated({ text, key });
    setCopied('idle');
    announce(tr.t('advisor.generated'));
  };
  const copy = async (): Promise<void> => {
    if (!generated) return;
    try {
      await navigator.clipboard.writeText(generated.text);
      setCopied('ok');
      announce(tr.t('advisor.copied'));
    } catch {
      // Zwischenablage nicht verfügbar (z. B. file:// ohne Berechtigung): Text markieren, Kopieren durch die Person
      const ta = document.getElementById('advisor-prompt') as HTMLTextAreaElement | null;
      ta?.focus();
      ta?.select();
      setCopied('manual');
    }
  };
  const chars = useMemo(() => (generated ? generated.text.length : 0), [generated]);

  return (
    <div class="page advisor">
      <div class="page-head">
        <div class="hh">
          <h1 tabIndex={-1}>{tr.t('advisor.title')}</h1>
          <Help topic="advisor" />
        </div>
        <p class="lead">{tr.t('advisor.lead')}</p>
      </div>
      <div class="stack">
        <section class="panel" aria-labelledby="adv-1">
          <h2 id="adv-1">{tr.t('advisor.step1')}</h2>
          {result === null ? (
            <Notice kind={st.status === 'outdated' ? 'warning' : 'info'} title={tr.t(st.status === 'outdated' ? 'reports.noRelease.outdatedTitle' : 'reports.noRelease.title')}>
              <p>{tr.t('advisor.noRelease')}</p>
              <p class="actions">
                <button class="btn" onClick={() => go('reports', 'release')}>
                  {tr.t('reports.noRelease.go')}
                </button>
              </p>
            </Notice>
          ) : (
            <>
              <p class="panel-sub">{tr.t('advisor.step1Lead', { id: result.releaseId })}</p>
              <label class="check">
                <input type="checkbox" checked={general} onChange={(e) => setGeneral((e.currentTarget as HTMLInputElement).checked)} />
                <span>{tr.t('advisor.general')}</span>
              </label>
              {!general && selection && <ProtectedSelectionControls result={result} sel={selection} onChange={(s) => setSel({ id: result.releaseId, s })} tr={tr} idPrefix="adv" />}
              {!general && (
                <label class="check">
                  <input type="checkbox" checked={series} onChange={(e) => setSeries((e.currentTarget as HTMLInputElement).checked)} />
                  <span>{tr.t('advisor.series')}</span>
                </label>
              )}
            </>
          )}
          {result === null && <p class="hint">{tr.t('advisor.generalOnly')}</p>}
          <div class="release-grid">
            <Segmented
              name="prompt-lang"
              legend={tr.t('advisor.promptLang')}
              value={promptLang}
              options={PROMPT_LANGS.map((l) => ({ value: l, label: languageInfo(l).native }))}
              onChange={(v) => setPromptLang(v as PromptLang)}
              hint={tr.t('advisor.promptLangHint')}
            />
            <label class="field">
              <span>{tr.t('advisor.answerLang')}</span>
              <select value={answerLang} data-testid="advisor-answer-lang" onChange={(e) => setAnswerLang((e.currentTarget as HTMLSelectElement).value)}>
                {LANG_CODES.map((l) => (
                  <option key={l} value={l} lang={l}>
                    {languageInfo(l).native}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <p class="actions">
            <button class="btn btn-primary" data-testid="advisor-generate" onClick={generate}>
              {tr.t('advisor.generate')}
            </button>
          </p>
        </section>

        {generated && (
          <section class="panel" aria-labelledby="adv-2">
            <h2 id="adv-2">{tr.t('advisor.step2')}</h2>
            {stale && (
              <Notice kind="warning">
                <p>{tr.t('advisor.stale')}</p>
              </Notice>
            )}
            <p class="panel-sub">{tr.t('advisor.step2Lead', { n: chars, version: PROMPT_VERSION })}</p>
            <label class="sr-only" for="advisor-prompt">
              {tr.t('advisor.promptLabel')}
            </label>
            <textarea id="advisor-prompt" class="prompt-text" readOnly rows={22} spellcheck={false} data-testid="advisor-prompt" value={generated.text} />
          </section>
        )}

        {generated && (
          <section class="panel" aria-labelledby="adv-3">
            <h2 id="adv-3">{tr.t('advisor.step3')}</h2>
            <Notice kind="warning" title={tr.t('advisor.warnTitle')}>
              <p>{tr.t('advisor.warn')}</p>
            </Notice>
            <p class="actions">
              <button class="btn btn-primary" data-testid="advisor-copy" disabled={stale} onClick={() => void copy()}>
                {tr.t('advisor.copy')}
              </button>
            </p>
            <p role="status" data-testid="advisor-copy-status">
              {copied === 'ok' ? tr.t('advisor.copied') : copied === 'manual' ? tr.t('advisor.copyManual') : ''}
            </p>
          </section>
        )}
      </div>
    </div>
  );
}
