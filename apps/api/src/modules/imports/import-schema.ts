import type { ImportType } from '@prisma/client';

export interface ImportFieldError {
  column: string;
  code: string;
  message: string;
}

export interface ImportRowError extends ImportFieldError {
  rowNumber: number;
}

export type ParseResult<T> = { ok: true; value: T } | { ok: false; errors: ImportFieldError[] };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MONEY_PATTERN = /^\d{1,10}(?:\.\d{1,2})?$/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ISO_DATE_TIME =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/;

export function isUuid(value: string): boolean {
  return UUID_PATTERN.test(value);
}

export const REGISTRATION_STATUSES = ['PENDING', 'CONFIRMED', 'CANCELLED', 'WAITLISTED'] as const;
export const REGISTRATION_SOURCES = [
  'MANUAL',
  'IMPORT',
  'INGESTION_API',
  'PARTNER',
  'OTHER',
] as const;
export const PAYMENT_TYPES = ['TICKET', 'BOOTH'] as const;
export const PAYMENT_STATUSES = ['PENDING', 'PAID', 'FAILED', 'CANCELLED'] as const;
export const GENDERS = ['FEMALE', 'MALE', 'NON_BINARY', 'UNDISCLOSED', 'UNKNOWN'] as const;

export interface ColumnSpec {
  required: readonly string[];
  optional: readonly string[];
}

export const COLUMN_SPECS: Record<ImportType, ColumnSpec> = {
  PARTICIPANTS: {
    required: ['first_name', 'last_name', 'email'],
    optional: ['phone', 'country', 'region', 'city', 'birth_year', 'gender'],
  },
  REGISTRATIONS: {
    required: ['email', 'ticket', 'status'],
    optional: ['registered_at', 'source', 'source_detail', 'first_name', 'last_name'],
  },
  CHECKINS: {
    required: ['email', 'checked_in_at'],
    optional: ['first_name', 'last_name'],
  },
  PAYMENTS: {
    required: ['type', 'amount', 'status'],
    optional: [
      'email',
      'registration_id',
      'booth_reservation_id',
      'paid_at',
      'first_name',
      'last_name',
    ],
  },
};

export function normalizeHeader(value: string): string {
  return value
    .replace(/^\uFEFF/, '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_');
}

export interface HeaderValidation {
  columns: string[];
  errors: ImportFieldError[];
}

export function validateHeader(type: ImportType, rawColumns: readonly string[]): HeaderValidation {
  const spec = COLUMN_SPECS[type];
  const allowed = new Set([...spec.required, ...spec.optional]);
  const columns = rawColumns.map(normalizeHeader);
  const errors: ImportFieldError[] = [];
  const seen = new Set<string>();

  columns.forEach((column, index) => {
    if (column.length === 0) {
      errors.push({ column: `#${index + 1}`, code: 'EMPTY_COLUMN', message: 'Empty header.' });
      return;
    }

    if (seen.has(column)) {
      errors.push({ column, code: 'DUPLICATE_COLUMN', message: 'Duplicate column.' });
      return;
    }

    seen.add(column);

    if (!allowed.has(column)) {
      errors.push({ column, code: 'UNKNOWN_COLUMN', message: 'Unknown column.' });
    }
  });

  for (const required of spec.required) {
    if (!seen.has(required)) {
      errors.push({ column: required, code: 'MISSING_COLUMN', message: 'Missing column.' });
    }
  }

  return { columns, errors };
}

class RowReader {
  constructor(
    private readonly header: readonly string[],
    private readonly values: readonly string[],
  ) {}

  raw(column: string): string | undefined {
    const index = this.header.indexOf(column);

    if (index === -1) {
      return undefined;
    }

    return this.values[index];
  }

  text(column: string): string | undefined {
    const value = this.raw(column)?.trim();
    return value === undefined || value.length === 0 ? undefined : value;
  }

  requiredText(column: string, errors: ImportFieldError[], maxLength = 255): string | undefined {
    const value = this.text(column);

    if (value === undefined) {
      errors.push({ column, code: 'REQUIRED', message: 'Value is required.' });
      return undefined;
    }

    if (value.length > maxLength) {
      errors.push({ column, code: 'TOO_LONG', message: 'Value is too long.' });
      return undefined;
    }

    return value;
  }

  email(errors: ImportFieldError[], required = true): string | undefined {
    const value = this.text('email');

    if (value === undefined) {
      if (required) {
        errors.push({ column: 'email', code: 'REQUIRED', message: 'Value is required.' });
      }

      return undefined;
    }

    if (value.length > 254 || !EMAIL_PATTERN.test(value)) {
      errors.push({ column: 'email', code: 'INVALID_EMAIL', message: 'Invalid email format.' });
      return undefined;
    }

    return value.toLowerCase();
  }

  dateTime(column: string, errors: ImportFieldError[], required: boolean): Date | undefined {
    const value = this.text(column);

    if (value === undefined) {
      if (required) {
        errors.push({ column, code: 'REQUIRED', message: 'Value is required.' });
      }

      return undefined;
    }

    if (!ISO_DATE_TIME.test(value)) {
      errors.push({
        column,
        code: 'INVALID_DATE',
        message: 'Expected an ISO 8601 date-time with an explicit offset.',
      });
      return undefined;
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      errors.push({ column, code: 'INVALID_DATE', message: 'Invalid date-time.' });
      return undefined;
    }

    return date;
  }

  enumValue<T extends string>(
    column: string,
    allowed: readonly T[],
    errors: ImportFieldError[],
    fallback?: T,
  ): T | undefined {
    const value = this.text(column);

    if (value === undefined) {
      return fallback;
    }

    const upper = value.toUpperCase() as T;

    if (!allowed.includes(upper)) {
      errors.push({ column, code: 'INVALID_VALUE', message: 'Value is not allowed.' });
      return undefined;
    }

    return upper;
  }
}

export interface ParsedParticipant {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  country?: string;
  region?: string;
  city?: string;
  birthYear?: number;
  gender?: 'FEMALE' | 'MALE' | 'NON_BINARY' | 'UNDISCLOSED' | 'UNKNOWN';
}

export interface ParsedRegistration {
  email: string;
  firstName?: string;
  lastName?: string;
  ticket: string;
  status: 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'WAITLISTED';
  registeredAt?: Date;
  source: 'MANUAL' | 'IMPORT' | 'INGESTION_API' | 'PARTNER' | 'OTHER';
  sourceDetail?: string;
}

export interface ParsedCheckIn {
  email: string;
  firstName?: string;
  lastName?: string;
  checkedInAt: Date;
}

export interface ParsedPayment {
  email?: string;
  firstName?: string;
  lastName?: string;
  type: 'TICKET' | 'BOOTH';
  amount: string;
  status: 'PENDING' | 'PAID' | 'FAILED' | 'CANCELLED';
  paidAt?: Date;
  registrationId?: string;
  boothReservationId?: string;
}

export function parseParticipantRow(
  header: readonly string[],
  values: readonly string[],
  now: Date,
): ParseResult<ParsedParticipant> {
  const errors: ImportFieldError[] = [];
  const reader = new RowReader(header, values);

  const firstName = reader.requiredText('first_name', errors, 100);
  const lastName = reader.requiredText('last_name', errors, 100);
  const email = reader.email(errors);
  const phone = reader.text('phone');
  const country = reader.text('country')?.toUpperCase();
  const region = reader.text('region');
  const city = reader.text('city');
  const birthYearText = reader.text('birth_year');
  const gender = reader.enumValue('gender', GENDERS, errors);

  if (phone !== undefined && phone.length > 30) {
    errors.push({ column: 'phone', code: 'TOO_LONG', message: 'Value is too long.' });
  }

  if (country !== undefined && !/^[A-Z]{2}$/.test(country)) {
    errors.push({
      column: 'country',
      code: 'INVALID_VALUE',
      message: 'Expected an ISO 3166-1 alpha-2 country code.',
    });
  }

  if (region !== undefined && region.length > 100) {
    errors.push({ column: 'region', code: 'TOO_LONG', message: 'Value is too long.' });
  }

  if (city !== undefined && city.length > 100) {
    errors.push({ column: 'city', code: 'TOO_LONG', message: 'Value is too long.' });
  }

  let birthYear: number | undefined;

  if (birthYearText !== undefined) {
    birthYear = Number(birthYearText);

    if (!Number.isInteger(birthYear) || birthYear < 1900 || birthYear > now.getUTCFullYear()) {
      errors.push({ column: 'birth_year', code: 'INVALID_VALUE', message: 'Invalid birth year.' });
      birthYear = undefined;
    }
  }

  if (
    errors.length > 0 ||
    firstName === undefined ||
    lastName === undefined ||
    email === undefined
  ) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: {
      firstName,
      lastName,
      email,
      ...(phone === undefined ? {} : { phone }),
      ...(country === undefined ? {} : { country }),
      ...(region === undefined ? {} : { region }),
      ...(city === undefined ? {} : { city }),
      ...(birthYear === undefined ? {} : { birthYear }),
      ...(gender === undefined ? {} : { gender }),
    },
  };
}

export function parseRegistrationRow(
  header: readonly string[],
  values: readonly string[],
): ParseResult<ParsedRegistration> {
  const errors: ImportFieldError[] = [];
  const reader = new RowReader(header, values);

  const email = reader.email(errors);
  const firstName = reader.text('first_name');
  const lastName = reader.text('last_name');
  const ticket = reader.requiredText('ticket', errors, 100);
  const status = reader.enumValue('status', REGISTRATION_STATUSES, errors);
  const source = reader.enumValue('source', REGISTRATION_SOURCES, errors, 'IMPORT');
  const sourceDetail = reader.text('source_detail');
  const registeredAt = reader.dateTime('registered_at', errors, false);

  if (sourceDetail !== undefined && sourceDetail.length > 100) {
    errors.push({ column: 'source_detail', code: 'TOO_LONG', message: 'Value is too long.' });
  }

  if (errors.length > 0 || email === undefined || ticket === undefined || status === undefined) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: {
      email,
      ...(firstName === undefined ? {} : { firstName }),
      ...(lastName === undefined ? {} : { lastName }),
      ticket,
      status,
      ...(registeredAt === undefined ? {} : { registeredAt }),
      source: source ?? 'IMPORT',
      ...(sourceDetail === undefined ? {} : { sourceDetail }),
    },
  };
}

export function parseCheckInRow(
  header: readonly string[],
  values: readonly string[],
): ParseResult<ParsedCheckIn> {
  const errors: ImportFieldError[] = [];
  const reader = new RowReader(header, values);

  const email = reader.email(errors);
  const firstName = reader.text('first_name');
  const lastName = reader.text('last_name');
  const checkedInAt = reader.dateTime('checked_in_at', errors, true);

  if (errors.length > 0 || email === undefined || checkedInAt === undefined) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: {
      email,
      ...(firstName === undefined ? {} : { firstName }),
      ...(lastName === undefined ? {} : { lastName }),
      checkedInAt,
    },
  };
}

export function parsePaymentRow(
  header: readonly string[],
  values: readonly string[],
): ParseResult<ParsedPayment> {
  const errors: ImportFieldError[] = [];
  const reader = new RowReader(header, values);

  const email = reader.email(errors, false);
  const firstName = reader.text('first_name');
  const lastName = reader.text('last_name');
  const type = reader.enumValue('type', PAYMENT_TYPES, errors);
  const status = reader.enumValue('status', PAYMENT_STATUSES, errors);
  const amount = reader.requiredText('amount', errors, 16);
  const paidAt = reader.dateTime('paid_at', errors, false);
  const registrationIdText = reader.text('registration_id');
  const boothReservationIdText = reader.text('booth_reservation_id');

  if (amount !== undefined && (!MONEY_PATTERN.test(amount) || Number(amount) <= 0)) {
    errors.push({
      column: 'amount',
      code: 'INVALID_AMOUNT',
      message: 'Expected a positive decimal amount with at most 2 decimals.',
    });
  }

  if (status === 'PAID' && paidAt === undefined) {
    errors.push({
      column: 'paid_at',
      code: 'REQUIRED',
      message: 'A paid transaction requires paid_at.',
    });
  }

  const registrationId =
    registrationIdText === undefined
      ? undefined
      : isUuid(registrationIdText)
        ? registrationIdText
        : (errors.push({
            column: 'registration_id',
            code: 'INVALID_ID',
            message: 'Expected a UUID.',
          }),
          undefined);

  const boothReservationId =
    boothReservationIdText === undefined
      ? undefined
      : isUuid(boothReservationIdText)
        ? boothReservationIdText
        : (errors.push({
            column: 'booth_reservation_id',
            code: 'INVALID_ID',
            message: 'Expected a UUID.',
          }),
          undefined);

  if (type === 'TICKET' && registrationId === undefined && email === undefined) {
    errors.push({
      column: 'email',
      code: 'REQUIRED',
      message: 'A TICKET payment requires email or registration_id.',
    });
  }

  if (type === 'BOOTH' && boothReservationId === undefined) {
    errors.push({
      column: 'booth_reservation_id',
      code: 'REQUIRED',
      message: 'A BOOTH payment requires booth_reservation_id.',
    });
  }

  if (errors.length > 0 || type === undefined || status === undefined || amount === undefined) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: {
      ...(email === undefined ? {} : { email }),
      ...(firstName === undefined ? {} : { firstName }),
      ...(lastName === undefined ? {} : { lastName }),
      type,
      amount,
      status,
      ...(paidAt === undefined ? {} : { paidAt }),
      ...(registrationId === undefined ? {} : { registrationId }),
      ...(boothReservationId === undefined ? {} : { boothReservationId }),
    },
  };
}
