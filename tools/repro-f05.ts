/** Reproduktion F-05 (Nachtrag N3): <si/> vor Gruppe A, MA1, MA2. Läuft gegen alten und neuen Stand. */
import { importFile } from '../src/import/pipeline';
import { buildXlsx, sheetXml } from '../tests/helpers/build';

const ss = '<?xml version="1.0" encoding="UTF-8"?><sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><si><t>Gruppe</t></si><si><t>Mitarbeiter-ID</t></si><si><t>Jahr</t></si><si><t>Grundgehalt p.a.</t></si><si><t>Zulagen p.a.</t></si><si/><si><t>X</t></si><si><t>A</t></si><si><t>MA1</t></si><si><t>MA2</t></si></sst>';
const s = (i: number) => ({ t: 's', v: String(i) });
const xml = sheetXml([[s(0), s(1), s(2), s(3), s(4)], [s(7), s(8), 2026, 50000, 0], [s(7), s(9), 2026, 70000, 0]]);
const p = importFile(buildXlsx({ sheets: [{ name: 'Daten', xml }], sharedStrings: ss }), { fileName: 'f05.xlsx', locale: 'de', idMode: 'perGroup' });
console.log(`F-05 erwartet: A/MA1, A/MA2 | ok = ${p.ok} | Fehler = ${p.counts.error} | übernommen: ${p.observations.map((o) => `${o.groupKey}/${o.employeeId}`).join(', ') || '–'}`);
