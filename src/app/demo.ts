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
import type { LangCode } from '../i18n/languages';

export const DEMO_SEED = 20261215;
export const DEMO_YEARS: readonly number[] = [2022, 2023, 2024, 2025, 2026];
export type DemoLang = LangCode;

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

type Text = Readonly<Record<LangCode, string>>;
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
    label: { de: 'Laboranalytik', en: 'Laboratory analysis', hr: 'Laboratorijska analitika', es: 'Análisis de laboratorio', nl: 'Laboratoriumanalyse', fr: 'Analyse de laboratoire', it: 'Analisi di laboratorio' },
    description: {
      de: 'Synthetische Demogruppe: Fachkräfte im Labor mit gleichwertiger Tätigkeit.',
      en: 'Synthetic demo group: laboratory specialists doing equivalent work.',
      hr: 'Sintetička demo skupina: laboratorijski stručnjaci s jednakovrijednim poslom.',
      es: 'Grupo de demostración sintético: especialistas de laboratorio con un trabajo de igual valor.',
      nl: 'Synthetische demogroep: laboratoriumspecialisten met gelijkwaardig werk.',
      fr: 'Groupe de démonstration synthétique : spécialistes de laboratoire effectuant un travail de valeur égale.',
      it: 'Gruppo dimostrativo sintetico: specialisti di laboratorio con mansioni di pari valore.'
    },
    basis: { de: 'Stellenbewertung Stufe 7 (fiktiv)', en: 'Job evaluation grade 7 (fictitious)', hr: 'Vrednovanje radnog mjesta, razina 7 (izmišljeno)', es: 'Valoración del puesto, nivel 7 (ficticio)', nl: 'Functiewaardering niveau 7 (fictief)', fr: 'Évaluation des emplois, niveau 7 (fictif)', it: 'Valutazione della posizione, livello 7 (fittizio)' },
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
    label: { de: 'Logistikplanung', en: 'Logistics planning', hr: 'Planiranje logistike', es: 'Planificación logística', nl: 'Logistieke planning', fr: 'Planification logistique', it: 'Pianificazione logistica' },
    description: {
      de: 'Synthetische Demogruppe mit fehlendem Datenjahr 2024 und unbekannten Zulagen 2023.',
      en: 'Synthetic demo group with a missing data year 2024 and unknown allowances in 2023.',
      hr: 'Sintetička demo skupina bez podataka za 2024. i s nepoznatim dodacima u 2023.',
      es: 'Grupo de demostración sintético sin datos de 2024 y con complementos desconocidos en 2023.',
      nl: 'Synthetische demogroep zonder gegevens voor 2024 en met onbekende toeslagen in 2023.',
      fr: 'Groupe de démonstration synthétique sans données pour 2024 et avec des primes inconnues en 2023.',
      it: 'Gruppo dimostrativo sintetico senza dati per il 2024 e con indennità sconosciute nel 2023.'
    },
    basis: { de: 'Stellenbewertung Stufe 6 (fiktiv)', en: 'Job evaluation grade 6 (fictitious)', hr: 'Vrednovanje radnog mjesta, razina 6 (izmišljeno)', es: 'Valoración del puesto, nivel 6 (ficticio)', nl: 'Functiewaardering niveau 6 (fictief)', fr: 'Évaluation des emplois, niveau 6 (fictif)', it: 'Valutazione della posizione, livello 6 (fittizio)' },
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
    label: { de: 'Kundenservice', en: 'Customer service', hr: 'Korisnička služba', es: 'Atención al cliente', nl: 'Klantenservice', fr: 'Service client', it: 'Servizio clienti' },
    description: {
      de: 'Synthetische Demogruppe; ab 2025 um ein zusammengelegtes Team erweitert (Strukturbruch).',
      en: 'Synthetic demo group; merged with another team from 2025 (structural break).',
      hr: 'Sintetička demo skupina; od 2025. spojena s drugim timom (strukturni lom).',
      es: 'Grupo de demostración sintético; fusionado con otro equipo desde 2025 (ruptura estructural).',
      nl: 'Synthetische demogroep; vanaf 2025 samengevoegd met een ander team (structuurbreuk).',
      fr: 'Groupe de démonstration synthétique ; fusionné avec une autre équipe à partir de 2025 (rupture structurelle).',
      it: 'Gruppo dimostrativo sintetico; unito a un altro team dal 2025 (rottura strutturale).'
    },
    basis: { de: 'Stellenbewertung Stufe 4 (fiktiv)', en: 'Job evaluation grade 4 (fictitious)', hr: 'Vrednovanje radnog mjesta, razina 4 (izmišljeno)', es: 'Valoración del puesto, nivel 4 (ficticio)', nl: 'Functiewaardering niveau 4 (fictief)', fr: 'Évaluation des emplois, niveau 4 (fictif)', it: 'Valutazione della posizione, livello 4 (fittizio)' },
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
    label: { de: 'Softwareentwicklung', en: 'Software engineering', hr: 'Razvoj softvera', es: 'Ingeniería de software', nl: 'Softwareontwikkeling', fr: 'Développement logiciel', it: 'Sviluppo software' },
    description: {
      de: 'Synthetische Demogruppe mit einem Ausreißer im Jahr 2025.',
      en: 'Synthetic demo group with one outlier in 2025.',
      hr: 'Sintetička demo skupina s jednom ekstremnom vrijednošću u 2025.',
      es: 'Grupo de demostración sintético con un valor atípico en 2025.',
      nl: 'Synthetische demogroep met één uitschieter in 2025.',
      fr: 'Groupe de démonstration synthétique avec une valeur aberrante en 2025.',
      it: 'Gruppo dimostrativo sintetico con un valore anomalo nel 2025.'
    },
    basis: { de: 'Stellenbewertung Stufe 9 (fiktiv)', en: 'Job evaluation grade 9 (fictitious)', hr: 'Vrednovanje radnog mjesta, razina 9 (izmišljeno)', es: 'Valoración del puesto, nivel 9 (ficticio)', nl: 'Functiewaardering niveau 9 (fictief)', fr: 'Évaluation des emplois, niveau 9 (fictif)', it: 'Valutazione della posizione, livello 9 (fittizio)' },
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
