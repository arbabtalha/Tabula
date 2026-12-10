/**
 * Data profiling and quality analysis.
 * Deterministic, explainable rules — never "AI". Findings are grouped into
 * confirmed problems, possible problems and informational observations.
 */
import type {
  ColumnProfile,
  Dataset,
  FindingExample,
  FindingSeverity,
  QualityFinding,
  QualityReportData,
} from '../types';

const MAX_EXAMPLES = 5;
const MAX_ROWS = 20;

/* ------------------------------ value helpers ------------------------------ */

export function isValidEmail(value: string): boolean {
  const v = value.trim();
  if (v === '' || v.length > 254) return false;
  const at = v.indexOf('@');
  if (at <= 0 || at !== v.lastIndexOf('@')) return false;
  const local = v.slice(0, at);
  const domain = v.slice(at + 1);
  if (local.length > 64 || /\s/.test(local)) return false;
  if (domain.length < 3 || !domain.includes('.')) return false;
  if (domain.startsWith('.') || domain.endsWith('.') || domain.includes('..')) return false;
  const labels = domain.split('.');
  const tld = labels[labels.length - 1] ?? '';
  if (tld.length < 2 || !/^[a-zA-Z]+$/.test(tld)) return false;
  return labels.every((l) => /^[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?$/.test(l));
}

const NUMERIC_RE = /^[+-]?(?:\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?|\.\d+)$/;

export function isNumericValue(value: string): boolean {
  const v = value.trim();
  return v !== '' && NUMERIC_RE.test(v);
}

/** Parse a numeric value the way isNumericValue accepts it. */
export function parseNumeric(value: string): number | null {
  if (!isNumericValue(value)) return null;
  const n = Number(value.trim().replace(/,/g, ''));
  return Number.isFinite(n) ? n : null;
}

export interface ParsedDate {
  year: number;
  month: number; // 1-12
  day: number;
  ambiguous: boolean;
}

/**
 * Loose, deterministic date parsing.
 * Supported: YYYY-MM-DD, YYYY/MM/DD, DD/MM/YYYY, DD.MM.YYYY, MM/DD/YYYY.
 * Rule for ambiguous values (both parts ≤ 12): read as day/month (documented
 * in the UI preview for date standardization).
 */
export function parseDateParts(value: string): ParsedDate | null {
  const v = value.trim();
  if (v === '') return null;

  let m = v.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (m) {
    return validDate(Number(m[1]), Number(m[2]), Number(m[3]), false);
  }

  m = v.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (m) {
    const a = Number(m[1]);
    const b = Number(m[2]);
    const y = Number(m[3]);
    if (a > 12 && b > 12) return null;
    if (b > 12) return validDate(y, a, b, false); // day-first (a is day, b is month? no: b>12 => b is day)
    if (a > 12) return validDate(y, b, a, false); // a is day, b is month
    // both ≤ 12: interpret as day/month (documented rule)
    return validDate(y, b, a, true);
  }

  return null;
}

function validDate(year: number, month: number, day: number, ambiguous: boolean): ParsedDate | null {
  if (month < 1 || month > 12 || day < 1 || day > 31 || year < 1000 || year > 9999) return null;
  const probe = new Date(Date.UTC(year, month - 1, day));
  if (probe.getUTCFullYear() !== year || probe.getUTCMonth() !== month - 1 || probe.getUTCDate() !== day) {
    return null;
  }
  return { year, month, day, ambiguous };
}

export function parseDateLoose(value: string): Date | null {
  const parts = parseDateParts(value);
  if (!parts) return null;
  return new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
}

const BOOLEAN_VALUES = new Set(['true', 'false', 'yes', 'no']);

function classifyValue(v: string): 'number' | 'date' | 'boolean' | 'text' | 'empty' {
  const s = v.trim();
  if (s === '') return 'empty';
  if (isNumericValue(s)) return 'number';
  if (BOOLEAN_VALUES.has(s.toLowerCase())) return 'boolean';
  if (parseDateParts(s)) return 'date';
  return 'text';
}

export function inferColumnType(values: string[]): ColumnProfile['type'] {
  const counts: Record<string, number> = { number: 0, date: 0, boolean: 0, text: 0 };
  let nonEmpty = 0;
  for (const v of values) {
    const c = classifyValue(v);
    if (c === 'empty') continue;
    nonEmpty++;
    counts[c] = (counts[c] ?? 0) + 1;
  }
  if (nonEmpty === 0) return 'empty';
  let best: 'number' | 'date' | 'boolean' | 'text' = 'text';
  let bestCount = -1;
  for (const k of ['number', 'date', 'boolean', 'text'] as const) {
    const c = counts[k] ?? 0;
    if (c > bestCount) {
      bestCount = c;
      best = k;
    }
  }
  return bestCount / nonEmpty >= 0.8 ? best : 'mixed';
}

/* ------------------------------- profiling -------------------------------- */

function median(sorted: number[]): number {
  const n = sorted.length;
  if (n === 0) return 0;
  const mid = Math.floor(n / 2);
  return n % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

function round(n: number): number {
  return Math.round(n * 1e6) / 1e6;
}

function dateSignature(v: string): string {
  if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(v.trim())) return 'ymd-dash';
  if (/^\d{4}\/\d{1,2}\/\d{1,2}$/.test(v.trim())) return 'ymd-slash';
  if (/^\d{1,2}[-/.]\d{1,2}[-/.]\d{4}$/.test(v.trim())) return 'dmy-slash';
  return 'other';
}

export function profileColumns(dataset: Dataset): ColumnProfile[] {
  return dataset.columns.map((col) => {
    const values = col.values;
    let missing = 0;
    const valueCounts = new Map<string, number>();
    let minLength = Number.POSITIVE_INFINITY;
    let maxLength = 0;
    const numericValues: number[] = [];
    let numericInvalid = 0;
    let dateInvalid = 0;
    const dateMs: number[] = [];
    let matchesType = 0;
    let nonEmpty = 0;

    const type = inferColumnType(values);

    for (const raw of values) {
      if (raw === '') {
        missing++;
        continue;
      }
      nonEmpty++;
      valueCounts.set(raw, (valueCounts.get(raw) ?? 0) + 1);
      const len = raw.length;
      if (len < minLength) minLength = len;
      if (len > maxLength) maxLength = len;

      const cls = classifyValue(raw);
      if (type !== 'mixed' && cls === type) matchesType++;

      if (type === 'number' || type === 'mixed') {
        const n = parseNumeric(raw);
        if (n !== null) numericValues.push(n);
        else if (cls !== 'empty') numericInvalid++;
      }
      if (type === 'date' || type === 'mixed') {
        const d = parseDateLoose(raw);
        if (d) dateMs.push(d.getTime());
        else if (parseDateParts(raw) === null && type === 'date') dateInvalid++;
      }
    }

    const topValues = [...valueCounts.entries()]
      .sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))
      .slice(0, 5)
      .map(([value, count]) => ({ value, count }));

    const profile: ColumnProfile = {
      name: col.name,
      type,
      total: values.length,
      missing,
      unique: valueCounts.size,
      topValues,
      minLength: nonEmpty === 0 ? 0 : minLength,
      maxLength,
      typeConfidence: nonEmpty === 0 ? 1 : matchesType / nonEmpty,
    };

    if ((type === 'number' || type === 'mixed') && numericValues.length > 0) {
      const sorted = [...numericValues].sort((a, b) => a - b);
      const sum = sorted.reduce((a, b) => a + b, 0);
      profile.numeric = {
        min: sorted[0]!,
        max: sorted[sorted.length - 1]!,
        mean: round(sum / sorted.length),
        median: round(median(sorted)),
        invalidCount: numericInvalid,
      };
    }
    if (type === 'date' && dateMs.length > 0) {
      const sorted = [...dateMs].sort((a, b) => a - b);
      profile.dates = {
        min: new Date(sorted[0]!).toISOString().slice(0, 10),
        max: new Date(sorted[sorted.length - 1]!).toISOString().slice(0, 10),
        invalidCount: dateInvalid,
      };
    }
    return profile;
  });
}

/* ------------------------------- findings --------------------------------- */

function finding(
  rule: string,
  severity: FindingSeverity,
  messageKey: string,
  params: Record<string, string | number>,
  rows: number[],
  examples: FindingExample[],
  column?: string,
): QualityFinding {
  return {
    rule,
    severity,
    messageKey,
    params,
    rows: rows.slice(0, MAX_ROWS),
    examples: examples.slice(0, MAX_EXAMPLES),
    ...(column !== undefined ? { column } : {}),
    count: typeof params.count === 'number' ? params.count : rows.length,
  };
}

export function analyzeQuality(dataset: Dataset): QualityReportData {
  const { columns, rowCount } = dataset;
  const findings: QualityFinding[] = [];
  let emptyCells = 0;
  let whitespaceIssues = 0;

  // Row-level scans
  const emptyRowIndexes: number[] = [];
  const rowSeen = new Map<string, number>();
  const duplicateRowIndexes: number[] = [];
  for (let r = 0; r < rowCount; r++) {
    let allEmpty = true;
    const parts: string[] = [];
    for (const col of columns) {
      const v = col.values[r] ?? '';
      if (v === '') emptyCells++;
      if (v.trim() !== '') allEmpty = false;
      if (v !== v.trim()) whitespaceIssues++;
      parts.push(v);
    }
    if (allEmpty) emptyRowIndexes.push(r);
    const key = parts.join('\u0000');
    if (rowSeen.has(key)) duplicateRowIndexes.push(r);
    else rowSeen.set(key, r);
  }

  // Column-level scans
  const emptyColumnNames: string[] = [];
  for (const col of columns) {
    let missing = 0;
    let wsCount = 0;
    const wsRows: number[] = [];
    const wsExamples: FindingExample[] = [];
    const caseGroups = new Map<string, Set<string>>();
    const caseRows = new Map<string, number[]>();
    let nonEmpty = 0;
    let numericCount = 0;
    let invalidNumber = 0;
    const invalidNumberRows: number[] = [];
    const invalidNumberExamples: FindingExample[] = [];
    let emailLikely = 0;
    const invalidEmailRows: number[] = [];
    const invalidEmailExamples: FindingExample[] = [];
    const typeCounts: Record<string, number> = { number: 0, date: 0, boolean: 0, text: 0 };
    let longValues = 0;
    const dateSigs = new Set<string>();
    const numericValues: number[] = [];

    const nameLooksEmail = /e-?mail/i.test(col.name);

    for (let r = 0; r < rowCount; r++) {
      const v = col.values[r] ?? '';
      if (v === '') {
        missing++;
        continue;
      }
      nonEmpty++;
      const cls = classifyValue(v);
      if (cls !== 'empty') typeCounts[cls] = (typeCounts[cls] ?? 0) + 1;

      if (v !== v.trim()) {
        wsCount++;
        if (wsRows.length < MAX_ROWS) wsRows.push(r);
        if (wsExamples.length < MAX_EXAMPLES) wsExamples.push({ row: r, column: col.name, value: v });
      }
      if (v.length > 500) longValues++;

      const lower = v.trim().toLowerCase();
      if (!caseGroups.has(lower)) {
        caseGroups.set(lower, new Set());
        caseRows.set(lower, []);
      }
      caseGroups.get(lower)!.add(v.trim());
      caseRows.get(lower)!.push(r);

      const numeric = isNumericValue(v);
      if (numeric) {
        numericCount++;
        numericValues.push(parseNumeric(v)!);
      }
      if (cls === 'number' || numeric) {
        // counted above
      } else if (typeCounts.number !== undefined) {
        // handled below via threshold
      }

      const looksEmail = isValidEmail(v);
      if (looksEmail || nameLooksEmail) emailLikely++;
      if (!looksEmail && v.trim() !== '') {
        // only counted as invalid when the column is email-like overall
        if (invalidEmailExamples.length < MAX_EXAMPLES) {
          invalidEmailExamples.push({ row: r, column: col.name, value: v });
        }
        invalidEmailRows.push(r);
      }

      if (cls === 'date') dateSigs.add(dateSignature(v));
    }

    // empty column
    if (nonEmpty === 0) emptyColumnNames.push(col.name);

    // missing values (informational)
    if (missing > 0 && nonEmpty > 0) {
      findings.push(
        finding(
          'missing-values',
          'info',
          'quality.missingValues',
          { column: col.name, count: missing, total: rowCount },
          [],
          [],
          col.name,
        ),
      );
    }

    // whitespace (confirmed)
    if (wsCount > 0) {
      findings.push(
        finding('whitespace', 'confirmed', 'quality.whitespace', { column: col.name, count: wsCount }, wsRows, wsExamples, col.name),
      );
    }

    // inconsistent casing (possible)
    for (const [lower, variants] of caseGroups.entries()) {
      if (variants.size >= 2) {
        const rows = caseRows.get(lower) ?? [];
        const examples: FindingExample[] = rows
          .slice(0, MAX_EXAMPLES)
          .map((r) => ({ row: r, column: col.name, value: col.values[r] ?? '' }));
        findings.push(
          finding(
            'inconsistent-casing',
            'possible',
            'quality.inconsistentCasing',
            { column: col.name, count: rows.length, example: [...variants][0] ?? lower },
            rows,
            examples,
            col.name,
          ),
        );
      }
    }

    // invalid numbers (confirmed) — numeric-ish columns
    const numericShare = nonEmpty === 0 ? 0 : numericCount / nonEmpty;
    if (numericShare >= 0.7 && nonEmpty - numericCount > 0) {
      for (let r = 0; r < rowCount; r++) {
        const v = col.values[r] ?? '';
        if (v !== '' && !isNumericValue(v)) {
          if (invalidNumberRows.length < MAX_ROWS) invalidNumberRows.push(r);
          if (invalidNumberExamples.length < MAX_EXAMPLES) {
            invalidNumberExamples.push({ row: r, column: col.name, value: v });
          }
          invalidNumber++;
        }
      }
      findings.push(
        finding(
          'invalid-number',
          'confirmed',
          'quality.invalidNumber',
          { column: col.name, count: invalidNumber },
          invalidNumberRows,
          invalidNumberExamples,
          col.name,
        ),
      );
    }

    // invalid emails (confirmed) — email-ish columns
    const emailShare = nonEmpty === 0 ? 0 : emailLikely / nonEmpty;
    const invalid = invalidEmailRows.length;
    const emailish = emailShare >= 0.5 || (nameLooksEmail && nonEmpty > 0);
    if (emailish && invalid > 0) {
      // Confirmed only for solid samples: 10+ invalid of 25+ values, mostly valid emails (documented in TESTING-REPORT).
      const mostlyValid = nonEmpty > 0 && invalid / nonEmpty < 0.5;
      const confirmed = invalid >= 10 && nonEmpty >= 25 && mostlyValid;
      findings.push(
        finding(
          'invalid-email',
          confirmed ? 'confirmed' : 'possible',
          'quality.invalidEmail',
          { column: col.name, count: invalid },
          invalidEmailRows,
          invalidEmailExamples,
          col.name,
        ),
      );
    }

    // mixed types (possible)
    const maxShare = Math.max(...Object.values(typeCounts).map((c) => c / (nonEmpty || 1)));
    if (nonEmpty >= 5 && maxShare < 1) {
      const exampleVal = col.values.find((v) => v !== '' && classifyValue(v) !== inferColumnType(col.values)) ?? '';
      findings.push(
        finding(
          'mixed-types',
          'possible',
          'quality.mixedTypes',
          { column: col.name, count: nonEmpty - Math.round(maxShare * nonEmpty), example: exampleVal.slice(0, 40) },
          [],
          exampleVal ? [{ row: 0, column: col.name, value: exampleVal.slice(0, 80) }] : [],
          col.name,
        ),
      );
    }

    // date format mix (possible)
    if (typeCounts.date !== undefined && typeCounts.date > 0 && dateSigs.size > 1) {
      findings.push(
        finding('date-format-mixed', 'possible', 'quality.dateFormats', { column: col.name, count: dateSigs.size }, [], [], col.name),
      );
    }

    // low cardinality (info)
    const unique = new Set(col.values.filter((v) => v !== '')).size;
    if (rowCount >= 20 && unique > 0 && unique <= 3) {
      findings.push(
        finding('low-cardinality', 'info', 'quality.lowCardinality', { column: col.name, count: unique, total: rowCount }, [], [], col.name),
      );
    }

    // outliers (info) — IQR based on numeric values
    if (numericValues.length >= 8) {
      const sorted = [...numericValues].sort((a, b) => a - b);
      const q1 = quantile(sorted, 0.25);
      const q3 = quantile(sorted, 0.75);
      const iqr = q3 - q1;
      const low = q1 - 1.5 * iqr;
      const high = q3 + 1.5 * iqr;
      const outliers: FindingExample[] = [];
      let count = 0;
      for (let r = 0; r < rowCount; r++) {
        const n = parseNumeric(col.values[r] ?? '');
        if (n !== null && (n < low || n > high)) {
          count++;
          if (outliers.length < MAX_EXAMPLES) outliers.push({ row: r, column: col.name, value: String(n) });
        }
      }
      if (count > 0) {
        findings.push(
          finding('outlier', 'info', 'quality.outliers', { column: col.name, count }, outliers.map((o) => o.row), outliers, col.name),
        );
      }
    }

    // long values (info)
    if (longValues > 0) {
      findings.push(
        finding('long-value', 'info', 'quality.longValues', { column: col.name, count: longValues }, [], [], col.name),
      );
    }

    // generated column names (possible missing header)
    if (/^Column \d+$/.test(col.name)) {
      findings.push(
        finding('generated-name', 'info', 'quality.generatedName', { column: col.name, count: 1 }, [], [], col.name),
      );
    }
  }

  if (emptyRowIndexes.length > 0) {
    findings.push(
      finding('empty-row', 'confirmed', 'quality.emptyRows', { count: emptyRowIndexes.length }, emptyRowIndexes, [], undefined),
    );
  }
  if (emptyColumnNames.length > 0) {
    findings.push(
      finding(
        'empty-column',
        'confirmed',
        'quality.emptyColumns',
        { count: emptyColumnNames.length, column: emptyColumnNames.join(', ') },
        [],
        [],
        undefined,
      ),
    );
  }
  if (duplicateRowIndexes.length > 0) {
    const examples: FindingExample[] = duplicateRowIndexes
      .slice(0, MAX_EXAMPLES)
      .map((r) => ({ row: r, column: columns[0]?.name ?? '', value: columns.map((c) => c.values[r] ?? '').join(' | ').slice(0, 80) }));
    findings.push(
      finding('duplicate-row', 'confirmed', 'quality.duplicateRows', { count: duplicateRowIndexes.length }, duplicateRowIndexes, examples, undefined),
    );
  }

  return {
    rowCount,
    columnCount: columns.length,
    emptyCells,
    emptyRows: emptyRowIndexes.length,
    emptyColumns: emptyColumnNames.length,
    duplicateRows: duplicateRowIndexes.length,
    whitespaceIssues,
    findings,
    columns: profileColumns(dataset),
    generatedAt: new Date().toISOString(),
  };
}

function quantile(sorted: number[], q: number): number {
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  const a = sorted[base]!;
  const b = sorted[base + 1] ?? a;
  return a + rest * (b - a);
}
