/**
 * SBOM (CycloneDX 1.5, JSON) und Lizenzübersicht aus package-lock.json (AP05 §9). Deterministisch, ohne Netzwerk.
 * Ausgelieferte Bestandteile (scope "required"): Laufzeitabhängigkeiten und die gebündelten Schriftdateien; alle
 * übrigen Pakete sind Entwicklungs- und Testwerkzeuge (scope "excluded", nicht Teil der Anwendung).
 * Aufruf: npx tsx tools/sbom.ts  (Prüfung: --check)
 */
import { readFileSync, writeFileSync } from 'node:fs';

interface LockPkg { version: string; resolved?: string; integrity?: string; dev?: boolean; optional?: boolean; license?: string }
const lock = JSON.parse(readFileSync('package-lock.json', 'utf8')) as { packages: Record<string, LockPkg> };
const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { name: string; version: string };
const SHIPPED = new Set(['preact', 'fflate', 'source-serif', 'source-sans']);

const entries = Object.entries(lock.packages)
  .filter(([k]) => k.startsWith('node_modules/'))
  .map(([k, v]) => ({ name: k.slice(k.lastIndexOf('node_modules/') + 13), path: k, ...v }))
  .sort((a, b) => (a.name === b.name ? a.path.localeCompare(b.path) : a.name.localeCompare(b.name)));

const purl = (name: string, version: string): string => `pkg:npm/${name.startsWith('@') ? `%40${name.slice(1)}` : name}@${version}`;
const sha512 = (integrity?: string): { alg: string; content: string }[] =>
  integrity?.startsWith('sha512-') ? [{ alg: 'SHA-512', content: Buffer.from(integrity.slice(7), 'base64').toString('hex') }] : [];

const components = entries.map((e) => ({
  type: e.name === 'source-serif' || e.name === 'source-sans' ? 'file' : 'library',
  'bom-ref': `${purl(e.name, e.version)}#${e.path}`,
  name: e.name,
  version: e.version,
  scope: SHIPPED.has(e.name) ? 'required' : 'excluded',
  hashes: sha512(e.integrity),
  licenses: e.license ? [{ license: { id: e.license } }] : [],
  purl: purl(e.name, e.version),
  externalReferences: e.resolved ? [{ type: 'distribution', url: e.resolved }] : [],
  properties: [
    { name: 'rpbd:lockfilePath', value: e.path },
    { name: 'rpbd:role', value: SHIPPED.has(e.name) ? 'shipped in application' : e.dev ? 'development/test tool' : 'runtime (not bundled)' }
  ]
}));

const bom = {
  bomFormat: 'CycloneDX',
  specVersion: '1.5',
  version: 1,
  metadata: {
    component: { type: 'application', name: 'RPBD INSIGHT', version: pkg.version, licenses: [{ license: { name: 'Proprietary – source code not published under an open-source licence, all rights reserved; application free to use (E-14)' } }] },
    supplier: { name: 'HUMAINFLOW Research Lab' },
    properties: [{ name: 'rpbd:source', value: 'package-lock.json (lockfileVersion 3)' }]
  },
  components
};

const shipped = components.filter((c) => c.scope === 'required');
const byLicense = new Map<string, string[]>();
for (const c of components) {
  const l = c.licenses[0]?.license.id ?? 'unknown';
  byLicense.set(l, [...(byLicense.get(l) ?? []), `${c.name}@${c.version}`]);
}
const md = [
  '# RPBD INSIGHT – SBOM und Lizenzübersicht',
  '',
  `Erzeugt mit \`npx tsx tools/sbom.ts\` aus \`package-lock.json\` (${components.length} Pakete). Maschinenlesbar: \`docs/sbom/RPBD_INSIGHT_SBOM.cdx.json\` (CycloneDX 1.5). Nicht von Hand ändern.`,
  '',
  '## In der Anwendung ausgeliefert',
  '',
  '| Komponente | Version | Lizenz | Verwendung |',
  '|---|---|---|---|',
  ...shipped.map((c) => `| ${c.name} | ${c.version} | ${c.licenses[0]?.license.id ?? '?'} | ${c.name === 'preact' ? 'Oberfläche' : c.name === 'fflate' ? 'ZIP für XLSX lesen und schreiben' : 'eine unveränderte Original-Schriftdatei (Variable Font, WOFF2) des Adobe-Pakets'} |`),
  '',
  'Lizenztexte: `licenses/` und Seite „Third-party licenses“ in der Anwendung. Eigener Code: nicht unter einer Open-Source-Lizenz veröffentlicht, alle Rechte vorbehalten; Nutzung der Anwendung kostenlos (E-14).',
  '',
  '## Entwicklungs- und Testwerkzeuge (nicht ausgeliefert), nach Lizenz',
  '',
  '| Lizenz | Anzahl | Pakete |',
  '|---|---|---|',
  ...[...byLicense.entries()].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0])).map(([l, ps]) => `| ${l} | ${ps.length} | ${ps.filter((p) => !SHIPPED.has(p.slice(0, p.lastIndexOf('@')))).join(', ')} |`),
  ''
].join('\n');

const out: [string, string][] = [
  ['docs/sbom/RPBD_INSIGHT_SBOM.cdx.json', JSON.stringify(bom, null, 2) + '\n'],
  ['docs/sbom/SBOM_LIZENZEN.md', md]
];
if (process.argv.includes('--check')) {
  const stale = out.filter(([p, c]) => {
    try {
      return readFileSync(p, 'utf8') !== c;
    } catch {
      return true;
    }
  });
  if (stale.length) (console.error(`veraltet: ${stale.map((s) => s[0]).join(', ')}`), process.exit(1));
  console.log('SBOM aktuell');
} else {
  for (const [p, c] of out) writeFileSync(p, c);
  console.log(`geschrieben: ${out.map((o) => o[0]).join(', ')} (${components.length} Pakete, ${shipped.length} ausgeliefert)`);
}
