/**
 * Tabula — shared type definitions.
 * One module under src/types keeps every feature talking the same language.
 */

/** Columnar dataset. Column values are plain strings; '' means empty/missing. */
export interface Column {
  /** Display name. Unique within a dataset (duplicates are suffixed on import). */
  name: string;
  /** One value per row. Length equals Dataset.rowCount. */
  values: string[];
}

export type DetectedEncoding = 'utf-8' | 'utf-8-bom' | 'utf-16le' | 'utf-16be' | 'unknown';

export interface DatasetMeta {
  fileName: string;
  fileSize: number;
  delimiter: string;
  hasHeader: boolean;
  encoding: DetectedEncoding;
  lineEnding: '\r\n' | '\n' | '\r' | 'mixed' | 'unknown';
  /** Column names exactly as they were imported (before any renames). */
  originalColumnNames: string[];
}

export interface Dataset {
  columns: Column[];
  rowCount: number;
  meta: DatasetMeta;
}

export type ParseWarningCode =
  | 'empty-file'
  | 'no-header-assumed'
  | 'duplicate-header'
  | 'ragged-rows'
  | 'empty-columns'
  | 'unclosed-quote'
  | 'delimiter-uncertain'
  | 'large-file'
  | 'bom-stripped';

export interface ParseWarning {
  code: ParseWarningCode;
  count?: number;
  /** Column or row context where meaningful. */
  detail?: string;
}

export interface ParseOptions {
  delimiter?: string;      // auto-detect when omitted
  hasHeader?: boolean;     // auto-detect when omitted
  previewOnly?: boolean;   // parse first N rows only
  previewRows?: number;
}

export interface ParseResult {
  dataset: Dataset;
  warnings: ParseWarning[];
  /** Rows actually parsed (equals rowCount unless previewOnly). */
  parsedRows: number;
}

/** Machine-readable quality finding. */
export type FindingSeverity = 'confirmed' | 'possible' | 'info';

export interface FindingExample {
  row: number;
  column: string;
  value: string;
}

export interface QualityFinding {
  rule: string;
  severity: FindingSeverity;
  column?: string;
  count: number;
  /** Sample row indexes (capped). */
  rows: number[];
  examples: FindingExample[];
  /** i18n key + params so the UI can translate. */
  messageKey: string;
  params?: Record<string, string | number>;
}

export type ColumnType = 'number' | 'text' | 'date' | 'boolean' | 'mixed' | 'empty';

export interface ColumnProfile {
  name: string;
  type: ColumnType;
  total: number;
  missing: number;
  unique: number;
  topValues: Array<{ value: string; count: number }>;
  minLength: number;
  maxLength: number;
  /** Numeric stats when type === 'number' (or numeric share ≥ 80%). */
  numeric?: {
    min: number;
    max: number;
    mean: number;
    median: number;
    invalidCount: number;
  };
  /** Date range when type === 'date'. */
  dates?: { min: string; max: string; invalidCount: number };
  /** 0..1 share of values that match the inferred type. */
  typeConfidence: number;
}

export interface QualityReportData {
  rowCount: number;
  columnCount: number;
  emptyCells: number;
  emptyRows: number;
  emptyColumns: number;
  duplicateRows: number;
  whitespaceIssues: number;
  findings: QualityFinding[];
  columns: ColumnProfile[];
  generatedAt: string;
}

/* ---------------------------------- cleaning ---------------------------------- */

export type CaseMode = 'upper' | 'lower' | 'title' | 'sentence';

export type CleaningOp =
  | { type: 'removeDuplicates'; columns?: string[] }
  | { type: 'trim'; columns?: string[] }
  | { type: 'normalizeSpaces'; columns?: string[] }
  | { type: 'changeCase'; mode: CaseMode; columns?: string[] }
  | { type: 'removeEmptyRows' }
  | { type: 'removeEmptyColumns' }
  | {
      type: 'findReplace';
      find: string;
      replace: string;
      columns?: string[];
      caseSensitive?: boolean;
      wholeCell?: boolean;
    }
  | { type: 'fillMissing'; value: string; columns: string[] }
  | { type: 'dropMissingRows'; columns?: string[] }
  | {
      type: 'fillMissingNumeric';
      strategy: 'mean' | 'median' | 'zero' | 'value';
      value?: string;
      columns: string[];
    }
  | {
      type: 'standardizeDates';
      columns: string[];
      outputFormat: 'iso' | 'dmy' | 'mdy';
    }
  | { type: 'validateEmail'; columns: string[]; action: 'reportOnly' | 'clearInvalid' | 'dropInvalidRows' }
  | { type: 'validateNumbers'; columns: string[]; action: 'reportOnly' | 'clearInvalid' | 'dropInvalidRows' }
  | {
      type: 'convertColumn';
      columns: string[];
      targetType: 'number' | 'text' | 'date';
      numberFormat?: 'plain' | 'trim-commas';
      dateFormat?: 'iso' | 'dmy' | 'mdy';
    }
  | { type: 'renameColumn'; from: string; to: string }
  | { type: 'reorderColumns'; order: string[] }
  | { type: 'splitColumn'; column: string; separator: string; into: string[] }
  | {
      type: 'mergeColumns';
      columns: string[];
      separator: string;
      into: string;
      keepOriginal: boolean;
    }
  | { type: 'removeColumns'; columns: string[] }
  | { type: 'selectColumns'; columns: string[] }
  | { type: 'removeRowsByValue'; column: string; value: string; caseSensitive?: boolean }
  | { type: 'replaceMissingInColumn'; column: string; value: string };

export interface OpPreviewSample {
  row: number;
  column: string;
  before: string;
  after: string;
}

export interface OpPreview {
  op: CleaningOp;
  affectedRows: number;
  unchangedRows: number;
  affectedColumns: string[];
  samples: OpPreviewSample[];
  warnings: string[];
  /** Human-readable i18n keys describing possible loss (e.g. rows dropped). */
  possibleDataLoss: string[];
}

export interface OpStats {
  rowsBefore: number;
  rowsAfter: number;
  colsBefore: number;
  colsAfter: number;
  cellsChanged: number;
}

/* ---------------------------------- history ---------------------------------- */

export interface HistoryEntry {
  op: CleaningOp;
  stats: OpStats;
  /** Epoch ms. */
  appliedAt: number;
  labelKey: string;
  labelParams?: Record<string, string | number>;
}

/* ---------------------------------- recipes ---------------------------------- */

export interface Recipe {
  /** Schema version. Only version 1 is accepted. */
  version: 1;
  name: string;
  description?: string;
  ops: CleaningOp[];
}

export type RecipeValidation =
  | { ok: true; recipe: Recipe }
  | { ok: false; errors: string[] };

/* ---------------------------------- export ---------------------------------- */

export interface ExportOptions {
  delimiter: string;
  quoting: 'minimal' | 'all';
  includeHeader: boolean;
  lineEnding: '\r\n' | '\n';
  bom: boolean;
  /** Subset + order of columns; undefined = all in dataset order. */
  columns?: string[];
  fileName: string;
  /** Guard against spreadsheet formula injection. Default true. */
  safeFormulas: boolean;
}

/* ---------------------------------- settings ---------------------------------- */

export type ThemeSetting = 'light' | 'dark' | 'system';
export type LanguageCode = 'en' | 'ur' | 'ar' | 'es' | 'fr' | 'de';

export interface AppSettings {
  theme: ThemeSetting;
  language: LanguageCode;
  safeFormulasDefault: boolean;
}
