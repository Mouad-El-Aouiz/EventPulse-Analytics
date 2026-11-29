import { describe, expect, it } from 'vitest';
import type { ApiRequestOptions } from '@/lib/api/client';
import type { ApiPaginatedResponse } from '@/lib/api/types';
import type { RefundView } from './refunds.types';
import { createRefundsApi } from './refunds.api';

const REFUND: RefundView = {
  id: '55555555-5555-4555-8555-555555555555',
  transactionId: '11111111-1111-4111-8111-111111111111',
  amount: '49.00',
  currency: 'EUR',
  refundedAt: '2026-02-02T10:00:00.000Z',
  reason: null,
  createdByUserId: null,
  createdAt: '2026-02-02T10:00:00.000Z',
  transaction: {
    id: '11111111-1111-4111-8111-111111111111',
    type: 'TICKET',
    eventId: '22222222-2222-4222-8222-222222222222',
    status: 'PARTIALLY_REFUNDED',
    amount: '149.00',
    event: { id: '22222222-2222-4222-8222-222222222222', name: 'Salon Tech Paris' },
  },
};

interface RecordedCall {
  path: string;
  options: ApiRequestOptions | undefined;
}

function createRecordingApi() {
  const calls: RecordedCall[] = [];
  const api = createRefundsApi({
    async request<T>(path: string, options?: ApiRequestOptions): Promise<T> {
      calls.push({ path, options });

      if (path === '/refunds') {
        const page: ApiPaginatedResponse<RefundView> = {
          data: [REFUND],
          meta: { limit: 20, hasMore: false, nextCursor: null },
        };

        return page as T;
      }

      return { data: REFUND } as T;
    },
  });

  return { api, calls };
}

describe('refunds API contracts', () => {
  it('requests the paginated list with event, transaction and refunded period filters', async () => {
    const { api, calls } = createRecordingApi();

    const page = await api.list({
      limit: 20,
      cursor: 'cursor-2',
      eventId: REFUND.transaction.eventId,
      transactionId: REFUND.transactionId,
      from: '2026-01-01T00:00:00.000Z',
      to: '2026-02-01T00:00:00.000Z',
      sort: '-amount',
    });

    expect(page.data[0]).toEqual(REFUND);
    expect(calls[0]).toEqual({
      path: '/refunds',
      options: {
        query: {
          limit: 20,
          cursor: 'cursor-2',
          eventId: REFUND.transaction.eventId,
          transactionId: REFUND.transactionId,
          from: '2026-01-01T00:00:00.000Z',
          to: '2026-02-01T00:00:00.000Z',
          sort: '-amount',
        },
        signal: undefined,
      },
    });
  });

  it('unwraps the refund detail envelope', async () => {
    const { api, calls } = createRecordingApi();

    await expect(api.get(REFUND.id)).resolves.toEqual(REFUND);
    expect(calls[0]?.path).toBe(`/refunds/${REFUND.id}`);
  });
});
