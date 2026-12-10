import { describe, it, expect } from 'vitest';
import { HistoryManager } from '../../src/lib/history';
import type { Dataset, Column } from '../../src/types';

function ds(vals: string[]): Dataset {
  const columns: Column[] = [{ name: 'a', values: [...vals] }];
  return {
    columns,
    rowCount: vals.length,
    meta: {
      fileName: 't.csv',
      fileSize: 1,
      delimiter: ',',
      hasHeader: true,
      encoding: 'utf-8',
      lineEnding: '\n',
      originalColumnNames: ['a'],
    },
  };
}

const values = (h: HistoryManager) => h.current().columns[0]!.values;

describe('HistoryManager', () => {
  it('starts at the original dataset', () => {
    const h = new HistoryManager(ds([' x ', 'y']));
    expect(values(h)).toEqual([' x ', 'y']);
    expect(h.canUndo()).toBe(false);
    expect(h.canRedo()).toBe(false);
  });

  it('applies ops and records history', () => {
    const h = new HistoryManager(ds([' x ', 'y']));
    h.apply({ type: 'trim' });
    expect(values(h)).toEqual(['x', 'y']);
    expect(h.canUndo()).toBe(true);
    expect(h.entries()).toHaveLength(1);
  });

  it('undoes and redoes', () => {
    const h = new HistoryManager(ds([' x ', 'y']));
    h.apply({ type: 'trim' });
    h.apply({ type: 'changeCase', mode: 'upper' });
    expect(values(h)).toEqual(['X', 'Y']);
    h.undo();
    expect(values(h)).toEqual(['x', 'y']);
    expect(h.canRedo()).toBe(true);
    h.redo();
    expect(values(h)).toEqual(['X', 'Y']);
  });

  it('truncates the redo branch after a new op', () => {
    const h = new HistoryManager(ds(['a']));
    h.apply({ type: 'changeCase', mode: 'upper' });
    h.undo();
    h.apply({ type: 'changeCase', mode: 'lower' });
    expect(h.canRedo()).toBe(false);
    expect(values(h)).toEqual(['a']);
  });

  it('resets to the original data', () => {
    const h = new HistoryManager(ds([' x ']));
    h.apply({ type: 'trim' });
    h.apply({ type: 'changeCase', mode: 'upper' });
    h.reset();
    expect(values(h)).toEqual([' x ']);
    expect(h.canUndo()).toBe(false);
    expect(h.canRedo()).toBe(false);
    expect(h.entries()).toHaveLength(0);
  });

  it('caps memory by limiting history depth', () => {
    const h = new HistoryManager(ds(['a', 'b']), 3);
    for (let i = 0; i < 5; i++) h.apply({ type: 'trim' });
    expect(h.entries().length).toBeLessThanOrEqual(3);
  });

  it('labels entries for the UI', () => {
    const h = new HistoryManager(ds(['a']));
    h.apply({ type: 'removeDuplicates' });
    expect(h.entries()[0]!.labelKey).toBe('ops.removeDuplicates');
  });
});
