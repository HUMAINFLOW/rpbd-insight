/** App-Hülle: Kopfzeile, Navigation, Vertraulichkeitsleiste, Bildschirme, Fußzeile. Zustand ausschließlich im RAM. */
import type { JSX } from 'preact';
import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { aggregateOverview, buildOverview, type GroupView, type Overview } from '../app/viewmodel';
import { hasData, initialWorkspace, relabelDemo, type Workspace } from '../app/workspace';
import { AVAILABLE_LANGS, languageInfo } from '../i18n/languages';
import { AppContext, type AppState, type DataTab, type ReportsTab, type Route } from './context';
import type { Lang } from './format';
import { initialLang, saveLang } from './prefs';
import { Footer } from './components/Footer';
import { Advisor } from './screens/Advisor';
import { Analysis } from './screens/Analysis';
import { Data } from './screens/Data';
import { Guide } from './screens/Guide';
import { Licenses } from './screens/Licenses';
import { Method } from './screens/Method';
import { OverviewScreen } from './screens/Overview';
import { Reports } from './screens/Reports';
import { Settings } from './screens/Settings';
import { Simulation } from './screens/Simulation';
import { Start } from './screens/Start';
import { translator } from './translate';

export function BrandMark(): JSX.Element {
  // Drei Schichten unterschiedlicher Breite: das Bohrkern-Motiv der Übersicht
  return (
    <svg class="brandmark" width="28" height="22" viewBox="0 0 28 22" aria-hidden="true">
      <rect x="6" y="1" width="16" height="5" rx="2.5" />
      <rect x="2" y="8.5" width="24" height="5" rx="2.5" />
      <rect x="9" y="16" width="10" height="5" rx="2.5" />
    </svg>
  );
}

export function App(): JSX.Element {
  const [lang, setLangState] = useState<Lang>(initialLang);
  const [ws, setWs] = useState<Workspace>(initialWorkspace);
  const [route, setRoute] = useState<Route>('start');
  const [dataTab, setDataTab] = useState<DataTab>('import');
  const [reportsTab, setReportsTab] = useState<ReportsTab>('release');
  const [live, setLive] = useState('');
  const mainRef = useRef<HTMLElement>(null);
  const routeRef = useRef<Route>('start');
  const tr = useMemo(() => translator(lang), [lang]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = tr.t('app.documentTitle');
  }, [lang, tr]);

  const update = useCallback((f: (w: Workspace) => Workspace) => setWs((w) => f(w)), []);

  const setLang = useCallback(
    (l: Lang) => {
      setLangState(l);
      saveLang(l);
      // Unveränderte Demodaten: nur die synthetischen Gruppentexte in der neuen Sprache (E-09). Daten, Szenarien,
      // Entwürfe und Einstellungen bleiben unverändert (F-10)
      setWs((w) => relabelDemo(w, l));
    },
    []
  );

  const go = useCallback((r: Route, tab?: DataTab | ReportsTab) => {
    const pageChange = r !== routeRef.current;
    routeRef.current = r;
    setRoute(r);
    if (tab && r === 'reports') setReportsTab(tab as ReportsTab);
    else if (tab) setDataTab(tab as DataTab);
    if (!pageChange) return; // Tabwechsel innerhalb einer Seite: Fokus bleibt in der Tab-Leiste
    window.scrollTo(0, 0);
    // Seitenwechsel: Fokus auf die neue Seitenüberschrift (Screenreader, Tastatur)
    requestAnimationFrame(() => mainRef.current?.querySelector<HTMLElement>('h1')?.focus());
  }, []);

  const announce = useCallback((m: string) => {
    setLive('');
    requestAnimationFrame(() => setLive(m));
  }, []);

  const derived = useMemo((): { overview: Overview | null; groups: readonly GroupView[]; years: readonly number[]; error: string | null } => {
    try {
      if (ws.mode === 'individual' && ws.project && ws.project.observations.length > 0) {
        const o = buildOverview(ws.project, ws.settings);
        return { overview: o, groups: o.groups, years: o.years, error: null };
      }
      if (ws.mode === 'aggregate' && ws.aggregates.length > 0) {
        const a = aggregateOverview(ws.aggregates, ws.settings);
        return { overview: null, groups: a.groups, years: a.years, error: null };
      }
    } catch {
      return { overview: null, groups: [], years: [], error: 'compute' };
    }
    return { overview: null, groups: [], years: [], error: null };
  }, [ws.project, ws.aggregates, ws.mode, ws.settings]);

  const data = hasData(ws);
  const state: AppState = { tr, lang, setLang, ws, update, route, dataTab, reportsTab, go, announce, ...derived };
  const nav: { r: Route; label: string; needsData: boolean }[] = [
    { r: 'overview', label: tr.t('nav.overview'), needsData: true },
    { r: 'data', label: tr.t('nav.data'), needsData: false },
    { r: 'analysis', label: tr.t('nav.analysis'), needsData: true },
    { r: 'simulation', label: tr.t('nav.simulation'), needsData: true },
    { r: 'reports', label: tr.t('nav.reports'), needsData: true },
    { r: 'advisor', label: tr.t('nav.advisor'), needsData: true },
    { r: 'method', label: tr.t('nav.method'), needsData: false }
  ];
  const visibleNav = nav.filter((n) => (n.r === 'data' ? ws.mode !== null : !n.needsData || data));

  const screen = (() => {
    switch (route) {
      case 'overview':
        return data ? <OverviewScreen /> : <Start />;
      case 'analysis':
        return data ? <Analysis /> : <Start />;
      case 'simulation':
        return data ? <Simulation /> : <Start />;
      case 'reports':
        return data ? <Reports /> : <Start />;
      case 'advisor':
        return data ? <Advisor /> : <Start />;
      case 'data':
        return ws.mode !== null ? <Data /> : <Start />;
      case 'method':
        return <Method />;
      case 'guide':
        return <Guide />;
      case 'licenses':
        return <Licenses />;
      case 'settings':
        return <Settings />;
      default:
        return <Start />;
    }
  })();

  return (
    <AppContext.Provider value={state}>
      <a class="skip" href="#main">
        {tr.t('app.skip')}
      </a>
      <header class="masthead">
        <div class="masthead-inner">
          <button class="brand" onClick={() => go(data ? 'overview' : 'start')}>
            <BrandMark />
            <span class="brand-text">
              <span class="product">RPBD INSIGHT</span>
              <span class="lab">{tr.t('app.lab')}</span>
            </span>
            <span class="sr-only">, {tr.t('app.homeLabel')}</span>
          </button>
          <nav class="mainnav" aria-label={tr.t('nav.label')}>
            <ul>
              {!data && ws.mode === null && (
                <li>
                  <a href="#start" aria-current={route === 'start' ? 'page' : undefined} onClick={(e) => (e.preventDefault(), go('start'))}>
                    {tr.t('nav.start')}
                  </a>
                </li>
              )}
              {visibleNav.map((n) => (
                <li key={n.r}>
                  <a href={`#${n.r}`} aria-current={route === n.r ? 'page' : undefined} onClick={(e) => (e.preventDefault(), go(n.r))}>
                    {n.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <div class="masthead-tools">
            {/* Sieben Sprachen: Auswahlliste mit Namen in der jeweiligen Sprache (AP03.1); Wechsel ändert keine Daten */}
            <label class="langswitch">
              <span class="sr-only">{tr.t('settings.language')}</span>
              <select data-testid="lang-select" value={lang} onChange={(e) => setLang((e.currentTarget as HTMLSelectElement).value as Lang)}>
                {AVAILABLE_LANGS.map((l) => (
                  <option key={l} value={l} lang={l}>
                    {languageInfo(l).native}
                  </option>
                ))}
              </select>
            </label>
            <a href="#guide" class={`toollink${route === 'guide' ? ' active' : ''}`} aria-current={route === 'guide' ? 'page' : undefined} onClick={(e) => (e.preventDefault(), go('guide'))} data-testid="nav-guide">
              {tr.t('nav.guide')}
            </a>
            <a href="#settings" class={`toollink${route === 'settings' ? ' active' : ''}`} aria-current={route === 'settings' ? 'page' : undefined} onClick={(e) => (e.preventDefault(), go('settings'))}>
              {tr.t('nav.settings')}
            </a>
          </div>
        </div>
      </header>
      {ws.mode !== null && route === 'reports' && reportsTab === 'communication' ? (
        // Geschützte Kommunikationsansicht: sichtbar anders als die vertrauliche Analystenansicht (AP04 §5)
        <div class="protected-bar" role="note" data-testid="protected-bar">
          <div class="confidential-inner">
            <span class="conf-label">{tr.t('app.protectedView')}</span>
            <span>{tr.t('app.protectedNote')}</span>
          </div>
        </div>
      ) : (
        ws.mode !== null && (
          <div class="confidential" role="note">
            <div class="confidential-inner">
              <span class="conf-label">{tr.t('app.analystView')}</span>
              <span>{tr.t('app.confidentialNote')}</span>
            </div>
          </div>
        )
      )}
      <main id="main" ref={mainRef} tabIndex={-1}>
        {derived.error && (
          <div class="page">
            <p class="notice notice-error" role="alert">
              {tr.t('app.computeError')}
            </p>
          </div>
        )}
        {screen}
      </main>
      <Footer />
      <div class="sr-only" aria-live="polite" role="status">
        {live}
      </div>
    </AppContext.Provider>
  );
}
