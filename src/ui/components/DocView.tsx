/**
 * Darstellung eines Berichtsdokuments (src/export/doc.ts) – dieselbe Fassung wie die HTML-Datei (Vorschau = Datei).
 * Kein Datenzugriff: Die Komponente zeigt nur, was ihr als dargestelltes Dokument übergeben wird. Geschützte und
 * vertrauliche Dokumente unterscheiden sich sichtbar (Kopfleiste, Rahmen).
 */
import { h, type JSX } from 'preact';
import type { RenderedDoc } from '../../export/doc';
import type { SvgNode } from '../../export/svg';

/** SVG-Baum als Preact-Elemente (kein HTML-String). */
export function SvgTree(p: { node: SvgNode; labelledBy?: string }): JSX.Element {
  const render = (n: SvgNode, root: boolean): JSX.Element =>
    h(
      n.tag,
      { ...n.attrs, ...(root ? { role: 'img', 'aria-labelledby': p.labelledBy, class: 'doc-svg', focusable: 'false' } : {}) } as Record<string, unknown>,
      ...(n.text !== undefined ? [n.text] : []),
      ...(n.children ?? []).map((c) => render(c, false))
    );
  return render(p.node, true);
}

export function DocView(p: { doc: RenderedDoc; idPrefix: string; headingLevel?: 2 | 3 }): JSX.Element {
  const top = p.headingLevel ?? 2;
  const H = (level: 2 | 3): string => `h${Math.min(6, level + top - 1)}`;
  let fig = 0;
  return (
    <article class={`doc doc-${p.doc.kind}`} lang={p.doc.lang} data-testid={`doc-${p.doc.kind}`} aria-labelledby={`${p.idPrefix}-title`}>
      {h(`h${top}`, { id: `${p.idPrefix}-title`, class: 'doc-title' }, p.doc.title)}
      {p.doc.blocks.map((b, i) => {
        switch (b.t) {
          case 'banner':
            return (
              <div key={i} class={`doc-banner doc-banner-${b.tone}`} role="note">
                <strong>{b.title}</strong>
                <span>{b.text}</span>
              </div>
            );
          case 'h':
            return h(H(b.level), { key: i, class: `doc-h${b.level}` }, b.text);
          case 'p':
            return (
              <p key={i} class={b.tone ? `doc-${b.tone}` : undefined}>
                {b.text}
              </p>
            );
          case 'meta':
            return (
              <dl key={i} class="doc-meta">
                {b.items.map((m, j) => [<dt key={`t${j}`}>{m.label}</dt>, <dd key={`d${j}`}>{m.value}</dd>])}
              </dl>
            );
          case 'list':
            return (
              <ul key={i} class="doc-list">
                {b.items.map((t, j) => (
                  <li key={j}>{t}</li>
                ))}
              </ul>
            );
          case 'table':
            return (
              <div key={i} class="table-wrap" tabIndex={0} role="region" aria-label={b.caption}>
                <table class="data doc-table" data-table={b.id}>
                  <caption>{b.caption}</caption>
                  <thead>
                    <tr>
                      {b.head.map((c, j) => (
                        <th key={j} scope="col" class={b.numeric[j] ? 'num' : undefined}>
                          {c}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {b.rows.map((r, j) => (
                      <tr key={j}>
                        {r.map((c, k) =>
                          k === 0 ? (
                            <th key={k} scope="row">
                              {c}
                            </th>
                          ) : (
                            <td key={k} class={b.numeric[k] ? 'num' : undefined}>
                              {c}
                            </td>
                          )
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          case 'chart': {
            fig++;
            const cap = `${p.idPrefix}-fig${fig}`;
            return (
              <figure key={i} class="doc-figure" data-chart={b.id}>
                <SvgTree node={b.svg} labelledBy={cap} />
                <figcaption id={cap}>
                  <strong>{b.title}</strong> {b.alt}
                </figcaption>
              </figure>
            );
          }
          case 'statements':
            return (
              <section key={i} class="doc-statements" aria-label={b.group}>
                {h(H(3), { class: 'doc-h3' }, b.group)}
                <ul class="ins-list">
                  {b.items.map((s, j) => (
                    <li key={j} class={`ins-item ins-${s.part}`}>
                      <span class="ins-part">{s.partLabel}</span>
                      <span class="ins-text">{s.text}</span>
                    </li>
                  ))}
                </ul>
              </section>
            );
        }
      })}
    </article>
  );
}
