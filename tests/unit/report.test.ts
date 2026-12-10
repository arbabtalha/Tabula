import { describe, it, expect } from 'vitest';
import { buildJsonReport, buildHtmlReport, escapeHtml } from '../../src/lib/report';
import type { Dataset, HistoryEntry, QualityReportData } from '../../src/types';

function ds(): Dataset {
  return {
    columns: [{ name: 'a', values: ['1'] }],
    rowCount: 1,
    meta: {
      fileName: 't.csv',
      fileSize: 10,
      delimiter: ',',
      hasHeader: true,
      encoding: 'utf-8',
      lineEnding: '\n',
      originalColumnNames: ['a'],
    },
  };
}

const quality: QualityReportData = {
  rowCount: 1,
  columnCount: 1,
  emptyCells: 0,
  emptyRows: 0,
  emptyColumns: 0,
  duplicateRows: 0,
  whitespaceIssues: 0,
  findings: [
    { rule: 'whitespace', severity: 'confirmed', column: 'a', count: 1, rows: [0], examples: [], messageKey: 'quality.whitespace', params: { count: 1, column: 'a' } },
  ],
  columns: [],
  generatedAt: '2026-12-10T00:00:00.000Z',
};

const history: HistoryEntry[] = [
  {
    op: { type: 'trim' },
    stats: { rowsBefore: 1, rowsAfter: 1, colsBefore: 1, colsAfter: 1, cellsChanged: 1 },
    appliedAt: Date.now(),
    labelKey: 'ops.trim',
  },
];

describe('reports', () => {
  it('builds a machine-readable JSON report', () => {
    const r = buildJsonReport({
      dataset: ds(),
      original: { rowCount: 2, columnCount: 2, fileName: 'orig.csv', fileSize: 20 },
      quality,
      history,
      importWarnings: ['warn sample'],
    });
    expect(r.tool).toBe('Tabula');
    expect(r.before).toEqual({ rows: 2, columns: 2 });
    expect(r.after).toEqual({ rows: 1, columns: 1 });
    expect(r.operations).toHaveLength(1);
    expect(r.problems[0]?.rule).toBe('whitespace');
    expect(r.warnings).toEqual(['warn sample']);
  });

  it('builds a self-contained HTML report with escaped content', () => {
    const dsx = ds();
    dsx.meta.fileName = 'evil<script>.csv';
    const html = buildHtmlReport({
      dataset: dsx,
      original: { rowCount: 1, columnCount: 1, fileName: 'x', fileSize: 1 },
      quality,
      history,
      importWarnings: ['<img src=x onerror=alert(1)>'],
    });
    expect(html).toContain('<!doctype html>');
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('<img src=x');
    expect(html).toContain('&lt;script&gt;');
  });

  it('escapes HTML entities', () => {
    expect(escapeHtml('<a href="x"> & \'y\'')).toBe('&lt;a href=&quot;x&quot;&gt; &amp; &#39;y&#39;');
  });
});
