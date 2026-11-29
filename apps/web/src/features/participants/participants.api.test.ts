import { describe, expect, it } from 'vitest';
import type { ApiRequestOptions } from '@/lib/api/client';
import type { ApiPaginatedResponse } from '@/lib/api/types';
import type { ParticipantRegistrationView, ParticipantView } from './participants.types';
import { createParticipantsApi } from './participants.api';

const PARTICIPANT: ParticipantView = {
  id: '11111111-1111-4111-8111-111111111111',
  firstName: 'Amina',
  lastName: 'Diallo',
  email: 'amina.diallo@example.com',
  phone: '+33600000000',
  country: 'FR',
  region: 'Île-de-France',
  city: 'Paris',
  birthYear: 1990,
  gender: 'FEMALE',
  anonymizedAt: null,
  erasedAt: null,
  mergedIntoParticipantId: null,
  createdAt: '2026-01-01T10:00:00.000Z',
  updatedAt: '2026-01-02T10:00:00.000Z',
};

const REGISTRATION: ParticipantRegistrationView = {
  id: '22222222-2222-4222-8222-222222222222',
  eventId: '33333333-3333-4333-8333-333333333333',
  eventName: 'Salon Tech Paris',
  ticketId: '44444444-4444-4444-8444-444444444444',
  ticketName: 'Pass 3 jours',
  status: 'CONFIRMED',
  registeredAt: '2026-02-01T09:00:00.000Z',
  createdAt: '2026-02-01T09:00:00.000Z',
};

interface RecordedCall {
  path: string;
  options: ApiRequestOptions | undefined;
}

function createRecordingApi() {
  const calls: RecordedCall[] = [];
  const api = createParticipantsApi({
    async request<T>(path: string, options?: ApiRequestOptions): Promise<T> {
      calls.push({ path, options });

      if (path === '/participants' && options?.method === undefined) {
        const page: ApiPaginatedResponse<ParticipantView> = {
          data: [PARTICIPANT],
          meta: { limit: 20, hasMore: false, nextCursor: null },
        };

        return page as T;
      }

      if (path === '/participants' && options?.method === 'POST') {
        return { data: PARTICIPANT } as T;
      }

      if (path.endsWith('/registrations')) {
        const page: ApiPaginatedResponse<ParticipantRegistrationView> = {
          data: [REGISTRATION],
          meta: { limit: 20, hasMore: false, nextCursor: null },
        };

        return page as T;
      }

      if (path.endsWith('/anonymize')) {
        return { data: PARTICIPANT } as T;
      }

      if (path.endsWith('/erase') || options?.method === 'DELETE') {
        return undefined as T;
      }

      return { data: PARTICIPANT } as T;
    },
  });

  return { api, calls };
}

describe('participants API contracts', () => {
  it('requests the paginated participant list with filters', async () => {
    const { api, calls } = createRecordingApi();

    const page = await api.list({
      limit: 20,
      cursor: 'cursor-2',
      eventId: REGISTRATION.eventId,
      q: 'amina',
      country: 'FR',
      region: 'Île-de-France',
      city: 'Paris',
      from: '2026-01-01T00:00:00.000Z',
      to: '2026-02-01T00:00:00.000Z',
      sort: '-createdAt',
    });

    expect(page.data[0]).toEqual(PARTICIPANT);
    expect(calls[0]).toEqual({
      path: '/participants',
      options: {
        query: {
          limit: 20,
          cursor: 'cursor-2',
          eventId: REGISTRATION.eventId,
          q: 'amina',
          country: 'FR',
          region: 'Île-de-France',
          city: 'Paris',
          from: '2026-01-01T00:00:00.000Z',
          to: '2026-02-01T00:00:00.000Z',
          sort: '-createdAt',
        },
        signal: undefined,
      },
    });
  });

  it('unwraps the participant detail envelope', async () => {
    const { api, calls } = createRecordingApi();

    await expect(api.get(PARTICIPANT.id)).resolves.toEqual(PARTICIPANT);
    expect(calls[0]?.path).toBe(`/participants/${PARTICIPANT.id}`);
  });

  it('creates a participant with the exact payload', async () => {
    const { api, calls } = createRecordingApi();
    const payload = {
      firstName: 'Amina',
      lastName: 'Diallo',
      email: 'amina.diallo@example.com',
      phone: null,
      country: 'FR',
      region: null,
      city: null,
      birthYear: null,
      gender: null,
    };

    await api.create(payload);

    expect(calls[0]).toEqual({
      path: '/participants',
      options: { method: 'POST', body: payload },
    });
  });

  it('posts sensitive operations on dedicated endpoints', async () => {
    const { api, calls } = createRecordingApi();

    await api.anonymize(PARTICIPANT.id);
    await api.erase(PARTICIPANT.id);
    await api.merge({
      sourceParticipantId: PARTICIPANT.id,
      targetParticipantId: '55555555-5555-4555-8555-555555555555',
      confirm: true,
    });

    expect(calls.map((call) => [call.path, call.options?.method, call.options?.body])).toEqual([
      [`/participants/${PARTICIPANT.id}/anonymize`, 'POST', undefined],
      [`/participants/${PARTICIPANT.id}/erase`, 'POST', undefined],
      [
        '/participants/merge',
        'POST',
        {
          sourceParticipantId: PARTICIPANT.id,
          targetParticipantId: '55555555-5555-4555-8555-555555555555',
          confirm: true,
        },
      ],
    ]);
  });

  it('lists participant registrations with the event scope', async () => {
    const { api, calls } = createRecordingApi();

    const page = await api.listRegistrations(PARTICIPANT.id, {
      limit: 20,
      eventId: REGISTRATION.eventId,
    });

    expect(page.data[0]).toEqual(REGISTRATION);
    expect(calls[0]).toEqual({
      path: `/participants/${PARTICIPANT.id}/registrations`,
      options: {
        query: { limit: 20, cursor: undefined, eventId: REGISTRATION.eventId },
        signal: undefined,
      },
    });
  });

  it('deletes a participant with a DELETE request', async () => {
    const { api, calls } = createRecordingApi();

    await api.remove(PARTICIPANT.id);

    expect(calls[0]).toEqual({
      path: `/participants/${PARTICIPANT.id}`,
      options: { method: 'DELETE' },
    });
  });
});
