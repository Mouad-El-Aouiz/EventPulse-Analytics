import { describe, expect, it } from 'vitest';
import type { ApiRequestOptions } from '@/lib/api/client';
import {
  EVENTS_RESPONSE,
  OVERVIEW_PERIOD,
  OVERVIEW_RESPONSE,
  REVENUE_RESPONSE,
} from '@/test/overview-fixtures';
import { createOverviewApi } from './overview.api';

interface RecordedCall {
  path: string;
  options: ApiRequestOptions | undefined;
}

function createRecordingApi() {
  const calls: RecordedCall[] = [];
  const api = createOverviewApi({
    async request<T>(path: string, options?: ApiRequestOptions): Promise<T> {
      calls.push({ path, options });

      if (path === '/analytics/overview') {
        return { data: OVERVIEW_RESPONSE } as T;
      }

      if (path === '/analytics/revenue') {
        return { data: REVENUE_RESPONSE } as T;
      }

      if (path === '/events') {
        return EVENTS_RESPONSE as T;
      }

      return undefined as T;
    },
  });

  return { api, calls };
}

describe('overview API contracts', () => {
  it('requests the overview with the period and previous-period comparison', async () => {
    const { api, calls } = createRecordingApi();

    await expect(api.fetchOverview({ ...OVERVIEW_PERIOD, comparePrevious: true })).resolves.toEqual(
      OVERVIEW_RESPONSE,
    );
    expect(calls).toEqual([
      {
        path: '/analytics/overview',
        options: {
          query: {
            from: OVERVIEW_PERIOD.from,
            to: OVERVIEW_PERIOD.to,
            compare: 'previous',
          },
          signal: undefined,
        },
      },
    ]);
  });

  it('omits the comparison parameter when comparison is disabled', async () => {
    const { api, calls } = createRecordingApi();

    await api.fetchOverview({ ...OVERVIEW_PERIOD, comparePrevious: false });

    expect(calls[0]?.options?.query).toEqual({
      from: OVERVIEW_PERIOD.from,
      to: OVERVIEW_PERIOD.to,
      compare: undefined,
    });
  });

  it('requests revenue without the overview comparison parameter', async () => {
    const { api, calls } = createRecordingApi();

    await expect(api.fetchRevenue(OVERVIEW_PERIOD)).resolves.toEqual(REVENUE_RESPONSE);
    expect(calls[0]).toEqual({
      path: '/analytics/revenue',
      options: { query: OVERVIEW_PERIOD, signal: undefined },
    });
  });

  it('requests events with cursor pagination and descending start date', async () => {
    const { api, calls } = createRecordingApi();

    await expect(
      api.fetchEvents({ limit: 6, cursor: 'event-2', sort: '-startAt' }),
    ).resolves.toEqual(EVENTS_RESPONSE);
    expect(calls[0]).toEqual({
      path: '/events',
      options: {
        query: { limit: 6, cursor: 'event-2', sort: '-startAt' },
        signal: undefined,
      },
    });
  });
});
