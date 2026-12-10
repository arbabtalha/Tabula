// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { parseCsvText } from '../../src/lib/csv';
import { analyzeQuality } from '../../src/lib/quality';
import { applyOp } from '../../src/lib/cleanOps';
import { toCsv } from '../../src/lib/export';
import type { ExportOptions } from '../../src/types';

/**
 * Performance bench (documented in TESTING-REPORT.md).
 * Synthetic 5 MB-ish CSV: 120k rows x 6 columns with noise.
 * Thresholds are generous safety nets, not targets — the actual numbers
 * are recorded in the evidence log so claims stay honest.
 */

function syntheticCsv(rows: number): string {
  const lines = ['id,name,email,city,amount,notes'];
  for (let i = 0; i < rows; i++) {
    lines.push(
      `${i},User ${i} ,user${i}@example.com,${['Karachi', 'Lahore', 'Islamabad', 'Peshawar'][i % 4]},${(i * 1.5).toFixed(2)},note for row ${i}`,
    );
    if (i % 500 === 0) lines.push(',,,,,'); // sprinkle empty rows
    if (i % 1000 === 3) lines.push(`${i},User ${i} ,user${i}@example.com,Karachi,${(i * 1.5).toFixed(2)},dup`); // duplicates
  }
  return lines.join('\n');
}

const OPTIONS: ExportOptions = {
  delimiter: ',',
  quoting: 'minimal',
  includeHeader: true,
  lineEnding: '\r\n',
  bom: false,
  fileName: 'bench.csv',
  safeFormulas: true,
};

describe('performance (5 MB synthetic CSV)', () => {
  it('completes the full pipeline within documented limits', () => {
    const text = syntheticCsv(120_000);
    const bytes = Buffer.byteLength(text, 'utf-8');
    expect(bytes).toBeGreaterThan(4_000_000); // genuinely multi-MB

    const t0 = performance.now();
    const parsed = parseCsvText(text, { hasHeader: true }, { fileName: 'bench.csv', fileSize: bytes });
    const t1 = performance.now();
    expect(parsed.dataset.rowCount).toBeGreaterThan(100_000);

    const quality = analyzeQuality(parsed.dataset);
    const t2 = performance.now();

    let ds = applyOp(parsed.dataset, { type: 'trim' }).dataset;
    ds = applyOp(ds, { type: 'findReplace', find: 'note', replace: 'memo', caseSensitive: true, wholeCell: false, columns: ['notes'] }).dataset;
    ds = applyOp(ds, { type: 'removeDuplicates' }).dataset;
    ds = applyOp(ds, { type: 'removeEmptyRows' }).dataset;
    const t3 = performance.now();

    const csv = toCsv(ds, OPTIONS);
    const t4 = performance.now();

    const stats = {
      megabytes: +(bytes / 1_048_576).toFixed(1),
      rows: parsed.dataset.rowCount,
      parseMs: Math.round(t1 - t0),
      qualityMs: Math.round(t2 - t1),
      cleanMs: Math.round(t3 - t2),
      exportMs: Math.round(t4 - t3),
      totalMs: Math.round(t4 - t0),
    };
    console.log('PERF', JSON.stringify(stats));

    expect(quality.findings.length).toBeGreaterThan(0);
    expect(csv.length).toBeGreaterThan(0);

    // Safety-net limits from the spec (5 MB dataset must stay responsive).
    expect(stats.parseMs).toBeLessThan(10_000);
    expect(stats.qualityMs).toBeLessThan(10_000);
    expect(stats.cleanMs).toBeLessThan(10_000);
    expect(stats.exportMs).toBeLessThan(10_000);
    expect(stats.totalMs).toBeLessThan(30_000);
  }, 60_000);
});
