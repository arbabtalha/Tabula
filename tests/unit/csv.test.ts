import { describe, it, expect } from 'vitest';
import {
  detectDelimiter,
  detectHasHeader,
  detectEncoding,
  decodeText,
  parseCsvText,
  parseCsvBytes,
  normalizeLineEnding,
  uniqueColumnName,
} from '../../src/lib/csv';

/**
 * CSV import tests — MASTER PROJECT INSTRUCTIONS §13 "CSV Import Tests".
 * These tests were written before the implementation (ECC RED) and cover
 * normal files, edge cases, encodings, international text and malformed data.
 */
describe('detectDelimiter', () => {
  it('detects comma', () => {
    const r = detectDelimiter('a,b,c\n1,2,3\n');
    expect(r.delimiter).toBe(',');
  });

  it('detects semicolon', () => {
    const r = detectDelimiter('a;b;c\n1;2;3\n4;5;6\n');
    expect(r.delimiter).toBe(';');
  });

  it('detects tab', () => {
    const r = detectDelimiter('a\tb\tc\n1\t2\t3\n');
    expect(r.delimiter).toBe('\t');
  });

  it('detects pipe', () => {
    const r = detectDelimiter('a|b|c\n1|2|3\n');
    expect(r.delimiter).toBe('|');
  });

  it('is not confused by commas inside quoted fields when semicolon is the delimiter', () => {
    const text = 'name;notes\n"x, y";"a, b"\n"p, q";"c, d"\n';
    const r = detectDelimiter(text);
    expect(r.delimiter).toBe(';');
    expect(r.confident).toBe(true);
  });

  it('flags low confidence for one ambiguous line', () => {
    const r = detectDelimiter('just one line without structure');
    expect(r.confident).toBe(false);
    expect(r.delimiter).toBe(',');
  });
});

describe('detectHasHeader', () => {
  it('detects a header row of distinct text labels', () => {
    expect(detectHasHeader([['name', 'age'], ['ali', '30']])).toBe(true);
  });

  it('detects numeric first row as data', () => {
    expect(detectHasHeader([['1', '2'], ['3', '4']])).toBe(false);
  });

  it('detects duplicate labels as data-ish (no unique header)', () => {
    expect(detectHasHeader([['a', 'a'], ['1', '2']])).toBe(false);
  });

  it('an empty first row is not a header', () => {
    expect(detectHasHeader([['', ''], ['1', '2']])).toBe(false);
  });
});

describe('detectEncoding / decodeText', () => {
  it('detects UTF-8 BOM', () => {
    const bytes = new Uint8Array([0xef, 0xbb, 0xbf, 0x61, 0x2c, 0x62]);
    expect(detectEncoding(bytes)).toBe('utf-8-bom');
  });

  it('detects plain UTF-8', () => {
    const bytes = new TextEncoder().encode('name,city\n');
    expect(detectEncoding(bytes)).toBe('utf-8');
  });

  it('detects UTF-16LE BOM', () => {
    const bytes = new Uint8Array([0xff, 0xfe, 0x61, 0x00]);
    expect(detectEncoding(bytes)).toBe('utf-16le');
  });

  it('strips the BOM when decoding utf-8-bom', () => {
    const bytes = new Uint8Array([0xef, 0xbb, 0xbf, 0x61, 0x2c, 0x62]);
    expect(decodeText(bytes, 'utf-8-bom')).toBe('a,b');
  });

  it('decodes UTF-16LE text', () => {
    const bytes = new Uint8Array([0xff, 0xfe, 0x68, 0x00, 0x69, 0x00]);
    expect(decodeText(bytes, 'utf-16le')).toBe('hi');
  });
});

describe('normalizeLineEnding', () => {
  it('reports CRLF files', () => {
    const r = normalizeLineEnding('a,b\r\n1,2\r\n');
    expect(r.lineEnding).toBe('\r\n');
    expect(r.text).toBe('a,b\n1,2\n');
  });

  it('reports mixed endings', () => {
    const r = normalizeLineEnding('a,b\r\n1,2\n');
    expect(r.lineEnding).toBe('mixed');
  });
});

describe('uniqueColumnName', () => {
  it('returns the name when free', () => {
    expect(uniqueColumnName('email', new Set())).toBe('email');
  });

  it('suffixes duplicates', () => {
    expect(uniqueColumnName('email', new Set(['email']))).toBe('email_2');
    expect(uniqueColumnName('email', new Set(['email', 'email_2']))).toBe('email_3');
  });
});

describe('parseCsvText', () => {
  const meta = (over: Partial<{ fileName: string }> = {}) => over;

  it('parses a normal CSV with a header', () => {
    const r = parseCsvText('name,age\nali,30\nsara,25\n', { hasHeader: true }, meta());
    expect(r.dataset.rowCount).toBe(2);
    expect(r.dataset.columns.map((c) => c.name)).toEqual(['name', 'age']);
    expect(r.dataset.columns[0]?.values).toEqual(['ali', 'sara']);
  });

  it('parses quoted fields containing commas', () => {
    const r = parseCsvText('name,city\n"ali, jr","peshawar, nwfp"\n', { hasHeader: true }, meta());
    expect(r.dataset.columns[0]?.values[0]).toBe('ali, jr');
    expect(r.dataset.columns[1]?.values[0]).toBe('peshawar, nwfp');
  });

  it('parses quoted fields containing line breaks', () => {
    const r = parseCsvText('notes,x\n"line1\nline2",1\n', { hasHeader: true }, meta());
    expect(r.dataset.columns[0]?.values[0]).toBe('line1\nline2');
    expect(r.dataset.rowCount).toBe(1);
  });

  it('handles an empty file with a warning', () => {
    const r = parseCsvText('', {}, meta());
    expect(r.dataset.rowCount).toBe(0);
    expect(r.warnings.map((w) => w.code)).toContain('empty-file');
  });

  it('handles a single cell file', () => {
    const r = parseCsvText('hello', {}, meta());
    expect(r.dataset.rowCount).toBe(0); // header-only
    expect(r.dataset.columns[0]?.name).toBe('hello');
  });

  it('parses semicolon delimiters when told', () => {
    const r = parseCsvText('a;b\n1;2\n', { delimiter: ';', hasHeader: true }, meta());
    expect(r.dataset.columns[1]?.values[0]).toBe('2');
  });

  it('auto-detects the delimiter when not given', () => {
    const r = parseCsvText('a;b;c\n1;2;3\n', { hasHeader: true }, meta());
    expect(r.dataset.meta.delimiter).toBe(';');
  });

  it('supports missing headers by generating column names', () => {
    const r = parseCsvText('1,2\n3,4\n', { hasHeader: false }, meta());
    expect(r.dataset.rowCount).toBe(2);
    expect(r.dataset.columns.map((c) => c.name)).toEqual(['Column 1', 'Column 2']);
  });

  it('renames duplicate headers instead of losing columns', () => {
    const r = parseCsvText('id,id,name\n1,2,3\n', { hasHeader: true }, meta());
    expect(r.dataset.columns.map((c) => c.name)).toEqual(['id', 'id_2', 'name']);
    expect(r.warnings.map((w) => w.code)).toContain('duplicate-header');
  });

  it('pads ragged rows and keeps the data', () => {
    const r = parseCsvText('a,b,c\n1,2\n3,4,5,6\n', { hasHeader: true }, meta());
    expect(r.warnings.map((w) => w.code)).toContain('ragged-rows');
    expect(r.dataset.rowCount).toBe(2);
    // row 1 padded
    expect(r.dataset.columns[2]?.values[0]).toBe('');
    // extra value of row 2 kept in a generated 4th column
    expect(r.dataset.columns[3]?.values[1]).toBe('6');
  });

  it('keeps empty columns', () => {
    const r = parseCsvText('a,,c\n1,,3\n', { hasHeader: true }, meta());
    expect(r.dataset.columns).toHaveLength(3);
    expect(r.dataset.columns[1]?.values[0]).toBe('');
  });

  it('preserves leading zeros', () => {
    const r = parseCsvText('code\n007\n00042\n', { hasHeader: true }, meta());
    expect(r.dataset.columns[0]?.values).toEqual(['007', '00042']);
  });

  it('preserves international text (Urdu, Arabic, CJK)', () => {
    const r = parseCsvText('نام,شہر\nعلی,پشاور\n', { hasHeader: true }, meta());
    expect(r.dataset.columns[0]?.name).toBe('نام');
    expect(r.dataset.columns[0]?.values[0]).toBe('علی');
    const r2 = parseCsvText('name\n東京\nمرحبا\n', { hasHeader: true }, meta());
    expect(r2.dataset.columns[0]?.values).toEqual(['東京', 'مرحبا']);
  });

  it('preserves long cell values', () => {
    const long = 'x'.repeat(5000);
    const r = parseCsvText(`v\n${long}\n`, { hasHeader: true }, meta());
    expect(r.dataset.columns[0]?.values[0]).toHaveLength(5000);
  });

  it('keeps date-like values as text', () => {
    const r = parseCsvText('d\n2024-01-05\n05/06/2024\n', { hasHeader: true }, meta());
    expect(r.dataset.columns[0]?.values).toEqual(['2024-01-05', '05/06/2024']);
  });

  it('handles unclosed quotes with a warning instead of throwing', () => {
    const r = parseCsvText('a,b\n"unterminated,2\n', { hasHeader: true }, meta());
    expect(r.warnings.map((w) => w.code)).toContain('unclosed-quote');
    expect(r.dataset.rowCount).toBeGreaterThanOrEqual(1);
  });

  it('carries file meta (name, delimiter, header flag)', () => {
    const r = parseCsvText('a,b\n1,2\n', { hasHeader: true }, { fileName: 'f.csv', fileSize: 10 });
    expect(r.dataset.meta.fileName).toBe('f.csv');
    expect(r.dataset.meta.hasHeader).toBe(true);
    expect(r.dataset.meta.originalColumnNames).toEqual(['a', 'b']);
  });
});

describe('parseCsvBytes', () => {
  it('parses UTF-8 BOM bytes and records the BOM', () => {
    const text = 'name\nمرحبا\n';
    const body = new TextEncoder().encode(text);
    const bytes = new Uint8Array(body.length + 3);
    bytes.set([0xef, 0xbb, 0xbf], 0);
    bytes.set(body, 3);
    const r = parseCsvBytes(bytes, { hasHeader: true }, { fileName: 'b.csv', fileSize: bytes.length });
    expect(r.dataset.meta.encoding).toBe('utf-8-bom');
    expect(r.dataset.columns[0]?.values[0]).toBe('مرحبا');
  });

  it('parses UTF-16LE bytes', () => {
    const text = 'a,b\n1,2\n';
    const bytes = new Uint8Array([0xff, 0xfe]);
    const enc = new Uint8Array(text.length * 2);
    for (let i = 0; i < text.length; i++) {
      enc[i * 2] = text.charCodeAt(i);
      enc[i * 2 + 1] = 0;
    }
    const all = new Uint8Array(bytes.length + enc.length);
    all.set(bytes, 0);
    all.set(enc, bytes.length);
    const r = parseCsvBytes(all, { hasHeader: true }, { fileName: 'u.csv', fileSize: all.length });
    expect(r.dataset.meta.encoding).toBe('utf-16le');
    expect(r.dataset.columns[1]?.values[0]).toBe('2');
  });
});
