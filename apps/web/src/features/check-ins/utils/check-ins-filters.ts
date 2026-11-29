import type { CheckInReason, CheckInSource, CheckInStatus } from '@/types/domain';
import type { CheckInListQuery, CheckInSort } from '../check-ins.types';

export interface CheckInListFilters {
  status: CheckInStatus | '';
  reason: CheckInReason | '';
  source: CheckInSource | '';
  from: string;
  to: string;
  sort: CheckInSort;
}

const STATUSES: CheckInStatus[] = ['VALID', 'INVALID'];
const REASONS: CheckInReason[] = [
  'OUTSIDE_WINDOW',
  'DUPLICATE',
  'REGISTRATION_CANCELLED',
  'REGISTRATION_NOT_CONFIRMED',
  'REGISTRATION_NOT_FOUND',
  'PARTICIPANT_NOT_FOUND',
  'EVENT_NOT_FOUND',
  'EVENT_CANCELLED',
];
const SOURCES: CheckInSource[] = ['MANUAL', 'CSV', 'INGESTION_API'];
const SORTS: CheckInSort[] = ['checkedInAt', '-checkedInAt', 'createdAt', '-createdAt'];
const DATE_INPUT = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidCheckInUuid(value: string): boolean {
  return UUID.test(value);
}

function isValidDateInput(value: string): boolean {
  if (!DATE_INPUT.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

function dateStartIso(value: string, addDays: number): string | undefined {
  if (!isValidDateInput(value)) {
    return undefined;
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  return new Date(date.getTime() + addDays * 86_400_000).toISOString();
}

export function readCheckInListFilters(params: URLSearchParams): CheckInListFilters {
  const status = params.get('status') ?? '';
  const reason = params.get('reason') ?? '';
  const source = params.get('source') ?? '';
  const from = params.get('from') ?? '';
  const to = params.get('to') ?? '';
  const sort = params.get('sort');

  return {
    status: STATUSES.includes(status as CheckInStatus) ? (status as CheckInStatus) : '',
    reason: REASONS.includes(reason as CheckInReason) ? (reason as CheckInReason) : '',
    source: SOURCES.includes(source as CheckInSource) ? (source as CheckInSource) : '',
    from: isValidDateInput(from) ? from : '',
    to: isValidDateInput(to) ? to : '',
    sort: SORTS.includes(sort as CheckInSort) ? (sort as CheckInSort) : '-checkedInAt',
  };
}

export function writeCheckInListFilters(
  filters: CheckInListFilters,
  base: URLSearchParams,
): URLSearchParams {
  const params = new URLSearchParams(base);

  for (const key of ['status', 'reason', 'source', 'from', 'to', 'sort']) {
    params.delete(key);
  }

  if (filters.status !== '') {
    params.set('status', filters.status);
  }

  if (filters.reason !== '') {
    params.set('reason', filters.reason);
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

  if (filters.sort !== '-checkedInAt') {
    params.set('sort', filters.sort);
  }

  return params;
}

export function toCheckInQuery(
  filters: CheckInListFilters,
  eventId: string,
  participantId: string,
): Omit<CheckInListQuery, 'limit' | 'cursor'> {
  return {
    eventId: isValidCheckInUuid(eventId) ? eventId : undefined,
    participantId: isValidCheckInUuid(participantId) ? participantId : undefined,
    status: filters.status === '' ? undefined : [filters.status],
    reason: filters.reason === '' ? undefined : [filters.reason],
    source: filters.source === '' ? undefined : [filters.source],
    from: dateStartIso(filters.from, 0),
    to: dateStartIso(filters.to, 1),
    sort: filters.sort,
  };
}

export function isCheckInFilterRangeInvalid(filters: CheckInListFilters): boolean {
  if (!isValidDateInput(filters.from) || !isValidDateInput(filters.to)) {
    return false;
  }

  return filters.from >= filters.to;
}
