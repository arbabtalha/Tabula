/**
 * Quality report generation (JSON + self-contained HTML).
 * No PDF: PDF support is deliberately not claimed (instructions §5.J).
 */
import type { Dataset, HistoryEntry, QualityReportData } from '../types';

export interface ReportInput {
  dataset: Dataset;
  original: { rowCount: number; columnCount: number; fileName: string; fileSize: number };
  quality: QualityReportData;
  history: HistoryEntry[];
  importWarnings: string[];
}

export interface JsonReport {
  tool: string;
  version: string;
  generatedAt: string;
  file: { name: string; size: number };
  before: { rows: number; columns: number };
  after: { rows: number; columns: number };
  operations: Array<{ step: number; labelKey: string; params: Record<string, string | number>; rowsAfter: number; cellsChanged: number }>;
  problems: Array<{ rule: string; severity: string; column?: string; count: number; messageKey: string; params?: Record<string, string | number> }>;
  summary: {
    emptyCells: number;
    emptyRows: number;
    emptyColumns: number;
    duplicateRows: number;
    whitespaceIssues: number;
  };
  warnings: string[];
}

export function buildJsonReport(input: ReportInput): JsonReport {
  return {
    tool: 'Tabula',
    version: '1.0.0',
    generatedAt: new Date().toISOString(),
    file: { name: input.dataset.meta.fileName, size: input.dataset.meta.fileSize },
    before: { rows: input.original.rowCount, columns: input.original.columnCount },
    after: { rows: input.dataset.rowCount, columns: input.dataset.columns.length },
    operations: input.history.map((e, i) => ({
      step: i + 1,
      labelKey: e.labelKey,
      params: e.labelParams ?? {},
      rowsAfter: e.stats.rowsAfter,
      cellsChanged: e.stats.cellsChanged,
    })),
    problems: input.quality.findings.map((f) => ({
      rule: f.rule,
      severity: f.severity,
      ...(f.column ? { column: f.column } : {}),
      count: f.count,
      messageKey: f.messageKey,
      ...(f.params ? { params: f.params } : {}),
    })),
    summary: {
      emptyCells: input.quality.emptyCells,
      emptyRows: input.quality.emptyRows,
      emptyColumns: input.quality.emptyColumns,
      duplicateRows: input.quality.duplicateRows,
      whitespaceIssues: input.quality.whitespaceIssues,
    },
    warnings: input.importWarnings,
  };
}

/** Escape text for safe HTML embedding (no HTML/script injection). */
export function escapeHtml(value: string): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildHtmlReport(input: ReportInput): string {
  const json = buildJsonReport(input);
  const rows = json.problems
    .map(
      (p) =>
        `<tr><td>${escapeHtml(p.rule)}</td><td>${escapeHtml(p.severity)}</td><td>${escapeHtml(
          p.column ?? '—',
        )}</td><td>${escapeHtml(String(p.count))}</td></tr>`,
    )
    .join('\n');
  const ops = json.operations
    .map(
      (o) =>
        `<tr><td>${o.step}</td><td>${escapeHtml(o.labelKey)}</td><td>${o.rowsAfter}</td><td>${o.cellsChanged}</td></tr>`,
    )
    .join('\n');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Tabula quality report — ${escapeHtml(json.file.name)}</title>
<style>
  body { font-family: system-ui, sans-serif; color: #020617; background: #f8fafc; margin: 2rem auto; max-width: 800px; padding: 0 1rem; }
  h1 { font-size: 1.4rem; } h2 { font-size: 1.1rem; margin-top: 1.6rem; }
  table { border-collapse: collapse; width: 100%; }
  th, td { border: 1px solid #e2e8f0; padding: 0.4rem 0.6rem; text-align: left; font-size: 0.9rem; }
  th { background: #e8ecf1; }
  .muted { color: #475569; }
</style>
</head>
<body>
<h1>Tabula — data quality report</h1>
<p class="muted">Generated ${escapeHtml(json.generatedAt)} · file: ${escapeHtml(json.file.name)}</p>
<h2>Summary</h2>
<table>
<tr><th>Rows before</th><td>${json.before.rows}</td><th>Rows after</th><td>${json.after.rows}</td></tr>
<tr><th>Columns before</th><td>${json.before.columns}</td><th>Columns after</th><td>${json.after.columns}</td></tr>
<tr><th>Empty cells</th><td>${json.summary.emptyCells}</td><th>Duplicate rows</th><td>${json.summary.duplicateRows}</td></tr>
</table>
<h2>Operations performed</h2>
<table><tr><th>#</th><th>Operation</th><th>Rows after</th><th>Cells changed</th></tr>
${ops || '<tr><td colspan="4">None</td></tr>'}
</table>
<h2>Findings</h2>
<table><tr><th>Rule</th><th>Severity</th><th>Column</th><th>Count</th></tr>
${rows || '<tr><td colspan="4">No findings</td></tr>'}
</table>
<h2>Warnings</h2>
<p>${json.warnings.map(escapeHtml).join('<br>') || '—'}</p>
<p class="muted">This report is generated locally in your browser. No data was uploaded anywhere.</p>
</body>
</html>`;
}
