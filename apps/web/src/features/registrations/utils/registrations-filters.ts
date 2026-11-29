import type { RegistrationSource, RegistrationStatus } from '@/types/domain';
import type { RegistrationListQuery, RegistrationSort } from '../registrations.types';

export interface RegistrationListFilters {
  status: RegistrationStatus | '';
  source: RegistrationSource | '';
  from: string;
  to: string;
  sort: RegistrationSort;
}

const STATUSES: RegistrationStatus[] = ['PENDING', 'CONFIRMED', 'CANCELLED', 'WAITLISTED'];
const SOURCES: RegistrationSource[] = ['MANUAL', 'IMPORT', 'INGESTION_API', 'PARTNER', 'OTHER'];
const SORTS: RegistrationSort[] = ['registeredAt', '-registeredAt', 'createdAt', '-createdAt'];
const DATE_INPUT = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidUuid(value: string): boolean {
  return UUID.test(value);
}

function isValidDateInput(value: string): boolean {
  if (!DATE_INPUT.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

export function readRegistrationListFilters(params: URLSearchParams): RegistrationListFilters {
  const status = params.get('status') ?? '';
  const source = params.get('source') ?? '';
  const from = params.get('from') ?? '';
  const to = params.get('to') ?? '';
  const sort = params.get('sort');

  return {
    status: STATUSES.includes(status as RegistrationStatus) ? (status as RegistrationStatus) : '',
    source: SOURCES.includes(source as RegistrationSource) ? (source as RegistrationSource) : '',
    from: isValidDateInput(from) ? from : '',
    to: isValidDateInput(to) ? to : '',
    sort: SORTS.includes(sort as RegistrationSort) ? (sort as RegistrationSort) : '-registeredAt',
  };
}

export function writeRegistrationListFilters(
  filters: RegistrationListFilters,
  base: URLSearchParams,
): URLSearchParams {
  const params = new URLSearchParams(base);

  for (const key of ['status', 'source', 'from', 'to', 'sort']) {
    params.delete(key);
  }

  if (filters.status !== '') {
    params.set('status', filters.status);
  }

  if (filters.source !== '') {
    params.set('source', filters.source);
  }

  if (isValidDateInput(filters.from)) {
    params.set('from', filters.from);
  }

  if (isValidDateInput(filters.to)) {
    params.set('to', filters.to);
  }

  if (filters.sort !== '-registeredAt') {
    params.set('sort', filters.sort);
  }

  return params;
}

function dateStartIso(value: string, addDays: number): string | undefined {
  if (!isValidDateInput(value)) {
    return undefined;
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  return new Date(date.getTime() + addDays * 86_400_000).toISOString();
}

export function toRegistrationQuery(
  filters: RegistrationListFilters,
  eventId: string,
  participantId: string,
): Omit<RegistrationListQuery, 'limit' | 'cursor'> {
  return {
    eventId: isValidUuid(eventId) ? eventId : undefined,
    participantId: isValidUuid(participantId) ? participantId : undefined,
    status: filters.status === '' ? undefined : filters.status,
    source: filters.source === '' ? undefined : filters.source,
    from: dateStartIso(filters.from, 0),
    to: dateStartIso(filters.to, 1),
    sort: filters.sort,
  };
}

export function isRegistrationFilterRangeInvalid(filters: RegistrationListFilters): boolean {
  if (!isValidDateInput(filters.from) || !isValidDateInput(filters.to)) {
    return false;
  }

  return filters.from >= filters.to;
}
