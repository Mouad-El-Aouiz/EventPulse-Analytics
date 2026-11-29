import { describe, expect, it } from 'vitest';
import type { ApiRequestOptions } from '@/lib/api/client';
import type { ApiPaginatedResponse } from '@/lib/api/types';
import type { RefundView } from './refunds.types';
import type { TransactionView } from './transactions.types';
import { createTransactionsApi } from './transactions.api';

const TRANSACTION: TransactionView = {
  id: '11111111-1111-4111-8111-111111111111',
  eventId: '22222222-2222-4222-8222-222222222222',
  type: 'TICKET',
  status: 'PAID',
  amount: '149.00',
  currency: 'EUR',
  registrationId: '33333333-3333-4333-8333-333333333333',
  boothReservationId: null,
  paidAt: '2026-02-01T10:00:00.000Z',
  createdAt: '2026-02-01T09:00:00.000Z',
  updatedAt: '2026-02-01T10:00:00.000Z',
  event: { id: '22222222-2222-4222-8222-222222222222', name: 'Salon Tech Paris' },
  registration: {
    id: '33333333-3333-4333-8333-333333333333',
    participantId: '44444444-4444-4444-8444-444444444444',
  },
  boothReservation: null,
};

const REFUND: RefundView = {
  id: '55555555-5555-4555-8555-555555555555',
  transactionId: TRANSACTION.id,
  amount: '49.00',
  currency: 'EUR',
  refundedAt: '2026-02-02T10:00:00.000Z',
  reason: 'Annulation partielle',
  createdByUserId: '66666666-6666-4666-8666-666666666666',
  createdAt: '2026-02-02T10:00:00.000Z',
  transaction: {
    id: TRANSACTION.id,
    type: 'TICKET',
    eventId: TRANSACTION.eventId,
    status: 'PARTIALLY_REFUNDED',
    amount: TRANSACTION.amount,
    event: TRANSACTION.event,
  },
};

interface RecordedCall {
  path: string;
  options: ApiRequestOptions | undefined;
}

function createRecordingApi() {
  const calls: RecordedCall[] = [];
  const api = createTransactionsApi({
    async request<T>(path: string, options?: ApiRequestOptions): Promise<T> {
      calls.push({ path, options });

      if (path === '/transactions' && options?.method === undefined) {
        const page: ApiPaginatedResponse<TransactionView> = {
          data: [TRANSACTION],
          meta: { limit: 20, hasMore: false, nextCursor: null },
        };

        return page as T;
      }

      if (path.endsWith('/refunds')) {
        return { data: REFUND } as T;
      }

      return { data: TRANSACTION } as T;
    },
  });

  return { api, calls };
}

describe('transactions API contracts', () => {
  it('requests the paginated list with type, status and paid period filters', async () => {
    const { api, calls } = createRecordingApi();

    const page = await api.list({
      limit: 20,
      cursor: 'cursor-2',
      eventId: TRANSACTION.eventId,
      type: 'TICKET',
      status: 'PAID',
      registrationId: TRANSACTION.registrationId ?? undefined,
      from: '2026-01-01T00:00:00.000Z',
      to: '2026-02-01T00:00:00.000Z',
      sort: '-amount',
    });

    expect(page.data[0]).toEqual(TRANSACTION);
    expect(calls[0]).toEqual({
      path: '/transactions',
      options: {
        query: {
          limit: 20,
          cursor: 'cursor-2',
          eventId: TRANSACTION.eventId,
          type: 'TICKET',
          status: 'PAID',
          registrationId: TRANSACTION.registrationId,
          from: '2026-01-01T00:00:00.000Z',
          to: '2026-02-01T00:00:00.000Z',
          sort: '-amount',
        },
        signal: undefined,
      },
    });
  });

  it('unwraps the transaction detail envelope', async () => {
    const { api, calls } = createRecordingApi();

    await expect(api.get(TRANSACTION.id)).resolves.toEqual(TRANSACTION);
    expect(calls[0]?.path).toBe(`/transactions/${TRANSACTION.id}`);
  });

  it('updates the status through a PATCH body', async () => {
    const { api, calls } = createRecordingApi();

    await api.updateStatus(TRANSACTION.id, 'PAID');

    expect(calls[0]).toEqual({
      path: `/transactions/${TRANSACTION.id}`,
      options: { method: 'PATCH', body: { status: 'PAID' } },
    });
  });

  it('creates a refund on the transaction scope and unwraps it', async () => {
    const { api, calls } = createRecordingApi();

    const refund = await api.createRefund(TRANSACTION.id, {
      amount: '49.00',
      reason: 'Annulation partielle',
    });

    expect(refund).toEqual(REFUND);
    expect(calls[0]).toEqual({
      path: `/transactions/${TRANSACTION.id}/refunds`,
      options: {
        method: 'POST',
        body: { amount: '49.00', reason: 'Annulation partielle' },
      },
    });
  });
});
