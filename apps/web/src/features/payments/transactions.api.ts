import { apiClient, type ApiRequestOptions } from '@/lib/api/client';
import type { ApiPaginatedResponse, ApiResponse } from '@/lib/api/types';
import type { RefundView } from './refunds.types';
import type {
  ManualTransactionStatus,
  RefundCreatePayload,
  TransactionListQuery,
  TransactionView,
} from './transactions.types';

interface PaymentsApiClient {
  request<T>(path: string, options?: ApiRequestOptions): Promise<T>;
}

export interface TransactionsApi {
  list: (
    query: TransactionListQuery,
    signal?: AbortSignal,
  ) => Promise<ApiPaginatedResponse<TransactionView>>;
  get: (transactionId: string, signal?: AbortSignal) => Promise<TransactionView>;
  updateStatus: (
    transactionId: string,
    status: ManualTransactionStatus,
  ) => Promise<TransactionView>;
  createRefund: (transactionId: string, payload: RefundCreatePayload) => Promise<RefundView>;
}

export function createTransactionsApi(client: PaymentsApiClient = apiClient): TransactionsApi {
  return {
    async list(query, signal) {
      return client.request<ApiPaginatedResponse<TransactionView>>('/transactions', {
        query: {
          limit: query.limit,
          cursor: query.cursor,
          eventId: query.eventId,
          type: query.type,
          status: query.status,
          registrationId: query.registrationId,
          from: query.from,
          to: query.to,
          sort: query.sort,
        },
        signal,
      });
    },
    async get(transactionId, signal) {
      const response = await client.request<ApiResponse<TransactionView>>(
        `/transactions/${transactionId}`,
        { signal },
      );

      return response.data;
    },
    async updateStatus(transactionId, status) {
      const response = await client.request<ApiResponse<TransactionView>>(
        `/transactions/${transactionId}`,
        { method: 'PATCH', body: { status } },
      );

      return response.data;
    },
    async createRefund(transactionId, payload) {
      const response = await client.request<ApiResponse<RefundView>>(
        `/transactions/${transactionId}/refunds`,
        { method: 'POST', body: payload },
      );

      return response.data;
    },
  };
}

export const transactionsApi = createTransactionsApi();
