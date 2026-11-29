import { describe, expect, it } from 'vitest';
import type { ApiRequestOptions } from '@/lib/api/client';
import type { ApiPaginatedResponse } from '@/lib/api/types';
import type { CheckInView } from './check-ins.types';
import { createCheckInsApi } from './check-ins.api';

const CHECK_IN: CheckInView = {
  id: '11111111-1111-4111-8111-111111111111',
  eventId: '22222222-2222-4222-8222-222222222222',
  participantId: '33333333-3333-4333-8333-333333333333',
  registrationId: '44444444-4444-4444-8444-444444444444',
  status: 'VALID',
  reason: null,
  source: 'MANUAL',
  checkedInAt: '2026-03-01T09:15:00.000Z',
  createdAt: '2026-03-01T09:15:00.000Z',
  event: { id: '22222222-2222-4222-8222-222222222222', name: 'Salon Tech Paris' },
  participant: {
    id: '33333333-3333-4333-8333-333333333333',
    firstName: 'Amina',
    lastName: 'Diallo',
  },
  registration: {
    id: '44444444-4444-4444-8444-444444444444',
    status: 'CONFIRMED',
    eventId: '22222222-2222-4222-8222-222222222222',
    participantId: '33333333-3333-4333-8333-333333333333',
  },
};

interface RecordedCall {
  path: string;
  options: ApiRequestOptions | undefined;
}

function createRecordingApi() {
  const calls: RecordedCall[] = [];
  const api = createCheckInsApi({
    async request<T>(path: string, options?: ApiRequestOptions): Promise<T> {
      calls.push({ path, options });

      if (path === '/check-ins' && options?.method === undefined) {
        const page: ApiPaginatedResponse<CheckInView> = {
          data: [CHECK_IN],
          meta: { limit: 20, hasMore: false, nextCursor: null },
        };

        return page as T;
      }

      return { data: CHECK_IN } as T;
    },
  });

  return { api, calls };
}

describe('check-ins API contracts', () => {
  it('requests the paginated list with repeated status, reason and source filters', async () => {
    const { api, calls } = createRecordingApi();

    const page = await api.list({
      limit: 20,
      cursor: 'cursor-2',
      eventId: CHECK_IN.eventId ?? undefined,
      participantId: CHECK_IN.participantId ?? undefined,
      status: ['INVALID'],
      reason: ['OUTSIDE_WINDOW', 'DUPLICATE'],
      source: ['MANUAL', 'CSV'],
      from: '2026-03-01T00:00:00.000Z',
      to: '2026-03-02T00:00:00.000Z',
      sort: '-checkedInAt',
    });

    expect(page.data[0]).toEqual(CHECK_IN);
    expect(calls[0]).toEqual({
      path: '/check-ins',
      options: {
        query: {
          limit: 20,
          cursor: 'cursor-2',
          eventId: CHECK_IN.eventId,
          participantId: CHECK_IN.participantId,
          status: ['INVALID'],
          reason: ['OUTSIDE_WINDOW', 'DUPLICATE'],
          source: ['MANUAL', 'CSV'],
          from: '2026-03-01T00:00:00.000Z',
          to: '2026-03-02T00:00:00.000Z',
          sort: '-checkedInAt',
        },
        signal: undefined,
      },
    });
  });

  it('omits unset filters from the query', async () => {
    const { api, calls } = createRecordingApi();

    await api.list({ limit: 20, sort: '-checkedInAt' });

    expect(calls[0]?.options?.query).toEqual({
      limit: 20,
      cursor: undefined,
      eventId: undefined,
      participantId: undefined,
      status: undefined,
      reason: undefined,
      source: undefined,
      from: undefined,
      to: undefined,
      sort: '-checkedInAt',
    });
  });

  it('unwraps the check-in detail envelope', async () => {
    const { api, calls } = createRecordingApi();

    await expect(api.get(CHECK_IN.id)).resolves.toEqual(CHECK_IN);
    expect(calls[0]?.path).toBe(`/check-ins/${CHECK_IN.id}`);
  });

  it('creates a manual check-in with the exact payload', async () => {
    const { api, calls } = createRecordingApi();
    const payload = {
      eventId: '22222222-2222-4222-8222-222222222222',
      participantId: '33333333-3333-4333-8333-333333333333',
      registrationId: '44444444-4444-4444-8444-444444444444',
      source: 'MANUAL' as const,
      checkedInAt: '2026-03-01T09:15:00.000Z',
    };

    await api.create(payload);

    expect(calls[0]).toEqual({
      path: '/check-ins',
      options: { method: 'POST', body: payload },
    });
  });
});
