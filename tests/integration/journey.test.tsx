import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { App } from '../../src/app/App';
import { SAMPLE_CSV } from '../../src/lib/sample';
import { parseCsvText } from '../../src/lib/csv';
import { analyzeQuality } from '../../src/lib/quality';
import { applyOp, previewOp } from '../../src/lib/cleanOps';
import { toCsv } from '../../src/lib/export';
import type { ExportOptions } from '../../src/types';

/**
 * Integration tests: the main user journey
 * import → quality → preview → clean → undo → export.
 */
describe('main journey (library pipeline)', () => {
  it('import → analyze → clean → export produces a safe, correct CSV', () => {
    const parsed = parseCsvText(SAMPLE_CSV, { hasHeader: true }, { fileName: 'sample.csv', fileSize: SAMPLE_CSV.length });
    expect(parsed.dataset.rowCount).toBe(8);

    const before = analyzeQuality(parsed.dataset);
    expect(before.duplicateRows).toBeGreaterThanOrEqual(1);
    expect(before.emptyRows).toBeGreaterThanOrEqual(1);
    expect(before.findings.some((f) => f.rule === 'invalid-email')).toBe(true);

    // clean: trim + remove duplicates + remove empty rows
    let ds = parsed.dataset;
    ds = applyOp(ds, { type: 'trim' }).dataset;
    ds = applyOp(ds, { type: 'removeDuplicates' }).dataset;
    ds = applyOp(ds, { type: 'removeEmptyRows' }).dataset;

    const after = analyzeQuality(ds);
    expect(after.duplicateRows).toBe(0);
    expect(after.emptyRows).toBe(0);

    const options: ExportOptions = {
      delimiter: ',',
      quoting: 'minimal',
      includeHeader: true,
      lineEnding: '\r\n',
      bom: true,
      fileName: 'clean.csv',
      safeFormulas: true,
    };
    const csv = toCsv(ds, options);
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv).toContain('007'); // leading zeros preserved
    expect(ds.columns.find((c) => c.name === 'notes')?.values.some((v) => v.includes('\n'))).toBe(true);

    // preview must not mutate
    const p = previewOp(parsed.dataset, { type: 'removeEmptyRows' });
    expect(parsed.dataset.rowCount).toBe(8);
    expect(p.affectedRows).toBe(1);
  });
});

describe('App UI smoke journey', () => {
  beforeEach(() => {
    cleanup();
    localStorage.clear();
  });

  it('renders the import screen and loads the sample data', async () => {
    render(<App />);
    // welcome + dropzone present
    expect(screen.getAllByText(/CSV/i).length).toBeGreaterThan(0);

    const sampleBtn = screen.getByRole('button', { name: /sample|نمونہ|تجريبية/i });
    fireEvent.click(sampleBtn);

    // preview panel appears with confirm button
    const confirm = await screen.findByRole('button', { name: /import file|فائل درآمد|استيراد/i });
    fireEvent.click(confirm);

    // quality screen appears with stats
    await waitFor(() => {
      expect(screen.getAllByText(/rows|قطاریں|الصفوف/i).length).toBeGreaterThan(0);
    });
  });

  it('switches language and sets RTL for Urdu', async () => {
    render(<App />);
    const select = screen.getByLabelText(/select language|زبان منتخب/i);
    fireEvent.change(select, { target: { value: 'ur' } });
    await waitFor(() => {
      expect(document.documentElement.dir).toBe('rtl');
      expect(document.documentElement.lang).toBe('ur');
    });
    fireEvent.change(select, { target: { value: 'de' } });
    await waitFor(() => {
      expect(document.documentElement.dir).toBe('ltr');
    });
  });

  it('disables data screens before a file is imported', () => {
    render(<App />);
    const cleanBtn = screen.getByRole('button', { name: /clean|صفائی|nettoyer|bereinigen|limpiar|تنظيف/i });
    expect(cleanBtn).toBeDisabled();
  });
});
