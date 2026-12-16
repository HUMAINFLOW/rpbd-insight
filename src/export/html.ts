/**
 * Druckoptimierte, eigenständige HTML-Datei aus einem dargestellten Dokument (AP04 Berichte).
 * Garantien (geprüft in tests/protected/hidden.test.ts): keine Skripte, keine externen Ressourcen (CSP ohne Netzwerk),
 * keine Kommentare, keine data-Attribute, keine verborgenen Elemente, kein eingebettetes JSON, keine Metadaten außer
 * Zeichensatz, Ansicht und Titel. Jeder Text ist maskiert; sichtbarer Inhalt = gesamter Inhalt.
 */
import type { RenderedDoc } from './doc';
import { escapeXml, svgToString } from './svg';

const esc = escapeXml;

const STYLE = `
:root{color-scheme:light}
*{box-sizing:border-box}
body{margin:0;background:#fff;color:#15242c;font:16px/1.5 'Source Sans 3','Segoe UI',system-ui,-apple-system,sans-serif}
main{max-width:980px;margin:0 auto;padding:32px 28px 48px}
h1{font:600 30px/1.2 'Source Serif 4',Georgia,serif;margin:0 0 12px}
h2{font:600 21px/1.3 'Source Serif 4',Georgia,serif;margin:28px 0 8px;padding-top:12px;border-top:1px solid #d4dde1}
h3{font-size:17px;margin:18px 0 6px}
p{margin:0 0 10px;max-width:72ch}
.lead{font-size:18px;color:#4b5d67}
.note{color:#4b5d67;font-size:15px}
.hint{color:#4b5d67;font-size:15px;font-style:italic}
.banner{border-left:4px solid #00627a;background:#e3f0f3;padding:12px 16px;margin:0 0 18px}
.banner.confidential{border-left-color:#9a1f24;background:#fbeaea}
.banner strong{display:block;letter-spacing:.02em}
dl{display:grid;grid-template-columns:max-content 1fr;gap:4px 18px;margin:0 0 12px;font-size:15px}
dt{color:#4b5d67}dd{margin:0}
table{border-collapse:collapse;width:100%;margin:6px 0 14px;font-size:15px}
caption{text-align:left;font-weight:600;padding:0 0 6px}
th,td{padding:5px 8px;border-bottom:1px solid #e6ecef;text-align:left;vertical-align:top}
th{border-bottom:1px solid #9eafb7;font-weight:600}
td.num,th.num{text-align:right;font-variant-numeric:tabular-nums}
figure{margin:10px 0 18px}
figcaption{font-size:14px;color:#4b5d67;margin-top:4px}
svg{max-width:100%;height:auto}
ul{margin:0 0 12px;padding-left:22px}
.stmts{margin:0 0 14px;padding:0;list-style:none}
.stmts li{display:grid;grid-template-columns:190px 1fr;gap:12px;padding:6px 0;border-bottom:1px solid #e6ecef}
.stmts .part{color:#4b5d67;font-size:14px}
@media print{main{max-width:none;padding:0}h2{break-after:avoid}table,figure,.stmts li{break-inside:avoid}}
@media (max-width:600px){.stmts li{grid-template-columns:1fr;gap:2px}dl{grid-template-columns:1fr}}
`
  .trim()
  .replace(/\n/g, '');

export function docToHtml(doc: RenderedDoc): string {
  const out: string[] = [];
  out.push('<!DOCTYPE html>');
  out.push(`<html lang="${esc(doc.lang)}">`);
  out.push('<head>');
  out.push('<meta charset="utf-8">');
  out.push(`<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">`);
  out.push('<meta name="viewport" content="width=device-width, initial-scale=1">');
  out.push('<meta name="referrer" content="no-referrer">');
  out.push(`<title>${esc(doc.title)}</title>`);
  out.push(`<style>${STYLE}</style>`);
  out.push('</head>');
  out.push(`<body class="${doc.kind}">`);
  out.push('<main>');
  out.push(`<h1>${esc(doc.title)}</h1>`);
  let fig = 0;
  for (const b of doc.blocks) {
    switch (b.t) {
      case 'banner':
        out.push(`<div class="banner ${b.tone}" role="note"><strong>${esc(b.title)}</strong>${esc(b.text)}</div>`);
        break;
      case 'h':
        out.push(`<h${b.level}>${esc(b.text)}</h${b.level}>`);
        break;
      case 'p':
        out.push(b.tone ? `<p class="${b.tone}">${esc(b.text)}</p>` : `<p>${esc(b.text)}</p>`);
        break;
      case 'meta':
        out.push(`<dl>${b.items.map((i) => `<dt>${esc(i.label)}</dt><dd>${esc(i.value)}</dd>`).join('')}</dl>`);
        break;
      case 'list':
        out.push(`<ul>${b.items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>`);
        break;
      case 'table': {
        const cls = (c: number): string => (b.numeric[c] ? ' class="num"' : '');
        out.push(
          `<table><caption>${esc(b.caption)}</caption><thead><tr>${b.head.map((h, c) => `<th scope="col"${cls(c)}>${esc(h)}</th>`).join('')}</tr></thead><tbody>${b.rows
            .map((r) => `<tr>${r.map((v, c) => (c === 0 ? `<th scope="row">${esc(v)}</th>` : `<td${cls(c)}>${esc(v)}</td>`)).join('')}</tr>`)
            .join('')}</tbody></table>`
        );
        break;
      }
      case 'chart': {
        fig++;
        const id = `fig${fig}`;
        // eingebettetes SVG ohne Namensraum-URL (HTML5); eigenständige SVG-Dateien (PNG-Export) erhalten ihn
        const svg = svgToString({ ...b.svg, attrs: { ...b.svg.attrs, role: 'img', 'aria-labelledby': id } }, false);
        out.push(`<figure>${svg}<figcaption id="${id}"><strong>${esc(b.title)}</strong> ${esc(b.alt)}</figcaption></figure>`);
        break;
      }
      case 'statements':
        out.push(`<h3>${esc(b.group)}</h3>`);
        out.push(`<ul class="stmts">${b.items.map((i) => `<li><span class="part">${esc(i.partLabel)}</span><span>${esc(i.text)}</span></li>`).join('')}</ul>`);
        break;
    }
  }
  out.push('</main>');
  out.push('</body>');
  out.push('</html>');
  return out.join('\n') + '\n';
}
