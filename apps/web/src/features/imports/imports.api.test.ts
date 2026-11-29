import { describe, expect, it } from 'vitest';
import type { ApiDownloadResult, ApiRequestOptions } from '@/lib/api/client';
import { createImportsApi } from './imports.api';
import type { ImportPreviewResult, ImportUploadFields, ImportView } from './imports.types';

const IMPORT_ID = '44444444-4444-4444-8444-444444444444';
const EVENT_ID = '22222222-2222-4222-8222-222222222222';

const PREVIEW: ImportPreviewResult = {
  type: 'PARTICIPANTS',
  delimiter: ',',
  columns: ['first_name', 'last_name', 'email'],
  totalRows: 3,
  validRows: 2,
  invalidRows: 1,
  duplicateRows: 0,
  duplicateCheckLimited: false,
  headerErrors: [],
  errors: [
    {
      rowNumber: 4,
      column: 'email',
      code: 'INVALID_EMAIL',
      message: 'Invalid email address.',
    },
  ],
  truncated: false,
  sampleRows: [
    {
      rowNumber: 2,
      values: {
        first_name: 'Ada',
        last_name: 'Lovelace',
        email: 'ada@example.com',
      },
    },
  ],
};

const IMPORT: ImportView = {
  id: IMPORT_ID,
  eventId: EVENT_ID,
  type: 'REGISTRATIONS',
  format: 'CSV',
  status: 'PENDING',
  duplicateStrategy: 'SKIP',
  originalFilename: 'registrations.csv',
  totalRows: 0,
  processedRows: 0,
  successRows: 0,
  errorRows: 0,
  hasErrorReport: false,
  previewMetadata: { delimiter: ';', columns: ['email', 'ticket', 'status'], totalRows: 12 },
  errorCode: null,
  errorMessage: null,
  createdAt: '2026-02-01T00:00:00.000Z',
  startedAt: null,
  completedAt: null,
};

interface RecordedCall {
  path: string;
  options: ApiRequestOptions | undefined;
}

function createRecordingApi() {
  const calls: RecordedCall[] = [];
  const downloadResult: ApiDownloadResult = {
    blob: new Blob(['row_number,column,error_code,message']),
    filename: `import-${IMPORT_ID}-errors.csv`,
    contentType: 'text/csv',
  };
  const api = createImportsApi({
    async request<T>(path: string, options?: ApiRequestOptions): Promise<T> {
      calls.push({ path, options });

      if (path === '/imports/preview') {
        return { data: PREVIEW } as unknown as T;
      }

      if (path === '/imports' && options?.method === 'POST') {
        return { data: IMPORT } as unknown as T;
      }

      if (path === '/imports') {
        return {
          data: [IMPORT],
          meta: { limit: 20, hasMore: false, nextCursor: null },
        } as unknown as T;
      }

      return { data: IMPORT } as unknown as T;
    },
    async download(path: string, options?: ApiRequestOptions): Promise<ApiDownloadResult> {
      calls.push({ path, options });
      return downloadResult;
    },
  });

  return { api, calls, downloadResult };
}

function uploadFile(name = 'participants.csv'): File {
  return new File(['first_name,last_name,email\nAda,Lovelace,ada@example.com\n'], name, {
    type: 'text/csv',
  });
}

function formEntries(body: unknown): Record<string, FormDataEntryValue> {
  expect(body).toBeInstanceOf(FormData);

  const entries: Record<string, FormDataEntryValue> = {};

  for (const [key, value] of (body as FormData).entries()) {
    entries[key] = value;
  }

  return entries;
}

describe('imports API contracts', () => {
  it('posts a multipart preview with the strict upload fields', async () => {
    const { api, calls } = createRecordingApi();
    const file = uploadFile('participants.csv');

    await expect(
      api.previewImport(file, { type: 'PARTICIPANTS', duplicateStrategy: 'SKIP' }),
    ).resolves.toEqual(PREVIEW);

    expect(calls[0]?.path).toBe('/imports/preview');
    expect(calls[0]?.options?.method).toBe('POST');
    expect(calls[0]?.options?.query).toBeUndefined();

    const entries = formEntries(calls[0]?.options?.body);
    expect(entries.type).toBe('PARTICIPANTS');
    expect(entries.duplicateStrategy).toBe('SKIP');
    expect(entries.eventId).toBeUndefined();
    expect(entries.file).toBe(file);
  });

  it('creates an import with the event scope included', async () => {
    const { api, calls } = createRecordingApi();
    const fields: ImportUploadFields = {
      type: 'REGISTRATIONS',
      eventId: EVENT_ID,
      duplicateStrategy: 'UPDATE',
    };

    await expect(api.createImport(uploadFile('registrations.csv'), fields)).resolves.toEqual(
      IMPORT,
    );

    expect(calls[0]?.path).toBe('/imports');
    expect(calls[0]?.options?.method).toBe('POST');

    const entries = formEntries(calls[0]?.options?.body);
    expect(entries.type).toBe('REGISTRATIONS');
    expect(entries.duplicateStrategy).toBe('UPDATE');
    expect(entries.eventId).toBe(EVENT_ID);
  });

  it('lists imports with pagination and optional filters', async () => {
    const { api, calls } = createRecordingApi();

    const page = await api.listImports({
      limit: 20,
      cursor: 'cursor-1',
      type: 'REGISTRATIONS',
      status: 'PENDING',
      eventId: EVENT_ID,
    });

    expect(page.data).toEqual([IMPORT]);
    expect(page.meta).toEqual({ limit: 20, hasMore: false, nextCursor: null });
    expect(calls[0]).toEqual({
      path: '/imports',
      options: {
        query: {
          limit: 20,
          cursor: 'cursor-1',
          type: 'REGISTRATIONS',
          status: 'PENDING',
          eventId: EVENT_ID,
        },
        signal: undefined,
      },
    });
  });

  it('loads a single import and downloads its error report', async () => {
    const { api, calls, downloadResult } = createRecordingApi();

    await expect(api.getImport(IMPORT_ID)).resolves.toEqual(IMPORT);
    expect(calls[0]?.path).toBe(`/imports/${IMPORT_ID}`);

    await expect(api.downloadErrorReport(IMPORT_ID)).resolves.toBe(downloadResult);
    expect(calls[1]).toEqual({
      path: `/imports/${IMPORT_ID}/errors`,
      options: { signal: undefined },
    });
  });
});
