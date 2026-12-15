/**
 * Tabellenstruktur → validierte Beobachtungen (Spez. §3.2, §3.5; Policy D-01 … D-11).
 * Langformat (Primärformat) und Legacy-Blockformat (nur eindeutig erkennbar, getestet).
 */
import type { ImportCode, ImportIssue } from '../domain/codes';
import type { GroupMeta, IdMode, Observation } from '../domain/types';
import { ImportError, IssueCollector, LIMITS, cellAt, columnName, isBlank, issue, rowEntries, rowIsBlank, type Cell, type Grid, type Limits } from './base';
import { localeEvidence, parseAmountCell, parseIdCell, parseLabelCell, parseYearCell, type NumberLocale } from './values';

export type Field = 'group' | 'groupId' | 'id' | 'year' | 'base' | 'allowance';

/** Normalisierte Kopfzeilen-Synonyme (DE/EN). Exakter Vergleich nach Normalisierung, keine Teilstring-Treffer. */
const HEADER_SYNONYMS: Record<Field, readonly string[]> = {
  group: ['gruppe', 'vergleichsgruppe', 'group', 'comparison group'],
  groupId: ['gruppen-id', 'gruppenid', 'gruppen id', 'group id', 'group-id', 'groupid'],
  id: ['mitarbeiter-id', 'mitarbeiterid', 'mitarbeiter id', 'mitarbeiterin', 'pseudonym', 'id', 'employee id', 'employee-id', 'employeeid', 'person id'],
  year: ['jahr', 'kalenderjahr', 'year', 'calendar year'],
  base: ['grundgehalt', 'grundentgelt', 'gehalt', 'base salary', 'base pay'],
  allowance: ['zulagen', 'zulage', 'immaterielle zulagen', 'geldwerte vorteile', 'allowances', 'allowance', 'additional pay']
};

export function normalizeHeader(s: string): string {
  return s
    .toLowerCase()
    .replace(/\(?\b(in\s+)?eur\)?|€/g, '')
    .replace(/\bp\.\s?a\.?/g, '')
    .replace(/[\s ]+/g, ' ')
    .replace(/[:;.]+$/g, '')
    .trim();
}

function fieldOf(header: string): Field | null {
  const n = normalizeHeader(header);
  for (const [f, syn] of Object.entries(HEADER_SYNONYMS) as [Field, readonly string[]][]) if (syn.includes(n)) return f;
  return null;
}

const cellText = (c: Cell): string => (c.kind === 'text' ? c.text : c.kind === 'number' ? c.raw : '');

export interface HeaderMap {
  readonly headerRow: number; // Index in grid.rows
  readonly columns: Readonly<Partial<Record<Field, number>>>;
  readonly ignored: readonly string[];
}

/** Sucht die Kopfzeile in den ersten 10 nicht leeren Zeilen. */
export function findHeader(grid: Grid): { map: HeaderMap; issues: ImportIssue[] } | null {
  const maxScan = Math.min(grid.rows.length, 10);
  for (let r = 0; r < maxScan; r++) {
    const cols: Partial<Record<Field, number>> = {};
    const issues: ImportIssue[] = [];
    const ignored: string[] = [];
    let dup = false;
    for (const [c, cell] of rowEntries(grid, r)) {
      const t = cellText(cell).trim();
      if (t === '') continue;
      const f = fieldOf(t);
      if (f === null) {
        ignored.push(t);
        continue;
      }
      if (cols[f] !== undefined) dup = true;
      cols[f] = c;
    }
    const required: Field[] = ['group', 'id', 'year', 'base'];
    if (required.every((f) => cols[f] !== undefined)) {
      if (dup) throw new ImportError('HEADER_DUPLICATE', undefined, { row: grid.rowNumbers[r]! });
      for (const name of ignored) issues.push(issue('COLUMN_IGNORED', 'info', { row: grid.rowNumbers[r]!, column: name }));
      return { map: { headerRow: r, columns: cols, ignored }, issues };
    }
  }
  return null;
}

/** Einheitlicher Rohdatensatz vor der Validierung (aus Langformat oder Legacy-Block). */
export interface RawRecord {
  readonly row: number;
  readonly group: Cell;
  readonly groupId: Cell | null;
  readonly id: Cell;
  readonly year: Cell;
  readonly base: Cell;
  /** null = Spalte nicht vorhanden. */
  readonly allowance: Cell | null;
  readonly columns: Readonly<Record<'group' | 'id' | 'year' | 'base' | 'allowance', string>>;
}

export function recordsFromLongFormat(grid: Grid, map: HeaderMap): { records: RawRecord[]; issues: ImportIssue[] } {
  const col = map.columns;
  const name = (f: Field): string => (col[f] !== undefined ? columnName(col[f]!) : '');
  const columns = { group: name('group'), id: name('id'), year: name('year'), base: name('base'), allowance: name('allowance') };
  const mapped = new Set(Object.values(col));
  const headerCols = new Set(rowEntries(grid, map.headerRow).filter(([, c]) => !isBlank(c)).map(([c]) => c));
  const strayCols = new Map<number, number>(); // Datenzellen in Spalten ohne Kopfzeile → Spalte, erste Zeile
  const out: RawRecord[] = [];
  for (let r = map.headerRow + 1; r < grid.rows.length; r++) {
    if (rowIsBlank(grid, r)) continue;
    for (const [c, cell] of rowEntries(grid, r)) {
      if (!mapped.has(c) && !headerCols.has(c) && !isBlank(cell) && !strayCols.has(c)) strayCols.set(c, grid.rowNumbers[r]!);
    }
    out.push({
      row: grid.rowNumbers[r]!,
      group: cellAt(grid, r, col.group!),
      groupId: col.groupId !== undefined ? cellAt(grid, r, col.groupId) : null,
      id: cellAt(grid, r, col.id!),
      year: cellAt(grid, r, col.year!),
      base: cellAt(grid, r, col.base!),
      allowance: col.allowance !== undefined ? cellAt(grid, r, col.allowance) : null,
      columns
    });
  }
  // Werte in Spalten ohne Kopfzeile werden nicht übernommen, aber offen gemeldet (keine stille Auslassung)
  const issues = [...strayCols.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([c, row]) => issue('COLUMN_IGNORED', 'info', { row, column: columnName(c), params: { reason: 'noHeader' } }));
  return { records: out, issues };
}

const textOf = (c: Cell): string => (c.kind === 'text' ? c.text.trim() : '');

/**
 * Legacy-Blockformat (Berechnungsbeispiel): Gruppe:-Zeile, Kalenderjahr-Zeile (Jahre im 3-Spalten-Raster),
 * Kopfzeile MitarbeiterIn | Gehalt p.a. | Zulagen | Summe, Personenzeilen bis Leerzeile/„Berechnungen“.
 * Jede Abweichung vom Raster → LEGACY_BLOCK_AMBIGUOUS. Summenspalten werden ignoriert und neu berechnet.
 */
export function recordsFromLegacyBlocks(grid: Grid): { records: RawRecord[]; issues: ImportIssue[] } | null {
  const issues: ImportIssue[] = [];
  const records: RawRecord[] = [];
  let blocks = 0;
  for (let r = 0; r < grid.rows.length; r++) {
    const entries = rowEntries(grid, r);
    const gi = entries.find(([, c]) => /^(vergleichs)?gruppe:?$/i.test(textOf(c)) && textOf(c).endsWith(':'))?.[0] ?? -1;
    if (gi < 0) continue;
    blocks++;
    const labelCol = entries.find(([i, c]) => i > gi && textOf(c) !== '')?.[0] ?? -1;
    const fail = (): never => {
      throw new ImportError('LEGACY_BLOCK_AMBIGUOUS', undefined, { row: grid.rowNumbers[r]! });
    };
    if (labelCol < 0) fail();
    const groupCell = cellAt(grid, r, labelCol);
    // Kalenderjahr-Zeile
    let yr = r + 1;
    while (yr < grid.rows.length && rowEntries(grid, yr).every(([, c]) => c.kind === 'empty')) yr++;
    const yentries = yr < grid.rows.length ? rowEntries(grid, yr) : [];
    const ycol = yentries.find(([, c]) => /^(kalender)?jahr$/i.test(textOf(c)))?.[0] ?? -1;
    if (ycol < 0) fail();
    const yearCols: number[] = yentries.filter(([i, c]) => i > ycol && c.kind !== 'empty').map(([i]) => i);
    if (yearCols.length === 0) fail();
    for (let k = 1; k < yearCols.length; k++) if (yearCols[k]! - yearCols[k - 1]! !== 3) fail();
    // Kopfzeile
    const hr = yr + 1;
    if (hr >= grid.rows.length || !/^mitarbeiter/i.test(textOf(cellAt(grid, hr, ycol)))) fail();
    for (const c of yearCols) {
      if (!/gehalt/i.test(textOf(cellAt(grid, hr, c))) || !/zulage/i.test(textOf(cellAt(grid, hr, c + 1)))) fail();
      if (/summe/i.test(textOf(cellAt(grid, hr, c + 2)))) {
        if (!issues.some((x) => x.code === 'LEGACY_SUM_COLUMN_IGNORED')) issues.push(issue('LEGACY_SUM_COLUMN_IGNORED', 'info'));
      }
    }
    // Personenzeilen
    let p = hr + 1;
    let persons = 0;
    for (; p < grid.rows.length; p++) {
      const idCell = cellAt(grid, p, ycol);
      const t = textOf(idCell);
      if (idCell.kind === 'empty' || /^(berechnung|max|min|median|mittelwert|summe|rge|rpbd|δ|Δ|gruppe)/i.test(t)) break;
      persons++;
      for (const c of yearCols) {
        const base = cellAt(grid, p, c);
        const allowance = cellAt(grid, p, c + 1);
        if (base.kind === 'empty' && allowance.kind === 'empty') continue; // keine Beobachtung
        records.push({
          row: grid.rowNumbers[p]!,
          group: groupCell,
          groupId: null,
          id: idCell,
          year: cellAt(grid, yr, c),
          base,
          allowance,
          columns: { group: columnName(labelCol), id: columnName(ycol), year: columnName(c), base: columnName(c), allowance: columnName(c + 1) }
        });
      }
    }
    if (persons === 0) fail();
    r = p;
  }
  if (blocks === 0) return null;
  issues.unshift(issue('LEGACY_BLOCK_FORMAT', 'info', { params: { blocks } }));
  return { records, issues };
}

export interface ValidationOptions {
  readonly locale: NumberLocale;
  readonly idMode: IdMode;
  readonly sheet?: string;
}

export interface ValidationResult {
  readonly observations: Observation[];
  readonly groups: GroupMeta[];
  readonly issues: ImportIssue[];
  /** Vollständige Zahl der Fehler (unabhängig vom Anzeigelimit, F-01). */
  readonly errorCount: number;
  readonly counts: Readonly<Record<'error' | 'warning' | 'info', number>>;
  readonly suggestedIdMode: IdMode | null;
  readonly suggestedLocale: NumberLocale | null;
}

const IMPLAUSIBLE_LOW = 100_000n; // 1.000 €
const IMPLAUSIBLE_HIGH = 1_000_000_000n; // 10 Mio. €

export function validateRecords(records: readonly RawRecord[], opts: ValidationOptions, limits: Limits = LIMITS): ValidationResult {
  const collector = new IssueCollector(limits.issues);
  const sheet = opts.sheet !== undefined ? { sheet: opts.sheet } : {};
  // Jede Meldung wird gezählt; nur die Anzeige ist begrenzt (F-01)
  const add = (code: ImportCode, severity: ImportIssue['severity'], row: number, column?: string, params?: Record<string, string | number>): void => {
    collector.add(issue(code, severity, { row, ...(column ? { column } : {}), ...sheet, ...(params ? { params } : {}) }));
  };
  if (records.length > limits.dataRows) throw new ImportError('ROW_LIMIT_EXCEEDED', { limit: limits.dataRows });

  // Locale-Vorschlag aus allen Text-Betragszellen
  let evDe = 0;
  let evEn = 0;
  for (const rec of records) {
    for (const c of [rec.base, rec.allowance]) {
      if (c?.kind !== 'text') continue;
      const ev = localeEvidence(c.text);
      if (ev.de && !ev.en) evDe++;
      if (ev.en && !ev.de) evEn++;
    }
  }
  const suggestedLocale: NumberLocale | null = evDe > 0 && evEn === 0 ? 'de' : evEn > 0 && evDe === 0 ? 'en' : null;
  if (evDe > 0 && evEn > 0) collector.add(issue('LOCALE_CONFLICT', 'warning', { params: { de: evDe, en: evEn } }));

  const observations: Observation[] = [];
  const groups = new Map<string, GroupMeta>();
  const labelsLower = new Map<string, string>();
  const keySeen = new Map<string, number>(); // Gruppe|ID|Jahr → Zeile
  const idYearGroup = new Map<string, { group: string; row: number }>(); // ID|Jahr → Gruppe
  let unknownAllowance = 0;
  let firstUnknownRow = 0;
  let multiGroup = false;

  for (const rec of records) {
    const g = parseLabelCell(rec.group, 120);
    const id = parseIdCell(rec.id);
    const y = parseYearCell(rec.year);
    const b = parseAmountCell(rec.base, opts.locale);
    const z = rec.allowance === null ? ({ ok: true, value: null } as const) : parseAmountCell(rec.allowance, opts.locale);
    let gk: string | null = null;
    if (!g.ok) add(g.code, 'error', rec.row, rec.columns.group, g.params as Record<string, string | number>);
    if (rec.groupId !== null) {
      const gid = parseLabelCell(rec.groupId, 64);
      if (!gid.ok) add(gid.code === 'GROUP_MISSING' ? 'GROUP_MISSING' : 'GROUP_INVALID', 'error', rec.row, 'Gruppen-ID');
      else gk = gid.value;
    }
    if (g.ok) gk ??= g.value;
    if (!id.ok) add(id.code, 'error', rec.row, rec.columns.id);
    else if (id.note) add(id.note, 'warning', rec.row, rec.columns.id);
    if (!y.ok) add(y.code, 'error', rec.row, rec.columns.year, y.params as Record<string, string | number>);
    let base: bigint | null = null;
    if (!b.ok) add(b.code, 'error', rec.row, rec.columns.base, b.params as Record<string, string | number>);
    else {
      if (b.note) add(b.note, 'info', rec.row, rec.columns.base);
      if (b.value === null) add('BASE_MISSING', 'error', rec.row, rec.columns.base);
      else if (b.value <= 0n) add('BASE_NON_POSITIVE', 'error', rec.row, rec.columns.base);
      else {
        base = b.value;
        if (base < IMPLAUSIBLE_LOW || base > IMPLAUSIBLE_HIGH) add('AMOUNT_IMPLAUSIBLE', 'warning', rec.row, rec.columns.base);
      }
    }
    let allowance: bigint | null = null;
    let allowanceOk = true;
    if (!z.ok) {
      allowanceOk = false;
      add(z.code, 'error', rec.row, rec.columns.allowance, z.params as Record<string, string | number>);
    } else {
      if ('note' in z && z.note) add(z.note, 'info', rec.row, rec.columns.allowance);
      if (z.value !== null && z.value < 0n) {
        allowanceOk = false;
        add('ALLOWANCE_NEGATIVE', 'error', rec.row, rec.columns.allowance);
      } else allowance = z.value;
      if (z.value === null) {
        unknownAllowance++;
        firstUnknownRow ||= rec.row;
      }
    }
    if (!(g.ok && gk !== null && id.ok && y.ok && base !== null && allowanceOk)) continue;

    // Gruppen und Bezeichnungen
    const existing = groups.get(gk);
    if (existing && existing.label !== g.value) add('GROUP_ID_LABEL_CONFLICT', 'error', rec.row, rec.columns.group);
    if (!existing) {
      groups.set(gk, { key: gk, label: g.value });
      const lower = g.value.toLowerCase();
      const prev = labelsLower.get(lower);
      if (prev !== undefined && prev !== g.value) add('GROUP_NEAR_DUPLICATE', 'warning', rec.row, rec.columns.group);
      labelsLower.set(lower, g.value);
    }
    // Eindeutiger Schlüssel Gruppe + Jahr + ID (I01)
    const key = `${gk}\u0000${id.value}\u0000${y.value}`;
    const prevRow = keySeen.get(key);
    if (prevRow !== undefined) {
      add('DUPLICATE_KEY', 'error', rec.row, rec.columns.id, { firstRow: prevRow });
      continue;
    }
    keySeen.set(key, rec.row);
    // Gleiche ID in mehreren Gruppen im selben Jahr (E-07)
    const iy = `${id.value}\u0000${y.value}`;
    const other = idYearGroup.get(iy);
    if (other && other.group !== gk) {
      multiGroup = true;
      if (opts.idMode === 'global') add('ID_MULTI_GROUP_SAME_YEAR', 'error', rec.row, rec.columns.id, { firstRow: other.row });
    } else if (!other) idYearGroup.set(iy, { group: gk, row: rec.row });

    observations.push({
      groupKey: gk,
      employeeId: id.value,
      year: y.value,
      baseCents: base,
      allowanceCents: allowance,
      source: { row: rec.row, ...sheet }
    });
  }
  if (unknownAllowance > 0) collector.add(issue('ALLOWANCE_UNKNOWN', 'info', { params: { count: unknownAllowance, firstRow: firstUnknownRow } }));

  // Gruppenwechsel nur bei globalen IDs ausweisen
  if (opts.idMode === 'global' && !multiGroup) {
    const byId = new Map<string, Map<number, string>>();
    for (const o of observations) {
      let m = byId.get(o.employeeId);
      if (!m) byId.set(o.employeeId, (m = new Map()));
      m.set(o.year, o.groupKey);
    }
    let changes = 0;
    for (const m of byId.values()) {
      const ys = [...m.keys()].sort((a, b) => a - b);
      for (let i = 1; i < ys.length; i++) if (m.get(ys[i]!) !== m.get(ys[i - 1]!)) changes++;
    }
    if (changes > 0) collector.add(issue('ID_GROUP_CHANGE', 'info', { params: { count: changes } }));
  }

  observations.sort((a, b) =>
    a.groupKey < b.groupKey ? -1 : a.groupKey > b.groupKey ? 1 : a.year - b.year || (a.employeeId < b.employeeId ? -1 : a.employeeId > b.employeeId ? 1 : 0)
  );
  return {
    observations,
    groups: [...groups.values()].sort((a, b) => (a.key < b.key ? -1 : 1)),
    issues: collector.issues(),
    errorCount: collector.errorCount,
    counts: { ...collector.counts },
    suggestedIdMode: multiGroup ? 'perGroup' : null,
    suggestedLocale
  };
}
