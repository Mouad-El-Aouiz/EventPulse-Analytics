import { describe, expect, it } from 'vitest';
import {
  CsvParseError,
  detectDelimiter,
  normalizeCsvText,
  parseCsvRecords,
  serializeCsv,
  stripBom,
} from '../../../src/modules/imports/csv.js';

function records(text: string, delimiter: ',' | ';' = ','): ReturnType<typeof collect> {
  return collect(parseCsvRecords(text, delimiter));
}

function collect(generator: Generator<{ values: string[]; line: number }>) {
  return [...generator];
}

describe('CSV utilities', () => {
  it('strips a leading BOM only once', () => {
    expect(stripBom('\uFEFFemail')).toBe('email');
    expect(stripBom('email')).toBe('email');
    expect(stripBom('email\uFEFF')).toBe('email\uFEFF');
  });

  it('normalizes CRLF/CR, strips trailing blanks and the BOM', () => {
    expect(normalizeCsvText('\uFEFFa,b\r\nc,d \r\ne,f\t\r')).toBe('a,b\nc,d\ne,f\n');
  });

  it('detects the delimiter from the header line, ignoring quoted content', () => {
    expect(detectDelimiter('first_name,last_name,email')).toBe(',');
    expect(detectDelimiter('first_name;last_name;email')).toBe(';');
    expect(detectDelimiter('"a;b",c,d')).toBe(',');
    expect(detectDelimiter('"a,b";c;d')).toBe(';');
  });

  it('parses quoted fields with embedded delimiters and newlines', () => {
    const parsed = records('name,note\n"Lovelace, Ada","line 1\nline 2"\n');

    expect(parsed).toHaveLength(2);
    expect(parsed[0]?.values).toEqual(['name', 'note']);
    expect(parsed[1]?.values).toEqual(['Lovelace, Ada', 'line 1\nline 2']);
    expect(parsed[1]?.line).toBe(2);
  });

  it('parses escaped double quotes inside quoted fields', () => {
    const parsed = records('a,b\n"say ""hi""",2\n');

    expect(parsed[1]?.values).toEqual(['say "hi"', '2']);
  });

  it('does not emit a record for a trailing newline', () => {
    const parsed = records('a,b\n1,2\n');

    expect(parsed).toHaveLength(2);
  });

  it('keeps empty unquoted rows out of the record stream', () => {
    const parsed = records('a,b\n\n1,2\n');

    expect(parsed).toHaveLength(2);
    expect(parsed[1]?.values).toEqual(['1', '2']);
  });

  it('throws on an unterminated quoted field', () => {
    expect(() => records('a,b\n"oops,2\n')).toThrow(CsvParseError);
  });

  it('serializes with semicolons and neutralises spreadsheet formulas', () => {
    const csv = serializeCsv([
      ['row_number', 'message'],
      ['2', '=HYPERLINK("http://evil")'],
      ['3', 'plain; value'],
      ['4', 'quoted "value"'],
    ]);

    expect(csv.split('\r\n')).toEqual([
      'row_number;message',
      '2;"\'=HYPERLINK(""http://evil"")"',
      '3;"plain; value"',
      '4;"quoted ""value"""',
    ]);
  });
});
