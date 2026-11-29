import { describe, expect, it } from 'vitest';
import type { ApiRequestOptions } from '@/lib/api/client';
import type { AnalyticsResponse } from '@/features/overview/overview.types';
import { createAnalyticsApi } from './analytics.api';
import type { EventAnalyticsResponse, KpiDefinition } from './analytics.types';

const EVENT_ID = '22222222-2222-4222-8222-222222222222';

const RESPONSE: AnalyticsResponse = {
  scope: {
    mode: 'current',
    eventIds: [EVENT_ID],
    eventType: null,
    timezone: 'Europe/Paris',
  },
  period: { from: '2026-01-01T00:00:00.000Z', to: '2026-02-01T00:00:00.000Z' },
  comparisonPeriod: null,
  kpis: [],
};

const EVENT_RESPONSE: EventAnalyticsResponse = {
  ...RESPONSE,
  event: {
    id: EVENT_ID,
    name: 'Salon Tech Paris',
    status: 'COMPLETED',
    startAt: '2026-01-15T09:00:00.000Z',
    timezone: 'Europe/Paris',
  },
};

const CATALOG: KpiDefinition[] = [
  {
    code: 'REG-001',
    name: 'Confirmed Registrations',
    unit: 'count',
    family: 'registrations',
    scopeKind: 'organization',
    dateField: 'registered_at',
    naReasons: ['NO_DATA'],
  },
];

interface RecordedCall {
  path: string;
  options: ApiRequestOptions | undefined;
}

function createRecordingApi() {
  const calls: RecordedCall[] = [];
  const api = createAnalyticsApi({
    async request<T>(path: string, options?: ApiRequestOptions): Promise<T> {
      calls.push({ path, options });

      if (path === '/analytics/kpis') {
        return { data: { kpis: CATALOG } } as unknown as T;
      }

      if (path.startsWith('/analytics/events/')) {
        return { data: EVENT_RESPONSE } as unknown as T;
      }

      return { data: RESPONSE } as unknown as T;
    },
  });

  return { api, calls };
}

describe('analytics API contracts', () => {
  it('requests revenue analytics with period, comparison and scope filters', async () => {
    const { api, calls } = createRecordingApi();

    const data = await api.fetchRevenue({
      from: '2026-01-01T00:00:00.000Z',
      to: '2026-02-01T00:00:00.000Z',
      comparePrevious: true,
      eventId: EVENT_ID,
      eventType: 'CONFERENCE',
      mode: 'current',
      geoLevel: 'region',
    });

    expect(data).toEqual(RESPONSE);
    expect(calls[0]).toEqual({
      path: '/analytics/revenue',
      options: {
        query: {
          from: '2026-01-01T00:00:00.000Z',
          to: '2026-02-01T00:00:00.000Z',
          compare: 'previous',
          eventIds: [EVENT_ID],
          eventType: 'CONFERENCE',
          mode: 'current',
          geoLevel: 'region',
        },
        signal: undefined,
      },
    });
  });

  it('requests a single event through the event path without duplicating the event filter', async () => {
    const { api, calls } = createRecordingApi();

    const data = await api.fetchEvent(EVENT_ID, {
      from: '2026-01-01T00:00:00.000Z',
      to: '2026-02-01T00:00:00.000Z',
      comparePrevious: false,
      eventId: EVENT_ID,
    });

    expect(data.event.id).toBe(EVENT_ID);
    expect(calls[0]).toEqual({
      path: `/analytics/events/${EVENT_ID}`,
      options: {
        query: {
          from: '2026-01-01T00:00:00.000Z',
          to: '2026-02-01T00:00:00.000Z',
          compare: undefined,
          eventIds: undefined,
          eventType: undefined,
          mode: undefined,
          geoLevel: undefined,
        },
        signal: undefined,
      },
    });
  });

  it('requests audience and exhibitor screens on their dedicated endpoints', async () => {
    const { api, calls } = createRecordingApi();
    const params = {
      from: '2026-01-01T00:00:00.000Z',
      to: '2026-02-01T00:00:00.000Z',
      comparePrevious: false,
      geoLevel: 'country' as const,
    };

    await api.fetchAudience(params);
    await api.fetchExhibitors(params);

    expect(calls.map((call) => call.path)).toEqual([
      '/analytics/audience',
      '/analytics/exhibitors',
    ]);
  });

  it('sends the selected advanced KPI codes as query parameters', async () => {
    const { api, calls } = createRecordingApi();

    await api.fetchAdvanced({
      from: '2026-01-01T00:00:00.000Z',
      to: '2026-02-01T00:00:00.000Z',
      comparePrevious: false,
      kpis: ['REG-001', 'REV-003'],
    });

    expect(calls[0]?.path).toBe('/analytics/advanced');
    expect(calls[0]?.options?.query).toMatchObject({
      kpis: ['REG-001', 'REV-003'],
    });
  });

  it('unwraps the KPI catalog envelope', async () => {
    const { api, calls } = createRecordingApi();

    await expect(api.fetchCatalog()).resolves.toEqual(CATALOG);
    expect(calls[0]?.path).toBe('/analytics/kpis');
  });
});
