/**
 * Synthetische Demodaten (Entscheidung E-09): deterministischer Generator mit festem Seed.
 * Enthält ausschließlich erfundene Werte. Eigenschaften (durch tests/app/demo.test.ts abgesichert):
 *  - 4 Vergleichsgruppen, je Gruppe und Jahr 12–40 Beobachtungen, Jahre 2022–2026
 *  - Zu- und Abgänge, ein Gruppenwechsel, ein Ausreißer, eine Jahreslücke, ein Strukturbruch
 *  - unbekannte Zulagen in einem Gruppenjahr (TOTAL dort nicht berechenbar, BASE schon)
 * Die Werte sind unabhängig von der Sprache; nur Bezeichnungen und Beschreibungen werden übersetzt.
 */
import { PROJECT_SCHEMA, type GroupMeta, type Observation, type Project } from '../domain/types';
import { validateProject } from '../domain/validate';

export const DEMO_SEED = 20261215;
export const DEMO_YEARS: readonly number[] = [2022, 2023, 2024, 2025, 2026];
export type DemoLang = 'de' | 'en';

/** Mulberry32: kleiner, deterministischer Pseudozufallsgenerator (nur für Demodaten). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Text {
  readonly de: string;
  readonly en: string;
}
interface GroupSpec {
  readonly key: string;
  readonly label: Text;
  readonly description: Text;
  readonly basis: Text;
  readonly n0: number;
  /** Grundgehalt beim Start in Hundert Euro (ganzzahlig). */
  readonly base100: readonly [number, number];
  /** Zulagenquote je Person in Basispunkten. */
  readonly allowanceBp: readonly [number, number];
  /** Jährliche Erhöhung in Basispunkten. */
  readonly raiseBp: readonly [number, number];
  readonly joinMax: number;
  readonly leaveMax: number;
  /** Neueinstellungen: Grundgehalt als Anteil am Gruppenmedian in Basispunkten. */
  readonly hireBp: readonly [number, number];
  readonly gapYears?: readonly number[];
  readonly breakYear?: number;
  readonly breakAdd?: { readonly n: number; readonly base100: readonly [number, number] };
  readonly outlier?: { readonly year: number; readonly factorBp: number };
  readonly unknownAllowance?: { readonly year: number; readonly count: number };
}

const GROUPS: readonly GroupSpec[] = [
  {
    key: 'DEMO-LAB',
    label: { de: 'Laboranalytik', en: 'Laboratory analysis' },
    description: { de: 'Synthetische Demogruppe: Fachkräfte im Labor mit gleichwertiger Tätigkeit.', en: 'Synthetic demo group: laboratory specialists doing equivalent work.' },
    basis: { de: 'Stellenbewertung Stufe 7 (fiktiv)', en: 'Job evaluation grade 7 (fictitious)' },
    n0: 24,
    base100: [460, 640],
    allowanceBp: [0, 600],
    raiseBp: [180, 360],
    joinMax: 2,
    leaveMax: 2,
    hireBp: [9400, 10300]
  },
  {
    key: 'DEMO-LOG',
    label: { de: 'Logistikplanung', en: 'Logistics planning' },
    description: { de: 'Synthetische Demogruppe mit fehlendem Datenjahr 2024 und unbekannten Zulagen 2023.', en: 'Synthetic demo group with a missing data year 2024 and unknown allowances in 2023.' },
    basis: { de: 'Stellenbewertung Stufe 6 (fiktiv)', en: 'Job evaluation grade 6 (fictitious)' },
    n0: 13,
    base100: [420, 560],
    allowanceBp: [200, 900],
    raiseBp: [150, 320],
    joinMax: 1,
    leaveMax: 1,
    hireBp: [9000, 10500],
    gapYears: [2024],
    unknownAllowance: { year: 2023, count: 2 }
  },
  {
    key: 'DEMO-SVC',
    label: { de: 'Kundenservice', en: 'Customer service' },
    description: { de: 'Synthetische Demogruppe; ab 2025 um ein zusammengelegtes Team erweitert (Strukturbruch).', en: 'Synthetic demo group; merged with another team from 2025 (structural break).' },
    basis: { de: 'Stellenbewertung Stufe 4 (fiktiv)', en: 'Job evaluation grade 4 (fictitious)' },
    n0: 14,
    base100: [340, 440],
    allowanceBp: [0, 400],
    raiseBp: [200, 400],
    joinMax: 1,
    leaveMax: 1,
    hireBp: [9200, 10200],
    breakYear: 2025,
    breakAdd: { n: 5, base100: [300, 330] }
  },
  {
    key: 'DEMO-SWE',
    label: { de: 'Softwareentwicklung', en: 'Software engineering' },
    description: { de: 'Synthetische Demogruppe mit einem Ausreißer im Jahr 2025.', en: 'Synthetic demo group with one outlier in 2025.' },
    basis: { de: 'Stellenbewertung Stufe 9 (fiktiv)', en: 'Job evaluation grade 9 (fictitious)' },
    n0: 30,
    base100: [580, 920],
    allowanceBp: [0, 1200],
    raiseBp: [200, 450],
    joinMax: 3,
    leaveMax: 2,
    hireBp: [9000, 11500],
    outlier: { year: 2025, factorBp: 18000 }
  }
];

interface Person {
  id: string;
  base100: number;
  allowanceBp: number;
}

const between = (rnd: () => number, [lo, hi]: readonly [number, number]): number => lo + Math.floor(rnd() * (hi - lo + 1));
const median100 = (xs: readonly number[]): number => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : Math.round((s[m - 1]! + s[m]!) / 2);
};
/** Grundgehalt in Cent aus Hundert Euro; Zulage in Cent auf 10 € gerundet. */
const cents = (base100: number): bigint => BigInt(base100) * 10000n;
const allowanceCents = (base100: number, bp: number): bigint => BigInt(Math.round((base100 * 100 * bp) / 10000 / 10) * 10) * 100n;

/** Gruppenmetadaten der Demodaten in einer Sprache (Bezeichnung, Beschreibung, Zuordnungsgrundlage). */
export function demoGroupTexts(lang: DemoLang): ReadonlyMap<string, { readonly label: string; readonly description: string; readonly assignmentBasis: string }> {
  return new Map(GROUPS.map((g) => [g.key, { label: g.label[lang], description: g.description[lang], assignmentBasis: g.basis[lang] }]));
}

/** Erzeugt das Demoprojekt. Gleicher Seed → identisches Projekt (byteweise gleiche Serialisierung). */
export function demoProject(lang: DemoLang = 'de', seed: number = DEMO_SEED): Project {
  const rnd = mulberry32(seed);
  let nextId = 1;
  const newId = (): string => `D-${String(nextId++).padStart(4, '0')}`;
  const observations: Observation[] = [];
  const groups: GroupMeta[] = [];
  /** Person, die 2026 vom Kundenservice in die Logistikplanung wechselt (Gruppenwechsel, global eindeutige ID). */
  let transfer: Person | null = null;

  for (const g of GROUPS) {
    groups.push({
      key: g.key,
      label: g.label[lang],
      description: g.description[lang],
      assignmentBasis: g.basis[lang],
      ...(g.breakYear !== undefined ? { definitionBreaks: [g.breakYear] } : {})
    });
    let roster: Person[] = Array.from({ length: g.n0 }, () => ({ id: newId(), base100: between(rnd, g.base100), allowanceBp: between(rnd, g.allowanceBp) }));
    let outlierId: string | null = null;
    for (const year of DEMO_YEARS) {
      if (year > DEMO_YEARS[0]!) {
        // Erhöhungen für Verbleibende
        roster = roster.map((p) => ({ ...p, base100: Math.round((p.base100 * (10000 + between(rnd, g.raiseBp))) / 10000) }));
        // Abgänge (der Ausreißer verlässt die Gruppe im Folgejahr)
        const leave = between(rnd, [0, g.leaveMax]);
        for (let i = 0; i < leave && roster.length > 12; i++) roster.splice(Math.floor(rnd() * roster.length), 1);
        if (outlierId !== null) {
          roster = roster.filter((p) => p.id !== outlierId);
          outlierId = null;
        }
        // Zugänge nahe am Median
        const med = median100(roster.map((p) => p.base100));
        const join = between(rnd, [0, g.joinMax]);
        for (let i = 0; i < join && roster.length < 39; i++) {
          roster.push({ id: newId(), base100: Math.round((med * between(rnd, g.hireBp)) / 10000), allowanceBp: between(rnd, g.allowanceBp) });
        }
      }
      if (g.breakYear === year && g.breakAdd) {
        for (let i = 0; i < g.breakAdd.n; i++) roster.push({ id: newId(), base100: between(rnd, g.breakAdd.base100), allowanceBp: between(rnd, g.allowanceBp) });
      }
      if (g.outlier?.year === year) {
        const med = median100(roster.map((p) => p.base100));
        const o: Person = { id: newId(), base100: Math.round((med * g.outlier.factorBp) / 10000), allowanceBp: between(rnd, g.allowanceBp) };
        roster.push(o);
        outlierId = o.id;
      }
      if (g.key === 'DEMO-SVC' && year === 2025) transfer = roster[0]!;
      if (g.key === 'DEMO-SVC' && year === 2026 && transfer) roster = roster.filter((p) => p.id !== transfer!.id);
      if (g.gapYears?.includes(year)) continue; // Jahreslücke: keine Beobachtungen
      const unknown = g.unknownAllowance?.year === year ? g.unknownAllowance.count : 0;
      roster.forEach((p, i) =>
        observations.push({ groupKey: g.key, employeeId: p.id, year, baseCents: cents(p.base100), allowanceCents: i < unknown ? null : allowanceCents(p.base100, p.allowanceBp) })
      );
    }
  }
  // Gruppenwechsel: DEMO-LOG wird vor DEMO-SVC erzeugt, deshalb wird die Person hier für 2026 nachgetragen
  // (12 % höheres Grundgehalt, Zulagenquote unverändert).
  if (transfer) {
    const t: Person = transfer;
    const base100 = Math.round((t.base100 * 112) / 100);
    observations.push({ groupKey: 'DEMO-LOG', employeeId: t.id, year: 2026, baseCents: cents(base100), allowanceCents: allowanceCents(base100, t.allowanceBp) });
  }
  const project: Project = { schemaVersion: PROJECT_SCHEMA, currency: 'EUR', idMode: 'global', groups, observations };
  const violations = validateProject(project);
  if (violations.length > 0) throw new Error('demo: generated project invalid');
  return project;
}
