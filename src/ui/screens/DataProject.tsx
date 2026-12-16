/**
 * Projektdatei (Spez. §5.3, Policy S-02): Speichern nur ausdrücklich nach Warnhinweis und Bestätigung,
 * Öffnen mit strikter Prüfung und zentraler Projektvalidierung, Schließen ohne Speichern („Alles löschen“).
 */
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { MAX_PROJECT_FILE_BYTES, parseWorkbook, serializeWorkbook, type Workbook } from '../../app/projectFile';
import { clearAll, hasData, setOpened } from '../../app/workspace';
import type { ImportIssue } from '../../domain/codes';
import { IssueTable, Notice } from '../components/ui';
import { useApp } from '../context';
import { downloadText, readText, safeFileName } from '../files';
import { APP_VERSION } from '../version';

export function DataProject(): JSX.Element {
  const { tr, ws, update, go, announce } = useApp();
  const [name, setName] = useState('rpbd-projekt');
  const [ack, setAck] = useState(false);
  const [issues, setIssues] = useState<readonly (ImportIssue & { index?: number })[] | null>(null);
  const [pending, setPending] = useState<{ wb: Workbook; name: string } | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const data = hasData(ws);

  const save = (): void => {
    const text = serializeWorkbook({ project: ws.project, aggregates: ws.aggregates, settings: ws.settings, scenarios: ws.scenarios, privacy: { ledger: ws.privacy.ledger, config: ws.privacy.config } }, APP_VERSION);
    downloadText(safeFileName(name, '.json'), text);
    announce(tr.t('status.saved'));
  };

  const open = async (input: HTMLInputElement): Promise<void> => {
    const f = input.files?.[0];
    input.value = '';
    setIssues(null);
    setPending(null);
    if (!f) return;
    // Fehlerhafte Dateien werden kontrolliert abgewiesen; der Arbeitsbereich bleibt unverändert (F-08)
    const read = await readText(f, MAX_PROJECT_FILE_BYTES);
    const r = read.ok
      ? parseWorkbook(read.text)
      : ({ ok: false, issues: [{ code: read.reason === 'tooLarge' ? 'PROJECT_FILE_TOO_LARGE' : 'PROJECT_FILE_INVALID', severity: 'error', params: { field: read.reason } }] } as const);
    if (!r.ok) {
      setIssues(r.issues);
      announce(tr.t('status.openFailed'));
      return;
    }
    if (data) setPending({ wb: r.workbook, name: f.name });
    else apply(r.workbook, f.name);
  };

  const apply = (wb: Workbook, fileName: string): void => {
    update((w) => setOpened(w, wb, fileName));
    setPending(null);
    go('overview');
    announce(tr.t('status.opened'));
  };

  return (
    <div class="stack">
      {data && (
        <section aria-labelledby="save-h">
          <h2 id="save-h">{tr.t('project.saveTitle')}</h2>
          <Notice kind="warning">{tr.t('project.saveWarning')}</Notice>
          {ws.draft && ws.draft.changes.length > 0 && <Notice kind="info">{tr.t('project.draftNotSaved', { n: ws.draft.changes.length })}</Notice>}
          <div class="save-form">
            <label class="field">
              <span>{tr.t('project.fileName')}</span>
              <input value={name} maxLength={80} onInput={(e) => setName((e.currentTarget as HTMLInputElement).value)} />
            </label>
            <label class="check">
              <input type="checkbox" checked={ack} onChange={(e) => setAck((e.currentTarget as HTMLInputElement).checked)} data-testid="save-ack" />
              {tr.t('project.ack')}
            </label>
            <button class="btn btn-primary" disabled={!ack} onClick={save} data-testid="save-project">
              {tr.t('project.save')}
            </button>
          </div>
          <p class="hint">{tr.t('project.saveHint', { file: safeFileName(name, '.json') })}</p>
        </section>
      )}
      <section aria-labelledby="open-h">
        <h2 id="open-h">{tr.t('project.openTitle')}</h2>
        <p>{tr.t('project.openText')}</p>
        <label class="filepick">
          <input type="file" accept=".json,application/json" onChange={(e) => void open(e.currentTarget as HTMLInputElement)} data-testid="open-project" />
          <span class="btn">{tr.t('project.open')}</span>
        </label>
        {issues && (
          <Notice kind="error" title={tr.t('project.openFailed')}>
            <IssueTable issues={issues} locate={(i) => (i.index !== undefined ? tr.t('project.entry', { n: i.index + 1 }) : '–')} />
          </Notice>
        )}
        {pending && (
          <Notice kind="warning" title={tr.t('project.replaceTitle')}>
            <p>{tr.t('project.replaceText', { file: pending.name })}</p>
            {ws.privacy.ledger.releases.length > 0 && <p data-testid="release-log-note">{tr.t('project.releaseLogNote', { n: ws.privacy.ledger.releases.length })}</p>}
            <div class="actions">
              <button class="btn btn-primary" onClick={() => apply(pending.wb, pending.name)} data-testid="open-confirm">
                {tr.t('project.replaceConfirm')}
              </button>
              <button class="btn btn-quiet" onClick={() => setPending(null)}>
                {tr.t('import.cancel')}
              </button>
            </div>
          </Notice>
        )}
      </section>
      {ws.mode !== null && (
        <section aria-labelledby="close-h">
          <h2 id="close-h">{tr.t('project.closeTitle')}</h2>
          <p>{tr.t('project.closeText')}</p>
          {!confirmClear ? (
            <button class="btn btn-danger" onClick={() => setConfirmClear(true)}>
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
      )}
    </div>
  );
}
