import { describe, expect, it } from 'vitest';
import type { ImportType } from '@prisma/client';
import { parseImportFile } from '../../../src/modules/imports/import-parser.js';

const NOW = new Date('2026-11-28T12:00:00Z');

function parse(type: ImportType, text: string, maxRows = 1_000) {
  return parseImportFile(type, text, maxRows, NOW);
}

function firstErrors(result: ReturnType<typeof parse>) {
  const row = result.rows.rows[0];
  expect(row).toBeDefined();
  expect(row?.result.ok).toBe(false);
  return row?.result.ok === false ? row.result.errors : [];
}

describe('parseImportFile', () => {
  it('parses a participant CSV with BOM, semicolons and normalized header names', () => {
    const result = parse(
      'PARTICIPANTS',
      '\uFEFFFirst Name;Last-Name;EMAIL;Country;Birth Year\nAda;Lovelace;Ada@Example.com;fr;1990\n',
    );

    expect(result.headerErrors).toEqual([]);
    expect(result.delimiter).toBe(';');
    expect(result.columns).toEqual(['first_name', 'last_name', 'email', 'country', 'birth_year']);
    expect(result.totalRows).toBe(1);
    expect(result.tooManyRows).toBe(false);
    expect(result.rows.type).toBe('PARTICIPANTS');
    expect(result.rows.rows[0]?.rowNumber).toBe(2);
    expect(result.rows.rows[0]?.result).toEqual({
      ok: true,
      value: {
        firstName: 'Ada',
        lastName: 'Lovelace',
        email: 'ada@example.com',
        country: 'FR',
        birthYear: 1990,
      },
    });
  });

  it('reports a missing header when the document is empty', () => {
    const result = parse('PARTICIPANTS', '\uFEFF');

    expect(result.headerErrors).toEqual([
      { column: '#', code: 'MISSING_HEADER', message: 'The header is missing.' },
    ]);
    expect(result.totalRows).toBe(0);
    expect(result.rows.rows).toEqual([]);
  });

  it('reports unknown, duplicate and missing columns without parsing rows', () => {
    const result = parse(
      'PARTICIPANTS',
      'first_name,first_name,email,unknown\nAda,Lovelace,ada@example.com,x\n',
    );

    const codes = result.headerErrors.map((error) => error.code).sort();

    expect(codes).toEqual(['DUPLICATE_COLUMN', 'MISSING_COLUMN', 'UNKNOWN_COLUMN']);
    expect(result.headerErrors).toContainEqual({
      column: 'last_name',
      code: 'MISSING_COLUMN',
      message: 'Missing column.',
    });
    expect(result.totalRows).toBe(1);
    expect(result.rows.rows).toEqual([]);
  });

  it('rejects a row whose column count differs from the header', () => {
    const result = parse('PARTICIPANTS', 'first_name,last_name,email\nAda,Lovelace\n');

    expect(firstErrors(result)).toEqual([
      { column: '#', code: 'COLUMN_COUNT', message: 'Expected 3 columns but found 2.' },
    ]);
  });

  it('stops collecting rows as soon as the configured limit is exceeded', () => {
    const result = parse(
      'PARTICIPANTS',
      'first_name,last_name,email\nA,One,a@example.com\nB,Two,b@example.com\nC,Three,c@example.com\n',
      2,
    );

    expect(result.totalRows).toBe(3);
    expect(result.tooManyRows).toBe(true);
    expect(result.rows.rows).toHaveLength(2);
  });

  it('validates participant fields', () => {
    const result = parse(
      'PARTICIPANTS',
      'first_name,last_name,email,birth_year,country,gender\nAda,Lovelace,not-an-email,1800,FRA,alien\n',
    );

    const details = firstErrors(result)
      .map((error) => `${error.column}:${error.code}`)
      .sort();

    expect(details).toEqual([
      'birth_year:INVALID_VALUE',
      'country:INVALID_VALUE',
      'email:INVALID_EMAIL',
      'gender:INVALID_VALUE',
    ]);
  });

  it('parses a registration row and defaults the source to IMPORT', () => {
    const result = parse(
      'REGISTRATIONS',
      'email,ticket,status,registered_at\nada@example.com,VIP,confirmed,2026-01-02T10:30:00+01:00\n',
    );

    expect(result.rows.rows[0]?.result).toEqual({
      ok: true,
      value: {
        email: 'ada@example.com',
        ticket: 'VIP',
        status: 'CONFIRMED',
        registeredAt: new Date('2026-01-02T09:30:00Z'),
        source: 'IMPORT',
      },
    });
  });

  it('rejects an invalid registration status and a date without an offset', () => {
    const result = parse(
      'REGISTRATIONS',
      'email,ticket,status,registered_at\nada@example.com,VIP,MAYBE,2026-01-02\n',
    );

    const details = firstErrors(result).map((error) => `${error.column}:${error.code}`);

    expect(details).toEqual(['status:INVALID_VALUE', 'registered_at:INVALID_DATE']);
  });

  it('requires checked_in_at on check-in rows', () => {
    const result = parse('CHECKINS', 'email,checked_in_at\nada@example.com,\n');

    expect(firstErrors(result)).toEqual([
      { column: 'checked_in_at', code: 'REQUIRED', message: 'Value is required.' },
    ]);
  });

  it('parses a paid ticket payment', () => {
    const result = parse(
      'PAYMENTS',
      'type,amount,status,email,paid_at\nTICKET,120.50,PAID,ada@example.com,2026-01-02T10:30:00Z\n',
    );

    expect(result.rows.rows[0]?.result).toEqual({
      ok: true,
      value: {
        type: 'TICKET',
        amount: '120.50',
        status: 'PAID',
        email: 'ada@example.com',
        paidAt: new Date('2026-01-02T10:30:00Z'),
      },
    });
  });

  it('rejects a PAID payment without paid_at', () => {
    const result = parse(
      'PAYMENTS',
      'type,amount,status,email,paid_at\nTICKET,10.00,PAID,ada@example.com,\n',
    );

    expect(firstErrors(result)).toEqual([
      { column: 'paid_at', code: 'REQUIRED', message: 'A paid transaction requires paid_at.' },
    ]);
  });

  it('rejects invalid payment amounts and identifiers', () => {
    const result = parse(
      'PAYMENTS',
      'type,amount,status,email,registration_id\nTICKET,0,PENDING,ada@example.com,not-a-uuid\n',
    );

    const details = firstErrors(result)
      .map((error) => `${error.column}:${error.code}`)
      .sort();

    expect(details).toEqual(['amount:INVALID_AMOUNT', 'registration_id:INVALID_ID']);
  });

  it('requires an email or registration_id for ticket payments', () => {
    const result = parse('PAYMENTS', 'type,amount,status\nTICKET,10.00,PENDING\n');

    expect(firstErrors(result)).toEqual([
      {
        column: 'email',
        code: 'REQUIRED',
        message: 'A TICKET payment requires email or registration_id.',
      },
    ]);
  });

  it('requires a booth reservation for booth payments', () => {
    const result = parse(
      'PAYMENTS',
      'type,amount,status,email\nBOOTH,10.00,PENDING,ada@example.com\n',
    );

    expect(firstErrors(result)).toEqual([
      {
        column: 'booth_reservation_id',
        code: 'REQUIRED',
        message: 'A BOOTH payment requires booth_reservation_id.',
      },
    ]);
  });

  it('accepts quoted participant names containing the delimiter', () => {
    const result = parse(
      'PARTICIPANTS',
      'first_name,last_name,email\nAda,"Lovelace, Jr",ada@example.com\n',
    );

    expect(result.rows.rows[0]?.result.ok).toBe(true);
    expect(result.rows.rows[0]?.values).toEqual(['Ada', 'Lovelace, Jr', 'ada@example.com']);
  });
});
