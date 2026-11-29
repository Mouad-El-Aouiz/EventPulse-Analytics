import type { TransactionStatus, TransactionType } from '@/types/domain';

export interface TransactionView {
  id: string;
  eventId: string;
  type: TransactionType;
  status: TransactionStatus;
  amount: string;
  currency: string;
  registrationId: string | null;
  boothReservationId: string | null;
  paidAt: string | null;
  createdAt: string;
  updatedAt: string;
  event: { id: string; name: string };
  registration: { id: string; participantId: string } | null;
  boothReservation: { id: string; boothId: string; exhibitorId: string } | null;
}

export type TransactionSort =
  'createdAt' | '-createdAt' | 'paidAt' | '-paidAt' | 'amount' | '-amount';

export interface TransactionListQuery {
  limit: number;
  cursor?: string;
  eventId?: string;
  type?: TransactionType;
  status?: TransactionStatus;
  registrationId?: string;
  from?: string;
  to?: string;
  sort: TransactionSort;
}

export type ManualTransactionStatus = 'PAID' | 'FAILED' | 'CANCELLED';

export interface RefundCreatePayload {
  amount: string;
  reason?: string;
}

export const MANUAL_TRANSACTION_TRANSITIONS: Partial<
  Record<TransactionStatus, ManualTransactionStatus[]>
> = {
  PENDING: ['PAID', 'FAILED', 'CANCELLED'],
};

export const MANUAL_TRANSACTION_STATUS_LABELS: Record<ManualTransactionStatus, string> = {
  PAID: 'Marquer comme payée',
  FAILED: 'Marquer comme échouée',
  CANCELLED: 'Marquer comme annulée',
};

export function canManuallyTransitionTransaction(status: TransactionStatus): boolean {
  return (MANUAL_TRANSACTION_TRANSITIONS[status] ?? []).length > 0;
}
