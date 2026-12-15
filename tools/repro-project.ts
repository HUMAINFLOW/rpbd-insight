/** Erzeugt die Projektdatei für die F-11-Reproduktion (Demodaten, ohne Szenarien): out/repro_project.json */
import { mkdirSync, writeFileSync } from 'node:fs';
import { demoProject } from '../src/app/demo';
import { serializeWorkbook } from '../src/app/projectFile';
import { DEFAULT_SETTINGS } from '../src/app/settings';
mkdirSync('out', { recursive: true });
writeFileSync(process.argv[2] ?? 'out/repro_project.json', serializeWorkbook({ project: demoProject('de'), aggregates: [], settings: DEFAULT_SETTINGS }, 'repro'));
