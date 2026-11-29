import { describe, expect, it } from 'vitest';
import type { ApiDownloadResult, ApiRequestOptions } from '@/lib/api/client';
import { createReportsApi } from './reports.api';
import type { ExportView, ReportCatalogEntry } from './reports.types';

const EXPORT_ID = '33333333-3333-4333-8333-333333333333';
const EVENT_ID = '22222222-2222-4222-8222-222222222222';

const CATALOG: ReportCatalogEntry[] = [
  {
    code: 'FINANCIAL',
    name: 'Financier',
    description: 'Revenus, remboursements et répartition des transactions.',
    formats: ['CSV', 'XLSX', 'PDF'],
  },
];

const EXPORT: ExportView = {
  id: EXPORT_ID,
  reportType: 'FINANCIAL',
  format: 'CSV',
  status: 'COMPLETED',
  pseudonymized: true,
  parameters: { eventIds: [EVENT_ID] },
  fileSizeBytes: 2048,
  expiresAt: '2026-03-01T00:00:00.000Z',
  generatedAt: '2026-02-01T00:01:00.000Z',
  downloadedAt: null,
  errorMessage: null,
  createdAt: '2026-02-01T00:00:00.000Z',
};

interface RecordedCall {
  path: string;
  options: ApiRequestOptions | undefined;
}

function createRecordingApi() {
  const calls: RecordedCall[] = [];
  const downloadResult: ApiDownloadResult = {
    blob: new Blob(['csv']),
    filename: `export-${EXPORT_ID}.csv`,
    contentType: 'text/csv',
  };
  const api = createReportsApi({
    async request<T>(path: string, options?: ApiRequestOptions): Promise<T> {
      calls.push({ path, options });

      if (path === '/reports/catalog') {
        return { data: CATALOG } as unknown as T;
      }

      if (path === '/exports' && options?.method === 'POST') {
        return { data: EXPORT } as unknown as T;
      }

      if (path === '/exports') {
        return {
          data: [EXPORT],
          meta: { limit: 20, hasMore: false, nextCursor: null },
        } as unknown as T;
      }

      return { data: EXPORT } as unknown as T;
    },
    async download(path: string, options?: ApiRequestOptions): Promise<ApiDownloadResult> {
      calls.push({ path, options });
      return downloadResult;
    },
  });

  return { api, calls, downloadResult };
}

describe('reports API contracts', () => {
  it('loads the report catalog and unwraps its envelope', async () => {
    const { api, calls } = createRecordingApi();

    await expect(api.fetchCatalog()).resolves.toEqual(CATALOG);
    expect(calls[0]?.path).toBe('/reports/catalog');
  });

  it('lists exports with pagination and optional filters', async () => {
    const { api, calls } = createRecordingApi();

    const page = await api.listExports({
      limit: 20,
      cursor: 'cursor-1',
      reportType: 'FINANCIAL',
      status: 'COMPLETED',
    });

    expect(page.data).toEqual([EXPORT]);
    expect(page.meta).toEqual({ limit: 20, hasMore: false, nextCursor: null });
    expect(calls[0]).toEqual({
      path: '/exports',
      options: {
        query: {
          limit: 20,
          cursor: 'cursor-1',
          reportType: 'FINANCIAL',
          status: 'COMPLETED',
        },
        signal: undefined,
      },
    });
  });

  it('creates an export with the idempotency key and strict payload', async () => {
    const { api, calls } = createRecordingApi();
    const payload = {
      reportType: 'FINANCIAL' as const,
      format: 'CSV' as const,
      parameters: { eventIds: [EVENT_ID] },
    };

    await expect(api.createExport(payload, 'idem-123')).resolves.toEqual(EXPORT);
    expect(calls[0]).toEqual({
      path: '/exports',
      options: {
        method: 'POST',
        headers: { 'Idempotency-Key': 'idem-123' },
        body: payload,
        signal: undefined,
      },
    });

    await api.createExport(payload, undefined);
    expect(calls[1]?.options?.headers).toBeUndefined();
  });

  it('loads a single export by identifier', async () => {
    const { api, calls } = createRecordingApi();

    await expect(api.getExport(EXPORT_ID)).resolves.toEqual(EXPORT);
    expect(calls[0]?.path).toBe(`/exports/${EXPORT_ID}`);
  });

  it('downloads through the authenticated download endpoint', async () => {
    const { api, calls, downloadResult } = createRecordingApi();

    await expect(api.downloadExport(EXPORT_ID)).resolves.toBe(downloadResult);
    expect(calls[0]).toEqual({
      path: `/exports/${EXPORT_ID}/download`,
      options: { signal: undefined },
    });
  });
});
