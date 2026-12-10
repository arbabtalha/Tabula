import { describe, it, expect } from 'vitest';
import { toCsv, sanitizeFormulaValue, buildFileName, escapeCsvCell } from '../../src/lib/export';
import type { Dataset, Column, ExportOptions } from '../../src/types';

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

const base: ExportOptions = {
  delimiter: ',',
  quoting: 'minimal',
  includeHeader: true,
  lineEnding: '\n',
  bom: false,
  fileName: 'out.csv',
  safeFormulas: true,
};

describe('sanitizeFormulaValue (CSV formula injection protection)', () => {
  it('guards dangerous formula characters', () => {
    expect(sanitizeFormulaValue('=1+1')).toBe("'=1+1");
    expect(sanitizeFormulaValue('+cmd')).toBe("'+cmd");
    expect(sanitizeFormulaValue('@SUM(A1)')).toBe("'@SUM(A1)");
    expect(sanitizeFormulaValue('\t=1+1')).toBe("'\t=1+1");
    expect(sanitizeFormulaValue('\r=1+1')).toBe("'\r=1+1");
  });

  it('does not turn negative numbers into text', () => {
    expect(sanitizeFormulaValue('-42')).toBe('-42');
    expect(sanitizeFormulaValue('-3.14')).toBe('-3.14');
  });

  it('guards minus-prefixed non-numeric formula payloads', () => {
    expect(sanitizeFormulaValue('-2+3+cmd|calc')).toBe("'-2+3+cmd|calc");
  });

  it('leaves ordinary values alone', () => {
    expect(sanitizeFormulaValue('hello')).toBe('hello');
    expect(sanitizeFormulaValue('a=b')).toBe('a=b');
    expect(sanitizeFormulaValue('42')).toBe('42');
  });
});

describe('escapeCsvCell', () => {
  it('quotes only when needed in minimal mode', () => {
    expect(escapeCsvCell('plain', base)).toBe('plain');
    expect(escapeCsvCell('a,b', base)).toBe('"a,b"');
    expect(escapeCsvCell('say "hi"', base)).toBe('"say ""hi"""');
    expect(escapeCsvCell('line\nbreak', base)).toBe('"line\nbreak"');
    expect(escapeCsvCell(' padded ', base)).toBe('" padded "');
  });

  it('quotes everything in all mode', () => {
    expect(escapeCsvCell('plain', { ...base, quoting: 'all' })).toBe('"plain"');
    expect(escapeCsvCell('a"b', { ...base, quoting: 'all' })).toBe('"a""b"');
  });
});

describe('toCsv', () => {
  it('exports headers and rows in column order', () => {
    const csv = toCsv(
      ds([
        ['a', ['1', '3']],
        ['b', ['2', '4']],
      ]),
      base,
    );
    expect(csv).toBe('a,b\n1,2\n3,4\n');
  });

  it('can exclude the header', () => {
    const csv = toCsv(ds([['a', ['1']]]), { ...base, includeHeader: false });
    expect(csv).toBe('1\n');
  });

  it('supports custom delimiters and CRLF line endings', () => {
    const csv = toCsv(ds([['a', ['1']]]), { ...base, delimiter: ';', lineEnding: '\r\n' });
    expect(csv).toBe('a\r\n1\r\n');
  });

  it('preserves international characters, empty cells and leading zeros', () => {
    const csv = toCsv(
      ds([
        ['name', ['مرحبا', '']],
        ['code', ['007', '00042']],
      ]),
      base,
    );
    expect(csv).toBe('name,code\nمرحبا,007\n,00042\n');
  });

  it('preserves negative numbers as plain values', () => {
    const csv = toCsv(ds([['n', ['-42', '-3.5']]]), base);
    expect(csv).toBe('n\n-42\n-3.5\n');
  });

  it('protects against formula injection by default', () => {
    const csv = toCsv(ds([['c', ['=1+1', 'ok']]]), base);
    expect(csv).toBe('c\n\'=1+1\nok\n');
  });

  it('can disable formula protection explicitly', () => {
    const csv = toCsv(ds([['c', ['=1+1']]]), { ...base, safeFormulas: false });
    expect(csv).toBe('c\n=1+1\n');
  });

  it('exports a selected subset of columns in the requested order', () => {
    const csv = toCsv(
      ds([
        ['a', ['1']],
        ['b', ['2']],
        ['c', ['3']],
      ]),
      { ...base, columns: ['c', 'a'] },
    );
    expect(csv).toBe('c,a\n3,1\n');
  });

  it('adds a UTF-8 BOM when requested', () => {
    const csv = toCsv(ds([['a', ['1']]]), { ...base, bom: true });
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv.slice(1)).toBe('a\n1\n');
  });

  it('quotes all values when requested to protect identifiers', () => {
    const csv = toCsv(ds([['code', ['007']]]), { ...base, quoting: 'all' });
    expect(csv).toBe('"code"\n"007"\n');
  });
});

describe('buildFileName', () => {
  it('adds .csv and strips unsafe characters', () => {
    expect(buildFileName('my file')).toBe('my-file.csv');
    expect(buildFileName('bad/name\\x')).toBe('bad-name-x.csv');
    expect(buildFileName('data.csv')).toBe('data.csv');
    expect(buildFileName('')).toBe('tabula-export.csv');
    expect(buildFileName('../evil')).toBe('evil.csv');
    expect(buildFileName('x'.repeat(200))).toHaveLength(104);
  });
});
