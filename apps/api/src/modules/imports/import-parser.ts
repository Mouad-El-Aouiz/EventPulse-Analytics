import type { ImportType } from '@prisma/client';
import { detectDelimiter, normalizeCsvText, parseCsvRecords } from './csv.js';
import {
  parseCheckInRow,
  parseParticipantRow,
  parsePaymentRow,
  parseRegistrationRow,
  validateHeader,
  type ImportFieldError,
  type ParsedCheckIn,
  type ParsedParticipant,
  type ParsedPayment,
  type ParsedRegistration,
  type ParseResult,
} from './import-schema.js';

export interface ParsedRow<T> {
  rowNumber: number;
  values: string[];
  result: ParseResult<T>;
}

export type ParsedRows =
  | { type: 'PARTICIPANTS'; rows: ParsedRow<ParsedParticipant>[] }
  | { type: 'REGISTRATIONS'; rows: ParsedRow<ParsedRegistration>[] }
  | { type: 'CHECKINS'; rows: ParsedRow<ParsedCheckIn>[] }
  | { type: 'PAYMENTS'; rows: ParsedRow<ParsedPayment>[] };

export interface ParsedImportFile {
  delimiter: ',' | ';';
  columns: string[];
  headerErrors: ImportFieldError[];
  totalRows: number;
  tooManyRows: boolean;
  rows: ParsedRows;
}

function parseRow(
  type: ImportType,
  columns: readonly string[],
  values: readonly string[],
  now: Date,
): ParseResult<ParsedParticipant | ParsedRegistration | ParsedCheckIn | ParsedPayment> {
  if (values.length !== columns.length) {
    return {
      ok: false,
      errors: [
        {
          column: '#',
          code: 'COLUMN_COUNT',
          message: `Expected ${columns.length} columns but found ${values.length}.`,
        },
      ],
    };
  }

  switch (type) {
    case 'PARTICIPANTS':
      return parseParticipantRow(columns, values, now);
    case 'REGISTRATIONS':
      return parseRegistrationRow(columns, values);
    case 'CHECKINS':
      return parseCheckInRow(columns, values);
    case 'PAYMENTS':
      return parsePaymentRow(columns, values);
  }
}

export function parseImportFile(
  type: ImportType,
  text: string,
  maxRows: number,
  now: Date,
): ParsedImportFile {
  const normalized = normalizeCsvText(text);
  const delimiter = detectDelimiter(normalized);
  const records = parseCsvRecords(normalized, delimiter);
  const first = records.next();

  if (first.done) {
    return {
      delimiter,
      columns: [],
      headerErrors: [{ column: '#', code: 'MISSING_HEADER', message: 'The header is missing.' }],
      totalRows: 0,
      tooManyRows: false,
      rows: emptyRows(type),
    };
  }

  const header = validateHeader(type, first.value.values);
  const rows: ParsedRow<unknown>[] = [];
  let totalRows = 0;
  let tooManyRows = false;

  if (header.errors.length === 0) {
    for (const record of records) {
      totalRows += 1;

      if (totalRows > maxRows) {
        tooManyRows = true;
        break;
      }

      rows.push({
        rowNumber: record.line,
        values: record.values,
        result: parseRow(type, header.columns, record.values, now),
      });
    }
  } else {
    for (const record of records) {
      if (record.values.length === 0) {
        continue;
      }

      totalRows += 1;

      if (totalRows > maxRows) {
        tooManyRows = true;
        break;
      }
    }
  }

  return {
    delimiter,
    columns: header.columns,
    headerErrors: header.errors,
    totalRows,
    tooManyRows,
    // The public union is narrowed by the discriminant, not by the row type.
    rows: { type, rows } as unknown as ParsedRows,
  };
}

function emptyRows(type: ImportType): ParsedRows {
  return { type, rows: [] } as unknown as ParsedRows;
}
