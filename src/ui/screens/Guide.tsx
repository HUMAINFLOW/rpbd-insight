/**
 * Benutzerhandbuch (AP05 §7): in der Anwendung offline verfügbar, Sprache = Oberflächensprache. Inhalt aus
 * docs/guide/USER_GUIDE.<lang>.md (generiert, nur Text und einfache Auszeichnung; kein HTML aus dem Inhalt).
 * „Drucken oder als PDF speichern“ nutzt die Druckansicht des Browsers; die PDF-Fassungen im Paket entstehen daraus.
 */
import type { JSX } from 'preact';
import { useApp } from '../context';
import { GUIDE } from '../guideContent';
import type { GuideBlock, GuideInline } from '../guideTypes';
import { TableScroll } from '../components/ui';
import { CHECKSUMS_PATH, GUIDE_PDFS, OFFLINE_PACKAGE_FILE, OFFLINE_PACKAGE_PATH, isOfflineFile } from '../downloads';
import { languageInfo } from '../../i18n/languages';

function Inl(p: { c: readonly GuideInline[] }): JSX.Element {
  return (
    <>
      {p.c.map((x, i) => (typeof x === 'string' ? x : 'b' in x ? <strong key={i}>{x.b}</strong> : <code key={i}>{x.c}</code>))}
    </>
  );
}

function Block(p: { b: GuideBlock; label: string }): JSX.Element {
  const b = p.b;
  switch (b.t) {
    case 'h2':
      return (
        <h2 id={`g-${b.id}`} tabIndex={-1}>
          {b.text}
        </h2>
      );
    case 'h3':
      return <h3>{b.text}</h3>;
    case 'p':
      return (
        <p>
          <Inl c={b.c} />
        </p>
      );
    case 'note':
      return (
        <p class="guide-note">
          <Inl c={b.c} />
        </p>
      );
    case 'ul':
    case 'ol': {
      const items = b.items.map((it, i) => (
        <li key={i}>
          <Inl c={it} />
        </li>
      ));
      return b.t === 'ul' ? <ul>{items}</ul> : <ol>{items}</ol>;
    }
    case 'table':
      return (
        <TableScroll label={p.label}>
          <table class="data guide-table">
            <thead>
              <tr>
                {b.head.map((h, i) => (
                  <th scope="col" key={i}>
                    <Inl c={h} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {b.rows.map((r, i) => (
                <tr key={i}>
                  {r.map((c, j) =>
                    j === 0 ? (
                      <th scope="row" key={j}>
                        <Inl c={c} />
                      </th>
                    ) : (
                      <td key={j}>
                        <Inl c={c} />
                      </td>
                    )
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </TableScroll>
      );
  }
}

/** Abschnitte: jede h2 beginnt einen <section>, damit Überschrift und Inhalt zusammen gelesen und gedruckt werden. */
function sections(blocks: readonly GuideBlock[]): { id: string; title: string; blocks: GuideBlock[] }[] {
  const out: { id: string; title: string; blocks: GuideBlock[] }[] = [];
  for (const b of blocks) {
    if (b.t === 'h2') out.push({ id: b.id, title: b.text, blocks: [b] });
    else out[out.length - 1]!.blocks.push(b);
  }
  return out;
}

/**
 * Downloads (1.0.0): PDF je Sprache und – nur in der Online-Fassung – das Offline-Paket. `download` speichert die Datei;
 * öffnet ein Browser sie stattdessen, dann in einem neuen Tab, damit der Arbeitsstand der Anwendung erhalten bleibt.
 */
function Downloads(): JSX.Element {
  const { tr, lang } = useApp();
  const offline = isOfflineFile();
  return (
    <section class="guide-downloads" aria-labelledby="dl-h" data-testid="guide-downloads">
      <h2 id="dl-h">{tr.t('guide.dl.title')}</h2>
      <div class="dl-grid">
        <div>
          <h3>{tr.t('guide.dl.pdf')}</h3>
          <ul class="dl-list">
            {GUIDE_PDFS.map((d) => (
              <li key={d.lang}>
                <a href={d.path} download={d.file} target="_blank" rel="noopener" type="application/pdf" hreflang={d.lang} data-testid={`dl-pdf-${d.lang}`} aria-current={d.lang === lang ? 'true' : undefined}>
                  <span lang={d.lang}>{languageInfo(d.lang).native}</span> <span class="dl-meta">PDF</span>
                </a>
              </li>
            ))}
          </ul>
          {offline ? <p class="hint">{tr.t('guide.dl.pdfOffline')}</p> : null}
        </div>
        <div>
          <h3>{tr.t('guide.dl.offline')}</h3>
          <p>{tr.t('guide.dl.offlineText')}</p>
          {offline ? (
            <p class="hint" data-testid="dl-offline-note">
              {tr.t('guide.dl.offlineHere')}
            </p>
          ) : (
            <p class="dl-actions">
              <a class="btn" href={OFFLINE_PACKAGE_PATH} download={OFFLINE_PACKAGE_FILE} target="_blank" rel="noopener" type="application/zip" data-testid="dl-offline">
                {tr.t('guide.dl.offlineAction')} <span class="dl-meta">ZIP</span>
              </a>
              <a href={CHECKSUMS_PATH} download="SHA256SUMS.txt" target="_blank" rel="noopener" type="text/plain" data-testid="dl-sums">
                {tr.t('guide.dl.sums')}
              </a>
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

export function Guide(): JSX.Element {
  const { tr, lang } = useApp();
  const doc = GUIDE[lang];
  const secs = sections(doc.blocks);
  return (
    <div class="page guide" lang={lang}>
      <header class="page-head">
        <h1 tabIndex={-1}>{tr.t('nav.guide')}</h1>
        <p class="lead">{doc.meta}</p>
        <div class="guide-actions">
          <button class="btn" onClick={() => window.print()} data-testid="guide-print">
            {tr.t('reports.export.print')}
          </button>
        </div>
      </header>
      <Downloads />
      <div class="guide-grid">
        <nav class="toc guide-toc" aria-label={tr.t('method.toc')}>
          <ul>
            {secs.map((s) => (
              <li key={s.id}>
                <a
                  href={`#g-${s.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    const h = document.getElementById(`g-${s.id}`);
                    h?.scrollIntoView();
                    h?.focus();
                  }}
                >
                  {s.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div class="guide-body" data-testid="guide-body">
          {secs.map((s) => (
            <section key={s.id} aria-labelledby={`g-${s.id}`}>
              {s.blocks.map((b, i) => (
                <Block b={b} key={i} label={s.title} />
              ))}
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
