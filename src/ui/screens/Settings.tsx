/** Einstellungen (Spez. §5.1): Sprache, Entgeltbasis, Stabilitätstoleranz, TOTAL-Regel, Datenschutzhinweis, Alles löschen. */
import type { JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { AVAILABLE_LANGS, languageInfo, type LangCode } from '../../i18n/languages';
import { ForeignFormat, useOnLangChange } from '../components/NumberInput';
import { foreignInvalid, inputFormat, relocalize } from '../localizedInput';
import { parseEpsilonPp } from '../../app/settings';
import { clearAll, setSettings } from '../../app/workspace';
import { epsilonPpText } from '../components/basis';
import { Help } from '../components/Help';
import { Notice, Segmented } from '../components/ui';
import { useApp } from '../context';

export function Settings(): JSX.Element {
  const { tr, lang, setLang, ws, update, go, announce } = useApp();
  const [eps, setEps] = useState(epsilonPpText(ws.settings.epsilon, lang));
  const [epsError, setEpsError] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  // Eingabefeld nur nachführen, wenn sich Toleranz oder Sprache tatsächlich ändern – nie direkt nach dem Öffnen,
  // sonst überschreibt der erste Effekt eine bereits getippte Eingabe (gleiche Zustandsklasse wie F-09)
  const shown = useRef(ws.settings.epsilon);
  const [epsLang, setEpsLang] = useState<LangCode>(lang);
  useEffect(() => {
    if (shown.current === ws.settings.epsilon) return;
    shown.current = ws.settings.epsilon;
    setEps(epsilonPpText(ws.settings.epsilon, lang));
    setEpsLang(lang);
  }, [ws.settings.epsilon]);
  // Sprachwechsel (F-11): getippter gültiger Wert wird verlustfrei neu formatiert, ungültiger bleibt ungültig
  useOnLangChange(lang, (to) => {
    const r = relocalize({ text: eps, lang: epsLang }, 'microPp', to);
    setEps(r.text);
    setEpsLang(r.lang);
  });

  const applyEps = (e: Event): void => {
    e.preventDefault();
    const v = foreignInvalid({ text: eps, lang: epsLang }, 'microPp', lang) ? null : parseEpsilonPp(eps, inputFormat(lang));
    setEpsError(v === null);
    if (v === null) return;
    update((w) => setSettings(w, { ...w.settings, epsilon: v }));
    announce(tr.t('status.settingsSaved'));
  };

  return (
    <div class="page settings">
      <div class="page-head">
        <h1 tabIndex={-1}>{tr.t('settings.title')}</h1>
        <p class="lead">{tr.t('settings.lead')}</p>
      </div>
      <div class="settings-list">
        <section aria-labelledby="set-lang">
          <div class="hh">
            <h2 id="set-lang">{tr.t('settings.language')}</h2>
            <Help topic="numberInput" />
          </div>
          <Segmented
            name="lang"
            legend={tr.t('settings.languageLegend')}
            value={lang}
            options={AVAILABLE_LANGS.map((l) => ({ value: l, label: languageInfo(l).native }))}
            onChange={setLang}
            hint={tr.t('settings.languageHint')}
          />
        </section>
        <section aria-labelledby="set-basis">
          <div class="hh">
            <h2 id="set-basis">{tr.t('settings.basisTitle')}</h2>
            <Help topic="basis" />
          </div>
          <Segmented
            name="setbasis"
            legend={tr.t('analysis.basis')}
            value={ws.settings.basis}
            options={[
              { value: 'BASE', label: tr.t('basisName.BASE') },
              { value: 'TOTAL', label: tr.t('basisName.TOTAL') }
            ]}
            onChange={(b) => update((w) => setSettings(w, { ...w.settings, basis: b }))}
            hint={tr.t('settings.basisHint')}
          />
          <Segmented
            name="totalpolicy"
            legend={tr.t('settings.totalPolicy')}
            value={ws.settings.totalPolicy}
            options={[
              { value: 'block', label: tr.t('settings.totalPolicy.block') },
              { value: 'excludeRows', label: tr.t('settings.totalPolicy.excludeRows') }
            ]}
            onChange={(p) => update((w) => setSettings(w, { ...w.settings, totalPolicy: p }))}
            hint={tr.t('settings.totalPolicyHint')}
          />
        </section>
        <section aria-labelledby="set-eps">
          <div class="hh">
            <h2 id="set-eps">{tr.t('settings.toleranceTitle')}</h2>
            <Help topic="tolerance" />
          </div>
          <form class="inline-form" onSubmit={applyEps}>
            <div class={`field${epsError ? ' invalid' : ''}`}>
              <label for="eps">{tr.t('settings.tolerance')}</label>
              <span class="input-unit">
                <input
                  id="eps"
                  value={eps}
                  inputMode="decimal"
                  aria-invalid={epsError ? 'true' : undefined}
                  aria-describedby={epsError ? 'eps-hint eps-err' : 'eps-hint'}
                  onInput={(e) => {
                    setEps((e.currentTarget as HTMLInputElement).value);
                    setEpsLang(lang);
                  }}
                  data-testid="epsilon"
                />
                <span aria-hidden="true">{languageInfo(lang).number.percentPoint}</span>
              </span>
              {epsError && (
                <span class="field-error" id="eps-err" role="alert">
                  {tr.t('settings.toleranceInvalid')}
                </span>
              )}
              <ForeignFormat field={{ text: eps, lang: epsLang }} kind="microPp" onAdopt={(f) => setEpsLang(f.lang)} />
            </div>
            <button class="btn" type="submit">
              {tr.t('settings.apply')}
            </button>
          </form>
          <p class="hint" id="eps-hint">
            {tr.t('settings.toleranceHint')}
          </p>
        </section>
        <section aria-labelledby="set-privacy">
          <h2 id="set-privacy">{tr.t('settings.privacyTitle')}</h2>
          <Notice kind="info">{tr.t('settings.privacyText')}</Notice>
        </section>
        <section aria-labelledby="set-clear">
          <h2 id="set-clear">{tr.t('settings.clearTitle')}</h2>
          <p>{tr.t('settings.clearText')}</p>
          {!confirmClear ? (
            <button class="btn btn-danger" onClick={() => setConfirmClear(true)} disabled={ws.mode === null} data-testid="clear-all">
              {tr.t('settings.clearAll')}
            </button>
          ) : (
            <div class="actions">
              {ws.privacy.ledger.releases.length > 0 && (
                <p class="hint" data-testid="release-log-note">
                  {tr.t('project.releaseLogNote', { n: ws.privacy.ledger.releases.length })}
                </p>
              )}
              <button
                class="btn btn-danger"
                onClick={() => {
                  update(clearAll);
                  setConfirmClear(false);
                  go('start');
                  announce(tr.t('status.cleared'));
                }}
                data-testid="clear-confirm"
              >
                {tr.t('settings.clearConfirm')}
              </button>
              <button class="btn btn-quiet" onClick={() => setConfirmClear(false)}>
                {tr.t('import.cancel')}
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
