/**
 * Mehrsprachiges Glossar der zentralen RPBD-Begriffe (AP03.1, Nachtrag N6). Eine Quelle für alle sieben Sprachen:
 * Die Sprachkataloge verwenden genau diese Begriffe; tests/unit/glossary.test.ts prüft das an festgelegten
 * Katalogschlüsseln (`usedIn`). Dokumentiert in docs/GLOSSARY.md (erzeugt aus dieser Datei).
 * Fachliche Prüfung durch muttersprachliche Fachleute steht für HR, ES, NL, FR und IT vor einer Veröffentlichung aus.
 */
import type { LangCode } from './languages';

export interface GlossaryEntry {
  readonly id: string;
  readonly terms: Readonly<Record<LangCode, string>>;
  /** Katalogschlüssel, deren Text den Begriff (ohne Beachtung der Groß-/Kleinschreibung) enthalten muss. */
  readonly usedIn: readonly string[];
}

export const GLOSSARY_VERSION = 'RPBD-GLOSSARY-1';

export const GLOSSARY: readonly GlossaryEntry[] = [
  {
    id: 'comparisonGroup',
    terms: { en: 'comparison group', de: 'Vergleichsgruppe', hr: 'usporedna skupina', es: 'grupo de comparación', nl: 'vergelijkingsgroep', fr: 'groupe de comparaison', it: 'gruppo di confronto' },
    usedIn: ['overview.groupsLabel', 'data.tab.groups']
  },
  {
    id: 'median',
    terms: { en: 'median', de: 'Median', hr: 'medijan', es: 'mediana', nl: 'mediaan', fr: 'médiane', it: 'mediana' },
    usedIn: ['sim.metric.median', 'insight.fact.median', 'help.median.title']
  },
  {
    id: 'range',
    terms: { en: 'range', de: 'Spannweite', hr: 'raspon', es: 'rango', nl: 'bereik', fr: 'étendue', it: 'campo di variazione' },
    usedIn: ['sim.metric.range', 'insight.fact.range']
  },
  {
    id: 'spread',
    terms: { en: 'spread', de: 'Spreizung', hr: 'raspršenost', es: 'dispersión', nl: 'spreiding', fr: 'dispersion', it: 'dispersione' },
    usedIn: ['help.spread.title']
  },
  {
    id: 'dynamicCohort',
    terms: { en: 'dynamic cohort', de: 'dynamische Kohorte', hr: 'dinamička kohorta', es: 'cohorte dinámica', nl: 'dynamisch cohort', fr: 'cohorte dynamique', it: 'coorte dinamica' },
    usedIn: ['cohort.dynamic']
  },
  {
    id: 'fixedCohort',
    terms: { en: 'fixed cohort', de: 'feste Kohorte', hr: 'fiksna kohorta', es: 'cohorte fija', nl: 'vast cohort', fr: 'cohorte fixe', it: 'coorte fissa' },
    usedIn: ['cohort.fixed']
  },
  {
    id: 'convergence',
    terms: { en: 'convergence', de: 'Konvergenz', hr: 'konvergencija', es: 'convergencia', nl: 'convergentie', fr: 'convergence', it: 'convergenza' },
    usedIn: ['class.CONVERGENCE']
  },
  {
    id: 'divergence',
    terms: { en: 'divergence', de: 'Divergenz', hr: 'divergencija', es: 'divergencia', nl: 'divergentie', fr: 'divergence', it: 'divergenza' },
    usedIn: ['class.DIVERGENCE']
  },
  {
    id: 'stable',
    terms: { en: 'stable', de: 'stabil', hr: 'stabilno', es: 'estable', nl: 'stabiel', fr: 'stable', it: 'stabile' },
    usedIn: ['class.STABLE']
  },
  {
    id: 'tolerance',
    terms: { en: 'stability tolerance', de: 'Stabilitätstoleranz', hr: 'tolerancija stabilnosti', es: 'tolerancia de estabilidad', nl: 'stabiliteitstolerantie', fr: 'tolérance de stabilité', it: 'tolleranza di stabilità' },
    usedIn: ['help.tolerance.title']
  },
  {
    id: 'percentagePoint',
    terms: { en: 'percentage point', de: 'Prozentpunkt', hr: 'postotni bod', es: 'punto porcentual', nl: 'procentpunt', fr: 'point de pourcentage', it: 'punto percentuale' },
    usedIn: ['help.classification.short']
  },
  {
    id: 'structuralBreak',
    terms: { en: 'structural break', de: 'Strukturbruch', hr: 'strukturni lom', es: 'ruptura estructural', nl: 'structuurbreuk', fr: 'rupture structurelle', it: 'rottura strutturale' },
    usedIn: ['overview.break', 'help.breaks.title']
  },
  {
    id: 'basePay',
    terms: { en: 'base pay', de: 'Grundgehalt', hr: 'osnovna plaća', es: 'salario base', nl: 'basissalaris', fr: 'salaire de base', it: 'retribuzione base' },
    usedIn: ['basisName.BASE']
  },
  {
    id: 'totalPay',
    terms: { en: 'total pay', de: 'Gesamtvergütung', hr: 'ukupna plaća', es: 'retribución total', nl: 'totale beloning', fr: 'rémunération totale', it: 'retribuzione totale' },
    usedIn: ['basisName.TOTAL']
  },
  {
    id: 'allowances',
    terms: { en: 'allowances', de: 'Zulagen', hr: 'dodaci', es: 'complementos', nl: 'toeslagen', fr: 'primes', it: 'indennità' },
    usedIn: ['help.basis.short']
  },
  {
    id: 'normalisedBand',
    terms: { en: 'normalised band', de: 'normiertes Band', hr: 'normirani pojas', es: 'banda normalizada', nl: 'genormaliseerde band', fr: 'bande normalisée', it: 'banda normalizzata' },
    usedIn: ['analysis.bandTitle', 'help.band.title']
  },
  {
    id: 'quantileCheck',
    terms: { en: 'quantile check', de: 'Quantilkontrolle', hr: 'kontrola kvantila', es: 'control por cuantiles', nl: 'kwantielcontrole', fr: 'contrôle par quantiles', it: 'controllo dei quantili' },
    usedIn: ['indicator.quantile', 'help.rpbdQ.title']
  },
  {
    id: 'compositionEffect',
    terms: { en: 'composition effect', de: 'Zusammensetzungseffekt', hr: 'učinak sastava', es: 'efecto de composición', nl: 'samenstellingseffect', fr: 'effet de composition', it: 'effetto di composizione' },
    usedIn: ['help.cohorts.short']
  },
  {
    id: 'scenario',
    terms: { en: 'scenario', de: 'Szenario', hr: 'scenarij', es: 'escenario', nl: 'scenario', fr: 'scénario', it: 'scenario' },
    usedIn: ['sim.col.scenario']
  },
  {
    id: 'baseline',
    terms: { en: 'baseline', de: 'Baseline', hr: 'polazna osnova', es: 'línea base', nl: 'uitgangssituatie', fr: 'situation de référence', it: 'situazione di riferimento' },
    usedIn: ['help.simBaseline.title']
  },
  {
    id: 'hypotheticalHire',
    terms: { en: 'hypothetical new hire', de: 'hypothetische Neueinstellung', hr: 'hipotetsko novo zapošljavanje', es: 'contratación hipotética', nl: 'hypothetische nieuwe medewerker', fr: 'embauche hypothétique', it: 'assunzione ipotetica' },
    usedIn: ['help.simHires.title']
  },
  {
    id: 'fteModelAmount',
    terms: { en: 'FTE-normalised model amount', de: 'FTE-normierter Modellbetrag', hr: 'modelni iznos normiran na FTE', es: 'importe modelo normalizado a ETC', nl: 'FTE-genormaliseerd modelbedrag', fr: 'montant modèle normalisé en ETP', it: 'importo modello normalizzato FTE' },
    usedIn: ['sim.metric.sum', 'help.fteModel.title']
  },
  {
    id: 'observation',
    terms: { en: 'observation', de: 'Beobachtung', hr: 'opažanje', es: 'observación', nl: 'waarneming', fr: 'observation', it: 'osservazione' },
    usedIn: ['insight.part.observation']
  },
  {
    id: 'interpretation',
    terms: { en: 'interpretation', de: 'Interpretation', hr: 'tumačenje', es: 'interpretación', nl: 'interpretatie', fr: 'interprétation', it: 'interpretazione' },
    usedIn: ['insight.title']
  }
];
