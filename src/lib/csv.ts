/**
 * CSV parsing and detection utilities.
 * Pure functions over text/bytes; safe for main thread and workers.
 *
 * Implementation note: parsing uses Papa Parse (bundled) with conservative
 * settings; detection helpers are hand-rolled so behavior is testable and
 * explainable.
 */
import Papa from 'papaparse';
import type {
  Dataset,
  DetectedEncoding,
  ParseOptions,
  ParseResult,
  ParseWarning,
  Column,
} from '../types';

const DEFAULT_PREVIEW_ROWS = 200;

export interface DelimiterGuess {
  delimiter: string;
  confident: boolean;
}

/** Candidate delimiters tried during auto-detection, in priority order. */
const DELIMITER_CANDIDATES = [',', ';', '\t', '|'];

/**
 * Estimate the field delimiter by counting candidates outside quoted fields on
 * the first few lines. Confident when the best candidate appears at least once
 * per line and clearly beats the runner-up.
 */
export function detectDelimiter(text: string): DelimiterGuess {
  const lines = text.split('\n').filter((l) => l.length > 0).slice(0, 10);
  if (lines.length === 0) return { delimiter: ',', confident: false };

  const counts: Record<string, number[]> = {};
  for (const d of DELIMITER_CANDIDATES) counts[d] = [];

  for (const line of lines) {
    const outside = stripQuotes(line);
    for (const d of DELIMITER_CANDIDATES) {
      counts[d]!.push(outside.split(d).length - 1);
    }
  }

  let best = ',';
  let bestScore = -1;
  let secondScore = -1;
  for (const d of DELIMITER_CANDIDATES) {
    const perLine = counts[d]!;
    const total = perLine.reduce((a, b) => a + b, 0);
    const consistent = perLine.filter((c) => c > 0).length === perLine.length;
    // score: consistent per-line hits dominate raw totals
    const score = consistent ? total * 2 : total;
    if (score > bestScore) {
      secondScore = bestScore;
      bestScore = score;
      best = d;
    } else if (score > secondScore) {
      secondScore = score;
    }
  }

  const bestPerLine = counts[best]!;
  const consistent = bestPerLine.every((c) => c > 0);
  const confident = consistent && (bestScore >= 2 * Math.max(secondScore, 1) || lines.length >= 3 && consistent);
  return { delimiter: best, confident };
}

/** Remove quoted segments so delimiter counting is not fooled by field content. */
function stripQuotes(line: string): string {
  let out = '';
  let inQuotes = false;
  for (const ch of line) {
    if (ch === '"') inQuotes = !inQuotes;
    else if (!inQuotes) out += ch;
  }
  return out;
}

/**
 * Header heuristic: a header row has all non-empty, unique, non-numeric cells.
 */
export function detectHasHeader(rows: string[][]): boolean {
  const first = rows[0];
  if (!first || first.length === 0) return false;
  if (first.some((c) => c.trim() === '')) return false;
  const set = new Set(first.map((c) => c.trim().toLowerCase()));
  if (set.size !== first.length) return false;
  return first.every((c) => !isNumericLike(c));
}

function isNumericLike(v: string): boolean {
  const s = v.trim().replace(/,/g, '');
  return s !== '' && !Number.isNaN(Number(s));
}

/** Detect the byte order mark / encoding of raw file bytes. */
export function detectEncoding(bytes: Uint8Array): DetectedEncoding {
  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) return 'utf-8-bom';
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) return 'utf-16le';
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) return 'utf-16be';
  // Strict UTF-8 validation; anything else is reported as unknown.
  try {
    new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    return 'utf-8';
  } catch {
    return 'unknown';
  }
}

/** Decode bytes to text according to a detected encoding. */
export function decodeText(bytes: Uint8Array, encoding: DetectedEncoding): string {
  switch (encoding) {
    case 'utf-8-bom':
      return new TextDecoder('utf-8').decode(bytes.subarray(3));
    case 'utf-16le':
      return new TextDecoder('utf-16le').decode(bytes.subarray(2));
    case 'utf-16be':
      return new TextDecoder('utf-16be').decode(bytes.subarray(2));
    case 'utf-8':
      return new TextDecoder('utf-8').decode(bytes);
    default:
      return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  }
}

export interface LineEndingResult {
  text: string;
  lineEnding: '\r\n' | '\n' | '\r' | 'mixed' | 'unknown';
}

/** Normalize all line endings to \n and report what the file used. */
export function normalizeLineEnding(text: string): LineEndingResult {
  const crlf = (text.match(/\r\n/g) ?? []).length;
  const rest = text.replace(/\r\n/g, '');
  const lf = (rest.match(/\n/g) ?? []).length;
  const cr = (rest.match(/\r/g) ?? []).length;
  let lineEnding: LineEndingResult['lineEnding'] = 'unknown';
  const kinds = [crlf > 0, lf > 0, cr > 0].filter(Boolean).length;
  if (kinds > 1) lineEnding = 'mixed';
  else if (crlf > 0) lineEnding = '\r\n';
  else if (lf > 0) lineEnding = '\n';
  else if (cr > 0) lineEnding = '\r';
  return { text: text.replace(/\r\n/g, '\n').replace(/\r/g, '\n'), lineEnding };
}

/** Make a column name unique within the taken set (id -> id_2 -> id_3...). */
export function uniqueColumnName(name: string, taken: Set<string>): string {
  if (!taken.has(name)) return name;
  let i = 2;
  while (taken.has(`${name}_${i}`)) i++;
  return `${name}_${i}`;
}

export interface CsvFileInfo {
  fileName?: string;
  fileSize?: number;
}

/**
 * Parse CSV text into a columnar dataset.
 * Pure and synchronous — runs on the main thread (small inputs) or in a worker.
 */
export function parseCsvText(text: string, options: ParseOptions = {}, info: CsvFileInfo = {}): ParseResult {
  const warnings: ParseWarning[] = [];
  const fileName = info.fileName ?? 'data.csv';
  const fileSize = info.fileSize ?? text.length;

  if (text.trim() === '') {
    warnings.push({ code: 'empty-file' });
    return {
      dataset: emptyDataset(fileName, fileSize, options),
      warnings,
      parsedRows: 0,
    };
  }

  const { text: normalized, lineEnding } = normalizeLineEnding(text);

  let delimiter = options.delimiter;
  if (!delimiter) {
    const guess = detectDelimiter(normalized);
    delimiter = guess.delimiter;
    if (!guess.confident) warnings.push({ code: 'delimiter-uncertain', detail: guess.delimiter });
  }

  const parsed = Papa.parse<string[]>(normalized, {
    delimiter,
    newline: '\n',
    skipEmptyLines: false,
  });

  for (const err of parsed.errors) {
    if (err.code === 'MissingQuotes') warnings.push({ code: 'unclosed-quote', count: parsed.errors.length });
    if (err.code === 'TooFewFields' || err.code === 'TooManyFields') {
      if (!warnings.some((w) => w.code === 'ragged-rows')) warnings.push({ code: 'ragged-rows' });
    }
  }

  let rows = parsed.data.filter((r) => Array.isArray(r));
  // A trailing line break must not create a phantom empty record.
  if (normalized.endsWith('\n') && rows.length > 0) {
    const last = rows[rows.length - 1]!;
    if (last.length <= 1 && (last[0] ?? '') === '') rows = rows.slice(0, -1);
  }
  if (rows.length === 0) {
    warnings.push({ code: 'empty-file' });
    return { dataset: emptyDataset(fileName, fileSize, options), warnings, parsedRows: 0 };
  }

  // Determine header
  let hasHeader = options.hasHeader;
  if (hasHeader === undefined) {
    hasHeader = detectHasHeader(rows);
    if (!hasHeader) warnings.push({ code: 'no-header-assumed', count: rows.length });
  }

  // Determine width and pad ragged rows (keep every value).
  let width = 0;
  let ragged = 0;
  for (const r of rows) {
    if (r.length > width) width = r.length;
  }
  for (const r of rows) {
    if (r.length !== width) ragged++;
    while (r.length < width) r.push('');
  }
  if (ragged > 0 && !warnings.some((w) => w.code === 'ragged-rows')) {
    warnings.push({ code: 'ragged-rows', count: ragged });
  }

  // Column names
  const taken = new Set<string>();
  const names: string[] = [];
  let duplicateHeaders = 0;
  if (hasHeader) {
    const headerRow = rows[0]!;
    rows = rows.slice(1);
    headerRow.forEach((raw, i) => {
      const name = (raw ?? '').trim() === '' ? `Column ${i + 1}` : raw;
      const unique = uniqueColumnName(name, taken);
      if (unique !== name) duplicateHeaders++;
      taken.add(unique);
      names.push(unique);
    });
  } else {
    for (let i = 0; i < width; i++) {
      const name = uniqueColumnName(`Column ${i + 1}`, taken);
      taken.add(name);
      names.push(name);
    }
  }
  if (duplicateHeaders > 0) warnings.push({ code: 'duplicate-header', count: duplicateHeaders });

  // Preview truncation
  let parsedRows = rows.length;
  if (options.previewOnly) {
    const limit = options.previewRows ?? DEFAULT_PREVIEW_ROWS;
    if (rows.length > limit) {
      rows = rows.slice(0, limit);
      parsedRows = rows.length;
    }
  }

  // Columnar conversion
  const columns: Column[] = names.map((name, ci) => ({
    name,
    values: rows.map((r) => r[ci] ?? ''),
  }));

  const emptyHeaderless = names.filter((n) => n.startsWith('Column '));
  if (emptyHeaderless.length > 0 && hasHeader) {
    warnings.push({ code: 'empty-columns', count: emptyHeaderless.length });
  }

  return {
    dataset: {
      columns,
      rowCount: rows.length,
      meta: {
        fileName,
        fileSize,
        delimiter,
        hasHeader,
        encoding: 'utf-8',
        lineEnding,
        originalColumnNames: names,
      },
    },
    warnings,
    parsedRows,
  };
}

function emptyDataset(fileName: string, fileSize: number, options: ParseOptions): Dataset {
  return {
    columns: [],
    rowCount: 0,
    meta: {
      fileName,
      fileSize,
      delimiter: options.delimiter ?? ',',
      hasHeader: options.hasHeader ?? false,
      encoding: 'utf-8',
      lineEnding: 'unknown',
      originalColumnNames: [],
    },
  };
}

/** Parse raw file bytes with encoding detection. */
export function parseCsvBytes(bytes: Uint8Array, options: ParseOptions = {}, info: CsvFileInfo = {}): ParseResult {
  const encoding = detectEncoding(bytes);
  const text = decodeText(bytes, encoding);
  const result = parseCsvText(text, options, info);
  result.dataset.meta.encoding = encoding;
  if (encoding === 'utf-8-bom') {
    result.warnings.push({ code: 'bom-stripped' });
  }
  return result;
}

/** Read and parse a File/Blob (used by the import feature and the parse worker). */
export async function parseCsvFile(file: File, options: ParseOptions = {}): Promise<ParseResult> {
  const buf = await file.arrayBuffer();
  return parseCsvBytes(new Uint8Array(buf), options, {
    fileName: file.name,
    fileSize: file.size,
  });
}

/** Rough in-memory size of a dataset in bytes (UTF-16 estimate + overhead). */
export function estimateDatasetBytes(dataset: Dataset): number {
  let total = 0;
  for (const col of dataset.columns) {
    for (const v of col.values) total += v.length * 2 + 8;
  }
  return total;
}
