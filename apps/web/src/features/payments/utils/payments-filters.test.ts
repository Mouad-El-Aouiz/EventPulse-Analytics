import { describe, expect, it } from 'vitest';
import {
  isRefundFilterRangeInvalid,
  isTransactionFilterRangeInvalid,
  readRefundListFilters,
  readTransactionListFilters,
  toRefundQuery,
  toTransactionQuery,
  writeRefundListFilters,
  writeTransactionListFilters,
} from './payments-filters';

const EVENT_ID = '22222222-2222-4222-8222-222222222222';
const TRANSACTION_ID = '11111111-1111-4111-8111-111111111111';

describe('transaction list filters', () => {
  it('reads valid filters from the URL', () => {
    expect(
      readTransactionListFilters(
        new URLSearchParams({
          txType: 'TICKET',
          txStatus: 'PAID',
          txFrom: '2026-01-01',
          txTo: '2026-02-01',
          txSort: 'amount',
        }),
      ),
    ).toEqual({
      type: 'TICKET',
      status: 'PAID',
      from: '2026-01-01',
      to: '2026-02-01',
      sort: 'amount',
    });
  });

  it('discards unknown values and impossible dates', () => {
    expect(
      readTransactionListFilters(
        new URLSearchParams({
          txType: 'OTHER',
          txStatus: 'UNKNOWN',
          txFrom: '2026-02-31',
          txTo: 'invalid',
          txSort: 'random',
        }),
      ),
    ).toEqual({
      type: '',
      status: '',
      from: '',
      to: '',
      sort: '-createdAt',
    });
  });

  it('writes meaningful filters without dropping the tab and event scopes', () => {
    const base = new URLSearchParams({ eventId: EVENT_ID, tab: 'transactions' });
    const params = writeTransactionListFilters(
      {
        type: 'BOOTH',
        status: '',
        from: '2026-03-01',
        to: '',
        sort: '-createdAt',
      },
      base,
    );

    expect(params.get('eventId')).toBe(EVENT_ID);
    expect(params.get('tab')).toBe('transactions');
    expect(params.get('txType')).toBe('BOOTH');
    expect(params.get('txFrom')).toBe('2026-03-01');
    expect(params.has('txStatus')).toBe(false);
    expect(params.has('txTo')).toBe(false);
    expect(params.has('txSort')).toBe(false);
  });

  it('converts inclusive date inputs into an exclusive UTC upper bound', () => {
    expect(
      toTransactionQuery(
        {
          type: 'TICKET',
          status: '',
          from: '2026-01-01',
          to: '2026-01-31',
          sort: 'paidAt',
        },
        EVENT_ID,
      ),
    ).toEqual({
      eventId: EVENT_ID,
      type: 'TICKET',
      status: undefined,
      from: '2026-01-01T00:00:00.000Z',
      to: '2026-02-01T00:00:00.000Z',
      sort: 'paidAt',
    });
  });

  it('detects an inverted range', () => {
    expect(
      isTransactionFilterRangeInvalid({
        type: '',
        status: '',
        from: '2026-02-01',
        to: '2026-01-01',
        sort: '-createdAt',
      }),
    ).toBe(true);
  });
});

describe('refund list filters', () => {
  it('reads valid filters from the URL', () => {
    expect(
      readRefundListFilters(
        new URLSearchParams({
          rfFrom: '2026-01-01',
          rfTo: '2026-02-01',
          rfSort: 'createdAt',
        }),
      ),
    ).toEqual({ from: '2026-01-01', to: '2026-02-01', sort: 'createdAt' });
  });

  it('sanitizes invalid refund filters', () => {
    expect(
      readRefundListFilters(
        new URLSearchParams({
          rfFrom: '2026-02-31',
          rfTo: 'invalid',
          rfSort: 'random',
        }),
      ),
    ).toEqual({ from: '', to: '', sort: '-refundedAt' });
  });

  it('writes filters without dropping the transaction scope', () => {
    const base = new URLSearchParams({
      eventId: EVENT_ID,
      transactionId: TRANSACTION_ID,
      tab: 'refunds',
    });
    const params = writeRefundListFilters({ from: '2026-03-01', to: '', sort: '-amount' }, base);

    expect(params.get('eventId')).toBe(EVENT_ID);
    expect(params.get('transactionId')).toBe(TRANSACTION_ID);
    expect(params.get('tab')).toBe('refunds');
    expect(params.get('rfFrom')).toBe('2026-03-01');
    expect(params.get('rfSort')).toBe('-amount');
    expect(params.has('rfTo')).toBe(false);
  });

  it('drops invalid scopes and converts the date range', () => {
    expect(
      toRefundQuery(
        { from: '2026-01-01', to: '2026-01-31', sort: '-refundedAt' },
        'not-a-uuid',
        TRANSACTION_ID,
      ),
    ).toEqual({
      eventId: undefined,
      transactionId: TRANSACTION_ID,
      from: '2026-01-01T00:00:00.000Z',
      to: '2026-02-01T00:00:00.000Z',
      sort: '-refundedAt',
    });
  });

  it('detects an inverted range', () => {
    expect(
      isRefundFilterRangeInvalid({
        from: '2026-02-01',
        to: '2026-01-01',
        sort: '-refundedAt',
      }),
    ).toBe(true);
  });
});
