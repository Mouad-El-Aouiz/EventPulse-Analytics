import { apiClient, type ApiRequestOptions } from '@/lib/api/client';
import type { ApiPaginatedResponse, ApiResponse } from '@/lib/api/types';
import type { RefundListQuery, RefundView } from './refunds.types';

interface PaymentsApiClient {
  request<T>(path: string, options?: ApiRequestOptions): Promise<T>;
}

export interface RefundsApi {
  list: (query: RefundListQuery, signal?: AbortSignal) => Promise<ApiPaginatedResponse<RefundView>>;
  get: (refundId: string, signal?: AbortSignal) => Promise<RefundView>;
}

export function createRefundsApi(client: PaymentsApiClient = apiClient): RefundsApi {
  return {
    async list(query, signal) {
      return client.request<ApiPaginatedResponse<RefundView>>('/refunds', {
        query: {
          limit: query.limit,
          cursor: query.cursor,
          eventId: query.eventId,
          transactionId: query.transactionId,
          from: query.from,
          to: query.to,
          sort: query.sort,
        },
        signal,
      });
    },
    async get(refundId, signal) {
      const response = await client.request<ApiResponse<RefundView>>(`/refunds/${refundId}`, {
        signal,
      });

      return response.data;
    },
  };
}

export const refundsApi = createRefundsApi();
