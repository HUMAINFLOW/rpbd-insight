/**
 * RPBD GUIDE – Themenregister (Grundarchitektur AP03, vollständig in AP03.1, Nachtrag N6).
 * Jedes Thema hat eine feste Kennung; Texte liegen ausschließlich in den Sprachkatalogen:
 *   help.<id>.title   Begriff
 *   help.<id>.short   kurze Erläuterung im Anwendungskontext
 *   help.<id>.example vertiefende Erklärung mit Rechenbeispiel (optional, auf Anforderung). Platzhalter darin werden
 *                     mit Werten aus src/app/guideExamples.ts gefüllt, die die Engine berechnet.
 * Der Guide erklärt Begriffe und Methode; die Interpretation (RPBD INSIGHT) ordnet konkrete Ergebnisse ein und
 * verweist je Aussage auf das passende Thema. Keine Internet- oder KI-Abhängigkeit.
 */

export interface HelpTopic {
  readonly id: string;
  readonly status: 'available' | 'planned';
  /** Vertiefung mit Rechenbeispiel vorhanden. */
  readonly example: boolean;
  /** Rubrik im Guide-Verzeichnis (Methodenseite). */
  readonly section: 'concepts' | 'charts' | 'data' | 'simulation' | 'interpretation' | 'outputs';
}

export const HELP_TOPICS = [
  // Begriffe und Kennzahlen
  { id: 'rpbd', status: 'available', example: true, section: 'concepts' },
  { id: 'median', status: 'available', example: true, section: 'concepts' },
  { id: 'spread', status: 'available', example: true, section: 'concepts' },
  { id: 'rpbdQ', status: 'available', example: true, section: 'concepts' },
  { id: 'cohorts', status: 'available', example: true, section: 'concepts' },
  { id: 'classification', status: 'available', example: true, section: 'concepts' },
  { id: 'tolerance', status: 'available', example: true, section: 'concepts' },
  { id: 'breaks', status: 'available', example: false, section: 'concepts' },
  { id: 'basis', status: 'available', example: true, section: 'concepts' },
  // Diagramme und Auswahl
  { id: 'chartLayers', status: 'available', example: false, section: 'charts' },
  { id: 'chartSeries', status: 'available', example: false, section: 'charts' },
  { id: 'chartDelta', status: 'available', example: false, section: 'charts' },
  { id: 'band', status: 'available', example: true, section: 'charts' },
  { id: 'filters', status: 'available', example: false, section: 'charts' },
  // Daten
  { id: 'importFormat', status: 'available', example: true, section: 'data' },
  { id: 'importLocale', status: 'available', example: true, section: 'data' },
  { id: 'idMode', status: 'available', example: true, section: 'data' },
  { id: 'groups', status: 'available', example: true, section: 'data' },
  { id: 'aggregate', status: 'available', example: true, section: 'data' },
  { id: 'numberInput', status: 'available', example: true, section: 'data' },
  // Simulation
  { id: 'simBaseline', status: 'available', example: false, section: 'simulation' },
  { id: 'simRules', status: 'available', example: true, section: 'simulation' },
  { id: 'simHires', status: 'available', example: false, section: 'simulation' },
  { id: 'simRounding', status: 'available', example: true, section: 'simulation' },
  { id: 'fteModel', status: 'available', example: true, section: 'simulation' },
  // Interpretation und Grenzen
  { id: 'insight', status: 'available', example: true, section: 'interpretation' },
  { id: 'limits', status: 'available', example: false, section: 'interpretation' },
  { id: 'privacy', status: 'available', example: false, section: 'interpretation' },
  // Geschützte Ausgaben (AP04)
  { id: 'release', status: 'available', example: true, section: 'outputs' },
  { id: 'communication', status: 'available', example: false, section: 'outputs' },
  { id: 'reports', status: 'available', example: false, section: 'outputs' },
  { id: 'advisor', status: 'available', example: false, section: 'outputs' }
] as const satisfies readonly HelpTopic[];

export type HelpTopicId = (typeof HELP_TOPICS)[number]['id'];

export const HELP_SECTIONS = ['concepts', 'charts', 'data', 'simulation', 'interpretation', 'outputs'] as const;

export const helpTopic = (id: HelpTopicId): HelpTopic => HELP_TOPICS.find((t) => t.id === id)!;

/** Schlüssel, die ein Thema mit Inhalt in jedem Sprachkatalog braucht. */
export const helpKeys = (t: HelpTopic): string[] => (t.status === 'planned' ? [] : [`help.${t.id}.title`, `help.${t.id}.short`, ...(t.example ? [`help.${t.id}.example`] : [])]);
