import { describe, expect, it } from 'vitest';
import type { ApiRequestOptions } from '@/lib/api/client';
import { createAuditLogsApi } from './audit-logs.api';
import type { AuditLogView } from './audit-logs.types';

const LOG_ID = '77777777-7777-4777-8777-777777777777';

const LOG: AuditLogView = {
  id: LOG_ID,
  category: 'SENSITIVE_DATA',
  actorUserId: '99999999-9999-4999-8999-999999999999',
  actionType: 'API_KEY_CREATED',
  resourceType: 'api_key',
  resourceId: '55555555-5555-4555-8555-555555555555',
  result: 'SUCCESS',
  metadata: { name: 'Partenaire', keyPrefix: 'epk_abcdef', token: '[REDACTED]' },
  ipAddress: '203.0.113.10',
  userAgent: 'Mozilla/5.0',
  createdAt: '2026-02-01T10:00:00.000Z',
};

interface RecordedCall {
  path: string;
  options: ApiRequestOptions | undefined;
}

function createRecordingApi() {
  const calls: RecordedCall[] = [];
  const api = createAuditLogsApi({
    async request<T>(path: string, options?: ApiRequestOptions): Promise<T> {
      calls.push({ path, options });

      if (path === '/audit-logs') {
        return {
          data: [LOG],
          meta: { limit: 25, hasMore: false, nextCursor: null },
        } as unknown as T;
      }

      return { data: LOG } as unknown as T;
    },
  });

  return { api, calls };
}

describe('audit logs API contracts', () => {
  it('lists audit logs with pagination, filters and UTC date bounds', async () => {
    const { api, calls } = createRecordingApi();

    const page = await api.listAuditLogs({
      limit: 25,
      cursor: 'cursor-1',
      category: 'SENSITIVE_DATA',
      actorUserId: LOG.actorUserId ?? undefined,
      actionType: 'API_KEY_CREATED',
      resourceType: 'api_key',
      resourceId: LOG.resourceId ?? undefined,
      result: 'SUCCESS',
      from: '2026-02-01T00:00:00.000Z',
      to: '2026-02-02T00:00:00.000Z',
    });

    expect(page.data).toEqual([LOG]);
    expect(page.meta).toEqual({ limit: 25, hasMore: false, nextCursor: null });
    expect(calls[0]).toEqual({
      path: '/audit-logs',
      options: {
        query: {
          limit: 25,
          cursor: 'cursor-1',
          category: 'SENSITIVE_DATA',
          actorUserId: LOG.actorUserId,
          actionType: 'API_KEY_CREATED',
          resourceType: 'api_key',
          resourceId: LOG.resourceId,
          result: 'SUCCESS',
          from: '2026-02-01T00:00:00.000Z',
          to: '2026-02-02T00:00:00.000Z',
        },
        signal: undefined,
      },
    });
  });

  it('loads a single audit entry without altering its redacted metadata', async () => {
    const { api, calls } = createRecordingApi();

    await expect(api.getAuditLog(LOG_ID)).resolves.toEqual(LOG);
    expect(calls[0]).toEqual({
      path: `/audit-logs/${LOG_ID}`,
      options: { signal: undefined },
    });
    expect(LOG.metadata).toEqual({
      name: 'Partenaire',
      keyPrefix: 'epk_abcdef',
      token: '[REDACTED]',
    });
  });
});
