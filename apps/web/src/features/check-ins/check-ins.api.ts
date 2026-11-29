import { apiClient, type ApiRequestOptions } from '@/lib/api/client';
import type { ApiPaginatedResponse, ApiResponse } from '@/lib/api/types';
import type { CheckInListQuery, CheckInView, CreateCheckInPayload } from './check-ins.types';

interface CheckInsApiClient {
  request<T>(path: string, options?: ApiRequestOptions): Promise<T>;
}

export interface CheckInsApi {
  list: (
    query: CheckInListQuery,
    signal?: AbortSignal,
  ) => Promise<ApiPaginatedResponse<CheckInView>>;
  get: (checkInId: string, signal?: AbortSignal) => Promise<CheckInView>;
  create: (payload: CreateCheckInPayload) => Promise<CheckInView>;
}

export function createCheckInsApi(client: CheckInsApiClient = apiClient): CheckInsApi {
  return {
    async list(query, signal) {
      return client.request<ApiPaginatedResponse<CheckInView>>('/check-ins', {
        query: {
          limit: query.limit,
          cursor: query.cursor,
          eventId: query.eventId,
          participantId: query.participantId,
          status: query.status,
          reason: query.reason,
          source: query.source,
          from: query.from,
          to: query.to,
          sort: query.sort,
        },
        signal,
      });
    },
    async get(checkInId, signal) {
      const response = await client.request<ApiResponse<CheckInView>>(`/check-ins/${checkInId}`, {
        signal,
      });

      return response.data;
    },
    async create(payload) {
      const response = await client.request<ApiResponse<CheckInView>>('/check-ins', {
        method: 'POST',
        body: payload,
      });

      return response.data;
    },
  };
}

export const checkInsApi = createCheckInsApi();
