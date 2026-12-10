import { describe, it, expect } from 'vitest';
import { profileColumns, analyzeQuality, inferColumnType, isValidEmail, isNumericValue, parseDateLoose } from '../../src/lib/quality';
import type { Dataset, Column } from '../../src/types';

function ds(cols: Array<[string, string[]]>, fileName = 't.csv'): Dataset {
  const columns: Column[] = cols.map(([name, values]) => ({ name, values }));
  const rowCount = columns[0]?.values.length ?? 0;
  return {
    columns,
    rowCount,
    meta: {
      fileName,
      fileSize: 100,
      delimiter: ',',
      hasHeader: true,
      encoding: 'utf-8',
      lineEnding: '\n',
      originalColumnNames: columns.map((c) => c.name),
    },
  };
}

describe('value helpers', () => {
  it('validates emails strictly enough to catch typos', () => {
    expect(isValidEmail('user@example.com')).toBe(true);
    expect(isValidEmail('user.name+tag@sub.example.co.uk')).toBe(true);
    expect(isValidEmail('user@@example.com')).toBe(false);
    expect(isValidEmail('user@example')).toBe(false);
    expect(isValidEmail('user @example.com')).toBe(false);
    expect(isValidEmail('')).toBe(false);
  });

  it('parses numbers with separators but keeps leading-zero ids distinct', () => {
    expect(isNumericValue('42')).toBe(true);
    expect(isNumericValue('-3.5')).toBe(true);
    expect(isNumericValue('1,234.5')).toBe(true);
    expect(isNumericValue('007')).toBe(true);
    expect(isNumericValue('12abc')).toBe(false);
    expect(isNumericValue('')).toBe(false);
    expect(isNumericValue('1.2.3')).toBe(false);
  });

  it('parses common date formats and rejects nonsense', () => {
    expect(parseDateLoose('2024-01-05')).not.toBeNull();
    expect(parseDateLoose('05/01/2024')).not.toBeNull();
    expect(parseDateLoose('2024-13-40')).toBeNull();
    expect(parseDateLoose('hello')).toBeNull();
    expect(parseDateLoose('')).toBeNull();
  });

  it('infers column types', () => {
    expect(inferColumnType(['1', '2.5', '3'])).toBe('number');
    expect(inferColumnType(['a', 'b', 'c'])).toBe('text');
    expect(inferColumnType(['2024-01-01', '2024-02-01'])).toBe('date');
    expect(inferColumnType(['true', 'false', 'true'])).toBe('boolean');
    expect(inferColumnType(['1', 'a', '', '3'])).toBe('mixed');
    expect(inferColumnType(['', '', ''])).toBe('empty');
  });
});

describe('profileColumns', () => {
  it('profiles numbers with stats', () => {
    const profiles = profileColumns(ds([['n', ['1', '2', '3', '']]]));
    const p = profiles[0]!;
    expect(p.type).toBe('number');
    expect(p.total).toBe(4);
    expect(p.missing).toBe(1);
    expect(p.unique).toBe(3);
    expect(p.numeric?.min).toBe(1);
    expect(p.numeric?.max).toBe(3);
    expect(p.numeric?.mean).toBe(2);
    expect(p.numeric?.median).toBe(2);
  });

  it('profiles text with length info and top values', () => {
    const profiles = profileColumns(ds([['t', ['aa', 'bb', 'aa', 'ccc']]]));
    const p = profiles[0]!;
    expect(p.type).toBe('text');
    expect(p.minLength).toBe(2);
    expect(p.maxLength).toBe(3);
    expect(p.topValues[0]).toEqual({ value: 'aa', count: 2 });
    expect(p.numeric).toBeUndefined();
  });

  it('does not compute meaningless numeric stats for text', () => {
    const profiles = profileColumns(ds([['t', ['x', 'y']]]));
    expect(profiles[0]!.numeric).toBeUndefined();
    expect(profiles[0]!.dates).toBeUndefined();
  });
});

describe('analyzeQuality', () => {
  it('counts rows, columns, empty cells, duplicate rows and empty rows', () => {
    const report = analyzeQuality(
      ds([
        ['a', ['1', '1', '', 'x']],
        ['b', ['2', '2', '', 'y']],
      ]),
    );
    expect(report.rowCount).toBe(4);
    expect(report.columnCount).toBe(2);
    expect(report.emptyCells).toBe(2);
    expect(report.emptyRows).toBe(1);
    expect(report.duplicateRows).toBe(1);
  });

  it('flags leading/trailing whitespace as confirmed problems', () => {
    const report = analyzeQuality(ds([['a', [' x', 'y ']]]));
    const f = report.findings.find((x) => x.rule === 'whitespace');
    expect(f).toBeDefined();
    expect(f!.severity).toBe('confirmed');
    expect(f!.count).toBe(2);
  });

  it('flags inconsistent casing as a possible problem', () => {
    const report = analyzeQuality(ds([['city', ['Peshawar', 'peshawar', 'PESHAWAR', 'Lahore']]]));
    const f = report.findings.find((x) => x.rule === 'inconsistent-casing');
    expect(f).toBeDefined();
    expect(f!.severity).toBe('possible');
    expect(f!.column).toBe('city');
  });

  it('flags invalid emails in an email column as possible for small samples', () => {
    const report = analyzeQuality(
      ds([['email', ['a@b.com', 'not-an-email', 'x@y.zz', 'also bad']]]),
    );
    const f = report.findings.find((x) => x.rule === 'invalid-email');
    expect(f).toBeDefined();
    expect(f!.severity).toBe('possible');
    expect(f!.count).toBe(2);
    expect(f!.examples.length).toBeGreaterThan(0);
  });

  it('confirms invalid emails only with 10+ invalid of 25+ mostly valid values', () => {
    const values: string[] = [];
    for (let i = 0; i < 20; i++) values.push(`user${i}@example.com`);
    for (let i = 0; i < 10; i++) values.push(`broken-${i}`);
    const report = analyzeQuality(ds([['email', values]]));
    const f = report.findings.find((x) => x.rule === 'invalid-email');
    expect(f).toBeDefined();
    expect(f!.severity).toBe('confirmed');
    expect(f!.count).toBe(10);
  });

  it('flags invalid numbers in a numeric column', () => {
    const report = analyzeQuality(ds([['n', ['1', '2', 'N/A', '4']]]));
    const f = report.findings.find((x) => x.rule === 'invalid-number');
    expect(f).toBeDefined();
    expect(f!.column).toBe('n');
    expect(f!.count).toBe(1);
  });

  it('reports low-cardinality columns as informational', () => {
    const report = analyzeQuality(ds([['status', new Array(30).fill('open').map((_v, i) => (i < 15 ? 'open' : 'closed'))]]));
    const f = report.findings.find((x) => x.rule === 'low-cardinality');
    expect(f).toBeDefined();
    expect(f!.severity).toBe('info');
  });

  it('reports possible outliers in numeric columns as informational', () => {
    const values = ['1', '2', '3', '2', '1', '2', '3', '2', '1000'];
    const report = analyzeQuality(ds([['n', values]]));
    const f = report.findings.find((x) => x.rule === 'outlier');
    expect(f).toBeDefined();
    expect(f!.severity).toBe('info');
  });

  it('flags empty columns as confirmed', () => {
    const report = analyzeQuality(
      ds([
        ['a', ['1', '2']],
        ['b', ['', '']],
      ]),
    );
    const f = report.findings.find((x) => x.rule === 'empty-column');
    expect(f).toBeDefined();
    expect(f!.severity).toBe('confirmed');
  });

  it('detects mixed data types in a column', () => {
    const report = analyzeQuality(ds([['x', ['1', '2', '3', 'hello', '5', '6', '7', '8', '9', '10']]]));
    const f = report.findings.find((x) => x.rule === 'mixed-types');
    expect(f).toBeDefined();
    expect(f!.severity).toBe('possible');
  });

  it('carries i18n message keys, not English strings', () => {
    const report = analyzeQuality(ds([['a', [' x']]]));
    for (const f of report.findings) {
      expect(f.messageKey).toMatch(/^[a-z][a-zA-Z0-9.-]+$/);
    }
  });
});
