import { apiClient, type ApiRequestOptions } from '@/lib/api/client';
import type { ApiPaginatedResponse, ApiResponse } from '@/lib/api/types';
import type {
  RegistrationCreatePayload,
  RegistrationListQuery,
  RegistrationUpdatePayload,
  RegistrationView,
} from './registrations.types';

interface RegistrationsApiClient {
  request<T>(path: string, options?: ApiRequestOptions): Promise<T>;
}

export interface RegistrationsApi {
  list: (
    query: RegistrationListQuery,
    signal?: AbortSignal,
  ) => Promise<ApiPaginatedResponse<RegistrationView>>;
  get: (registrationId: string, signal?: AbortSignal) => Promise<RegistrationView>;
  create: (payload: RegistrationCreatePayload) => Promise<RegistrationView>;
  update: (registrationId: string, payload: RegistrationUpdatePayload) => Promise<RegistrationView>;
  confirm: (registrationId: string) => Promise<RegistrationView>;
  cancel: (registrationId: string) => Promise<RegistrationView>;
  remove: (registrationId: string) => Promise<void>;
}

export function createRegistrationsApi(
  client: RegistrationsApiClient = apiClient,
): RegistrationsApi {
  return {
    async list(query, signal) {
      return client.request<ApiPaginatedResponse<RegistrationView>>('/registrations', {
        query: {
          limit: query.limit,
          cursor: query.cursor,
          eventId: query.eventId,
          participantId: query.participantId,
          ticketId: query.ticketId,
          status: query.status,
          source: query.source,
          from: query.from,
          to: query.to,
          sort: query.sort,
        },
        signal,
      });
    },
    async get(registrationId, signal) {
      const response = await client.request<ApiResponse<RegistrationView>>(
        `/registrations/${registrationId}`,
        { signal },
      );

      return response.data;
    },
    async create(payload) {
      const response = await client.request<ApiResponse<RegistrationView>>('/registrations', {
        method: 'POST',
        body: payload,
      });

      return response.data;
    },
    async update(registrationId, payload) {
      const response = await client.request<ApiResponse<RegistrationView>>(
        `/registrations/${registrationId}`,
        { method: 'PATCH', body: payload },
      );

      return response.data;
    },
    async confirm(registrationId) {
      const response = await client.request<ApiResponse<RegistrationView>>(
        `/registrations/${registrationId}/confirm`,
        { method: 'POST' },
      );

      return response.data;
    },
    async cancel(registrationId) {
      const response = await client.request<ApiResponse<RegistrationView>>(
        `/registrations/${registrationId}/cancel`,
        { method: 'POST' },
      );

      return response.data;
    },
    async remove(registrationId) {
      await client.request<void>(`/registrations/${registrationId}`, { method: 'DELETE' });
    },
  };
}

export const registrationsApi = createRegistrationsApi();
