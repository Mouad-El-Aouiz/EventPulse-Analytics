import { apiClient, type ApiDownloadResult, type ApiRequestOptions } from '@/lib/api/client';
import type { ApiPaginatedResponse, ApiResponse } from '@/lib/api/types';
import type {
  ImportListQuery,
  ImportPreviewResult,
  ImportUploadFields,
  ImportView,
} from './imports.types';

interface ImportsApiClient {
  request<T>(path: string, options?: ApiRequestOptions): Promise<T>;
  download(path: string, options?: ApiRequestOptions): Promise<ApiDownloadResult>;
}

export interface ImportsApi {
  previewImport: (
    file: File,
    fields: ImportUploadFields,
    signal?: AbortSignal,
  ) => Promise<ImportPreviewResult>;
  createImport: (
    file: File,
    fields: ImportUploadFields,
    signal?: AbortSignal,
  ) => Promise<ImportView>;
  listImports: (
    query: ImportListQuery,
    signal?: AbortSignal,
  ) => Promise<ApiPaginatedResponse<ImportView>>;
  getImport: (importId: string, signal?: AbortSignal) => Promise<ImportView>;
  downloadErrorReport: (importId: string, signal?: AbortSignal) => Promise<ApiDownloadResult>;
}

function buildUploadBody(file: File, fields: ImportUploadFields): FormData {
  const body = new FormData();

  body.append('file', file);
  body.append('type', fields.type);
  body.append('duplicateStrategy', fields.duplicateStrategy);

  if (fields.eventId !== undefined) {
    body.append('eventId', fields.eventId);
  }

  return body;
}

export function createImportsApi(client: ImportsApiClient = apiClient): ImportsApi {
  return {
    async previewImport(file, fields, signal) {
      const response = await client.request<ApiResponse<ImportPreviewResult>>('/imports/preview', {
        method: 'POST',
        body: buildUploadBody(file, fields),
        signal,
      });

      return response.data;
    },
    async createImport(file, fields, signal) {
      const response = await client.request<ApiResponse<ImportView>>('/imports', {
        method: 'POST',
        body: buildUploadBody(file, fields),
        signal,
      });

      return response.data;
    },
    listImports(query, signal) {
      return client.request<ApiPaginatedResponse<ImportView>>('/imports', {
        query: {
          limit: query.limit,
          cursor: query.cursor,
          type: query.type,
          status: query.status,
          eventId: query.eventId,
        },
        signal,
      });
    },
    async getImport(importId, signal) {
      const response = await client.request<ApiResponse<ImportView>>(`/imports/${importId}`, {
        signal,
      });

      return response.data;
    },
    downloadErrorReport(importId, signal) {
      return client.download(`/imports/${importId}/errors`, { signal });
    },
  };
}

export const importsApi = createImportsApi();
