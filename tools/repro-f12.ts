/** Reproduktion F-12 (AP03.1): Datei mit S9999 → weiteres Szenario → speichern → öffnen; H9999 → nächste Kennung. */
import { loadDemo, initialWorkspace, setOpened } from '../src/app/workspace';
import { newScenarioDraft, nextHireId, saveScenarioDraft, updateScenarioDraft } from '../src/app/scenarios';
import { parseWorkbook, serializeWorkbook } from '../src/app/projectFile';
import { DEFAULT_SETTINGS } from '../src/app/settings';

const spec = { baselineYear: 2026, groups: [{ groupKey: 'DEMO-SVC', rule: { kind: 'percent' as const, basisPoints: 300 } }], hires: [] };
const ws0 = loadDemo(initialWorkspace, 'de');
const fp = updateScenarioDraft(newScenarioDraft(ws0, 'x'), { spec }).scenarioDraft!.baselineFingerprint;
const file = serializeWorkbook({ project: ws0.project, aggregates: [], settings: DEFAULT_SETTINGS, scenarios: [{ id: 'S9999', name: 'Alt', spec, baselineFingerprint: fp }] }, 'repro');
const opened = parseWorkbook(file);
if (!opened.ok) throw new Error('Datei mit S9999 lässt sich nicht öffnen');
const r = saveScenarioDraft(updateScenarioDraft(newScenarioDraft(setOpened(initialWorkspace, opened.workbook, 'x.json'), 'Neu'), { spec }));
if (!r.ok) throw new Error('Speichern fehlgeschlagen');
const again = parseWorkbook(serializeWorkbook({ project: r.ws.project, aggregates: [], settings: r.ws.settings, scenarios: r.ws.scenarios }, 'repro'));
console.log(`F-12 Datei mit S9999 → neues Szenario ${r.id} → gespeichert und geöffnet: ${again.ok ? 'ok' : `abgelehnt (${again.issues.map((i) => `${i.code}:${String(i.params?.field ?? '')}`).join(',')})`}`);
console.log(`F-12 Neueinstellung nach H9999 → ${nextHireId([{ id: 'H9999' } as never])}`);
