/**
 * Import (Spez. §3.5, §5.1; Policy D-05–D-08): Datei wählen → Zahlformat und ID-Modus ausdrücklich bestätigen →
 * Prüfergebnis mit vollständigen Fehlerzahlen → Übernehmen (ersetzen oder zusammenführen) oder Abbrechen.
 * Der bestehende Arbeitsbereich bleibt bis zur Übernahme unverändert.
 */
import type { JSX } from 'preact';
import { languageInfo } from '../../i18n/languages';
import { useState } from 'preact/hooks';
import { commitConfirmed } from '../../app/importFlow';
import { setImported } from '../../app/workspace';
import type { IdMode } from '../../domain/types';
import type { ImportIssue } from '../../domain/codes';
import { LIMITS } from '../../import/base';
import { importFile, type ImportPreview } from '../../import/pipeline';
import type { NumberLocale } from '../../import/values';
import { Help } from '../components/Help';
import { IssueTable, Notice, Segmented } from '../components/ui';
import { useApp } from '../context';
import { fmtInt } from '../format';
import { readBytes } from '../files';

interface Loaded {
  readonly name: string;
  readonly bytes: Uint8Array;
}

export function DataImport(): JSX.Element {
  const { tr, lang, ws, update, go, announce } = useApp();
  const [file, setFile] = useState<Loaded | null>(null);
  // Importlocale unabhängig von der Oberflächensprache; nur der Vorschlag folgt dem Dezimalzeichen der Sprache (AP03.1)
  const [locale, setLocale] = useState<NumberLocale>(languageInfo(lang).number.decimal === '.' ? 'en' : 'de');
  const [idMode, setIdMode] = useState<IdMode>(ws.project?.idMode ?? 'global');
  const [sheet, setSheet] = useState<string | undefined>(undefined);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [mode, setMode] = useState<'replace' | 'merge'>('replace');
  const [conflicts, setConflicts] = useState<readonly ImportIssue[] | null>(null);
  const [tooLarge, setTooLarge] = useState(false);
  /** Ausdrückliche Bestätigung von Zahlformat und ID-Modus (E-07, E-12); jede neue Vorschau setzt sie zurück. */
  const [confirmed, setConfirmed] = useState(false);
  const existing = ws.project !== null && ws.project.observations.length > 0;

  const run = (f: Loaded, l: NumberLocale, m: IdMode, s: string | undefined): ImportPreview => {
    setConflicts(null);
    setConfirmed(false);
    const p = importFile(f.bytes, { fileName: f.name, locale: l, idMode: m, ...(s !== undefined ? { sheetName: s } : {}) });
    setPreview(p);
    return p;
  };

  const onFile = async (input: HTMLInputElement): Promise<void> => {
    const f = input.files?.[0];
    input.value = '';
    setPreview(null);
    setTooLarge(false);
    if (!f) return;
    if (f.size > LIMITS.fileBytes) {
      setFile(null);
      setTooLarge(true);
      return;
    }
    const loaded = { name: f.name, bytes: await readBytes(f) };
    setFile(loaded);
    setSheet(undefined);
    // Vorschläge aus dem Dateiinhalt vorauswählen (E-07, E-12); bestätigen muss die Person ausdrücklich
    let l = locale;
    let m = idMode;
    let p = run(loaded, l, m, undefined);
    if (p.suggestions.locale && p.suggestions.locale !== l) {
      l = p.suggestions.locale;
      setLocale(l);
      p = run(loaded, l, m, undefined);
    }
    if (p.suggestions.idMode && p.suggestions.idMode !== m) {
      m = p.suggestions.idMode;
      setIdMode(m);
      run(loaded, l, m, undefined);
    }
  };

  const cancel = (): void => {
    setFile(null);
    setPreview(null);
    setConflicts(null);
    announce(tr.t('status.importCancelled'));
  };

  const commit = (): void => {
    if (!preview || !file) return;
    const r = commitConfirmed(mode === 'merge' && existing ? ws.project : null, preview, existing ? mode : 'replace', confirmed ? { locale, idMode } : null);
    if (!r.ok) {
      setConflicts(r.conflicts);
      return;
    }
    update((w) => setImported(w, r.project, file.name));
    setFile(null);
    setPreview(null);
    go('overview');
    announce(tr.t('status.imported', { n: r.project.observations.length }));
  };

  return (
    <div class="stack">
      <section class="step" aria-labelledby="imp-1">
        <h2 id="imp-1">
          <span class="step-no">1</span>
          {tr.t('import.step1')}
        </h2>
        <p>
          {tr.t('import.formatHelp')} <Help topic="importFormat" />
        </p>
        <label class="filepick">
          <input type="file" accept=".xlsx,.csv,.txt,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv" onChange={(e) => void onFile(e.currentTarget as HTMLInputElement)} data-testid="import-file" />
          <span class="btn">{tr.t('import.choose')}</span>
          <span class="filename">{file ? file.name : tr.t('import.noFile')}</span>
        </label>
        <p class="hint">{tr.t('import.limits', { mb: Math.round(LIMITS.fileBytes / 1048576), rows: fmtInt(LIMITS.dataRows, lang) })}</p>
        {tooLarge && <Notice kind="error">{tr.code('FILE_TOO_LARGE')}</Notice>}
      </section>

      {file && preview && (
        <section class="step" aria-labelledby="imp-2">
          <h2 id="imp-2">
            <span class="step-no">2</span>
            {tr.t('import.step2')}
          </h2>
          <div class="option-row">
            <Segmented
              name="locale"
              legend={tr.t('import.locale')}
              legendExtra={<Help topic="importLocale" />}
              value={locale}
              options={[
                { value: 'de', label: tr.t('locale.de') },
                { value: 'en', label: tr.t('locale.en') }
              ]}
              onChange={(l) => {
                setLocale(l);
                run(file, l, idMode, sheet);
              }}
              hint={preview.suggestions.locale && preview.suggestions.locale !== locale ? tr.t('import.localeSuggestion', { locale: tr.t(`locale.${preview.suggestions.locale}`) }) : tr.t('import.localeHint')}
            />
            <Segmented
              name="idmode"
              legend={tr.t('import.idMode')}
              legendExtra={<Help topic="idMode" />}
              value={idMode}
              options={[
                { value: 'global', label: tr.t('idMode.global') },
                { value: 'perGroup', label: tr.t('idMode.perGroup') }
              ]}
              onChange={(m) => {
                setIdMode(m);
                run(file, locale, m, sheet);
              }}
              hint={preview.suggestions.idMode && preview.suggestions.idMode !== idMode ? tr.t('import.idSuggestion', { mode: tr.t(`idMode.${preview.suggestions.idMode}`) }) : tr.t('import.idHint')}
            />
            {preview.sheets.length > 1 && (
              <label class="field">
                <span>{tr.t('import.sheet')}</span>
                <select
                  value={preview.sheet ?? ''}
                  onChange={(e) => {
                    const s = (e.currentTarget as HTMLSelectElement).value;
                    setSheet(s);
                    run(file, locale, idMode, s);
                  }}
                >
                  {preview.sheets.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
        </section>
      )}

      {file && preview && (
        <section class="step" aria-labelledby="imp-3">
          <h2 id="imp-3">
            <span class="step-no">3</span>
            {tr.t('import.step3')}
          </h2>
          <dl class="facts">
            <div>
              <dt>{tr.t('import.records')}</dt>
              <dd>{fmtInt(preview.stats.records, lang)}</dd>
            </div>
            <div>
              <dt>{tr.t('import.observations')}</dt>
              <dd>{fmtInt(preview.stats.observations, lang)}</dd>
            </div>
            <div>
              <dt>{tr.t('quality.groups')}</dt>
              <dd>{fmtInt(preview.stats.groups, lang)}</dd>
            </div>
            <div>
              <dt>{tr.t('quality.years')}</dt>
              <dd>{preview.stats.yearMin !== null ? `${preview.stats.yearMin}–${preview.stats.yearMax}` : '–'}</dd>
            </div>
            <div class={preview.counts.error ? 'bad' : ''}>
              <dt>{tr.t('severity.error.plural')}</dt>
              <dd data-testid="import-errors">{fmtInt(preview.counts.error, lang)}</dd>
            </div>
            <div>
              <dt>{tr.t('severity.warning.plural')}</dt>
              <dd>{fmtInt(preview.counts.warning, lang)}</dd>
            </div>
            <div>
              <dt>{tr.t('severity.info.plural')}</dt>
              <dd>{fmtInt(preview.counts.info, lang)}</dd>
            </div>
          </dl>
          {preview.ok ? <Notice kind="success">{tr.t('import.ok')}</Notice> : <Notice kind="error">{tr.t('import.blocked', { n: preview.counts.error })}</Notice>}
          {preview.ignoredColumns.length > 0 && <p class="hint">{tr.t('import.ignored', { columns: preview.ignoredColumns.join(', ') })}</p>}
          {preview.issues.length > 0 && <IssueTable issues={preview.issues} />}
        </section>
      )}

      {file && preview && (
        <section class="step" aria-labelledby="imp-4">
          <h2 id="imp-4">
            <span class="step-no">4</span>
            {tr.t('import.step4')}
          </h2>
          {existing && (
            <Segmented
              name="commitmode"
              legend={tr.t('import.commitMode')}
              value={mode}
              options={[
                { value: 'replace', label: tr.t('import.replace') },
                { value: 'merge', label: tr.t('import.merge') }
              ]}
              onChange={(v) => setMode(v)}
              hint={mode === 'merge' ? tr.t('import.mergeHint') : tr.t('import.replaceHint')}
            />
          )}
          <label class="check confirm-import">
            <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed((e.currentTarget as HTMLInputElement).checked)} data-testid="import-confirm" />
            {tr.t('import.confirm', { locale: tr.t(`locale.${locale}`), mode: tr.t(`idMode.${idMode}`) })}
          </label>
          {conflicts && (
            <Notice kind="error" title={tr.t('import.conflicts')}>
              <IssueTable issues={conflicts} />
            </Notice>
          )}
          <div class="actions">
            <button class="btn btn-primary" disabled={!preview.ok || !confirmed} onClick={commit} data-testid="import-commit">
              {tr.t('import.commit')}
            </button>
            <button class="btn btn-quiet" onClick={cancel}>
              {tr.t('import.cancel')}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
