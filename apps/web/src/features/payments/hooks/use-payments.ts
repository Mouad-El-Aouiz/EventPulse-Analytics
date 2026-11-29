import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { paymentKeys } from '../payments.keys';
import { refundsApi, type RefundsApi } from '../refunds.api';
import type { RefundListQuery } from '../refunds.types';
import { transactionsApi, type TransactionsApi } from '../transactions.api';
import type {
  ManualTransactionStatus,
  RefundCreatePayload,
  TransactionListQuery,
} from '../transactions.types';

const PAGE_SIZE = 20;
const TRANSACTION_REFUNDS_PAGE_SIZE = 10;

export function useTransactionsQuery(
  organizationId: string,
  query: Omit<TransactionListQuery, 'limit' | 'cursor'>,
  enabled: boolean,
  api: TransactionsApi = transactionsApi,
) {
  const request: TransactionListQuery = { ...query, limit: PAGE_SIZE };

  return useInfiniteQuery({
    queryKey: paymentKeys.transactionList(organizationId, request),
    queryFn: ({ pageParam, signal }) =>
      api.list({ ...request, cursor: pageParam ?? undefined }, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.meta.nextCursor ?? undefined,
    enabled: organizationId.length > 0 && enabled,
  });
}

export function useTransactionQuery(
  organizationId: string,
  transactionId: string,
  api: TransactionsApi = transactionsApi,
) {
  return useQuery({
    queryKey: paymentKeys.transactionDetail(organizationId, transactionId),
    queryFn: ({ signal }) => api.get(transactionId, signal),
    enabled: organizationId.length > 0 && transactionId.length > 0,
  });
}

export function useUpdateTransactionStatusMutation(
  organizationId: string,
  transactionId: string,
  api: TransactionsApi = transactionsApi,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (status: ManualTransactionStatus) => api.updateStatus(transactionId, status),
    onSuccess: async (transaction) => {
      queryClient.setQueryData(
        paymentKeys.transactionDetail(organizationId, transactionId),
        transaction,
      );
      await queryClient.invalidateQueries({ queryKey: paymentKeys.root(organizationId) });
    },
  });
}

export function useCreateRefundMutation(
  organizationId: string,
  transactionId: string,
  api: TransactionsApi = transactionsApi,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: RefundCreatePayload) => api.createRefund(transactionId, payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: paymentKeys.root(organizationId) });
    },
  });
}

export function useRefundsQuery(
  organizationId: string,
  query: Omit<RefundListQuery, 'limit' | 'cursor'>,
  enabled: boolean,
  api: RefundsApi = refundsApi,
) {
  const request: RefundListQuery = { ...query, limit: PAGE_SIZE };

  return useInfiniteQuery({
    queryKey: paymentKeys.refundList(organizationId, request),
    queryFn: ({ pageParam, signal }) =>
      api.list({ ...request, cursor: pageParam ?? undefined }, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.meta.nextCursor ?? undefined,
    enabled: organizationId.length > 0 && enabled,
  });
}

export function useTransactionRefundsQuery(
  organizationId: string,
  query: Omit<RefundListQuery, 'limit' | 'cursor'>,
  enabled: boolean,
  api: RefundsApi = refundsApi,
) {
  const request: RefundListQuery = { ...query, limit: TRANSACTION_REFUNDS_PAGE_SIZE };

  return useInfiniteQuery({
    queryKey: paymentKeys.refundList(organizationId, request),
    queryFn: ({ pageParam, signal }) =>
      api.list({ ...request, cursor: pageParam ?? undefined }, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.meta.nextCursor ?? undefined,
    enabled: organizationId.length > 0 && enabled,
  });
}

export function useRefundQuery(
  organizationId: string,
  refundId: string,
  api: RefundsApi = refundsApi,
) {
  return useQuery({
    queryKey: paymentKeys.refundDetail(organizationId, refundId),
    queryFn: ({ signal }) => api.get(refundId, signal),
    enabled: organizationId.length > 0 && refundId.length > 0,
  });
}

export { PAGE_SIZE, TRANSACTION_REFUNDS_PAGE_SIZE };
