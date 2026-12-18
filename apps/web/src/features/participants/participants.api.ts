import { apiClient, type ApiRequestOptions } from '@/lib/api/client';
import type { ApiPaginatedResponse, ApiResponse } from '@/lib/api/types';
import type {
  MergeParticipantsPayload,
  ParticipantListQuery,
  ParticipantRegistrationView,
  ParticipantRegistrationsQuery,
  ParticipantUpdatePayload,
  ParticipantView,
  ParticipantWritePayload,
  ParticipantRegistrationCandidatesQuery,
} from './participants.types';

interface ParticipantsApiClient {
  request<T>(path: string, options?: ApiRequestOptions): Promise<T>;
}

export interface ParticipantsApi {
  list: (
    query: ParticipantListQuery,
    signal?: AbortSignal,
  ) => Promise<ApiPaginatedResponse<ParticipantView>>;
  listRegistrationCandidates: (
    query: ParticipantRegistrationCandidatesQuery,
    signal?: AbortSignal,
  ) => Promise<ApiPaginatedResponse<ParticipantView>>;
  get: (participantId: string, signal?: AbortSignal) => Promise<ParticipantView>;
  create: (payload: ParticipantWritePayload) => Promise<ParticipantView>;
  update: (participantId: string, payload: ParticipantUpdatePayload) => Promise<ParticipantView>;
  remove: (participantId: string) => Promise<void>;
  anonymize: (participantId: string) => Promise<ParticipantView>;
  erase: (participantId: string) => Promise<void>;
  merge: (payload: MergeParticipantsPayload) => Promise<ParticipantView>;
  listRegistrations: (
    participantId: string,
    query: ParticipantRegistrationsQuery,
    signal?: AbortSignal,
  ) => Promise<ApiPaginatedResponse<ParticipantRegistrationView>>;
}

export function createParticipantsApi(client: ParticipantsApiClient = apiClient): ParticipantsApi {
  return {
    async list(query, signal) {
      return client.request<ApiPaginatedResponse<ParticipantView>>('/participants', {
        query: {
          limit: query.limit,
          cursor: query.cursor,
          eventId: query.eventId,
          q: query.q,
          country: query.country,
          region: query.region,
          city: query.city,
          from: query.from,
          to: query.to,
          sort: query.sort,
        },
        signal,
      });
    },
    async listRegistrationCandidates(query, signal) {
      return client.request<ApiPaginatedResponse<ParticipantView>>(
        '/participants/registration-candidates',
        {
          query: {
            limit: query.limit,
            cursor: query.cursor,
            eventId: query.eventId,
            q: query.q,
            sort: query.sort,
          },
          signal,
        },
      );
    },
    async get(participantId, signal) {
      const response = await client.request<ApiResponse<ParticipantView>>(
        `/participants/${participantId}`,
        { signal },
      );

      return response.data;
    },
    async create(payload) {
      const response = await client.request<ApiResponse<ParticipantView>>('/participants', {
        method: 'POST',
        body: payload,
      });

      return response.data;
    },
    async update(participantId, payload) {
      const response = await client.request<ApiResponse<ParticipantView>>(
        `/participants/${participantId}`,
        { method: 'PATCH', body: payload },
      );

      return response.data;
    },
    async remove(participantId) {
      await client.request<void>(`/participants/${participantId}`, { method: 'DELETE' });
    },
    async anonymize(participantId) {
      const response = await client.request<ApiResponse<ParticipantView>>(
        `/participants/${participantId}/anonymize`,
        { method: 'POST' },
      );

      return response.data;
    },
    async erase(participantId) {
      await client.request<void>(`/participants/${participantId}/erase`, { method: 'POST' });
    },
    async merge(payload) {
      const response = await client.request<ApiResponse<ParticipantView>>('/participants/merge', {
        method: 'POST',
        body: payload,
      });

      return response.data;
    },
    async listRegistrations(participantId, query, signal) {
      return client.request<ApiPaginatedResponse<ParticipantRegistrationView>>(
        `/participants/${participantId}/registrations`,
        {
          query: { limit: query.limit, cursor: query.cursor, eventId: query.eventId },
          signal,
        },
      );
    },
  };
}

export const participantsApi = createParticipantsApi();
