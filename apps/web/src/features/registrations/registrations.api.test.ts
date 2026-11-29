import { describe, expect, it } from 'vitest';
import type { ApiRequestOptions } from '@/lib/api/client';
import type { ApiPaginatedResponse } from '@/lib/api/types';
import type { RegistrationView } from './registrations.types';
import { createRegistrationsApi } from './registrations.api';

const REGISTRATION: RegistrationView = {
  id: '11111111-1111-4111-8111-111111111111',
  eventId: '22222222-2222-4222-8222-222222222222',
  participantId: '33333333-3333-4333-8333-333333333333',
  ticketId: '44444444-4444-4444-8444-444444444444',
  status: 'PENDING',
  source: 'MANUAL',
  sourceDetail: null,
  registeredAt: '2026-02-01T09:00:00.000Z',
  cancelledAt: null,
  createdAt: '2026-02-01T09:00:00.000Z',
  updatedAt: '2026-02-01T09:00:00.000Z',
  event: { id: '22222222-2222-4222-8222-222222222222', name: 'Salon Tech Paris' },
  participant: {
    id: '33333333-3333-4333-8333-333333333333',
    firstName: 'Amina',
    lastName: 'Diallo',
    email: 'amina@example.com',
  },
  ticket: {
    id: '44444444-4444-4444-8444-444444444444',
    name: 'Pass 3 jours',
    priceAmount: '149.00',
  },
};

interface RecordedCall {
  path: string;
  options: ApiRequestOptions | undefined;
}

function createRecordingApi() {
  const calls: RecordedCall[] = [];
  const api = createRegistrationsApi({
    async request<T>(path: string, options?: ApiRequestOptions): Promise<T> {
      calls.push({ path, options });

      if (path === '/registrations' && options?.method === undefined) {
        const page: ApiPaginatedResponse<RegistrationView> = {
          data: [REGISTRATION],
          meta: { limit: 20, hasMore: false, nextCursor: null },
        };

        return page as T;
      }

      if (options?.method === 'DELETE') {
        return undefined as T;
      }

      return { data: REGISTRATION } as T;
    },
  });

  return { api, calls };
}

describe('registrations API contracts', () => {
  it('requests the paginated list with status, source and period filters', async () => {
    const { api, calls } = createRecordingApi();

    const page = await api.list({
      limit: 20,
      cursor: 'cursor-2',
      eventId: REGISTRATION.eventId,
      participantId: REGISTRATION.participantId,
      status: 'CONFIRMED',
      source: 'MANUAL',
      from: '2026-01-01T00:00:00.000Z',
      to: '2026-02-01T00:00:00.000Z',
      sort: '-registeredAt',
    });

    expect(page.data[0]).toEqual(REGISTRATION);
    expect(calls[0]).toEqual({
      path: '/registrations',
      options: {
        query: {
          limit: 20,
          cursor: 'cursor-2',
          eventId: REGISTRATION.eventId,
          participantId: REGISTRATION.participantId,
          ticketId: undefined,
          status: 'CONFIRMED',
          source: 'MANUAL',
          from: '2026-01-01T00:00:00.000Z',
          to: '2026-02-01T00:00:00.000Z',
          sort: '-registeredAt',
        },
        signal: undefined,
      },
    });
  });

  it('unwraps the registration detail envelope', async () => {
    const { api, calls } = createRecordingApi();

    await expect(api.get(REGISTRATION.id)).resolves.toEqual(REGISTRATION);
    expect(calls[0]?.path).toBe(`/registrations/${REGISTRATION.id}`);
  });

  it('creates a manual registration with the exact payload', async () => {
    const { api, calls } = createRecordingApi();
    const payload = {
      eventId: REGISTRATION.eventId,
      participantId: REGISTRATION.participantId,
      ticketId: REGISTRATION.ticketId,
      source: 'MANUAL' as const,
    };

    await api.create(payload);

    expect(calls[0]).toEqual({
      path: '/registrations',
      options: { method: 'POST', body: payload },
    });
  });

  it('updates the status or ticket through a PATCH body', async () => {
    const { api, calls } = createRecordingApi();

    await api.update(REGISTRATION.id, { status: 'WAITLISTED' });
    await api.update(REGISTRATION.id, { ticketId: REGISTRATION.ticketId });

    expect(calls.map((call) => [call.path, call.options?.method, call.options?.body])).toEqual([
      [`/registrations/${REGISTRATION.id}`, 'PATCH', { status: 'WAITLISTED' }],
      [`/registrations/${REGISTRATION.id}`, 'PATCH', { ticketId: REGISTRATION.ticketId }],
    ]);
  });

  it('confirms and cancels through dedicated POST endpoints', async () => {
    const { api, calls } = createRecordingApi();

    await api.confirm(REGISTRATION.id);
    await api.cancel(REGISTRATION.id);

    expect(calls.map((call) => [call.path, call.options?.method])).toEqual([
      [`/registrations/${REGISTRATION.id}/confirm`, 'POST'],
      [`/registrations/${REGISTRATION.id}/cancel`, 'POST'],
    ]);
  });

  it('deletes a registration with a DELETE request', async () => {
    const { api, calls } = createRecordingApi();

    await api.remove(REGISTRATION.id);

    expect(calls[0]).toEqual({
      path: `/registrations/${REGISTRATION.id}`,
      options: { method: 'DELETE' },
    });
  });
});
