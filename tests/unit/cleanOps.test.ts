import { describe, it, expect } from 'vitest';
import { applyOp, previewOp, applyOps } from '../../src/lib/cleanOps';
import type { Dataset, Column, CleaningOp } from '../../src/types';

function ds(cols: Array<[string, string[]]>): Dataset {
  const columns: Column[] = cols.map(([name, values]) => ({ name, values }));
  return {
    columns,
    rowCount: columns[0]?.values.length ?? 0,
    meta: {
      fileName: 't.csv',
      fileSize: 1,
      delimiter: ',',
      hasHeader: true,
      encoding: 'utf-8',
      lineEnding: '\n',
      originalColumnNames: columns.map((c) => c.name),
    },
  };
}

const col = (d: Dataset, name: string) => d.columns.find((c) => c.name === name)?.values;

describe('trim', () => {
  it('removes leading and trailing spaces in selected columns', () => {
    const out = applyOp(ds([['a', [' x ', 'y']], ['b', [' p ', 'q']]]), {
      type: 'trim',
      columns: ['a'],
    });
    expect(col(out.dataset, 'a')).toEqual(['x', 'y']);
    expect(col(out.dataset, 'b')).toEqual([' p ', 'q']);
    expect(out.stats.cellsChanged).toBe(1);
  });

  it('works on all columns when none selected', () => {
    const out = applyOp(ds([['a', [' x ']]]), { type: 'trim' });
    expect(col(out.dataset, 'a')).toEqual(['x']);
  });
});

describe('normalizeSpaces', () => {
  it('collapses repeated whitespace', () => {
    const out = applyOp(ds([['a', ['too   many \t spaces']]]), { type: 'normalizeSpaces' });
    expect(col(out.dataset, 'a')).toEqual(['too many spaces']);
  });
});

describe('changeCase', () => {
  it('upper, lower, title, sentence', () => {
    expect(col(applyOp(ds([['a', ['ab cd']]]), { type: 'changeCase', mode: 'upper' }).dataset, 'a')).toEqual(['AB CD']);
    expect(col(applyOp(ds([['a', ['AB CD']]]), { type: 'changeCase', mode: 'lower' }).dataset, 'a')).toEqual(['ab cd']);
    expect(col(applyOp(ds([['a', ['john DOE']]]), { type: 'changeCase', mode: 'title' }).dataset, 'a')).toEqual(['John Doe']);
    expect(col(applyOp(ds([['a', ['JOHN doe']]]), { type: 'changeCase', mode: 'sentence' }).dataset, 'a')).toEqual(['John doe']);
  });
});

describe('removeDuplicates', () => {
  it('removes duplicate rows keeping the first', () => {
    const out = applyOp(
      ds([
        ['a', ['1', '1', '2']],
        ['b', ['x', 'x', 'y']],
      ]),
      { type: 'removeDuplicates' },
    );
    expect(out.dataset.rowCount).toBe(2);
    expect(out.stats.rowsAfter).toBe(2);
  });

  it('removes duplicates using selected columns only', () => {
    const out = applyOp(
      ds([
        ['id', ['1', '1', '2']],
        ['v', ['a', 'b', 'c']],
      ]),
      { type: 'removeDuplicates', columns: ['id'] },
    );
    expect(out.dataset.rowCount).toBe(2);
    expect(col(out.dataset, 'v')).toEqual(['a', 'c']);
  });
});

describe('empty rows and columns', () => {
  it('removes empty rows', () => {
    const out = applyOp(
      ds([
        ['a', ['1', '', '3']],
        ['b', ['x', '  ', 'z']],
      ]),
      { type: 'removeEmptyRows' },
    );
    expect(out.dataset.rowCount).toBe(2);
  });

  it('removes empty columns', () => {
    const out = applyOp(
      ds([
        ['a', ['1', '2']],
        ['b', ['', '']],
      ]),
      { type: 'removeEmptyColumns' },
    );
    expect(out.dataset.columns.map((c) => c.name)).toEqual(['a']);
  });
});

describe('findReplace', () => {
  it('replaces all literal occurrences', () => {
    const out = applyOp(ds([['a', ['foo bar foo']]]), {
      type: 'findReplace',
      find: 'foo',
      replace: 'baz',
    });
    expect(col(out.dataset, 'a')).toEqual(['baz bar baz']);
  });

  it('supports case-insensitive and whole-cell modes', () => {
    const out = applyOp(ds([['a', ['Foo', 'foo x']]]), {
      type: 'findReplace',
      find: 'foo',
      replace: 'bar',
      caseSensitive: false,
      wholeCell: true,
    });
    expect(col(out.dataset, 'a')).toEqual(['bar', 'foo x']);
  });
});

describe('missing values', () => {
  it('fills missing values in selected columns', () => {
    const out = applyOp(ds([['a', ['x', '']], ['b', ['', 'y']]]), {
      type: 'fillMissing',
      value: 'N/A',
      columns: ['a'],
    });
    expect(col(out.dataset, 'a')).toEqual(['x', 'N/A']);
    expect(col(out.dataset, 'b')).toEqual(['', 'y']);
  });

  it('drops rows with missing values in selected columns', () => {
    const out = applyOp(
      ds([
        ['a', ['1', '', '3']],
        ['b', ['x', 'y', '']],
      ]),
      { type: 'dropMissingRows', columns: ['a'] },
    );
    expect(out.dataset.rowCount).toBe(2);
  });

  it('fills missing numeric values with mean/median/zero', () => {
    const d = () => ds([['n', ['1', '', '3', '']]]);
    expect(col(applyOp(d(), { type: 'fillMissingNumeric', strategy: 'mean', columns: ['n'] }).dataset, 'n')).toEqual(['1', '2', '3', '2']);
    expect(col(applyOp(d(), { type: 'fillMissingNumeric', strategy: 'median', columns: ['n'] }).dataset, 'n')).toEqual(['1', '2', '3', '2']);
    expect(col(applyOp(d(), { type: 'fillMissingNumeric', strategy: 'zero', columns: ['n'] }).dataset, 'n')).toEqual(['1', '0', '3', '0']);
    expect(col(applyOp(d(), { type: 'fillMissingNumeric', strategy: 'value', value: '9', columns: ['n'] }).dataset, 'n')).toEqual(['1', '9', '3', '9']);
  });
});

describe('dates', () => {
  it('standardizes dates to ISO and leaves invalid values untouched', () => {
    const out = applyOp(ds([['d', ['05/01/2024', 'hello', '2024-02-03']]]), {
      type: 'standardizeDates',
      columns: ['d'],
      outputFormat: 'iso',
    });
    expect(col(out.dataset, 'd')).toEqual(['2024-01-05', 'hello', '2024-02-03']);
  });

  it('standardizes to dmy and mdy output', () => {
    expect(
      col(
        applyOp(ds([['d', ['2024-01-05']]]), { type: 'standardizeDates', columns: ['d'], outputFormat: 'dmy' })
          .dataset,
        'd',
      ),
    ).toEqual(['05/01/2024']);
    expect(
      col(
        applyOp(ds([['d', ['2024-01-05']]]), { type: 'standardizeDates', columns: ['d'], outputFormat: 'mdy' })
          .dataset,
        'd',
      ),
    ).toEqual(['01/05/2024']);
  });
});

describe('validation ops', () => {
  it('clearInvalid clears bad emails but leaves good ones', () => {
    const out = applyOp(ds([['e', ['a@b.com', 'bad', 'x@y.zz']]]), {
      type: 'validateEmail',
      columns: ['e'],
      action: 'clearInvalid',
    });
    expect(col(out.dataset, 'e')).toEqual(['a@b.com', '', 'x@y.zz']);
  });

  it('dropInvalidRows removes rows with bad numbers', () => {
    const out = applyOp(ds([['n', ['1', 'x', '3']]]), {
      type: 'validateNumbers',
      columns: ['n'],
      action: 'dropInvalidRows',
    });
    expect(out.dataset.rowCount).toBe(2);
    expect(col(out.dataset, 'n')).toEqual(['1', '3']);
  });

  it('reportOnly does not change data', () => {
    const out = applyOp(ds([['e', ['bad']]]), {
      type: 'validateEmail',
      columns: ['e'],
      action: 'reportOnly',
    });
    expect(col(out.dataset, 'e')).toEqual(['bad']);
  });
});

describe('convertColumn', () => {
  it('converts text numbers by stripping thousands separators', () => {
    const out = applyOp(ds([['n', ['1,234.5', '12']]]), {
      type: 'convertColumn',
      columns: ['n'],
      targetType: 'number',
      numberFormat: 'trim-commas',
    });
    expect(col(out.dataset, 'n')).toEqual(['1234.5', '12']);
  });

  it('leaves unparseable values unchanged on number conversion', () => {
    const out = applyOp(ds([['n', ['1', 'abc']]]), {
      type: 'convertColumn',
      columns: ['n'],
      targetType: 'number',
      numberFormat: 'trim-commas',
    });
    expect(col(out.dataset, 'n')).toEqual(['1', 'abc']);
    expect(out.stats.cellsChanged).toBe(0);
  });
});

describe('structure ops', () => {
  it('renames a column', () => {
    const out = applyOp(ds([['a', ['1']]]), { type: 'renameColumn', from: 'a', to: 'alpha' });
    expect(out.dataset.columns.map((c) => c.name)).toEqual(['alpha']);
  });

  it('reorders columns and appends unlisted ones', () => {
    const out = applyOp(
      ds([
        ['a', ['1']],
        ['b', ['2']],
        ['c', ['3']],
      ]),
      { type: 'reorderColumns', order: ['c', 'a'] },
    );
    expect(out.dataset.columns.map((c) => c.name)).toEqual(['c', 'a', 'b']);
  });

  it('splits a column by separator', () => {
    const out = applyOp(ds([['full', ['ali khan', 'sara ali']]]), {
      type: 'splitColumn',
      column: 'full',
      separator: ' ',
      into: ['first', 'last'],
    });
    expect(col(out.dataset, 'first')).toEqual(['ali', 'sara']);
    expect(col(out.dataset, 'last')).toEqual(['khan', 'ali']);
    expect(col(out.dataset, 'full')).toEqual(['ali khan', 'sara ali']);
  });

  it('merges columns with a separator and can drop originals', () => {
    const out = applyOp(
      ds([
        ['a', ['1', '']],
        ['b', ['', '2']],
      ]),
      { type: 'mergeColumns', columns: ['a', 'b'], separator: '-', into: 'ab', keepOriginal: false },
    );
    // empty parts are skipped when merging, so no dangling separators remain
    expect(col(out.dataset, 'ab')).toEqual(['1', '2']);
    expect(out.dataset.columns.map((c) => c.name)).toEqual(['ab']);
  });

  it('removes and selects columns', () => {
    const d = () =>
      ds([
        ['a', ['1']],
        ['b', ['2']],
        ['c', ['3']],
      ]);
    expect(applyOp(d(), { type: 'removeColumns', columns: ['b'] }).dataset.columns.map((c) => c.name)).toEqual(['a', 'c']);
    expect(applyOp(d(), { type: 'selectColumns', columns: ['c', 'a'] }).dataset.columns.map((c) => c.name)).toEqual(['c', 'a']);
  });

  it('removes rows by value', () => {
    const out = applyOp(ds([['s', ['done', 'DONE', 'todo']]]), {
      type: 'removeRowsByValue',
      column: 's',
      value: 'done',
      caseSensitive: false,
    });
    expect(col(out.dataset, 's')).toEqual(['todo']);
  });
});

describe('previewOp', () => {
  it('previews affected rows, samples and possible data loss without mutating', () => {
    const d = ds([['a', ['1', '1', '2']]]);
    const p = previewOp(d, { type: 'removeDuplicates' } as CleaningOp);
    expect(p.affectedRows).toBe(1);
    expect(p.unchangedRows).toBe(2);
    expect(p.possibleDataLoss.length).toBeGreaterThan(0);
    expect(d.rowCount).toBe(3); // original untouched
  });

  it('shows before/after samples for cell changes', () => {
    const p = previewOp(ds([['a', [' x ']]]), { type: 'trim' });
    expect(p.samples[0]).toMatchObject({ row: 0, column: 'a', before: ' x ', after: 'x' });
    expect(p.affectedRows).toBe(1);
    expect(p.affectedColumns).toEqual(['a']);
  });

  it('caps samples', () => {
    const values = Array.from({ length: 100 }, () => ' x ');
    const p = previewOp(ds([['a', values]]), { type: 'trim' });
    expect(p.samples.length).toBeLessThanOrEqual(50);
    expect(p.affectedRows).toBe(100);
  });
});

describe('applyOps', () => {
  it('applies a pipeline in order', () => {
    const out = applyOps(ds([['a', [' x ', ' x ', 'y']]]), [
      { type: 'trim' },
      { type: 'removeDuplicates' },
    ]);
    expect(col(out.dataset, 'a')).toEqual(['x', 'y']);
    expect(out.dataset.rowCount).toBe(2);
  });
});
