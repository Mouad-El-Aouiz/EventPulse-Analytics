import type { AuditCategory, AuditResult } from '@/types/domain';
import {
  AUDIT_CATEGORY_VALUES,
  AUDIT_RESULT_VALUES,
  type AuditLogListQuery,
} from '../audit-logs.types';

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface AuditLogFilters {
  category: AuditCategory | '';
  result: AuditResult | '';
  actionType: string;
  resourceType: string;
  resourceId: string;
  actorUserId: string;
  from: string;
  to: string;
}

export const EMPTY_AUDIT_FILTERS: AuditLogFilters = {
  category: '',
  result: '',
  actionType: '',
  resourceType: '',
  resourceId: '',
  actorUserId: '',
  from: '',
  to: '',
};

export function isValidAuditDate(value: string): boolean {
  if (!DATE_PATTERN.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function isValidUuid(value: string): boolean {
  return UUID.test(value);
}

export function isValidAuditActorId(value: string): boolean {
  return isValidUuid(value);
}

export function readAuditLogFilters(params: URLSearchParams): AuditLogFilters {
  const category = params.get('category') ?? '';
  const result = params.get('result') ?? '';
  const actorUserId = params.get('actorUserId') ?? '';
  const from = params.get('from') ?? '';
  const to = params.get('to') ?? '';

  return {
    category: AUDIT_CATEGORY_VALUES.includes(category as AuditCategory)
      ? (category as AuditCategory)
      : '',
    result: AUDIT_RESULT_VALUES.includes(result as AuditResult) ? (result as AuditResult) : '',
    actionType: (params.get('actionType') ?? '').trim(),
    resourceType: (params.get('resourceType') ?? '').trim(),
    resourceId: (params.get('resourceId') ?? '').trim(),
    actorUserId: isValidAuditActorId(actorUserId) ? actorUserId : '',
    from: isValidAuditDate(from) ? from : '',
    to: isValidAuditDate(to) ? to : '',
  };
}

export function writeAuditLogFilters(
  filters: AuditLogFilters,
  base: URLSearchParams,
): URLSearchParams {
  const params = new URLSearchParams(base);

  for (const key of [
    'category',
    'result',
    'actionType',
    'resourceType',
    'resourceId',
    'actorUserId',
    'from',
    'to',
  ]) {
    params.delete(key);
  }

  const values: Array<[string, string]> = [
    ['category', filters.category],
    ['result', filters.result],
    ['actionType', filters.actionType.trim()],
    ['resourceType', filters.resourceType.trim()],
    ['resourceId', filters.resourceId.trim()],
    ['actorUserId', filters.actorUserId],
    ['from', filters.from],
    ['to', filters.to],
  ];

  for (const [key, value] of values) {
    if (value.length > 0) {
      params.set(key, value);
    }
  }

  return params;
}

export function hasAuditFilters(filters: AuditLogFilters): boolean {
  return Object.values(filters).some((value) => value.length > 0);
}

export function auditDateRangeError(filters: AuditLogFilters): string | null {
  if (filters.from.length > 0 && !isValidAuditDate(filters.from)) {
    return 'La date de début est invalide.';
  }

  if (filters.to.length > 0 && !isValidAuditDate(filters.to)) {
    return 'La date de fin est invalide.';
  }

  if (filters.from.length > 0 && filters.to.length > 0 && filters.from > filters.to) {
    return 'La date de fin doit être postérieure ou égale à la date de début.';
  }

  return null;
}

function nextUtcDay(value: string): string {
  const date = new Date(`${value}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + 1);
  date.setUTCHours(0, 0, 0, 0);
  return date.toISOString();
}

export function toAuditLogQuery(
  filters: AuditLogFilters,
): Omit<AuditLogListQuery, 'limit' | 'cursor'> {
  return {
    category: filters.category === '' ? undefined : filters.category,
    result: filters.result === '' ? undefined : filters.result,
    actionType: filters.actionType.trim().length === 0 ? undefined : filters.actionType.trim(),
    resourceType:
      filters.resourceType.trim().length === 0 ? undefined : filters.resourceType.trim(),
    resourceId: filters.resourceId.trim().length === 0 ? undefined : filters.resourceId.trim(),
    actorUserId: filters.actorUserId.length === 0 ? undefined : filters.actorUserId,
    from: isValidAuditDate(filters.from) === false ? undefined : `${filters.from}T00:00:00.000Z`,
    to: isValidAuditDate(filters.to) === false ? undefined : nextUtcDay(filters.to),
  };
}
