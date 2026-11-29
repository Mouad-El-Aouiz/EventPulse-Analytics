import type { TransactionStatus, TransactionType } from '@/types/domain';

export interface RefundView {
  id: string;
  transactionId: string;
  amount: string;
  currency: string;
  refundedAt: string;
  reason: string | null;
  createdByUserId: string | null;
  createdAt: string;
  transaction: {
    id: string;
    type: TransactionType;
    eventId: string;
    status: TransactionStatus;
    amount: string;
    event: { id: string; name: string };
  };
}

export type RefundSort =
  'refundedAt' | '-refundedAt' | 'createdAt' | '-createdAt' | 'amount' | '-amount';

export interface RefundListQuery {
  limit: number;
  cursor?: string;
  eventId?: string;
  transactionId?: string;
  from?: string;
  to?: string;
  sort: RefundSort;
}
