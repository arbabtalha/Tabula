/**
 * CSV export with data preservation and spreadsheet formula-injection
 * protection (CSV injection / "formula injection" guard).
 */
import type { Dataset, ExportOptions } from '../types';

const UNSAFE_FORMULA_START = /^[=+@\t\r]/;
const PLAIN_NEGATIVE_NUMBER = /^-?(?:\d+(?:\.\d+)?|\.\d+)$/;

/**
 * Neutralize values that spreadsheet software would execute as a formula.
 * A leading apostrophe is the standard, reversible defense (Excel, Sheets).
 * Plain negative numbers are explicitly NOT touched.
 */
export function sanitizeFormulaValue(value: string): string {
  if (value === '') return value;
  if (UNSAFE_FORMULA_START.test(value)) return `'${value}`;
  if (value.startsWith('-') && !PLAIN_NEGATIVE_NUMBER.test(value)) return `'${value}`;
  return value;
}

/** Escape one cell for CSV output according to the quoting policy. */
export function escapeCsvCell(value: string, options: Pick<ExportOptions, 'delimiter' | 'quoting'>): string {
  const { delimiter, quoting } = options;
  const mustQuote =
    quoting === 'all' ||
    value.includes(delimiter) ||
    value.includes('"') ||
    value.includes('\n') ||
    value.includes('\r') ||
    value !== value.trim();
  if (!mustQuote) return value;
  return `"${value.replace(/"/g, '""')}"`;
}

/**
 * Serialize a dataset to CSV text.
 * Values are written exactly as stored (leading zeros, signs, international
 * text preserved); only the formula guard may add a leading apostrophe.
 */
export function toCsv(dataset: Dataset, options: ExportOptions): string {
  const { delimiter, lineEnding, includeHeader, bom, columns, safeFormulas } = options;

  let cols = dataset.columns;
  if (columns && columns.length > 0) {
    const byName = new Map(dataset.columns.map((c) => [c.name, c]));
    cols = columns.map((n) => byName.get(n)).filter((c): c is NonNullable<typeof c> => Boolean(c));
  }

  const lines: string[] = [];
  if (includeHeader) {
    lines.push(cols.map((c) => escapeCsvCell(c.name, options)).join(delimiter));
  }
  for (let r = 0; r < dataset.rowCount; r++) {
    const cells = cols.map((c) => {
      const raw = c.values[r] ?? '';
      const guarded = safeFormulas ? sanitizeFormulaValue(raw) : raw;
      return escapeCsvCell(guarded, options);
    });
    lines.push(cells.join(delimiter));
  }

  const body = lines.map((l) => l + lineEnding).join('');
  return bom ? '\uFEFF' + body : body;
}

/** Produce a safe, portable download file name. */
export function buildFileName(name: string): string {
  let base = (name ?? '')
    .trim()
    .replace(/\.csv$/i, '')
    .replace(/[/\\:*?"<>|]/g, '-')
    .replace(/\s+/g, '-')
    .replace(/^[.-]+/, '')
    .replace(/[.-]+$/, '')
    .slice(0, 100);
  if (base === '') base = 'tabula-export';
  return `${base}.csv`;
}

/** Trigger a browser download of text content. */
export function downloadText(fileName: string, content: string, mime = 'text/csv;charset=utf-8'): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
