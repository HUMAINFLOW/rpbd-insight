/**
 * Zentrale Projektgrenzen (AP02.1, F-07; Nachtrag N4). Eine Quelle für alle Eingangswege:
 * Import (Vorschau und Übernahme), Zusammenführen, manuelle Erfassung, Projektdatei (Speichern und Öffnen), Aggregatmodus.
 * `validateProject` und `validateAggregates` prüfen diese Grenzen; jeder gültige Zustand ist damit auch speicher- und
 * wieder öffnungsfähig. Die Größengrenze der Projektdatei wird aus diesen Werten hergeleitet (siehe unten).
 */
import { YEAR_MAX, YEAR_MIN } from './types';

export const PROJECT_LIMITS = Object.freeze({
  /** Beobachtungen je Projekt (= Datenzeilen je Importdatei, E-13). */
  observations: 50_000,
  /** Vergleichsgruppen je Projekt (Vereinigung aus Gruppenmetadaten und Beobachtungen). */
  groups: 1_000,
  /** Zeichen für Gruppenschlüssel und -bezeichnung. */
  groupKeyChars: 120,
  /** Zeichen für Mitarbeiter-IDs (Pseudonyme). */
  idChars: 64,
  /** Zeichen für Beschreibung und Zuordnungsgrundlage einer Gruppe. */
  groupTextChars: 2_000,
  /** Strukturbrüche je Gruppe: eindeutige Jahre im Bereich YEAR_MIN..YEAR_MAX. */
  definitionBreaks: YEAR_MAX - YEAR_MIN + 1,
  /** Aggregatzeilen und Aggregatgruppen. */
  aggregateRows: 5_000,
  aggregateGroups: 1_000,
  /** Größte Stückzahl n in einer Aggregatzeile. */
  aggregateN: 1_000_000,
  /** Gespeicherte Szenarien je Projekt (AP03, Nachtrag N5). */
  scenarios: 20,
  /** Hypothetische Neueinstellungen je Szenario. */
  hiresPerScenario: 200,
  /** Zeichen für den Szenarionamen. */
  scenarioNameChars: 120
});

/**
 * Grenzen des Freigabeprotokolls in der Projektdatei (AP04, Nachtrag N7, Entscheidung E-N7-1). Wird eine Grenze
 * erreicht, lehnt der Privacy-Filter neue Freigaben ab, bis das Protokoll ausdrücklich zurückgesetzt wird.
 * Protokollschlüssel verwenden neutrale Gruppencodes (G01 …) und sind höchstens LEDGER_KEY_CHARS Zeichen lang.
 */
export const LEDGER_LIMITS = Object.freeze({ releases: 100, values: 150_000, nodes: 150_000, protected: 150_000, codes: 9_999 });
export const LEDGER_KEY_CHARS = 80;

/** Parametergrenzen der Szenarioregeln (AP03): nur Erhöhungen (Entscheidung N5). */
export const SCENARIO_RULE_LIMITS = Object.freeze({
  /** Prozentuale Erhöhung in Basispunkten (1 bp = 0,01 %): 1 bp bis 100 %. */
  maxBasisPoints: 10_000,
  /** Absolute Erhöhung je Person: bis 1.000.000,00 € p. a. = 10^8 Cent. */
  maxAbsoluteCents: 100_000_000n
});

/** Betragsobergrenze: 10^12 € = 10^14 Cent (15 Dezimalstellen). */
export const MAX_AMOUNT_DIGITS = 15;

/**
 * Obere Schranke der UTF-8-Größe einer Projektdatei aus `serializeWorkbook` für JEDEN Zustand innerhalb der Grenzen.
 * Herleitung (Bytes): jedes Zeichen eines Textfelds kostet höchstens 3 Byte (BMP-Zeichen in UTF-8; Anführungszeichen und
 * Backslash werden als 2 Byte maskiert; Steuerzeichen und einzelne Surrogate sind unzulässig, Zeichen außerhalb der BMP
 * zählen als 2 Zeichen à 2 Byte). Dazu ein großzügiger fester Anteil für Feldnamen, Einrückung und Zahlen je Eintrag.
 * Ein Test serialisiert einen Zustand an allen Grenzen mit ungünstigsten Zeichen und prüft: Größe ≤ Schranke, Öffnen ok.
 */
export function maxProjectFileBytes(): number {
  const L = PROJECT_LIMITS;
  const perObservation = 3 * (L.groupKeyChars + L.idChars) + 2 * MAX_AMOUNT_DIGITS + 160;
  const perGroup = 3 * (2 * L.groupKeyChars + 2 * L.groupTextChars) + L.definitionBreaks * 16 + 200;
  const perAggregate = 3 * L.groupKeyChars + 3 * (MAX_AMOUNT_DIGITS + 1) + 200;
  // Szenario (AP03): Name, Fingerabdruck, je Gruppe Schlüssel + Regel, je Neueinstellung Gruppe, ID und zwei Beträge
  const perScenarioGroup = 3 * L.groupKeyChars + MAX_AMOUNT_DIGITS + 120;
  const perHire = 3 * L.groupKeyChars + 2 * MAX_AMOUNT_DIGITS + 160;
  const perScenario = 3 * L.scenarioNameChars + 64 + 400 + L.groups * perScenarioGroup + L.hiresPerScenario * perHire;
  // Freigabeprotokoll und -konfiguration (AP04): Schlüssel ≤ LEDGER_KEY_CHARS Zeichen, \u001f als 6 Zeichen maskiert
  const key = LEDGER_KEY_CHARS + 6;
  const perValue = key + 60;
  const perNode = key + 64 + 60;
  const perProtected = key + 20;
  const groupRefs = L.groups + L.aggregateGroups;
  const perRelease = 400 + groupRefs * 10;
  // Codes und Sichten auch historischer Gruppen (F-17), höchstens LEDGER_LIMITS.codes
  const ledgerFixed = LEDGER_LIMITS.codes * (3 * L.groupKeyChars + 40) /* Codes */ + LEDGER_LIMITS.codes * (3 * L.groupKeyChars + 80) /* Sichten */;
  const configBytes = 600 + groupRefs * (3 * L.groupKeyChars + 20) * 3 + L.scenarios * 20;
  const privacy = 1_024 + ledgerFixed + configBytes + LEDGER_LIMITS.releases * perRelease + LEDGER_LIMITS.values * perValue + LEDGER_LIMITS.nodes * perNode + LEDGER_LIMITS.protected * perProtected;
  const header = 4_096;
  return header + L.observations * perObservation + L.groups * perGroup + L.aggregateRows * perAggregate + L.scenarios * perScenario + privacy;
}

/** Größengrenze beim Öffnen: Schranke aufgerundet auf volle MiB. */
export const MAX_PROJECT_FILE_BYTES = Math.ceil(maxProjectFileBytes() / 1_048_576) * 1_048_576;
