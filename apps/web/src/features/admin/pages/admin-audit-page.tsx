import { useMemo } from 'react';
import { RefreshCw, ScrollText, ShieldCheck } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { PageHeader } from '@/components/layout/page-header';
import { EmptyState, ErrorState, PanelSkeleton } from '@/components/feedback/states';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { LoadMoreFooter } from '@/components/ui/load-more';
import { useSessionStore } from '@/stores/session.store';
import { AuditLogFiltersForm } from '../components/audit-log-filters';
import { AuditLogTable } from '../components/audit-log-table';
import { useAuditLogsQuery } from '../hooks/use-audit-logs';
import {
  auditDateRangeError,
  EMPTY_AUDIT_FILTERS,
  hasAuditFilters,
  readAuditLogFilters,
  toAuditLogQuery,
  writeAuditLogFilters,
} from '../utils/audit-filters';
import { getAdminErrorMessage } from '../utils/admin-errors';

export function AdminAuditPage() {
  const organizationId = useSessionStore((state) => state.activeOrganization?.id ?? '');
  const currentUserId = useSessionStore((state) => state.user?.id ?? '');
  const [searchParams, setSearchParams] = useSearchParams();

  const filters = useMemo(() => readAuditLogFilters(searchParams), [searchParams]);
  const rangeError = auditDateRangeError(filters);
  const logsQuery = useAuditLogsQuery(
    organizationId,
    toAuditLogQuery(filters),
    organizationId.length > 0 && rangeError === null,
  );

  const logs = useMemo(
    () => logsQuery.data?.pages.flatMap((page) => page.data) ?? [],
    [logsQuery.data],
  );
  const hasFilters = hasAuditFilters(filters);

  function handleApply(next: typeof filters): void {
    setSearchParams(writeAuditLogFilters(next, searchParams));
  }

  function handleReset(): void {
    setSearchParams(writeAuditLogFilters(EMPTY_AUDIT_FILTERS, searchParams));
  }

  if (organizationId.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Administration"
          title="Journal d’audit"
          description="Consultez les événements d’audit de l’organisation active."
        />
        <EmptyState
          title="Aucune organisation active"
          description="Sélectionnez une organisation pour consulter son journal d’audit."
          icon={<ScrollText aria-hidden="true" className="size-5" strokeWidth={1.5} />}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Administration"
        title="Journal d’audit"
        description="Journal en lecture seule des actions sensibles de l’organisation. Les métadonnées sont assainies et les valeurs sensibles masquées par le backend avant d’être renvoyées."
      />

      <AuditLogFiltersForm filters={filters} onApply={handleApply} onReset={handleReset} />

      {rangeError === null ? null : (
        <ErrorState
          title="Filtres de date invalides"
          message={`${rangeError} Corrigez les filtres ou réinitialisez-les pour charger le journal.`}
        />
      )}

      <Card>
        <CardHeader
          title="Événements d’audit"
          description="Ordre antéchronologique, pagination par curseur. Aucune modification ni suppression n’est exposée par l’API."
          action={
            <Button
              type="button"
              variant="secondary"
              size="sm"
              loading={logsQuery.isFetching && !logsQuery.isFetchingNextPage}
              disabled={rangeError !== null}
              icon={<RefreshCw className="size-3.5" />}
              onClick={() => {
                void logsQuery.refetch();
              }}
            >
              Actualiser
            </Button>
          }
        />

        {rangeError !== null ? null : logsQuery.isPending ? (
          <div className="p-5">
            <PanelSkeleton label="Chargement du journal d’audit" />
          </div>
        ) : logsQuery.isError ? (
          <div className="p-5">
            <ErrorState
              title="Journal indisponible"
              message={getAdminErrorMessage(
                logsQuery.error,
                'Le journal d’audit n’a pas pu être chargé.',
              )}
              onRetry={() => {
                void logsQuery.refetch();
              }}
              retrying={logsQuery.isFetching}
            />
          </div>
        ) : logs.length === 0 ? (
          <div className="p-5">
            <EmptyState
              title={hasFilters ? 'Aucun événement pour ces filtres' : 'Journal vide'}
              description={
                hasFilters
                  ? 'Modifiez ou réinitialisez les filtres pour élargir la recherche.'
                  : 'Aucun événement d’audit n’est disponible pour cette organisation.'
              }
              icon={<ScrollText aria-hidden="true" className="size-5" strokeWidth={1.5} />}
              action={
                hasFilters ? (
                  <Button variant="secondary" size="sm" onClick={handleReset}>
                    Réinitialiser les filtres
                  </Button>
                ) : undefined
              }
            />
          </div>
        ) : (
          <>
            <AuditLogTable logs={logs} currentUserId={currentUserId} />
            <div className="px-5 pb-5">
              <LoadMoreFooter
                hasNextPage={logsQuery.hasNextPage}
                isFetchingNextPage={logsQuery.isFetchingNextPage}
                onLoadMore={() => {
                  void logsQuery.fetchNextPage();
                }}
                loadedCount={logs.length}
                itemLabel="événement"
              />
            </div>
          </>
        )}
      </Card>

      <p className="flex items-start gap-2 text-xs leading-5 text-muted-foreground">
        <ShieldCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        Les secrets, mots de passe, jetons, cookies et clés d’API sont remplacés par [REDACTED] côté
        serveur. Cette page ne tente jamais de reconstituer les valeurs masquées.
      </p>
    </div>
  );
}
