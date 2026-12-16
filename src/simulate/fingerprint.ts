/**
 * Prüfsumme der Baseline eines Szenarios (Abnahme AP02.1 §3.4: „Bei Änderungen der Ist-Daten darf sich ein bestehendes
 * Szenario nicht unbemerkt auf eine andere Baseline beziehen“). Sie umfasst genau die Ist-Daten, auf denen das Szenario
 * rechnet: Baseline-Jahr, ID-Modus und je gewählter Gruppe alle Beobachtungen dieses Jahres (ID, Grundgehalt, Zulagen,
 * „unbekannt“ eigens kodiert). Änderungen an anderen Jahren, Gruppenbezeichnungen oder Einstellungen berühren sie nicht.
 *
 * Kanonische Form (Version RPBD-SIM-BASELINE-1): Text, zeilenweise, Zeichenketten JSON-kodiert, Beobachtungen nach ID
 * sortiert (Codeeinheiten-Reihenfolge), Gruppen nach Schlüssel sortiert; SHA-256 über die UTF-8-Bytes.
 * Gruppen-Jahres-Prüfsummen werden je Projektobjekt zwischengespeichert (Projekte sind unveränderlich).
 */
import type { Project } from '../domain/types';
import { sha256 } from '../math/sha256';

export const BASELINE_FINGERPRINT_VERSION = 'RPBD-SIM-BASELINE-1';

const cmpStr = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
const cache = new WeakMap<Project, Map<string, string>>();

function groupYearDigests(project: Project, year: number): Map<string, string> {
  let byProject = cache.get(project);
  if (!byProject) {
    byProject = new Map();
    cache.set(project, byProject);
  }
  const marker = `\u0000year:${year}`;
  if (!byProject.has(marker)) {
    const rows = new Map<string, string[]>();
    for (const o of project.observations) {
      if (o.year !== year) continue;
      const line = `${JSON.stringify(o.employeeId)}\t${o.baseCents}\t${o.allowanceCents === null ? 'unknown' : String(o.allowanceCents)}`;
      const list = rows.get(o.groupKey);
      if (list) list.push(line);
      else rows.set(o.groupKey, [line]);
    }
    for (const [g, list] of rows) byProject.set(`${year}\u0000${g}`, sha256(list.sort(cmpStr).join('\n')));
    byProject.set(marker, '');
  }
  return byProject;
}

export function baselineFingerprint(project: Project, baselineYear: number, groupKeys: readonly string[]): string {
  const digests = groupYearDigests(project, baselineYear);
  const empty = sha256('');
  const keys = [...new Set(groupKeys)].sort(cmpStr);
  const lines = [BASELINE_FINGERPRINT_VERSION, String(baselineYear), project.idMode, ...keys.map((g) => `${JSON.stringify(g)}\t${digests.get(`${baselineYear}\u0000${g}`) ?? empty}`)];
  return sha256(lines.join('\n'));
}
