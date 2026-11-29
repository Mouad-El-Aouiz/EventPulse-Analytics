import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CreditCard } from 'lucide-react';
import { EmptyState, ErrorState, PanelSkeleton } from '@/components/feedback/states';
import { Card } from '@/components/ui/card';
import { LoadMoreFooter } from '@/components/ui/load-more';
import { getApiErrorMessage } from '@/lib/api/messages';
import { useTransactionsQuery } from '../hooks/use-payments';
import { TransactionsFilters } from './transactions-filters';
import { TransactionListTable } from './transaction-list-table';
import {
  readTransactionListFilters,
  toTransactionQuery,
  writeTransactionListFilters,
  type TransactionListFilters,
} from '../utils/payments-filters';

const EMPTY_FILTERS: TransactionListFilters = {
  type: '',
  status: '',
  from: '',
  to: '',
  sort: '-createdAt',
};

export function TransactionsPanel({
  organizationId,
  eventId,
}: {
  organizationId: string;
  eventId: string;
}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = useMemo(() => readTransactionListFilters(searchParams), [searchParams]);
  const query = useMemo(() => toTransactionQuery(filters, eventId), [filters, eventId]);
  const transactionsQuery = useTransactionsQuery(organizationId, query, true);

  const transactions = useMemo(
    () => transactionsQuery.data?.pages.flatMap((page) => page.data) ?? [],
    [transactionsQuery.data],
  );
  const hasFilters =
    filters.type.length > 0 ||
    filters.status.length > 0 ||
    filters.from.length > 0 ||
    filters.to.length > 0;

  function applyFilters(next: TransactionListFilters): void {
    setSearchParams(writeTransactionListFilters(next, searchParams));
  }

  function resetFilters(): void {
    setSearchParams(writeTransactionListFilters(EMPTY_FILTERS, searchParams));
  }

  return (
    <div className="space-y-4">
      <TransactionsFilters
        filters={filters}
        onApply={applyFilters}
        onReset={resetFilters}
        disabled={transactionsQuery.isFetching && !transactionsQuery.isFetchingNextPage}
      />

      <Card>
        {transactionsQuery.isPending ? (
          <div className="p-5">
            <PanelSkeleton label="Chargement des transactions" />
          </div>
        ) : transactionsQuery.isError ? (
          <div className="p-5">
            <ErrorState
              title="Transactions indisponibles"
              message={getApiErrorMessage(
                transactionsQuery.error,
                'Les transactions n’ont pas pu être chargées.',
              )}
              onRetry={() => {
                void transactionsQuery.refetch();
              }}
              retrying={transactionsQuery.isFetching}
            />
          </div>
        ) : transactions.length === 0 ? (
          <div className="p-5">
            <EmptyState
              title={hasFilters ? 'Aucune transaction pour ces filtres' : 'Aucune transaction'}
              description={
                hasFilters
                  ? 'Modifiez ou réinitialisez les filtres pour élargir la recherche.'
                  : 'Les transactions sont créées par les flux d’inscription, d’ingestion ou de réservation de stand disponibles côté backend.'
              }
              icon={<CreditCard aria-hidden="true" className="size-5" strokeWidth={1.5} />}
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
            <TransactionListTable transactions={transactions} />
            <div className="px-5 pb-5">
              <LoadMoreFooter
                hasNextPage={transactionsQuery.hasNextPage}
                isFetchingNextPage={transactionsQuery.isFetchingNextPage}
                onLoadMore={() => {
                  void transactionsQuery.fetchNextPage();
                }}
                loadedCount={transactions.length}
                itemLabel="transaction"
              />
            </div>
          </>
        )}
      </Card>

      <p className="text-xs leading-5 text-muted-foreground">
        La création manuelle de transactions n’est pas exposée : elle exige une référence
        d’inscription ou de réservation de stand. Les statuts manuels sont réservés aux transactions
        en attente ; les remboursements s’effectuent depuis le détail d’une transaction payée.
      </p>
    </div>
  );
}
