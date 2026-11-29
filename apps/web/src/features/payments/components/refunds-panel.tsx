import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Banknote, X } from 'lucide-react';
import { EmptyState, ErrorState, PanelSkeleton } from '@/components/feedback/states';
import { Card } from '@/components/ui/card';
import { LoadMoreFooter } from '@/components/ui/load-more';
import { getApiErrorMessage } from '@/lib/api/messages';
import { useRefundsQuery } from '../hooks/use-payments';
import { RefundsFilters } from './refunds-filters';
import { RefundListTable } from './refund-list-table';
import {
  isValidPaymentUuid,
  readRefundListFilters,
  toRefundQuery,
  writeRefundListFilters,
  type RefundListFilters,
} from '../utils/payments-filters';

const EMPTY_FILTERS: RefundListFilters = {
  from: '',
  to: '',
  sort: '-refundedAt',
};

export function RefundsPanel({
  organizationId,
  eventId,
}: {
  organizationId: string;
  eventId: string;
}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTransactionId = searchParams.get('transactionId') ?? '';
  const transactionId = isValidPaymentUuid(rawTransactionId) ? rawTransactionId : '';
  const filters = useMemo(() => readRefundListFilters(searchParams), [searchParams]);
  const query = useMemo(
    () => toRefundQuery(filters, eventId, transactionId),
    [filters, eventId, transactionId],
  );
  const refundsQuery = useRefundsQuery(organizationId, query, true);

  const refunds = useMemo(
    () => refundsQuery.data?.pages.flatMap((page) => page.data) ?? [],
    [refundsQuery.data],
  );
  const hasFilters = filters.from.length > 0 || filters.to.length > 0 || transactionId.length > 0;

  function applyFilters(next: RefundListFilters): void {
    setSearchParams(writeRefundListFilters(next, searchParams));
  }

  function resetFilters(): void {
    const next = writeRefundListFilters(EMPTY_FILTERS, searchParams);
    next.delete('transactionId');
    setSearchParams(next);
  }

  return (
    <div className="space-y-4">
      {transactionId.length > 0 ? (
        <div className="flex items-center gap-2 self-start rounded-full border border-border bg-muted px-3 py-1.5 text-xs text-foreground">
          <span>
            Filtré sur{' '}
            <Link
              to={`/payments/${transactionId}`}
              className="font-medium text-brand-700 underline-offset-4 hover:underline"
            >
              une transaction
            </Link>
          </span>
          <button
            type="button"
            onClick={() => {
              const next = new URLSearchParams(searchParams);
              next.delete('transactionId');
              setSearchParams(next);
            }}
            className="inline-flex items-center rounded-full text-muted-foreground hover:text-foreground"
            aria-label="Retirer le filtre transaction"
          >
            <X aria-hidden="true" className="size-3.5" />
          </button>
        </div>
      ) : null}

      <RefundsFilters
        filters={filters}
        onApply={applyFilters}
        onReset={resetFilters}
        disabled={refundsQuery.isFetching && !refundsQuery.isFetchingNextPage}
      />

      <Card>
        {refundsQuery.isPending ? (
          <div className="p-5">
            <PanelSkeleton label="Chargement des remboursements" />
          </div>
        ) : refundsQuery.isError ? (
          <div className="p-5">
            <ErrorState
              title="Remboursements indisponibles"
              message={getApiErrorMessage(
                refundsQuery.error,
                'Les remboursements n’ont pas pu être chargés.',
              )}
              onRetry={() => {
                void refundsQuery.refetch();
              }}
              retrying={refundsQuery.isFetching}
            />
          </div>
        ) : refunds.length === 0 ? (
          <div className="p-5">
            <EmptyState
              title={hasFilters ? 'Aucun remboursement pour ces filtres' : 'Aucun remboursement'}
              description={
                hasFilters
                  ? 'Modifiez ou réinitialisez les filtres pour élargir la recherche.'
                  : 'Les remboursements sont créés depuis le détail d’une transaction payée.'
              }
              icon={<Banknote aria-hidden="true" className="size-5" strokeWidth={1.5} />}
              action={
                hasFilters ? (
                  <button
                    type="button"
                    className="text-sm font-medium text-brand-700 underline-offset-4 hover:underline"
                    onClick={resetFilters}
                  >
                    Réinitialiser les filtres
                  </button>
                ) : undefined
              }
            />
          </div>
        ) : (
          <>
            <RefundListTable refunds={refunds} />
            <div className="px-5 pb-5">
              <LoadMoreFooter
                hasNextPage={refundsQuery.hasNextPage}
                isFetchingNextPage={refundsQuery.isFetchingNextPage}
                onLoadMore={() => {
                  void refundsQuery.fetchNextPage();
                }}
                loadedCount={refunds.length}
                itemLabel="remboursement"
              />
            </div>
          </>
        )}
      </Card>

      <p className="text-xs leading-5 text-muted-foreground">
        Un remboursement est définitif et journalisé. Le montant cumulé ne peut pas dépasser le
        montant payé de la transaction ; ce contrôle est réalisé par le backend.
      </p>
    </div>
  );
}
