import { apiClient, type ApiRequestOptions } from '@/lib/api/client';
import type { ApiPaginatedResponse, ApiResponse } from '@/lib/api/types';
import type { AuditLogListQuery, AuditLogView } from './audit-logs.types';

interface AuditLogsApiClient {
  request<T>(path: string, options?: ApiRequestOptions): Promise<T>;
}

export interface AuditLogsApi {
  listAuditLogs: (
    query: AuditLogListQuery,
    signal?: AbortSignal,
  ) => Promise<ApiPaginatedResponse<AuditLogView>>;
  getAuditLog: (auditLogId: string, signal?: AbortSignal) => Promise<AuditLogView>;
}

export function createAuditLogsApi(client: AuditLogsApiClient = apiClient): AuditLogsApi {
  return {
    listAuditLogs(query, signal) {
      return client.request<ApiPaginatedResponse<AuditLogView>>('/audit-logs', {
        query: {
          limit: query.limit,
          cursor: query.cursor,
          category: query.category,
          actorUserId: query.actorUserId,
          actionType: query.actionType,
          resourceType: query.resourceType,
          resourceId: query.resourceId,
          result: query.result,
          from: query.from,
          to: query.to,
        },
        signal,
      });
    },
    async getAuditLog(auditLogId, signal) {
      const response = await client.request<ApiResponse<AuditLogView>>(
        `/audit-logs/${auditLogId}`,
        { signal },
      );

      return response.data;
    },
  };
}

export const auditLogsApi = createAuditLogsApi();
