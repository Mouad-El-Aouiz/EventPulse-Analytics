import type { ImportStatus, ImportType } from '@/types/domain';
import type { ImportListQuery } from '../imports.types';
import { IMPORT_STATUSES, IMPORT_TYPES } from './import-values';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface ImportListFilters {
  type: ImportType | '';
  status: ImportStatus | '';
  eventId: string;
}

export const EMPTY_IMPORT_FILTERS: ImportListFilters = {
  type: '',
  status: '',
  eventId: '',
};

export function isValidImportUuid(value: string): boolean {
  return UUID.test(value);
}

export function readImportListFilters(params: URLSearchParams): ImportListFilters {
  const type = params.get('type') ?? '';
  const status = params.get('status') ?? '';
  const eventId = params.get('eventId') ?? '';

  return {
    type: IMPORT_TYPES.includes(type as ImportType) ? (type as ImportType) : '',
    status: IMPORT_STATUSES.includes(status as ImportStatus) ? (status as ImportStatus) : '',
    eventId: isValidImportUuid(eventId) ? eventId : '',
  };
}

export function writeImportListFilters(
  filters: ImportListFilters,
  base: URLSearchParams,
): URLSearchParams {
  const params = new URLSearchParams(base);
  params.delete('type');
  params.delete('status');
  params.delete('eventId');

  if (filters.type !== '') {
    params.set('type', filters.type);
  }

  if (filters.status !== '') {
    params.set('status', filters.status);
  }

  if (filters.eventId !== '') {
    params.set('eventId', filters.eventId);
  }

  return params;
}

export function toImportListQuery(
  filters: ImportListFilters,
): Omit<ImportListQuery, 'limit' | 'cursor'> {
  return {
    type: filters.type === '' ? undefined : filters.type,
    status: filters.status === '' ? undefined : filters.status,
    eventId: filters.eventId === '' ? undefined : filters.eventId,
  };
}
