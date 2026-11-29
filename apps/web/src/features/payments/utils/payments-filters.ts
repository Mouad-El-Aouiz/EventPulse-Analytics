import type { TransactionStatus, TransactionType } from '@/types/domain';
import type { RefundListQuery, RefundSort } from '../refunds.types';
import type { TransactionListQuery, TransactionSort } from '../transactions.types';

export interface TransactionListFilters {
  type: TransactionType | '';
  status: TransactionStatus | '';
  from: string;
  to: string;
  sort: TransactionSort;
}

export interface RefundListFilters {
  from: string;
  to: string;
  sort: RefundSort;
}

const TRANSACTION_TYPES: TransactionType[] = ['TICKET', 'BOOTH'];
const TRANSACTION_STATUSES: TransactionStatus[] = [
  'PENDING',
  'PAID',
  'FAILED',
  'CANCELLED',
  'PARTIALLY_REFUNDED',
  'REFUNDED',
];
const TRANSACTION_SORTS: TransactionSort[] = [
  'createdAt',
  '-createdAt',
  'paidAt',
  '-paidAt',
  'amount',
  '-amount',
];
const REFUND_SORTS: RefundSort[] = [
  'refundedAt',
  '-refundedAt',
  'createdAt',
  '-createdAt',
  'amount',
  '-amount',
];
const DATE_INPUT = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidPaymentUuid(value: string): boolean {
  return UUID.test(value);
}

function isValidDateInput(value: string): boolean {
  if (!DATE_INPUT.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

function dateStartIso(value: string, addDays: number): string | undefined {
  if (!isValidDateInput(value)) {
    return undefined;
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  return new Date(date.getTime() + addDays * 86_400_000).toISOString();
}

export function readTransactionListFilters(params: URLSearchParams): TransactionListFilters {
  const type = params.get('txType') ?? '';
  const status = params.get('txStatus') ?? '';
  const from = params.get('txFrom') ?? '';
  const to = params.get('txTo') ?? '';
  const sort = params.get('txSort');

  return {
    type: TRANSACTION_TYPES.includes(type as TransactionType) ? (type as TransactionType) : '',
    status: TRANSACTION_STATUSES.includes(status as TransactionStatus)
      ? (status as TransactionStatus)
      : '',
    from: isValidDateInput(from) ? from : '',
    to: isValidDateInput(to) ? to : '',
    sort: TRANSACTION_SORTS.includes(sort as TransactionSort)
      ? (sort as TransactionSort)
      : '-createdAt',
  };
}

export function writeTransactionListFilters(
  filters: TransactionListFilters,
  base: URLSearchParams,
): URLSearchParams {
  const params = new URLSearchParams(base);

  for (const key of ['txType', 'txStatus', 'txFrom', 'txTo', 'txSort']) {
    params.delete(key);
  }

  if (filters.type !== '') {
    params.set('txType', filters.type);
  }

  if (filters.status !== '') {
    params.set('txStatus', filters.status);
  }

  if (isValidDateInput(filters.from)) {
    params.set('txFrom', filters.from);
  }

  if (isValidDateInput(filters.to)) {
    params.set('txTo', filters.to);
  }

  if (filters.sort !== '-createdAt') {
    params.set('txSort', filters.sort);
  }

  return params;
}

export function toTransactionQuery(
  filters: TransactionListFilters,
  eventId: string,
): Omit<TransactionListQuery, 'limit' | 'cursor'> {
  return {
    eventId: isValidPaymentUuid(eventId) ? eventId : undefined,
    type: filters.type === '' ? undefined : filters.type,
    status: filters.status === '' ? undefined : filters.status,
    from: dateStartIso(filters.from, 0),
    to: dateStartIso(filters.to, 1),
    sort: filters.sort,
  };
}

export function isTransactionFilterRangeInvalid(filters: TransactionListFilters): boolean {
  if (!isValidDateInput(filters.from) || !isValidDateInput(filters.to)) {
    return false;
  }

  return filters.from >= filters.to;
}

export function readRefundListFilters(params: URLSearchParams): RefundListFilters {
  const from = params.get('rfFrom') ?? '';
  const to = params.get('rfTo') ?? '';
  const sort = params.get('rfSort');

  return {
    from: isValidDateInput(from) ? from : '',
    to: isValidDateInput(to) ? to : '',
    sort: REFUND_SORTS.includes(sort as RefundSort) ? (sort as RefundSort) : '-refundedAt',
  };
}

export function writeRefundListFilters(
  filters: RefundListFilters,
  base: URLSearchParams,
): URLSearchParams {
  const params = new URLSearchParams(base);

  for (const key of ['rfFrom', 'rfTo', 'rfSort']) {
    params.delete(key);
  }

  if (isValidDateInput(filters.from)) {
    params.set('rfFrom', filters.from);
  }

  if (isValidDateInput(filters.to)) {
    params.set('rfTo', filters.to);
  }

  if (filters.sort !== '-refundedAt') {
    params.set('rfSort', filters.sort);
  }

  return params;
}

export function toRefundQuery(
  filters: RefundListFilters,
  eventId: string,
  transactionId: string,
): Omit<RefundListQuery, 'limit' | 'cursor'> {
  return {
    eventId: isValidPaymentUuid(eventId) ? eventId : undefined,
    transactionId: isValidPaymentUuid(transactionId) ? transactionId : undefined,
    from: dateStartIso(filters.from, 0),
    to: dateStartIso(filters.to, 1),
    sort: filters.sort,
  };
}

export function isRefundFilterRangeInvalid(filters: RefundListFilters): boolean {
  if (!isValidDateInput(filters.from) || !isValidDateInput(filters.to)) {
    return false;
  }

  return filters.from >= filters.to;
}
