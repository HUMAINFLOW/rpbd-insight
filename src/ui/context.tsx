/** Anwendungskontext: Sprache, Arbeitsbereich (nur RAM), Navigation, Statusmeldungen. */
import { createContext } from 'preact';
import { useContext } from 'preact/hooks';
import type { GroupView, Overview } from '../app/viewmodel';
import type { Workspace } from '../app/workspace';
import type { Lang } from './format';
import type { Translator } from './translate';

export type Route = 'start' | 'overview' | 'data' | 'analysis' | 'simulation' | 'reports' | 'advisor' | 'method' | 'settings' | 'guide' | 'licenses';
export type DataTab = 'import' | 'edit' | 'groups' | 'project' | 'aggregate';
/** Berichte (AP04): Freigabe (vertraulich), Kommunikationsansicht (geschützt), Berichte und Exporte. */
export type ReportsTab = 'release' | 'communication' | 'reports';

export interface AppState {
  readonly tr: Translator;
  readonly lang: Lang;
  setLang(l: Lang): void;
  readonly ws: Workspace;
  update(f: (w: Workspace) => Workspace): void;
  readonly route: Route;
  readonly dataTab: DataTab;
  readonly reportsTab: ReportsTab;
  go(r: Route, tab?: DataTab | ReportsTab): void;
  announce(msg: string): void;
  /** Einzeldaten: vollständige Übersicht; Aggregatmodus: Gruppenansichten ohne Qualitätsbericht. */
  readonly overview: Overview | null;
  readonly groups: readonly GroupView[];
  readonly years: readonly number[];
  readonly error: string | null;
}

export const AppContext = createContext<AppState | null>(null);

export function useApp(): AppState {
  const c = useContext(AppContext);
  if (!c) throw new Error('AppContext missing');
  return c;
}
