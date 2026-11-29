import { describe, expect, it } from 'vitest';
import type { PrismaClient, Role } from '@prisma/client';
import type { AnalyticsPrincipal } from '../../../src/modules/analytics/analytics.types.js';
import { ScopeResolver } from '../../../src/modules/analytics/scope-resolver.js';

const ORGANIZATION_ID = '00000000-0000-4000-8000-000000000001';
const MANAGER_MEMBERSHIP_ID = '00000000-0000-4000-8000-000000000010';

const startAt = new Date('2026-06-01T10:00:00Z');

const events = [
  {
    id: '00000000-0000-4000-8000-000000000101',
    name: 'Published conference',
    status: 'PUBLISHED',
    startAt,
    timezone: 'Europe/Paris',
    type: 'CONFERENCE',
    managerMembershipId: MANAGER_MEMBERSHIP_ID,
  },
  {
    id: '00000000-0000-4000-8000-000000000102',
    name: 'Draft workshop',
    status: 'DRAFT',
    startAt,
    timezone: 'Europe/Paris',
    type: 'WORKSHOP',
    managerMembershipId: MANAGER_MEMBERSHIP_ID,
  },
  {
    id: '00000000-0000-4000-8000-000000000103',
    name: 'Archived trade show',
    status: 'ARCHIVED',
    startAt,
    timezone: 'America/New_York',
    type: 'TRADE_SHOW',
    managerMembershipId: null,
  },
  {
    id: '00000000-0000-4000-8000-000000000104',
    name: 'Cancelled event',
    status: 'CANCELLED',
    startAt,
    timezone: 'Europe/Paris',
    type: 'OTHER',
    managerMembershipId: null,
  },
  {
    id: '00000000-0000-4000-8000-000000000105',
    name: 'Foreign manager event',
    status: 'PUBLISHED',
    startAt,
    timezone: 'Europe/Paris',
    type: 'CONFERENCE',
    managerMembershipId: '00000000-0000-4000-8000-000000000099',
  },
  {
    id: '00000000-0000-4000-8000-000000000106',
    name: 'Published workshop',
    status: 'PUBLISHED',
    startAt,
    timezone: 'Europe/Paris',
    type: 'WORKSHOP',
    managerMembershipId: null,
  },
  {
    id: '00000000-0000-4000-8000-000000000107',
    name: 'Ongoing conference',
    status: 'ONGOING',
    startAt,
    timezone: 'Europe/Paris',
    type: 'CONFERENCE',
    managerMembershipId: MANAGER_MEMBERSHIP_ID,
  },
  {
    id: '00000000-0000-4000-8000-000000000108',
    name: 'Completed conference',
    status: 'COMPLETED',
    startAt,
    timezone: 'Europe/Paris',
    type: 'CONFERENCE',
    managerMembershipId: MANAGER_MEMBERSHIP_ID,
  },
  {
    id: '00000000-0000-4000-8000-000000000109',
    name: 'Archived manager event',
    status: 'ARCHIVED',
    startAt,
    timezone: 'Europe/Paris',
    type: 'CONFERENCE',
    managerMembershipId: MANAGER_MEMBERSHIP_ID,
  },
  {
    id: '00000000-0000-4000-8000-000000000110',
    name: 'Cancelled manager event',
    status: 'CANCELLED',
    startAt,
    timezone: 'Europe/Paris',
    type: 'CONFERENCE',
    managerMembershipId: MANAGER_MEMBERSHIP_ID,
  },
];

function fakeClient(): PrismaClient {
  return {
    organization: {
      findUnique: async () => ({ timezone: 'Europe/Paris' }),
    },
    event: {
      findMany: async () => events,
    },
  } as unknown as PrismaClient;
}

function principal(role: Role): AnalyticsPrincipal {
  return {
    organizationId: ORGANIZATION_ID,
    membershipId: MANAGER_MEMBERSHIP_ID,
    role,
  };
}

const resolver = new ScopeResolver(fakeClient());

describe('ScopeResolver', () => {
  it('restricts ANALYST current scopes to reader-visible statuses', async () => {
    const scope = await resolver.resolve(principal('ANALYST'), { mode: 'current' });

    expect(scope.eventIds).toEqual([
      events[0]?.id,
      events[4]?.id,
      events[5]?.id,
      events[6]?.id,
      events[7]?.id,
    ]);
    expect(scope.timezone).toBe('Europe/Paris');
    expect(scope.mode).toBe('current');
  });

  it('adds ARCHIVED in historical mode for readers', async () => {
    const scope = await resolver.resolve(principal('VIEWER'), { mode: 'historical' });

    expect(scope.eventIds).toContain(events[2]?.id);
    expect(scope.eventIds).toContain(events[8]?.id);
    expect(scope.eventIds).not.toContain(events[3]?.id);
    expect(scope.eventIds).not.toContain(events[9]?.id);
  });

  it('rejects reader-invisible statuses in dedicated mode', async () => {
    await expect(
      resolver.resolve(principal('ANALYST'), {
        mode: 'dedicated',
        eventStatuses: ['DRAFT'],
      }),
    ).rejects.toMatchObject({ statusCode: 403, code: 'AUTH_FORBIDDEN' });
  });

  it('returns the EVENT_MANAGER assigned events with reader-visible statuses', async () => {
    const scope = await resolver.resolve(principal('EVENT_MANAGER'), { mode: 'current' });

    expect(scope.eventIds).toEqual([events[0]?.id, events[6]?.id, events[7]?.id]);
    expect(scope.eventIds).not.toContain(events[1]?.id);
    expect(scope.eventIds).not.toContain(events[9]?.id);
    expect(scope.eventIds).not.toContain(events[4]?.id);
  });

  it('lets EVENT_MANAGER reach ARCHIVED only in historical or dedicated mode', async () => {
    const historical = await resolver.resolve(principal('EVENT_MANAGER'), {
      mode: 'historical',
    });

    expect(historical.eventIds).toEqual([
      events[0]?.id,
      events[6]?.id,
      events[7]?.id,
      events[8]?.id,
    ]);

    const dedicated = await resolver.resolve(principal('EVENT_MANAGER'), {
      mode: 'dedicated',
      eventStatuses: ['ARCHIVED'],
    });

    expect(dedicated.eventIds).toEqual([events[8]?.id]);
  });

  it('rejects DRAFT and CANCELLED events for EVENT_MANAGER', async () => {
    await expect(
      resolver.resolve(principal('EVENT_MANAGER'), { eventIds: [events[1]?.id ?? ''] }),
    ).rejects.toMatchObject({ statusCode: 403, code: 'ANALYTICS_EVENT_FORBIDDEN' });

    await expect(
      resolver.resolve(principal('EVENT_MANAGER'), { eventIds: [events[9]?.id ?? ''] }),
    ).rejects.toMatchObject({ statusCode: 403, code: 'ANALYTICS_EVENT_FORBIDDEN' });

    await expect(
      resolver.resolve(principal('EVENT_MANAGER'), {
        mode: 'dedicated',
        eventStatuses: ['DRAFT'],
      }),
    ).rejects.toMatchObject({ statusCode: 403, code: 'AUTH_FORBIDDEN' });
  });

  it('rejects an explicit event outside the EVENT_MANAGER assignment', async () => {
    await expect(
      resolver.resolve(principal('EVENT_MANAGER'), { eventIds: [events[4]?.id ?? ''] }),
    ).rejects.toMatchObject({ statusCode: 403, code: 'ANALYTICS_EVENT_FORBIDDEN' });
  });

  it('rejects an explicit event the reader may not see', async () => {
    await expect(
      resolver.resolve(principal('ANALYST'), { eventIds: [events[2]?.id ?? ''] }),
    ).rejects.toMatchObject({ statusCode: 403, code: 'ANALYTICS_EVENT_FORBIDDEN' });
  });

  it('returns 404 for an unknown explicit event', async () => {
    await expect(
      resolver.resolve(principal('OWNER'), {
        eventIds: ['00000000-0000-4000-8000-000000000999'],
      }),
    ).rejects.toMatchObject({ statusCode: 404, code: 'ANALYTICS_EVENT_NOT_FOUND' });
  });

  it('filters by event type and rejects a conflicting explicit selection', async () => {
    const filtered = await resolver.resolve(principal('OWNER'), { eventType: 'WORKSHOP' });

    expect(filtered.eventIds).toEqual([events[5]?.id]);

    await expect(
      resolver.resolve(principal('OWNER'), {
        eventIds: [events[0]?.id ?? ''],
        eventType: 'WORKSHOP',
      }),
    ).rejects.toMatchObject({ statusCode: 400, code: 'ANALYTICS_SCOPE_INVALID' });
  });

  it('uses the event timezone when exactly one event is in scope', async () => {
    const scope = await resolver.resolve(principal('OWNER'), {
      eventIds: [events[2]?.id ?? ''],
      mode: 'dedicated',
      eventStatuses: ['ARCHIVED'],
    });

    expect(scope.timezone).toBe('America/New_York');
  });

  it('de-duplicates explicit event ids while preserving first occurrence', async () => {
    const scope = await resolver.resolve(principal('OWNER'), {
      eventIds: [events[0]!.id, events[0]!.id, events[4]!.id],
    });

    expect(scope.eventIds).toEqual([events[0]?.id, events[4]?.id]);
  });
});
