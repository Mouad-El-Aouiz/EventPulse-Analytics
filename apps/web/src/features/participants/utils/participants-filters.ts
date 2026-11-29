import type { ParticipantListQuery, ParticipantSort } from '../participants.types';

export interface ParticipantListFilters {
  q: string;
  country: string;
  region: string;
  city: string;
  from: string;
  to: string;
  sort: ParticipantSort;
}

const SORTS: ParticipantSort[] = [
  'lastName',
  '-lastName',
  'createdAt',
  '-createdAt',
  'email',
  '-email',
];
const DATE_INPUT = /^\d{4}-\d{2}-\d{2}$/;

function isValidDateInput(value: string): boolean {
  if (!DATE_INPUT.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

export function readParticipantListFilters(params: URLSearchParams): ParticipantListFilters {
  const sort = params.get('sort');
  const q = params.get('q')?.trim() ?? '';
  const country = params.get('country')?.trim().toUpperCase() ?? '';
  const from = params.get('from') ?? '';
  const to = params.get('to') ?? '';

  return {
    q: q.length >= 2 ? q : '',
    country: /^[A-Z]{2}$/.test(country) ? country : '',
    region: params.get('region')?.trim().slice(0, 100) ?? '',
    city: params.get('city')?.trim().slice(0, 100) ?? '',
    from: isValidDateInput(from) ? from : '',
    to: isValidDateInput(to) ? to : '',
    sort: SORTS.includes(sort as ParticipantSort) ? (sort as ParticipantSort) : '-createdAt',
  };
}

export function writeParticipantListFilters(
  filters: ParticipantListFilters,
  base: URLSearchParams,
): URLSearchParams {
  const params = new URLSearchParams(base);

  for (const key of ['q', 'country', 'region', 'city', 'from', 'to', 'sort']) {
    params.delete(key);
  }

  if (filters.q.trim().length >= 2) {
    params.set('q', filters.q.trim());
  }

  if (/^[A-Za-z]{2}$/.test(filters.country.trim())) {
    params.set('country', filters.country.trim().toUpperCase());
  }

  if (filters.region.trim().length > 0) {
    params.set('region', filters.region.trim());
  }

  if (filters.city.trim().length > 0) {
    params.set('city', filters.city.trim());
  }

  if (isValidDateInput(filters.from)) {
    params.set('from', filters.from);
  }

  if (isValidDateInput(filters.to)) {
    params.set('to', filters.to);
  }

  if (filters.sort !== '-createdAt') {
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

export function toParticipantQuery(
  filters: ParticipantListFilters,
  eventId: string,
): Omit<ParticipantListQuery, 'limit' | 'cursor'> {
  return {
    eventId: eventId.length > 0 ? eventId : undefined,
    q: filters.q.trim().length >= 2 ? filters.q.trim() : undefined,
    country: /^[A-Z]{2}$/.test(filters.country.trim())
      ? filters.country.trim().toUpperCase()
      : undefined,
    region: filters.region.trim().length > 0 ? filters.region.trim() : undefined,
    city: filters.city.trim().length > 0 ? filters.city.trim() : undefined,
    from: dateStartIso(filters.from, 0),
    to: dateStartIso(filters.to, 1),
    sort: filters.sort,
  };
}

export function isParticipantFilterRangeInvalid(filters: ParticipantListFilters): boolean {
  if (!isValidDateInput(filters.from) || !isValidDateInput(filters.to)) {
    return false;
  }

  return filters.from >= filters.to;
}
