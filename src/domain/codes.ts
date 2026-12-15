/**
 * Maschinenlesbare Codes. Die Engine liefert nur Codes; Texte kommen aus src/i18n (DE/EN).
 * Spez. v1 §4.5 + Nachtrag N1.
 */

/** Analyse-Gründe (reason codes) der Engine. */
export const REASON_CODES = [
  'INSUFFICIENT_N',
  'MISSING_BASE',
  'MISSING_COMPONENT',
  'NON_POSITIVE_MEDIAN',
  'INVALID_VALUE',
  'YEAR_GAP',
  'PREVIOUS_NOT_COMPUTABLE',
  'INTERVAL_INVALID',
  'COHORT_NOT_COMPARABLE',
  'COHORT_LOW_COVERAGE',
  'COMPOSITION_CHANGED',
  'GROUP_DEFINITION_CHANGED',
  'QUANTILE_N_TOO_SMALL',
  'EXTREME_TREND_DIVERGENCE',
  'AGGREGATE_MODE_LIMITATION',
  'AGGREGATE_INCONSISTENT',
  'PRIVACY_SUPPRESSED',
  'PRIVACY_COMPLEMENTARY'
] as const;
export type ReasonCode = (typeof REASON_CODES)[number];

/** Import- und Validierungscodes. */
export const IMPORT_CODES = [
  // Datei und Container
  'FILE_EMPTY',
  'FILE_TOO_LARGE',
  'FILE_FORMAT_UNKNOWN',
  'FILE_FORMAT_LEGACY_XLS',
  'ZIP_CORRUPT',
  'ZIP_ENCRYPTED',
  'ZIP_UNSUPPORTED_METHOD',
  'ZIP64_UNSUPPORTED',
  'ZIP_MULTIDISK_UNSUPPORTED',
  'ZIP_TOO_MANY_ENTRIES',
  'ZIP_DUPLICATE_ENTRY',
  'ZIP_ENTRY_TOO_LARGE',
  'ZIP_TOTAL_TOO_LARGE',
  'ZIP_CRC_MISMATCH',
  'ZIP_SIZE_MISMATCH',
  'ZIP_HEADER_MISMATCH',
  // XML
  'XML_MALFORMED',
  'XML_DTD_NOT_ALLOWED',
  'XML_ENTITY_UNKNOWN',
  'XML_ENCODING_UNSUPPORTED',
  'XML_TOO_DEEP',
  'XML_TOO_LARGE',
  // XLSX
  'XLSX_PART_MISSING',
  'XLSX_MACRO_WORKBOOK',
  'XLSX_NO_SHEETS',
  'XLSX_SHEET_NOT_FOUND',
  'XLSX_EXTERNAL_LINKS_IGNORED',
  'XLSX_EXTERNAL_RELATIONSHIP_IGNORED',
  'XLSX_CELL_REF_INVALID',
  'XLSX_DUPLICATE_CELL',
  'CELL_LIMIT_EXCEEDED',
  'CELL_FORMULA',
  'CELL_ERROR',
  'CELL_BOOLEAN',
  'CELL_DATE',
  'CELL_UNSUPPORTED_TYPE',
  'CELL_FLOAT_ARTIFACT_ROUNDED',
  // CSV
  'CSV_INVALID_UTF8',
  'CSV_UNTERMINATED_QUOTE',
  'CSV_RAGGED_ROW',
  'CSV_DELIMITER_UNCLEAR',
  'CSV_MALFORMED_QUOTE',
  // Tabelle
  'HEADER_NOT_FOUND',
  'HEADER_DUPLICATE',
  'COLUMN_IGNORED',
  'ROW_LIMIT_EXCEEDED',
  'GROUP_MISSING',
  'GROUP_INVALID',
  'GROUP_ID_LABEL_CONFLICT',
  'GROUP_NEAR_DUPLICATE',
  'ID_MISSING',
  'ID_INVALID',
  'ID_NUMERIC_CELL',
  'ID_LOOKS_LIKE_NAME',
  'YEAR_INVALID',
  'YEAR_OUT_OF_RANGE',
  'AMOUNT_INVALID',
  'AMOUNT_AMBIGUOUS',
  'AMOUNT_TOO_MANY_DECIMALS',
  'AMOUNT_OUT_OF_RANGE',
  'CURRENCY_NOT_SUPPORTED',
  'BASE_MISSING',
  'BASE_NON_POSITIVE',
  'ALLOWANCE_NEGATIVE',
  'ALLOWANCE_UNKNOWN',
  'AMOUNT_IMPLAUSIBLE',
  'DUPLICATE_KEY',
  'ID_MULTI_GROUP_SAME_YEAR',
  'ID_GROUP_CHANGE',
  'LOCALE_CONFLICT',
  'LEGACY_BLOCK_FORMAT',
  'LEGACY_BLOCK_AMBIGUOUS',
  'LEGACY_SUM_COLUMN_IGNORED',
  'MERGE_CONFLICT',
  'ISSUES_TRUNCATED',
  'IMPORT_INCONSISTENT',
  'PROJECT_INVALID'
] as const;
export type ImportCode = (typeof IMPORT_CODES)[number];

export type Severity = 'error' | 'warning' | 'info';

export interface ImportIssue {
  readonly code: ImportCode;
  readonly severity: Severity;
  /** 1-basierte Zeile in der Quelle (Tabellenzeile bzw. CSV-Zeile), falls zuordenbar. */
  readonly row?: number;
  /** Spaltenbezeichnung (z. B. "D" oder Kopfzeilentext). */
  readonly column?: string;
  readonly sheet?: string;
  /** Parameter für die Lokalisierung, niemals Gehaltswerte. */
  readonly params?: Readonly<Record<string, string | number>>;
}
