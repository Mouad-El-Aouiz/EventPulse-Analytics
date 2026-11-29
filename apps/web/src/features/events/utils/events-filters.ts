import type { EventStatus, EventType } from '@/types/domain';
import type { EventListQuery, EventSort } from '../events.types';

export interface EventListFilters {
  q: string;
  status: EventStatus | '';
  eventType: EventType | '';
  from: string;
  to: string;
  sort: EventSort;
}

const SORTS: EventSort[] = ['startAt', '-startAt', 'name', '-name', 'createdAt', '-createdAt'];
const STATUSES: EventStatus[] = [
  'DRAFT',
  'PUBLISHED',
  'ONGOING',
  'COMPLETED',
  'ARCHIVED',
  'CANCELLED',
];
const EVENT_TYPES: EventType[] = ['EXHIBITION', 'CONFERENCE', 'WORKSHOP', 'TRADE_SHOW', 'OTHER'];
const DATE_INPUT = /^\d{4}-\d{2}-\d{2}$/;

function isValidDateInput(value: string): boolean {
  if (!DATE_INPUT.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

export function readEventListFilters(params: URLSearchParams): EventListFilters {
  const sort = params.get('sort');
  const status = params.get('status');
  const eventType = params.get('eventType');
  const from = params.get('from') ?? '';
  const to = params.get('to') ?? '';
  const q = params.get('q')?.trim() ?? '';

  return {
    q: q.length >= 2 ? q : '',
    status: STATUSES.includes(status as EventStatus) ? (status as EventStatus) : '',
    eventType: EVENT_TYPES.includes(eventType as EventType) ? (eventType as EventType) : '',
    from: isValidDateInput(from) ? from : '',
    to: isValidDateInput(to) ? to : '',
    sort: SORTS.includes(sort as EventSort) ? (sort as EventSort) : '-startAt',
  };
}

export function writeEventListFilters(filters: EventListFilters): URLSearchParams {
  const params = new URLSearchParams();

  if (filters.q.trim().length >= 2) {
    params.set('q', filters.q.trim());
  }

  if (filters.status.length > 0) {
    params.set('status', filters.status);
  }

  if (filters.eventType.length > 0) {
    params.set('eventType', filters.eventType);
  }

  if (DATE_INPUT.test(filters.from)) {
    params.set('from', filters.from);
  }

  if (DATE_INPUT.test(filters.to)) {
    params.set('to', filters.to);
  }

  if (filters.sort !== '-startAt') {
    params.set('sort', filters.sort);
  }

  return params;
}

export function toEventQuery(filters: EventListFilters): Omit<EventListQuery, 'limit' | 'cursor'> {
  return {
    q: filters.q.trim().length >= 2 ? filters.q.trim() : undefined,
    status: filters.status === '' ? undefined : filters.status,
    eventType: filters.eventType === '' ? undefined : filters.eventType,
    from: dateStartIso(filters.from, 0),
    to: dateStartIso(filters.to, 1),
    sort: filters.sort,
  };
}

function dateStartIso(value: string, addDays: number): string | undefined {
  if (!isValidDateInput(value)) {
    return undefined;
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  return new Date(date.getTime() + addDays * 86_400_000).toISOString();
}

export function isEventFilterRangeInvalid(filters: EventListFilters): boolean {
  if (!isValidDateInput(filters.from) || !isValidDateInput(filters.to)) {
    return false;
  }

  return filters.from >= filters.to;
}
