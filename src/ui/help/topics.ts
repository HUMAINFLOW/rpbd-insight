/**
 * RPBD GUIDE – Themenregister (Grundarchitektur AP03, Nachtrag N5; vollständige Inhalte in AP03.1).
 * Jedes Thema hat eine feste Kennung; Texte liegen ausschließlich in den Sprachkatalogen:
 *   help.<id>.title   Begriff
 *   help.<id>.short   kurze Erläuterung im Anwendungskontext
 *   help.<id>.example vertiefende Erklärung mit Rechenbeispiel (optional, auf Anforderung)
 * Status „pilot“: Inhalte in AP03 vorhanden (Begriffe der Simulation). Status „planned“: Inhalte folgen in AP03.1;
 * die Hilfeschaltfläche erscheint für ein Thema erst, wenn seine Inhalte vorhanden sind. Keine Internet- oder KI-Abhängigkeit.
 */

export interface HelpTopic {
  readonly id: string;
  readonly status: 'pilot' | 'planned';
  /** Vertiefung mit Rechenbeispiel vorhanden. */
  readonly example: boolean;
}

export const HELP_TOPICS = [
  // Begriffe nach Abnahme AP02.1 §5.2
  { id: 'rpbd', status: 'planned', example: true },
  { id: 'rpbdQ', status: 'planned', example: true },
  { id: 'median', status: 'planned', example: true },
  { id: 'spread', status: 'planned', example: true },
  { id: 'cohorts', status: 'planned', example: true },
  { id: 'classification', status: 'planned', example: false },
  { id: 'tolerance', status: 'planned', example: true },
  { id: 'breaks', status: 'planned', example: false },
  { id: 'basis', status: 'pilot', example: true },
  { id: 'fteModel', status: 'pilot', example: true },
  { id: 'band', status: 'planned', example: true },
  // Simulationsparameter (Pilot)
  { id: 'simBaseline', status: 'pilot', example: false },
  { id: 'simRules', status: 'pilot', example: true },
  { id: 'simHires', status: 'pilot', example: false },
  { id: 'simRounding', status: 'pilot', example: true }
] as const satisfies readonly HelpTopic[];

export type HelpTopicId = (typeof HELP_TOPICS)[number]['id'];

export const helpTopic = (id: HelpTopicId): HelpTopic => HELP_TOPICS.find((t) => t.id === id)!;

/** Schlüssel, die ein Thema mit Inhalt in jedem Sprachkatalog braucht. */
export const helpKeys = (t: HelpTopic): string[] => (t.status === 'planned' ? [] : [`help.${t.id}.title`, `help.${t.id}.short`, ...(t.example ? [`help.${t.id}.example`] : [])]);
