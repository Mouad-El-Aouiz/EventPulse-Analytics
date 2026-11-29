import { describe, expect, it } from 'vitest';
import type { ApiRequestOptions } from '@/lib/api/client';
import type { ApiPaginatedResponse } from '@/lib/api/types';
import type { EventView, TicketView } from './events.types';
import { createEventsApi } from './events.api';

export const EVENT_FIXTURE: EventView = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Salon Tech Paris',
  type: 'TRADE_SHOW',
  status: 'PUBLISHED',
  startAt: '2026-06-10T08:00:00.000Z',
  endAt: '2026-06-12T17:00:00.000Z',
  timezone: 'Europe/Paris',
  location: 'Porte de Versailles',
  description: null,
  checkInOpensOffsetMinutes: -120,
  checkInClosesOffsetMinutes: 120,
  managerMembershipId: '22222222-2222-4222-8222-222222222222',
  createdAt: '2026-01-01T10:00:00.000Z',
  updatedAt: '2026-01-02T10:00:00.000Z',
};

export const TICKET_FIXTURE: TicketView = {
  id: '33333333-3333-4333-8333-333333333333',
  eventId: EVENT_FIXTURE.id,
  name: 'Pass 3 jours',
  priceAmount: '149.00',
  currency: 'EUR',
  createdAt: '2026-01-01T10:00:00.000Z',
  updatedAt: '2026-01-01T10:00:00.000Z',
};

interface RecordedCall {
  path: string;
  options: ApiRequestOptions | undefined;
}

function createRecordingApi() {
  const calls: RecordedCall[] = [];
  const api = createEventsApi({
    async request<T>(path: string, options?: ApiRequestOptions): Promise<T> {
      calls.push({ path, options });

      if (path === '/events' && options?.method === undefined) {
        const page: ApiPaginatedResponse<EventView> = {
          data: [EVENT_FIXTURE],
          meta: { limit: 20, hasMore: false, nextCursor: null },
        };

        return page as T;
      }

      if (path === '/events' && options?.method === 'POST') {
        return { data: EVENT_FIXTURE } as T;
      }

      if (path.endsWith('/tickets') && options?.method === undefined) {
        const page: ApiPaginatedResponse<TicketView> = {
          data: [TICKET_FIXTURE],
          meta: { limit: 50, hasMore: false, nextCursor: null },
        };

        return page as T;
      }

      if (path.endsWith('/tickets') && options?.method === 'POST') {
        return { data: TICKET_FIXTURE } as T;
      }

      if (path.includes('/tickets/') && options?.method === 'PATCH') {
        return { data: TICKET_FIXTURE } as T;
      }

      if (path.includes('/tickets/') && options?.method === 'DELETE') {
        return undefined as T;
      }

      if (path === `/events/${EVENT_FIXTURE.id}` && options?.method === undefined) {
        return { data: EVENT_FIXTURE } as T;
      }

      if (path === `/events/${EVENT_FIXTURE.id}` && options?.method === 'PATCH') {
        return { data: EVENT_FIXTURE } as T;
      }

      if (path === `/events/${EVENT_FIXTURE.id}` && options?.method === 'DELETE') {
        return undefined as T;
      }

      if (path.endsWith('/manager')) {
        return { data: EVENT_FIXTURE } as T;
      }

      if (path.endsWith('/publish') || path.endsWith('/complete')) {
        return { data: EVENT_FIXTURE } as T;
      }

      return undefined as T;
    },
  });

  return { api, calls };
}

describe('events API contracts', () => {
  it('requests the paginated event list with filters', async () => {
    const { api, calls } = createRecordingApi();

    const page = await api.listEvents({
      limit: 20,
      cursor: 'cursor-2',
      status: 'PUBLISHED',
      eventType: 'CONFERENCE',
      from: '2026-01-01T00:00:00.000Z',
      to: '2026-02-01T00:00:00.000Z',
      q: 'salon',
      managerMembershipId: '22222222-2222-4222-8222-222222222222',
      sort: '-startAt',
    });

    expect(page.data[0]).toEqual(EVENT_FIXTURE);
    expect(calls[0]).toEqual({
      path: '/events',
      options: {
        query: {
          limit: 20,
          cursor: 'cursor-2',
          status: 'PUBLISHED',
          eventType: 'CONFERENCE',
          from: '2026-01-01T00:00:00.000Z',
          to: '2026-02-01T00:00:00.000Z',
          q: 'salon',
          managerMembershipId: '22222222-2222-4222-8222-222222222222',
          sort: '-startAt',
        },
        signal: undefined,
      },
    });
  });

  it('unwraps the event detail envelope', async () => {
    const { api } = createRecordingApi();

    await expect(api.getEvent(EVENT_FIXTURE.id)).resolves.toEqual(EVENT_FIXTURE);
  });

  it('creates an event with the exact payload', async () => {
    const { api, calls } = createRecordingApi();
    const payload = {
      name: 'Salon Tech Paris',
      type: 'TRADE_SHOW' as const,
      startAt: EVENT_FIXTURE.startAt,
      endAt: EVENT_FIXTURE.endAt,
      timezone: 'Europe/Paris',
      location: null,
      description: null,
      checkInOpensOffsetMinutes: -120,
      checkInClosesOffsetMinutes: 120,
    };

    await api.createEvent(payload);

    expect(calls[0]).toEqual({
      path: '/events',
      options: { method: 'POST', body: payload },
    });
  });

  it('sends lifecycle actions as POST requests on dedicated endpoints', async () => {
    const { api, calls } = createRecordingApi();

    await api.transitionEvent(EVENT_FIXTURE.id, 'publish');
    await api.transitionEvent(EVENT_FIXTURE.id, 'complete');

    expect(calls.map((call) => [call.path, call.options?.method])).toEqual([
      [`/events/${EVENT_FIXTURE.id}/publish`, 'POST'],
      [`/events/${EVENT_FIXTURE.id}/complete`, 'POST'],
    ]);
  });

  it('assigns and clears the manager through a PATCH body', async () => {
    const { api, calls } = createRecordingApi();

    await api.assignManager(EVENT_FIXTURE.id, EVENT_FIXTURE.managerMembershipId);
    await api.assignManager(EVENT_FIXTURE.id, null);

    expect(calls.map((call) => call.options?.body)).toEqual([
      { membershipId: EVENT_FIXTURE.managerMembershipId },
      { membershipId: null },
    ]);
  });

  it('lists, creates, updates and deletes tickets on the event scope', async () => {
    const { api, calls } = createRecordingApi();

    await api.listTickets(EVENT_FIXTURE.id, { limit: 50 });
    await api.createTicket(EVENT_FIXTURE.id, { name: 'Pass', priceAmount: '0.00' });
    await api.updateTicket(EVENT_FIXTURE.id, TICKET_FIXTURE.id, { priceAmount: '99.00' });
    await api.deleteTicket(EVENT_FIXTURE.id, TICKET_FIXTURE.id);

    expect(calls.map((call) => [call.path, call.options?.method])).toEqual([
      [`/events/${EVENT_FIXTURE.id}/tickets`, undefined],
      [`/events/${EVENT_FIXTURE.id}/tickets`, 'POST'],
      [`/events/${EVENT_FIXTURE.id}/tickets/${TICKET_FIXTURE.id}`, 'PATCH'],
      [`/events/${EVENT_FIXTURE.id}/tickets/${TICKET_FIXTURE.id}`, 'DELETE'],
    ]);
  });

  it('unwraps ticket responses', async () => {
    const { api } = createRecordingApi();

    await expect(
      api.createTicket(EVENT_FIXTURE.id, { name: 'Pass', priceAmount: '0.00' }),
    ).resolves.toEqual(TICKET_FIXTURE);
  });
});
