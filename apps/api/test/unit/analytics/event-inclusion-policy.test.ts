import { describe, expect, it } from 'vitest';
import type { EventStatus, Role } from '@prisma/client';
import { allowedEventStatuses } from '../../../src/modules/analytics/event-inclusion-policy.js';

function statuses(role: Role, mode: 'current' | 'historical' | 'dedicated') {
  return allowedEventStatuses(role, mode, undefined);
}

describe('event inclusion policy', () => {
  it('excludes ARCHIVED from OWNER/ADMIN current scopes', () => {
    const current = statuses('OWNER', 'current');

    expect(current).toEqual(['PUBLISHED', 'ONGOING', 'COMPLETED']);
    expect(current).not.toContain('ARCHIVED');
    expect(current).not.toContain('DRAFT');
    expect(current).not.toContain('CANCELLED');
  });

  it('adds ARCHIVED in historical mode but keeps DRAFT and CANCELLED out', () => {
    for (const role of ['OWNER', 'ADMIN', 'ANALYST', 'VIEWER', 'EVENT_MANAGER'] as const) {
      const historical = statuses(role, 'historical');

      expect(historical).toContain('ARCHIVED');
      expect(historical).not.toContain('DRAFT');
      expect(historical).not.toContain('CANCELLED');
    }
  });

  it('lets OWNER/ADMIN dedicate any explicit status', () => {
    const dedicated: EventStatus[] = ['DRAFT', 'CANCELLED'];
    expect(allowedEventStatuses('OWNER', 'dedicated', dedicated)).toEqual(dedicated);
    expect(allowedEventStatuses('ADMIN', 'dedicated', dedicated)).toEqual(dedicated);
  });

  it('forbids ANALYST and VIEWER from dedicating reader-invisible events', () => {
    for (const role of ['ANALYST', 'VIEWER'] as const) {
      expect(() => allowedEventStatuses(role, 'dedicated', ['DRAFT'])).toThrowError(
        expect.objectContaining({ statusCode: 403, code: 'AUTH_FORBIDDEN' }),
      );
      expect(() => allowedEventStatuses(role, 'dedicated', ['CANCELLED'])).toThrowError(
        expect.objectContaining({ statusCode: 403, code: 'AUTH_FORBIDDEN' }),
      );
      expect(allowedEventStatuses(role, 'dedicated', ['PUBLISHED', 'ARCHIVED'])).toEqual([
        'PUBLISHED',
        'ARCHIVED',
      ]);
    }
  });

  it('uses the common reader statuses for EVENT_MANAGER', () => {
    expect(statuses('EVENT_MANAGER', 'current')).toEqual(['PUBLISHED', 'ONGOING', 'COMPLETED']);

    const historical = statuses('EVENT_MANAGER', 'historical');

    expect(historical).toEqual(['PUBLISHED', 'ONGOING', 'COMPLETED', 'ARCHIVED']);
    expect(historical).not.toContain('DRAFT');
    expect(historical).not.toContain('CANCELLED');
  });

  it('forbids EVENT_MANAGER from dedicating DRAFT or CANCELLED events', () => {
    expect(() => allowedEventStatuses('EVENT_MANAGER', 'dedicated', ['DRAFT'])).toThrowError(
      expect.objectContaining({ statusCode: 403, code: 'AUTH_FORBIDDEN' }),
    );
    expect(() => allowedEventStatuses('EVENT_MANAGER', 'dedicated', ['CANCELLED'])).toThrowError(
      expect.objectContaining({ statusCode: 403, code: 'AUTH_FORBIDDEN' }),
    );
    expect(allowedEventStatuses('EVENT_MANAGER', 'dedicated', ['PUBLISHED', 'ARCHIVED'])).toEqual([
      'PUBLISHED',
      'ARCHIVED',
    ]);
  });
});
