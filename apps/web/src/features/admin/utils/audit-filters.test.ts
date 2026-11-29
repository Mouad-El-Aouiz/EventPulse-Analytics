import { describe, expect, it } from 'vitest';
import {
  auditDateRangeError,
  EMPTY_AUDIT_FILTERS,
  hasAuditFilters,
  isValidAuditDate,
  readAuditLogFilters,
  toAuditLogQuery,
  writeAuditLogFilters,
} from './audit-filters';

const ACTOR_ID = '99999999-9999-4999-8999-999999999999';

describe('audit log filters', () => {
  it('reads only valid values from the URL and trims text filters', () => {
    const params = new URLSearchParams({
      category: 'USERS_ROLES',
      result: 'FAILURE',
      actionType: ' INVITATION_REVOKED ',
      resourceType: ' invitation ',
      resourceId: 'abc',
      actorUserId: ACTOR_ID,
      from: '2026-02-01',
      to: '2026-02-03',
    });

    expect(readAuditLogFilters(params)).toEqual({
      category: 'USERS_ROLES',
      result: 'FAILURE',
      actionType: 'INVITATION_REVOKED',
      resourceType: 'invitation',
      resourceId: 'abc',
      actorUserId: ACTOR_ID,
      from: '2026-02-01',
      to: '2026-02-03',
    });
  });

  it('ignores unknown categories, results, invalid dates and malformed actor ids', () => {
    const params = new URLSearchParams({
      category: 'UNKNOWN',
      result: 'MAYBE',
      actorUserId: 'not-a-uuid',
      from: '2026-02-31',
      to: '2026-13-01',
    });

    expect(readAuditLogFilters(params)).toEqual(EMPTY_AUDIT_FILTERS);
    expect(isValidAuditDate('2026-02-29')).toBe(false);
    expect(isValidAuditDate('2028-02-29')).toBe(true);
  });

  it('writes URL filters while preserving unrelated parameters', () => {
    const base = new URLSearchParams({ tab: 'audit', category: 'AUTH' });
    const written = writeAuditLogFilters(
      {
        category: 'FINANCIAL',
        result: '',
        actionType: ' REFUND_CREATED ',
        resourceType: '',
        resourceId: '',
        actorUserId: '',
        from: '2026-01-01',
        to: '',
      },
      base,
    );

    expect(written.get('tab')).toBe('audit');
    expect(written.get('category')).toBe('FINANCIAL');
    expect(written.get('actionType')).toBe('REFUND_CREATED');
    expect(written.get('from')).toBe('2026-01-01');
    expect(written.has('result')).toBe(false);
    expect(written.has('resourceType')).toBe(false);
  });

  it('converts date bounds to UTC instants with an inclusive end day', () => {
    const query = toAuditLogQuery({
      ...EMPTY_AUDIT_FILTERS,
      category: 'ORGANIZATION',
      actionType: 'ORGANIZATION_SETTINGS_UPDATED',
      from: '2026-02-01',
      to: '2026-02-03',
    });

    expect(query).toEqual({
      category: 'ORGANIZATION',
      result: undefined,
      actionType: 'ORGANIZATION_SETTINGS_UPDATED',
      resourceType: undefined,
      resourceId: undefined,
      actorUserId: undefined,
      from: '2026-02-01T00:00:00.000Z',
      to: '2026-02-04T00:00:00.000Z',
    });
  });

  it('detects invalid and inverted date ranges', () => {
    expect(
      auditDateRangeError({ ...EMPTY_AUDIT_FILTERS, from: '2026-02-10', to: '2026-02-01' }),
    ).toBe('La date de fin doit être postérieure ou égale à la date de début.');
    expect(
      auditDateRangeError({ ...EMPTY_AUDIT_FILTERS, from: '2026-02-01', to: '2026-02-01' }),
    ).toBeNull();
    expect(auditDateRangeError(EMPTY_AUDIT_FILTERS)).toBeNull();
  });

  it('reports whether any filter is active', () => {
    expect(hasAuditFilters(EMPTY_AUDIT_FILTERS)).toBe(false);
    expect(hasAuditFilters({ ...EMPTY_AUDIT_FILTERS, result: 'SUCCESS' })).toBe(true);
  });
});
