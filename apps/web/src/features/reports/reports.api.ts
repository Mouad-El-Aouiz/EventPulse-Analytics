import { apiClient, type ApiDownloadResult, type ApiRequestOptions } from '@/lib/api/client';
import type { ApiPaginatedResponse, ApiResponse } from '@/lib/api/types';
import type {
  CreateExportPayload,
  ExportListQuery,
  ExportView,
  ReportCatalogEntry,
} from './reports.types';

interface ReportsApiClient {
  request<T>(path: string, options?: ApiRequestOptions): Promise<T>;
  download(path: string, options?: ApiRequestOptions): Promise<ApiDownloadResult>;
}

export interface ReportsApi {
  fetchCatalog: (signal?: AbortSignal) => Promise<ReportCatalogEntry[]>;
  listExports: (
    query: ExportListQuery,
    signal?: AbortSignal,
  ) => Promise<ApiPaginatedResponse<ExportView>>;
  getExport: (exportId: string, signal?: AbortSignal) => Promise<ExportView>;
  createExport: (
    payload: CreateExportPayload,
    idempotencyKey: string | undefined,
    signal?: AbortSignal,
  ) => Promise<ExportView>;
  downloadExport: (exportId: string, signal?: AbortSignal) => Promise<ApiDownloadResult>;
}

export function createReportsApi(client: ReportsApiClient = apiClient): ReportsApi {
  return {
    async fetchCatalog(signal) {
      const response = await client.request<ApiResponse<ReportCatalogEntry[]>>('/reports/catalog', {
        signal,
      });

      return response.data;
    },
    listExports(query, signal) {
      return client.request<ApiPaginatedResponse<ExportView>>('/exports', {
        query: {
          limit: query.limit,
          cursor: query.cursor,
          reportType: query.reportType,
          status: query.status,
        },
        signal,
      });
    },
    async getExport(exportId, signal) {
      const response = await client.request<ApiResponse<ExportView>>(`/exports/${exportId}`, {
        signal,
      });

      return response.data;
    },
    async createExport(payload, idempotencyKey, signal) {
      const response = await client.request<ApiResponse<ExportView>>('/exports', {
        method: 'POST',
        headers: idempotencyKey === undefined ? undefined : { 'Idempotency-Key': idempotencyKey },
        body: payload,
        signal,
      });

      return response.data;
    },
    downloadExport(exportId, signal) {
      return client.download(`/exports/${exportId}/download`, { signal });
    },
  };
}

export const reportsApi = createReportsApi();
