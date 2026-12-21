/**
 * Erzeugt docs/INSIGHT_RULES.md, docs/PROTECTED_RULES.md und docs/GLOSSARY.md aus den Quellen (Regelwerke, Sprachkataloge, Glossar).
 * Aufruf: tsx tools/gen-docs.ts [--check]   (--check: bricht ab, wenn die Dateien nicht dem Stand der Quellen entsprechen)
 * tests/unit/docs.test.ts prüft dasselbe, damit Dokumentation und Regelwerk nicht auseinanderlaufen.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { GLOSSARY, GLOSSARY_VERSION } from '../src/i18n/glossary';
import { LANG_CODES, languageInfo } from '../src/i18n/languages';
import { GENERAL, QCTRL_RATIO, RULES, SMALL_N } from '../src/insight/rules';
import { INSIGHT_RULES_VERSION } from '../src/insight/types';
import { PROTECTED_INSIGHT_VERSION, PROTECTED_RULES, UNCONDITIONAL_NOTES } from '../src/protected/insight';
import { PROMPT_VERSION } from '../src/protected/prompt';
import type { GuideDoc } from '../src/ui/guideTypes';
import { DICTS } from '../src/ui/translate';
import { guideShape, parseGuide } from './guide-md';

/** Formale Bedingung und Begründung je Regel (Δ = RPBD_B − RPBD_A; R Spannweite, M Median, Q RPBD_Q). */
export const RULE_DOC: Readonly<Record<string, { readonly condition: string; readonly rationale: string }>> = {
  'C-DIR': { condition: 'immer, sobald das Gate passiert ist. Analyse: Einstufung class(Δ, ε); Simulation: Richtung sign(Δ).', rationale: 'Die Beobachtung steht am Anfang und nennt beide Werte, die Differenz und die Einstufungsregel – sonst nichts.' },
  'C-REL-DOWN': { condition: 'Analyse; Δ < 0 und R_B ≥ R_A.', rationale: 'Aus R_B/M_B < R_A/M_A und R_B ≥ R_A folgt zwingend M_B > M_A: sinkende relative Spreizung bei nicht kleinerer absoluter Spreizung (Paper, Abschnitt Grenzen).' },
  'C-REL-UP': { condition: 'Analyse; Δ > 0 und R_B ≤ R_A.', rationale: 'Spiegelbild: aus R_B ≤ R_A und steigender RPBD folgt M_B < M_A.' },
  'C-DECOMP': { condition: 'Δ ≠ 0 und M_A > 0. cf = R_B / M_A; Spannweiteneffekt = cf − RPBD_A; Medianeffekt = RPBD_B − cf.', rationale: 'Exakte additive Zerlegung (Summe = Δ, rationale Arithmetik); sie zeigt, welcher Teil der Veränderung aus Spannweite bzw. Median stammt.' },
  'C-QDIFF': { condition: `class(Δ) ≠ STABLE und (class(ΔQ) = STABLE oder class(ΔQ) ≠ class(Δ) oder |ΔQ| < ${QCTRL_RATIO.n}/${QCTRL_RATIO.d} · |Δ|) – im Folgenden „qdiff“.`, rationale: 'F-13: Die unterschiedliche Entwicklung von RPBD und RPBD_Q wird zunächst nur beobachtet. Die Schwelle ½ ist eine explorative, versionierte Heuristik (Abnahme AP03.1), kein Nachweis eines Rand- oder Ausreißereffekts.' },
  'C-QMED': { condition: 'qdiff; R und M beider Seiten verfügbar; M_A > 0; |Medianeffekt| ≥ |Spannweiteneffekt| (Zerlegung wie C-DECOMP). Genannt: beide Effekte, R_A und R_B.', rationale: 'F-13: Überwiegt rechnerisch die Medianveränderung (etwa bei unveränderter Spannweite), ist die abweichende Entwicklung von RPBD_Q kein Hinweis auf Werte an den Rändern; das wird ausdrücklich gesagt.' },
  'C-QEDGE': { condition: 'qdiff; R und M beider Seiten verfügbar; M_A > 0; |Spannweiteneffekt| > |Medianeffekt|.', rationale: 'Nur wenn die Zerlegung eine Veränderung der Spannweite (also von Minimum oder Maximum) als größeren Anteil ausweist, wird eine Veränderung an den Rändern als mögliche Erklärung genannt – ausdrücklich ohne Zuschreibung zu einzelnen Werten.' },
  'C-QLIM': { condition: 'qdiff.', rationale: 'F-13: Die Grenze der Gegenüberstellung steht immer dabei: heuristische Schwelle, kein Nachweis; Ursachen lassen sich aus diesen Kennzahlen nicht bestimmen.' },
  'C-QEXP': { condition: 'Q_A und Q_B verfügbar.', rationale: 'Wer RPBD_Q liest, erfährt, dass es experimentell ist und ab welchem n es berechnet wird.' },
  'C-SMALLN': { condition: `min(n_A, n_B) < ${SMALL_N}.`, rationale: 'Einzelne Personen bestimmen Minimum, Maximum und Median kleiner Gruppen; entspricht dem Hinweis „unter 10 Beobachtungen“ der Analyse.' },
  'C-EXCL': { condition: 'ausgeschlossen_A + ausgeschlossen_B > 0.', rationale: 'Ausgeschlossene Zeilen verändern die Grundlage; die Zahl wird genannt.' },
  'A-PROP': { condition: 'Analyse; Δ = 0 exakt (rationale Arithmetik), R_A ≠ R_B, R_A > 0, M_A > 0. Genannt: R_B/R_A − 1 (= M_B/M_A − 1).', rationale: 'F-14: Proportionalität wird nur behauptet, wenn sie rechnerisch nachgewiesen ist – bei exakt gleicher RPBD und veränderter Spannweite haben sich Spannweite und Median exakt im gleichen Verhältnis verändert.' },
  'A-STAB': { condition: 'Analyse; class(Δ) = STABLE, M_A > 0, nicht die Bedingung von A-PROP, und R_A ≠ R_B oder M_A ≠ M_B. Genannt: ε, R_A, R_B, M_A, M_B, M_B/M_A − 1 und – nur bei R_A > 0 – R_B/R_A − 1 (sonst Textvariante ohne relative Spannweitenänderung).', rationale: 'F-14: „Stabil“ heißt nur |Δ| ≤ ε. Spannweite und Median werden mit ihren tatsächlichen Veränderungen genannt, statt aus der Stabilität eine Proportionalität abzuleiten.' },
  'A-COMP': { condition: 'Analyse; dynamische Kohorte; Zugänge + Abgänge > 0 im Zeitraum.', rationale: 'Zusammensetzungseffekt als mögliche Erklärung, nie als Ursache. Zu- und Abgänge sind Personen, die in den Daten der Gruppe neu bzw. nicht mehr beobachtet werden – nicht notwendig Ein- oder Austritte im Unternehmen (auch Gruppenwechsel, fehlende Datensätze); der Text sagt das ausdrücklich (Präzisierung AP04).' },
  'A-COHORT-DIFF': { condition: 'Analyse; Einzeldaten; class(Δ) ≠ class(Δ der jeweils anderen Kohorte) bei gleichem ε.', rationale: 'Beide Kohorten unterscheiden sich rechnerisch nur durch die nicht in allen Jahren beobachteten Personen; die unterschiedliche Einstufung zeigt, dass deren Hinzukommen oder Fehlen die Entwicklung mitbestimmen kann.' },
  'A-COHORT-SAME': { condition: 'Analyse; Einzeldaten; class(Δ) = class(Δ der anderen Kohorte).', rationale: 'Robustheit gegenüber der Kohortenwahl (Vertiefung).' },
  'A-FIXCOV': { condition: 'Analyse; feste Kohorte; Mitglieder < ½ der dynamischen n in mindestens einem Jahr (COHORT_LOW_COVERAGE).', rationale: 'Die feste Kohorte beschreibt dann vor allem die durchgehend in den Daten der Gruppe beobachteten Personen.' },
  'A-MIXED': { condition: 'Analyse; die Jahresschritte im Zeitraum enthalten Konvergenz und Divergenz.', rationale: 'Die Gesamtveränderung verdeckt gegenläufige Schritte.' },
  'A-BREAK': { condition: 'Analyse; gekennzeichnete Strukturbrüche b mit from < b ≤ to.', rationale: 'Vergleiche über eine geänderte Gruppendefinition sind eingeschränkt.' },
  'A-GAP': { condition: 'Analyse; Jahre zwischen from und to ohne Beobachtungen.', rationale: 'Der Verlauf in fehlenden Jahren ist unbekannt.' },
  'A-AGG': { condition: 'Analyse; Datenart Aggregat.', rationale: 'Ohne Einzeldaten keine Prüfung von Zusammensetzung, Kohorten und RPBD_Q.' },
  'S-PCT': { condition: 'Simulation; Regel prozentual; keine Neueinstellungen.', rationale: 'Proportionalität: nur Rundung je Person und – bei TOTAL – unveränderte Zulagen verändern die RPBD.' },
  'S-ABS': { condition: 'Simulation; Regel Betrag je Person; keine Neueinstellungen; R_A = R_B; R_A > 0.', rationale: 'Verschiebung um einen festen Betrag: gleiche Spannweite, höherer Median, rechnerisch niedrigere RPBD. Bei Spannweite 0 bleibt die RPBD 0; dann entfällt die Aussage (Durchsicht AP04).' },
  'S-HIRE-OUT': { condition: 'Simulation; Neueinstellungen unter Minimum oder über Maximum des Ist-Jahres (gleiche Entgeltbasis) > 0.', rationale: 'Nennt die Lage der Neueinstellungen und die Spannweite vorher/nachher, ohne Kausalbehauptung. Durchsicht AP04: neutrale Gegenüberstellung statt „verändert sich“ (bei einer Betragsregel kann die Spannweite trotz Neueinstellung über dem bisherigen Maximum gleich bleiben); Anteile von Neueinstellungen und Regel werden ausdrücklich nicht getrennt.' },
  'S-HIRE-IN': { condition: 'Simulation; Neueinstellungen > 0, alle innerhalb der bisherigen Spannweite.', rationale: 'Median vorher/nachher; Beiträge von Neueinstellungen und Regel werden nicht getrennt. Durchsicht AP04: keine Behauptung einer gemeinsamen Wirkung (auch ohne Anpassungsregel zutreffend) und keine behauptete Veränderung bei gleichem Median.' },
  'S-SUM': { condition: 'Simulation; Modellbetrag Ist > 0. Differenz und relative Veränderung exakt.', rationale: 'Größenordnung der Annahme (FTE-normiert).' },
  'S-FTE': { condition: 'Simulation; Modellbeträge verfügbar.', rationale: 'Abgrenzung zu Personalkosten und Budget.' }
};

const GENERAL_DOC: Readonly<Record<string, string>> = {
  'G-FAIR': 'Analyse und Simulation, sobald mindestens eine Gruppe interpretiert wird. Keine Gleichsetzung sinkender RPBD mit Gerechtigkeit; keine Rechtsbewertung.',
  'G-HYP': 'Analyse und Simulation, sobald mindestens eine Gruppe interpretiert wird. Erklärungen sind Hypothesen.',
  'G-SCEN': 'Nur Simulation, sobald mindestens eine Gruppe interpretiert wird. Szenarien sind hypothetisch und keine Empfehlung für einzelne Gehälter.'
};

const PART_DE: Readonly<Record<string, string>> = { observation: 'Beobachtung', relation: 'Rechnerischer Zusammenhang', explanation: 'Mögliche Erklärung', limitation: 'Methodische Einschränkung' };
const SCOPE_DE: Readonly<Record<string, string>> = { analysis: 'Analyse', scenario: 'Simulation', both: 'beide' };
const esc = (s: string): string => s.replace(/\|/g, '\\|').replace(/\n/g, ' ');
const keysOf = (id: string): string[] => (id === 'C-DIR' || id === 'C-EXCL' ? [`insight.${id}.analysis`, `insight.${id}.scenario`] : [`insight.${id}`]);

export function insightRulesMd(): string {
  const de = DICTS.de.ui;
  const en = DICTS.en.ui;
  const out: string[] = [];
  out.push(`# RPBD INSIGHT – Interpretationsregeln ${INSIGHT_RULES_VERSION}`);
  out.push('');
  out.push('> Erzeugt mit `tsx tools/gen-docs.ts` aus `src/insight/rules.ts`, den Sprachkatalogen und dieser Vorlage. Nicht von Hand ändern; `tests/unit/docs.test.ts` prüft den Gleichstand.');
  out.push('');
  out.push('## 1. Grundsätze');
  out.push('');
  out.push('- **Lokal und deterministisch.** Reine Funktion `interpret(input)` in `src/insight/` (Schicht hängt nur von `math` ab): keine Uhr, kein Zufall, keine Netzwerk- oder KI-Anbindung. Gleiche Eingaben ergeben gleiche Aussagen in gleicher Reihenfolge.');
  out.push('- **Faktenmodell.** Jede Kennzahl ist `ok` (Wert), `na` (nicht verfügbar, mit Begründungscodes) oder `suppressed` (durch die Privacy-Schicht unterdrückt). Eine Regel deklariert die Fakten, die sie liest (`requires`), und feuert nur, wenn alle `ok` sind; unterdrückte Fakten können deshalb weder direkt noch über eine Regel in einen Text gelangen.');
  out.push('- **Gate.** Fehlt die RPBD in A oder B, wird die Gruppe nicht interpretiert; ausgegeben wird nur „keine Interpretation“ mit den Codes der nicht verfügbaren Fakten (unterdrückte Fakten werden nicht als Beleg genannt). Bei einem einzelnen Jahr werden nur Niveau- und Datenqualitätsaussagen erzeugt (L-LEVEL, L-SMALLN, L-EXCL).');
  out.push('- **Vier Teile.** Jede Aussage gehört genau einem Teil an: Beobachtung, rechnerischer Zusammenhang, mögliche Erklärung, methodische Einschränkung. Reihenfolge je Gruppe: Teile in dieser Folge, innerhalb eines Teils Regelreihenfolge.');
  out.push('- **Rückführbarkeit.** Jede Aussage trägt ihre Belege (Fakten und Seite A/B/Kontext) und einen Verweis auf das passende Guide-Thema. Zahlen werden exakt (rational) berechnet und erst in der Oberfläche sprachgerecht formatiert.');
  out.push('- **Grenzen der Aussagen.** Keine unbelegten Kausalaussagen (Erklärungen sind ausdrücklich „mögliche“), keine Rechts- oder Konformitätsbewertung, keine individuellen Gehaltsempfehlungen, keine Gleichsetzung sinkender RPBD mit mehr Gerechtigkeit (G-FAIR steht bei jeder Interpretation).');
  out.push(`- **Nur Analystensicht.** Dieses Regelwerk interpretiert vertrauliche Ergebnisse. Geschützte Ausgaben (Kommunikationsansicht, Berichte, Prompt) verwenden ein eigenes Regelwerk (${PROTECTED_INSIGHT_VERSION}, \`docs/PROTECTED_RULES.md\`), das ausschließlich auf dem PrivacySafeResult aufsetzt. Als zusätzliche Absicherung lehnt \`interpret\` Eingaben der Sicht \`communication\` weiterhin ab, sobald absolute Beträge enthalten sind (\`InsightPolicyError\`, Policy P-04).`);
  out.push(`- **Versionierung.** Jede Änderung einer Bedingung, einer Schwelle, der Reihenfolge oder der Bedeutung eines Textes erhöht die Version (${INSIGHT_RULES_VERSION}). Schwellen dieser Version: kleine Gruppe n < ${SMALL_N}; Gegenüberstellung RPBD/RPBD_Q |ΔQ| < ${QCTRL_RATIO.n}/${QCTRL_RATIO.d} · |Δ| (heuristisch, kein Nachweis); Stabilitätstoleranz ε aus den Analyseeinstellungen.`);
  out.push('');
  out.push('## 2. Regeln');
  out.push('');
  out.push('Δ = RPBD_B − RPBD_A (Analyse: A = Anfangsjahr, B = Endjahr; Simulation: A = Ist-Jahr, B = Szenario). R = Spannweite, M = Median, Q = RPBD_Q, class(·, ε) = Einstufung wie in der Analyse.');
  out.push('');
  out.push('| Regel | Teil | Ebene | Bereich | Liest (requires) | Belege zusätzlich | Guide |');
  out.push('|---|---|---|---|---|---|---|');
  for (const r of RULES) out.push(`| ${r.id} | ${PART_DE[r.part]} | ${r.level === 'summary' ? 'Zusammenfassung' : 'Vertiefung'} | ${SCOPE_DE[r.scope]} | ${r.requires.join(', ') || '–'} | ${(r.cites ?? []).join(', ') || '–'} | ${r.guide ?? '–'} |`);
  out.push('');
  for (const r of RULES) {
    const d = RULE_DOC[r.id];
    out.push(`### ${r.id}`);
    out.push('');
    out.push(`- **Bedingung:** ${d?.condition ?? '(fehlt)'}`);
    out.push(`- **Begründung:** ${d?.rationale ?? '(fehlt)'}`);
    for (const k of keysOf(r.id)) {
      out.push(`- **DE** \`${k}\`: ${de[k]}`);
      out.push(`- **EN** \`${k}\`: ${en[k]}`);
    }
    out.push('');
  }
  out.push('## 3. Allgemeine Hinweise und Sonderfälle');
  out.push('');
  for (const g of GENERAL) {
    out.push(`### ${g.id} (${SCOPE_DE[g.scope]})`);
    out.push('');
    out.push(`- **Bedingung:** ${GENERAL_DOC[g.id]}`);
    out.push(`- **DE:** ${de[`insight.${g.id}`]}`);
    out.push(`- **EN:** ${en[`insight.${g.id}`]}`);
    out.push('');
  }
  for (const id of ['NA', 'L-LEVEL', 'L-SMALLN', 'L-EXCL']) {
    out.push(`### ${id}`);
    out.push('');
    out.push(`- **Bedingung:** ${id === 'NA' ? 'RPBD in A oder B nicht verfügbar (Gate).' : id === 'L-LEVEL' ? 'nur ein Jahr gewählt; RPBD verfügbar.' : id === 'L-SMALLN' ? `nur ein Jahr; n < ${SMALL_N}.` : 'nur ein Jahr; ausgeschlossene Beobachtungen > 0.'}`);
    out.push(`- **DE:** ${de[`insight.${id}`]}`);
    out.push(`- **EN:** ${en[`insight.${id}`]}`);
    out.push('');
  }
  out.push('## 4. Prüfung');
  out.push('');
  out.push('- `tests/regression/ap04_f13_f14.test.ts`: Reproduktion F-13 (Simulation und Analyse) und F-14 über die vollständige Rechenkette, Grenzfälle und Eigenschaftstests (Proportionalität nur bei Δ = 0; Erklärung über die Ränder nur bei überwiegendem Spannweiteneffekt).');
  out.push('- `tests/insight/insight.test.ts`: Paper-Beispiel, Gate, Demodaten, Simulation, Determinismus, Unterdrückungseigenschaft (300 zufällige Fälle: kein unterdrückter Fakt erscheint in Parametern oder Belegen), Kommunikationsansicht.');
  out.push('- `tests/fixtures/insight_cases.json`: 31 synthetische Fälle X01–X31 mit von Hand hergeleiteten erwarteten Aussagen und Hinweisen (X21–X31: Regression F-13/F-14 und Grenzfälle).');
  out.push('- `tools/compare-insight.py`: unabhängige Python-Implementierung derselben Regeln; Dreifachvergleich Erwartung = Python = TypeScript (`npm run crosscheck`, Protokoll `out/crosscheck_insight.md`).');
  out.push('- Alle Texte liegen in sieben Sprachen vor; `tests/unit/i18n_seven.test.ts` prüft Schlüssel, Platzhalter, Sprachmischung und Glossar.');
  out.push('');
  return out.join('\n');
}

/** Bedingung und Begründung je Regel der geschützten Interpretation; Bedingungen lesen nur das PrivacySafeResult. */
export const PROTECTED_DOC: Readonly<Record<string, { readonly condition: string; readonly rationale: string }>> = {
  'P-LEVEL': { condition: 'Ein Jahr gewählt und dessen Niveau freigegeben; oder Zeitraum gewählt, nur das Niveau des Endjahres freigegeben.', rationale: 'Nur veröffentlichte, gerundete Niveaus werden genannt.' },
  'P-LEVELS': { condition: 'Zeitraum gewählt; Niveaus beider Endjahre freigegeben.', rationale: 'Beide Niveaus stehen nebeneinander; ein Δ wird daraus nicht gebildet (siehe P-DELTA, P-NA-DELTA).' },
  'P-DELTA': { condition: 'Δ zwischen den Endjahren freigegeben. Gerundetes Δ = 0 → Variante „unterhalb der Auflösung“; sonst Δ mit Einstufung aus dem gerundeten Wert und der ganzzahligen Toleranz ε (P-12).', rationale: 'Δ-Aussagen ausschließlich aus dem veröffentlichten Δ. Ein Δ wird nie aus zwei Niveaus berechnet, auch wenn beide freigegeben sind (E-17).' },
  'P-REL-DOWN': { condition: 'Einstufung Konvergenz.', rationale: 'Exakte Folgerung aus RPBD = Spannweite/Median ohne Beträge; was sich verändert hat, bleibt offen.' },
  'P-REL-UP': { condition: 'Einstufung Divergenz.', rationale: 'Spiegelbild von P-REL-DOWN.' },
  'P-REL-STABLE': { condition: 'Einstufung stabil.', rationale: 'Wie A-STAB in der Analystensicht (F-14): „stabil“ heißt nur |Δ| ≤ ε, keine Proportionalität.' },
  'P-REL-BELOW': { condition: 'Gerundetes Δ = 0.', rationale: 'Unterhalb der Auflösung wird keine Richtung behauptet und nicht „keine Veränderung“ gesagt (P-12).' },
  'P-EXP-DYN': { condition: 'Konvergenz oder Divergenz; Einzeldaten; dynamische Kohorte.', rationale: 'Nennt alle drei möglichen Erklärungen ohne Auswahl. Eine Auswahl würde Informationen über Spannweite, Median oder Zusammensetzung voraussetzen, die nicht freigegeben sind.' },
  'P-EXP-FIXED': { condition: 'Konvergenz oder Divergenz; feste Kohorte.', rationale: 'Zusammensetzung scheidet in der festen Kohorte aus; Ränder und Median bleiben als Hypothesen.' },
  'P-EXP-AGG': { condition: 'Konvergenz oder Divergenz; Aggregatmodus (nur mit Bestätigung freigegeben, P-07).', rationale: 'Ohne Einzeldaten keine Prüfung der Zusammensetzung.' },
  'P-NA-LEVEL': { condition: 'Ein Jahr gewählt; Niveau nicht freigegeben.', rationale: 'Kein Grund (Größe, Zusammensetzung, Bruch, Berechenbarkeit) wird genannt; sonst würde die Begründung selbst Informationen preisgeben (E-N7-10).' },
  'P-NA-DELTA': { condition: 'Zeitraum gewählt; Δ zwischen den Endjahren nicht freigegeben (unabhängig davon, ob beide Niveaus freigegeben sind).', rationale: 'Kein Ersatz-Δ aus Niveaus, kein Grund.' },
  'P-LIM-BREAK': { condition: 'Strukturbruchjahre b mit from < b ≤ to.', rationale: 'Strukturbrüche sind Teil der Freigabe (Gruppendefinition, keine Personendaten).' },
  'P-LIM-WITHHELD': { condition: 'Im gewählten Zeitraum ist mindestens ein Niveau oder ein benachbartes Δ nicht freigegeben.', rationale: 'Verhindert, dass Lücken in Tabellen oder Diagrammen als 0 oder als „keine Veränderung“ gelesen werden.' },
  'P-LIM-FIXED': { condition: 'Kohortensicht fest.', rationale: 'Die feste Kohorte beschreibt nicht die ganze Gruppe.' },
  'P-LIM-AGG': { condition: 'Aggregatmodus.', rationale: 'Grenze der Eingabeart.' },
  'P-SCEN': { condition: 'Szenario ausgewählt; Δ zum Ist-Jahr freigegeben. Gerundetes Δ = 0 → Variante „unterhalb der Auflösung“; sonst Richtung niedriger/höher.', rationale: 'Nur Prozentregeln ohne Neueinstellungen (E-N7-2); Szenario-Niveau nur, wenn freigegeben. Szenarien erhalten eine Richtung, keine Einstufung.' },
  'P-SCEN-NA': { condition: 'Szenario ausgewählt; Δ zum Ist-Jahr nicht freigegeben.', rationale: 'Wie P-NA-DELTA.' }
};

export function protectedRulesMd(): string {
  const de = DICTS.de.ui;
  const en = DICTS.en.ui;
  const out: string[] = [];
  out.push(`# RPBD INSIGHT – Geschützte Interpretation ${PROTECTED_INSIGHT_VERSION}`);
  out.push('');
  out.push('> Erzeugt mit `tsx tools/gen-docs.ts` aus `src/protected/insight.ts`, den Sprachkatalogen und dieser Vorlage. Nicht von Hand ändern; `tests/unit/docs.test.ts` prüft den Gleichstand.');
  out.push('');
  out.push('## 1. Grundsätze (Nachträge N7 und N8, Policy v1.3)');
  out.push('');
  out.push('- **Einzige Quelle ist das PrivacySafeResult** (Schicht `src/protected/`, Architekturtest): veröffentlichte gerundete Niveaus und Δ, Einstufung bzw. Richtung aus dem gerundeten Wert, Kohortensicht, Strukturbruchjahre, Freigabestatus. Die Interpretation der Analystensicht (`docs/INSIGHT_RULES.md`) wird nicht wiederverwendet.');
  out.push('- **Keine Rekonstruktion.** Δ-Aussagen nur aus veröffentlichtem Δ; kein Δ aus Niveaus; keine Aussage unterhalb der Auflösung.');
  out.push('- **Keine indirekte Offenlegung.** Bedingungen hängen nie von Gründen einer Unterdrückung, Gruppengrößen, Zu- und Abgängen, Spannweite, Median oder RPBD_Q ab. Diese Größen sind im Ergebnisobjekt nicht enthalten. Werte, die aus verschiedenen Gründen nicht freigegeben sind, ergeben dieselben Aussagen (Test).');
  out.push('- **Vier Teile** bleiben erhalten: Beobachtung, rechnerischer Zusammenhang, mögliche Erklärung, methodische Einschränkung; Reihenfolge je Gruppe in dieser Folge.');
  out.push('- **Im Zweifel keine Aussage.** Erklärungen werden nicht ausgewählt, sondern vollständig als Hypothesen genannt.');
  out.push(`- **Prompt.** Der KI-Prompt (${PROMPT_VERSION}) enthält dieselben veröffentlichten Werte, aber keine Aussagen dieses Regelwerks; die KI soll Beobachtungen, rechnerische Zusammenhänge, Hypothesen, Prüfmöglichkeiten, Grenzen und nächste Schritte selbst trennen.`);
  out.push('');
  out.push('## 2. Regeln');
  out.push('');
  out.push('| Regel | Teil | Bedingung |');
  out.push('|---|---|---|');
  for (const r of PROTECTED_RULES) out.push(`| ${r.id} | ${PART_DE[r.part]} | ${esc(PROTECTED_DOC[r.id]?.condition ?? '(fehlt)')} |`);
  out.push('');
  for (const r of PROTECTED_RULES) {
    out.push(`### ${r.id}`);
    out.push('');
    out.push(`- **Begründung:** ${PROTECTED_DOC[r.id]?.rationale ?? '(fehlt)'}`);
    for (const k of r.keys) {
      out.push(`- **DE** \`${k}\`: ${de[k]}`);
      out.push(`- **EN** \`${k}\`: ${en[k]}`);
    }
    out.push('');
  }
  out.push('## 3. Unbedingte Hinweise (fester Wortlaut, feste Reihenfolge; Policy P-21)');
  out.push('');
  out.push('Jede geschützte Ausgabe trägt diese Hinweise unabhängig von Daten und Einstufungen; bei ausgewählten Szenarien zusätzlich `protected.note.scenarios`.');
  out.push('');
  for (const k of [...UNCONDITIONAL_NOTES, 'protected.note.scenarios']) {
    out.push(`- **DE** \`${k}\`: ${de[k]}`);
    out.push(`- **EN** \`${k}\`: ${en[k]}`);
  }
  out.push('');
  out.push('## 4. Prüfung');
  out.push('');
  out.push('- `tests/protected/protected.test.ts`: Regeln und Teile, Einstufung nur aus gerundeten Werten, Testpaar E-17 (byteidentische Hinweise), indirekte Offenlegung (verschiedene Unterdrückungsgründe → identische Aussagen), keine versteckten Daten in Bericht, HTML, CSV, XLSX und Prompt.');
  out.push('- `tests/protected/outputs.test.ts`: Szenarien, feste Kohorte, Aggregatmodus, einzelnes Jahr, Auswahlbegrenzung.');
  out.push('- `tests/unit/docs.test.ts`: jede Regel ist dokumentiert, jeder Textschlüssel existiert in sieben Sprachen.');
  out.push('- `e2e/ap04.spec.ts`: Kommunikationsansicht und Berichte in sieben Sprachen.');
  out.push('');
  return out.join('\n');
}

export function glossaryMd(): string {
  const out: string[] = [];
  out.push(`# RPBD INSIGHT – Mehrsprachiges Fachglossar ${GLOSSARY_VERSION}`);
  out.push('');
  out.push('> Erzeugt mit `tsx tools/gen-docs.ts` aus `src/i18n/glossary.ts`. Nicht von Hand ändern.');
  out.push('');
  out.push('Eine Quelle für alle sieben Sprachen der Oberfläche. Die Sprachkataloge verwenden diese Begriffe; `tests/unit/i18n_seven.test.ts` prüft das an den genannten Katalogstellen (Wortstamm, damit Flexion erlaubt ist). Die Begriffe für HR, ES, NL, FR und IT sind vor einer Veröffentlichung durch muttersprachliche Fachleute zu prüfen.');
  out.push('');
  out.push(`| Kennung | ${LANG_CODES.map((l) => `${languageInfo(l).native} (${l})`).join(' | ')} | geprüft in |`);
  out.push(`|---|${LANG_CODES.map(() => '---').join('|')}|---|`);
  for (const g of GLOSSARY) out.push(`| ${g.id} | ${LANG_CODES.map((l) => esc(g.terms[l])).join(' | ')} | ${g.usedIn.map((k) => `\`${k}\``).join(', ')} |`);
  out.push('');
  out.push('## Zahlen- und Einheitenprofile');
  out.push('');
  out.push('Formate nach CLDR 48 (geprüft gegen `Intl` in `tests/unit/i18n.test.ts`). Prozentpunkt-Kürzel je Sprache aus dem Formatprofil; `tests/unit/i18n_seven.test.ts` prüft, dass die Kataloge genau dieses Kürzel verwenden.');
  out.push('');
  out.push('| Sprache | Dezimalzeichen | Gruppierung | Mindestgruppierung (Stellen) | Prozent | Prozentpunkt | Währung |');
  out.push('|---|---|---|---|---|---|---|');
  const show = (s: string): string => (s === ' ' ? 'geschütztes Leerzeichen' : s === ' ' ? 'schmales geschütztes Leerzeichen' : s === '' ? '(ohne)' : `„${s}“`);
  for (const l of LANG_CODES) {
    const n = languageInfo(l).number;
    const cur = n.currency === 'prefix' ? '€1' : n.currency === 'prefixSpaced' ? '€ 1' : '1 €';
    out.push(`| ${languageInfo(l).native} | ${show(n.decimal)} | ${show(n.group)} | ${n.minGroupingDigits} | 12${n.decimal}5${n.percentGap === '' ? '' : ' '}% | ${n.percentPoint.replace(/ /g, ' ')} | ${cur} |`);
  }
  out.push('');
  return out.join('\n');
}

/** Lizenzangaben für die Seite „Drittanbieter-Lizenzen“ (AP05): Versionen aus den installierten Paketen, Texte aus licenses/. */
export function licenseTextsTs(): string {
  const ver = (pkg: string): string => (JSON.parse(readFileSync(`node_modules/${pkg}/package.json`, 'utf8')) as { version: string }).version;
  const text = (f: string): string => readFileSync(`licenses/${f}`, 'utf8').replace(/\r\n/g, '\n');
  const shipped = [
    { name: 'Preact', pkg: 'preact', license: 'MIT', use: 'ui', file: 'preact-MIT.txt' },
    { name: 'fflate', pkg: 'fflate', license: 'MIT', use: 'zip', file: 'fflate-MIT.txt' },
    { name: 'Source Serif 4 Variable, Roman (Adobe; unmodified original font file from the npm package source-serif)', pkg: 'source-serif', license: 'SIL OFL 1.1', use: 'fontSerif', file: 'source-serif-4-OFL-1.1.txt' },
    { name: 'Source Sans 3 VF, Upright (Adobe; unmodified original font file from the npm package source-sans)', pkg: 'source-sans', license: 'SIL OFL 1.1', use: 'fontSans', file: 'source-sans-3-OFL-1.1.txt' }
  ].map((c) => ({ name: c.name, version: ver(c.pkg), license: c.license, use: c.use, file: c.file, text: text(c.file) }));
  const own = { name: 'RPBD INSIGHT', version: (JSON.parse(readFileSync('package.json', 'utf8')) as { version: string }).version, license: 'MIT', text: readFileSync('LICENSE', 'utf8').replace(/\r\n/g, '\n') };
  return `/* Erzeugt mit \`tsx tools/gen-docs.ts\` aus node_modules, LICENSE und licenses/. Nicht von Hand ändern. */\n\nexport interface ShippedComponent {\n  readonly name: string;\n  readonly version: string;\n  readonly license: string;\n  readonly use: 'ui' | 'zip' | 'fontSerif' | 'fontSans';\n  readonly file: string;\n  readonly text: string;\n}\n\nexport const SHIPPED: readonly ShippedComponent[] = ${JSON.stringify(shipped, null, 2)};\n\n/** Eigener Code (1.0.1): MIT, Text aus LICENSE. */\nexport const OWN: { readonly name: string; readonly version: string; readonly license: string; readonly text: string } = ${JSON.stringify(own, null, 2)};\n`;
}

/** Benutzerhandbuch (AP05 §7): docs/guide/USER_GUIDE.<lang>.md → src/ui/guideContent.ts; gleiche Gliederung in allen Sprachen. */
export function guideContentTs(): string {
  const docs: Record<string, GuideDoc> = {};
  for (const lang of LANG_CODES) docs[lang] = parseGuide(readFileSync(`docs/guide/USER_GUIDE.${lang}.md`, 'utf8'), `USER_GUIDE.${lang}.md`);
  const ref = guideShape(docs['en']!).join(' ');
  for (const lang of LANG_CODES) {
    const shape = guideShape(docs[lang]!).join(' ');
    if (shape !== ref) throw new Error(`USER_GUIDE.${lang}.md: Gliederung weicht von Englisch ab:\n${shape}\n${ref}`);
  }
  return `/* Erzeugt mit \`tsx tools/gen-docs.ts\` aus docs/guide/USER_GUIDE.<lang>.md. Nicht von Hand ändern. */\nimport type { LangCode } from '../i18n/languages';\nimport type { GuideDoc } from './guideTypes';\n\nexport const GUIDE: Readonly<Record<LangCode, GuideDoc>> = ${JSON.stringify(docs)};\n`;
}

const files: readonly [string, () => string][] = [
  ['docs/INSIGHT_RULES.md', insightRulesMd],
  ['docs/PROTECTED_RULES.md', protectedRulesMd],
  ['docs/GLOSSARY.md', glossaryMd],
  ['src/ui/licenseTexts.ts', licenseTextsTs],
  ['src/ui/guideContent.ts', guideContentTs]
];

if (process.argv[1]?.endsWith('gen-docs.ts')) {
  const check = process.argv.includes('--check');
  let stale = 0;
  for (const [path, gen] of files) {
    const text = gen();
    if (check) {
      const cur = readFileSync(path, 'utf8');
      if (cur !== text) {
        console.error(`veraltet: ${path}`);
        stale++;
      }
    } else writeFileSync(path, text);
  }
  if (stale) process.exit(1);
  console.log(check ? 'Dokumentation aktuell' : `geschrieben: ${files.map((f) => f[0]).join(', ')}`);
}
