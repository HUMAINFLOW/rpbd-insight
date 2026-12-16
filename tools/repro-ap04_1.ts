/**
 * Reproduktion der Befunde F-15 bis F-21 der Gegenprüfung AP04 (synthetische Daten). Läuft gegen den Ausgangsstand
 * 31a2b77 (AP04) und gegen den korrigierten Stand. Aufruf: npx tsx tools/repro-ap04_1.ts
 */
import * as projectFile from '../src/app/projectFile';
import * as release from '../src/app/release';
import { fingerprintOf, type SavedScenario } from '../src/app/scenarios';
import { initialWorkspace, setImported, setOpened, startImport, type Workspace } from '../src/app/workspace';
import { DEFAULT_SETTINGS } from '../src/app/settings';
import type { GroupMeta, Observation, Project } from '../src/domain/types';

const out: string[] = [];
const log = (s: string): void => void out.push(s);
const safe = <T>(f: () => T): T | string => {
  try {
    return f();
  } catch (e) {
    return `Ausnahme: ${(e as Error).message}`;
  }
};
const obs = (group: string, year: number, list: readonly (readonly [string, number])[]): Observation[] =>
  list.map(([id, e]) => ({ groupKey: group, employeeId: id, year, baseCents: BigInt(Math.round(e * 100)), allowanceCents: 0n }));
const ten = (prefix: string, top: number): [string, number][] => Array.from({ length: 10 }, (_, i) => [`${prefix}${i + 1}`, i === 9 ? top : 40_000 + i * 1000] as [string, number]);
const proj = (o: Observation[], groups: GroupMeta[]): Project => ({ schemaVersion: 'RPBD-PROJECT-1', currency: 'EUR', idMode: 'global', groups, observations: o });
const ws0 = (p: Project): Workspace => ({ ...setImported(startImport(initialWorkspace), p, 'synthetisch.csv'), settings: { ...DEFAULT_SETTINGS, basis: 'BASE' } });
const rel = (ws: Workspace): Workspace => {
  const r = release.makeRelease(ws);
  if (!r.ok) log(`  Freigabe abgelehnt: ${r.refused}`);
  return r.ws;
};
const save = (ws: Workspace): string =>
  projectFile.serializeWorkbook({ project: ws.project, aggregates: ws.aggregates, settings: ws.settings, scenarios: ws.scenarios, privacy: { ledger: ws.privacy.ledger, config: ws.privacy.config } }, 'repro');
const open = (text: string): string => {
  const r = safe(() => projectFile.parseWorkbook(text));
  if (typeof r === 'string') return r;
  return r.ok ? 'geöffnet' : `abgelehnt (${r.issues.map((i) => `${i.code}${i.params?.field ? ':' + String(i.params.field) : ''}`).join(', ')})`;
};
const releasedOf = (ws: Workspace): string => {
  const cur = ws.privacy.current;
  if (!cur) return '(keine Freigabe)';
  return cur.result.groups
    .map((g) => `${g.code}: Niveaus ${g.levels.filter((l) => l.value.s === 'released').map((l) => l.year).join(',') || '–'}; Δ ${g.deltas.filter((d) => d.value.s === 'released').map((d) => `${d.from}–${d.to}`).join(',') || '–'}`)
    .join(' | ');
};
const confirmLabels = (ws: Workspace): Workspace => {
  const f = (release as unknown as { confirmLabels?: (w: Workspace) => Workspace }).confirmLabels;
  return f ? f(release.setReleaseConfig(ws, { labelMode: 'labels' })) : release.setReleaseConfig(ws, { labelMode: 'labels', labelsConfirmed: true as never });
};

log(`Ausgangsstand: Projektdatei Version ${projectFile.PROJECT_FILE_VERSION}`);

// ---------------------------------------------------------------- F-15
{
  const ws = rel(ws0(proj([...obs('A', 2024, ten('P', 60_000)), ...obs('A', 2025, ten('P', 60_000))], [{ key: 'A', label: 'A' }])));
  const file = JSON.parse(save(ws)) as Record<string, unknown> & { privacy: { ledger: Record<string, unknown> } };
  const variant = (name: string, f: (x: typeof file) => void): void => {
    const c = JSON.parse(JSON.stringify(file)) as typeof file;
    f(c);
    log(`F-15 ${name}: ${open(JSON.stringify(c))}`);
  };
  log(`F-15 unverändert: ${open(JSON.stringify(file))}`);
  variant('privacy fehlt', (c) => void delete (c as Record<string, unknown>).privacy);
  variant('views leer', (c) => void (c.privacy.ledger.views = {}));
  variant('nodes leer', (c) => void (c.privacy.ledger.nodes = []));
  variant('values leer', (c) => void (c.privacy.ledger.values = []));
}

// ---------------------------------------------------------------- F-16
{
  const nine = (y: number, top: number): Observation[] => obs('A', y, [...Array.from({ length: 9 }, (_, i) => [`P${i + 1}`, 40_000] as [string, number]), ['P10', top]]);
  let ws = rel(ws0(proj([...nine(2024, 60_000), ...nine(2025, 60_000)], [{ key: 'A', label: 'A' }])));
  log(`F-16 Freigabe 1: ${releasedOf(ws)}`);
  const p2 = proj([...nine(2024, 60_000), ...nine(2025, 70_000), ...nine(2026, 70_000), ...nine(2027, 72_000)], [{ key: 'A', label: 'A', definitionBreaks: [2025] }]);
  ws = setImported(ws, p2, 'synthetisch-2.csv');
  ws = release.setReleaseConfig(ws, { from: 2024, to: 2027 });
  ws = rel(ws);
  const w = ws.privacy.current?.report.warnings.map((x) => x.kind).join(',') ?? '';
  log(`F-16 Freigabe 2 (Warnungen ${w || '–'}): ${releasedOf(ws)}`);
}

// ---------------------------------------------------------------- F-16a (Restbefund: verkürzter Freigabezeitraum)
{
  const nine = (y: number, top: number): Observation[] => obs('A', y, [...Array.from({ length: 9 }, (_, i) => [`P${i + 1}`, 40_000] as [string, number]), ['P10', top]]);
  const p2 = proj([...nine(2024, 60_000), ...nine(2025, 70_000), ...nine(2026, 70_000), ...nine(2027, 72_000)], [{ key: 'A', label: 'A', definitionBreaks: [2025] }]);
  const first = rel(ws0(proj([...nine(2024, 60_000), ...nine(2025, 60_000)], [{ key: 'A', label: 'A' }])));
  let ws = rel(release.setReleaseConfig(setImported(first, p2, 'synthetisch-2.csv'), { from: 2024, to: 2027 }));
  ws = rel(release.setReleaseConfig(ws, { from: 2026, to: 2027 }));
  const w = ws.privacy.current?.report.warnings.map((x) => x.kind).join(',') ?? '';
  log(`F-16a Zeitraum danach auf 2026–2027 verkürzt (Warnungen ${w || '–'}): ${releasedOf(ws)}`);
  let direct = rel(release.setReleaseConfig(setImported(first, p2, 'synthetisch-2.csv'), { from: 2026, to: 2027 }));
  const w2 = direct.privacy.current?.report.warnings.map((x) => x.kind).join(',') ?? '';
  log(`F-16a erstmalig nur 2026–2027 (Warnungen ${w2 || '–'}): ${releasedOf(direct)}`);
  const reopened = projectFile.parseWorkbook(save(ws));
  if (reopened.ok) {
    direct = rel(release.setReleaseConfig(setOpened(initialWorkspace, reopened.workbook, 'x.json'), { from: 2026, to: 2027 }));
    log(`F-16a nach Speichern und Öffnen, 2026–2027: ${releasedOf(direct)}`);
  }
}

// ---------------------------------------------------------------- F-17
{
  const p = proj([...obs('A', 2025, ten('P', 60_000)), ...obs('A', 2026, ten('P', 61_000))], [{ key: 'A', label: 'A' }]);
  let ws = ws0(p);
  const spec = { baselineYear: 2026, groups: [{ groupKey: 'A', rule: { kind: 'percent' as const, basisPoints: 300 } }], hires: [] };
  const s: SavedScenario = { id: 'S1', name: 'Szenario', spec, baselineFingerprint: fingerprintOf(p, spec) };
  ws = rel({ ...ws, scenarios: [s] });
  ws = release.setReleaseConfig(ws, {});
  ws = { ...ws, scenarios: [] };
  log(`F-17 Szenario gelöscht, gespeichert, geöffnet: ${open(save(ws))}`);
  let ws2 = rel(ws0(p));
  ws2 = release.setReleaseConfig(ws2, {});
  ws2 = setImported(ws2, proj([...obs('B', 2025, ten('Q', 60_000)), ...obs('B', 2026, ten('Q', 61_000))], [{ key: 'B', label: 'B' }]), 'andere-gruppen.csv');
  log(`F-17 Daten mit anderen Gruppen ersetzt, gespeichert, geöffnet: ${open(save(ws2))}`);
}

// ---------------------------------------------------------------- F-18
for (const key of ['constructor', 'toString', '__proto__']) {
  const p = proj([...obs(key, 2025, ten('P', 60_000)), ...obs(key, 2026, ten('P', 61_000))], [{ key, label: key }]);
  const r = safe(() => {
    const ws = rel(ws0(p));
    return `Freigabe ${ws.privacy.current ? releasedOf(ws) : '(keine)'}; gespeichert und geöffnet: ${open(save(ws))}`;
  });
  log(`F-18 Gruppe „${key}“: ${r}`);
}

// ---------------------------------------------------------------- F-19
{
  const list: [string, number][] = [...Array.from({ length: 9 }, (_, i) => [`P${i + 1}`, 0.01] as [string, number]), ['P10', 1_000_000]];
  const ws = rel(ws0(proj([...obs('A', 2025, list), ...obs('A', 2026, list)], [{ key: 'A', label: 'A' }])));
  const lv = ws.privacy.current?.result.groups[0]?.levels.map((l) => (l.value.s === 'released' ? `${l.year}: ${l.value.v} %` : `${l.year}: nicht freigegeben`)).join('; ');
  log(`F-19 0,01 €/1.000.000 €: ${lv}; gespeichert und geöffnet: ${open(save(ws))}`);
  const big: [string, number][] = [...Array.from({ length: 9 }, (_, i) => [`P${i + 1}`, 0.01] as [string, number]), ['P10', 999_999_999_999.99]];
  const ws2 = rel(ws0(proj([...obs('A', 2026, big)], [{ key: 'A', label: 'A' }])));
  const l2 = ws2.privacy.current?.result.groups[0]?.levels[0]?.value;
  log(`F-19 0,01 €/999.999.999.999,99 € (exakt 9.999.999.999.999.800 %): ${l2?.s === 'released' ? `${l2.v} % (sicher darstellbar: ${Number.isSafeInteger(l2.v)})` : 'nicht freigegeben'}`);
}

// ---------------------------------------------------------------- F-20
{
  const p = proj([...obs('A', 2025, ten('P', 60_000)), ...obs('A', 2026, ten('P', 61_000))], [{ key: 'A', label: 'Team Nord' }]);
  let ws = confirmLabels(ws0(p));
  ws = rel(ws);
  log(`F-20 bestätigt „Team Nord“: ${ws.privacy.current?.result.groups[0]?.label ?? '(keine Freigabe)'}`);
  ws = setImported(ws, { ...p, groups: [{ key: 'A', label: 'Team Nord – Frau M.' }] }, 'umbenannt.csv');
  ws = rel(ws);
  const st = release.releaseStatus(ws).status;
  log(`F-20 nach Umbenennung ohne neue Bestätigung: Freigabe ${st === 'current' ? `aktuell, Bezeichnung „${ws.privacy.current?.result.groups[0]?.label}“` : `${st} (geschützte Ausgaben gesperrt)`}`);
}

// ---------------------------------------------------------------- F-21 (nur Befund; Lösung als Konzept in Nachtrag N8)
{
  const pA = proj([...obs('A', 2025, ten('P', 60_000)), ...obs('B', 2025, ten('Q', 50_000))], [{ key: 'A', label: 'A' }, { key: 'B', label: 'B' }]);
  let ws = rel(ws0(pA));
  log(`F-21 Freigabe 1: ${releasedOf(ws)}`);
  // 2026: die zehn Personen aus A gehören jetzt zu B; A hat 2026 keine Daten
  const pB = proj([...pA.observations, ...obs('B', 2026, [...ten('P', 60_000), ...ten('Q', 50_000)])], [{ key: 'A', label: 'A' }, { key: 'B', label: 'B' }]);
  ws = setImported(ws, pB, 'umgruppiert.csv');
  ws = rel(release.setReleaseConfig(ws, { from: 2025, to: 2026 }));
  const w = ws.privacy.current?.report.warnings.map((x) => x.kind).join(',') ?? '';
  log(`F-21 zehn Personen 2026 von A nach B, Freigabe 2 (Warnungen ${w || '–'}): ${releasedOf(ws)}`);
  // Variante: B 2026 besteht aus den zehn Personen aus A plus nur zwei weiteren (Differenz 2 < k)
  const pC = proj([...pA.observations, ...obs('B', 2026, [...ten('P', 60_000), ['Q1', 50_000], ['Q2', 51_000]])], [{ key: 'A', label: 'A' }, { key: 'B', label: 'B' }]);
  const wsC = rel(release.setReleaseConfig(setImported(rel(ws0(pA)), pC, 'umgruppiert-2.csv'), { from: 2025, to: 2026 }));
  log(`F-21 Variante: B 2026 = A 2025 + 2 Personen: ${releasedOf(wsC)}`);
  // Variante: Gruppe A entfernt, dieselben Personen 2025 unter neuer Kennung N
  const pN = proj([...obs('N', 2025, ten('P', 60_000)), ...obs('B', 2025, ten('Q', 50_000))], [{ key: 'N', label: 'N' }, { key: 'B', label: 'B' }]);
  const wsN = rel(release.setReleaseConfig(setImported(rel(ws0(pA)), pN, 'umbenannt.csv'), { groups: ['N', 'B'] }));
  const wN = wsN.privacy.current?.report.warnings.map((x) => x.kind).join(',') ?? '';
  log(`F-21 Variante: A 2025 entfernt, dieselben Personen als N 2025 (Warnungen ${wN || '–'}): ${releasedOf(wsN)}`);
}

console.log(out.join('\n'));
