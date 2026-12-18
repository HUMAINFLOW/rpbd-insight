/**
 * Reproduktion F-21a (Gegenprüfung AP04.1): Die gruppenübergreifende Prüfung muss die historisch gebundene Kohortensicht
 * nicht ausgewählter Gruppen verwenden. Läuft gegen den Ausgangsstand 7b612e0 und gegen den korrigierten Stand.
 * Aufruf: npx tsx tools/repro-f21a.ts
 */
import * as projectFile from '../src/app/projectFile';
import * as release from '../src/app/release';
import { DEFAULT_SETTINGS } from '../src/app/settings';
import { initialWorkspace, setImported, setOpened, startImport, type Workspace } from '../src/app/workspace';
import type { Observation, Project } from '../src/domain/types';

const out: string[] = [];
const log = (s: string): void => void out.push(s);
const nine = (g: string, y: number, top: number): Observation[] =>
  [...Array.from({ length: 9 }, (_, i) => [`P${i + 1}`, 40_000] as const), ['P10', top] as const].map(([id, e]) => ({ groupKey: g, employeeId: id, year: y, baseCents: BigInt(e * 100), allowanceCents: 0n }));
const proj = (o: Observation[]): Project => ({ schemaVersion: 'RPBD-PROJECT-1', currency: 'EUR', idMode: 'global', groups: [{ key: 'A', label: 'A' }, { key: 'B', label: 'B' }], observations: o });
const rel = (ws: Workspace, patch: Parameters<typeof release.setReleaseConfig>[1]): Workspace => {
  const r = release.makeRelease(release.setReleaseConfig(ws, patch));
  if (!r.ok) log(`  abgelehnt: ${r.refused}`);
  return r.ws;
};
const shown = (ws: Workspace, code: string): string => {
  const g = ws.privacy.current?.result.groups.find((x) => x.code === code);
  return g ? g.levels.map((l) => `${l.year}: ${l.value.s === 'released' ? `${l.value.v} %` : 'nicht freigegeben'}`).join(', ') : '(nicht in der Freigabe)';
};
const p = proj([...nine('A', 2024, 60_000), ...nine('A', 2025, 60_000), ...nine('B', 2026, 70_000)]);
let ws: Workspace = { ...setImported(startImport(initialWorkspace), p, 'synthetisch.csv'), settings: { ...DEFAULT_SETTINGS, basis: 'BASE' } };
ws = rel(ws, { from: 2024, to: 2025, groups: ['A'], views: { A: 'fixed' } });
log(`1 A feste Kohorte 2024–2025: G01 ${shown(ws, 'G01')}`);
ws = rel(ws, { from: 2025, to: 2026, groups: ['B'], views: { A: 'fixed' } });
log(`2 nur B 2026, A weiter „fest“ konfiguriert: G02 ${shown(ws, 'G02')}`);
const viaDynamic = rel(ws, { from: 2025, to: 2026, groups: ['B'], views: { A: 'dynamic' } });
log(`3 nur B 2026, A auf „dynamisch“ umgestellt: G02 ${shown(viaDynamic, 'G02')}; vermerkt: ${viaDynamic.privacy.ledger.exposed.join(',') || '–'}`);
const file = projectFile.parseWorkbook(projectFile.serializeWorkbook({ project: ws.project, aggregates: [], settings: ws.settings, scenarios: [], privacy: { ledger: ws.privacy.ledger, config: ws.privacy.config } }, 'repro'));
if (file.ok) {
  const reopened = rel(setOpened(initialWorkspace, file.workbook, 'x.json'), { from: 2025, to: 2026, groups: ['B'], views: { A: 'dynamic' } });
  log(`4 nach Speichern und Öffnen, A dynamisch: G02 ${shown(reopened, 'G02')}`);
}
// Gegenrichtung: A dynamisch gebunden, danach als „fest“ konfiguriert
let ws2: Workspace = { ...setImported(startImport(initialWorkspace), p, 'synthetisch.csv'), settings: { ...DEFAULT_SETTINGS, basis: 'BASE' } };
ws2 = rel(ws2, { from: 2024, to: 2025, groups: ['A'], views: {} });
log(`5 A dynamisch 2024–2025: G01 ${shown(ws2, 'G01')}`);
const viaFixed = rel(ws2, { from: 2025, to: 2026, groups: ['B'], views: { A: 'fixed' } });
log(`6 nur B 2026, A auf „fest“ umgestellt: G02 ${shown(viaFixed, 'G02')}`);
console.log(out.join('\n'));
