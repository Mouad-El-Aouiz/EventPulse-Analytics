import { useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { FileBarChart, RefreshCw } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { EmptyState, ErrorState, PanelSkeleton } from '@/components/feedback/states';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { LoadMoreFooter } from '@/components/ui/load-more';
import { useEventOptionsQuery } from '@/features/events/hooks/use-events';
import { getApiErrorMessage } from '@/lib/api/messages';
import { notifySuccess } from '@/stores/notification.store';
import { useSessionStore } from '@/stores/session.store';
import { ExportHistoryTable } from '../components/export-history-table';
import { ExportListFiltersForm } from '../components/export-list-filters';
import { ReportCatalog } from '../components/report-catalog';
import { ReportGenerationForm } from '../components/report-generation-form';
import {
  useCreateExportMutation,
  useExportsQuery,
  useReportCatalogQuery,
} from '../hooks/use-reports';
import type { CreateExportPayload } from '../reports.types';
import {
  EMPTY_EXPORT_FILTERS,
  readExportListFilters,
  toExportListQuery,
  writeExportListFilters,
} from '../utils/reports-filters';
import { getReportsErrorMessage } from '../utils/reports-errors';
import { createExportIdempotencyKey } from '../utils/reports-validation';

export function ReportsPage() {
  const organizationId = useSessionStore((state) => state.activeOrganization?.id ?? '');
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const filters = useMemo(() => readExportListFilters(searchParams), [searchParams]);
  const historyQuery = useExportsQuery(organizationId, toExportListQuery(filters), true);
  const catalogQuery = useReportCatalogQuery(organizationId, true);
  const eventsQuery = useEventOptionsQuery(organizationId, true);
  const createMutation = useCreateExportMutation(organizationId);

  const exports = useMemo(
    () => historyQuery.data?.pages.flatMap((page) => page.data) ?? [],
    [historyQuery.data],
  );
  const hasHistoryFilters = filters.reportType !== '' || filters.status !== '';

  function applyFilters(next: typeof filters): void {
    setSearchParams(writeExportListFilters(next, searchParams));
  }

  function resetHistoryFilters(): void {
    setSearchParams(writeExportListFilters(EMPTY_EXPORT_FILTERS, searchParams));
  }

  function handleCreate(payload: CreateExportPayload): void {
    createMutation.mutate(
      { payload, idempotencyKey: createExportIdempotencyKey() },
      {
        onSuccess: (record) => {
          notifySuccess('L’export a été demandé et sera généré en arrière-plan.');
          navigate(`/reports/${record.id}`);
        },
      },
    );
  }

  if (organizationId.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Organisation / Données"
          title="Rapports & exports"
          description="Générez des exports asynchrones à partir des données agrégées de votre organisation."
        />
        <EmptyState
          title="Aucune organisation active"
          description="Sélectionnez ou rejoignez une organisation pour consulter et générer des rapports."
          icon={<FileBarChart aria-hidden="true" className="size-5" strokeWidth={1.5} />}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Organisation / Données"
        title="Rapports & exports"
        description="Demandez des exports CSV, Excel ou PDF, suivez leur génération asynchrone et téléchargez-les via des liens signés temporaires. Le backend applique votre périmètre et pseudonymise les données selon votre rôle."
      />

      {catalogQuery.isPending ? (
        <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
          <PanelSkeleton rows={3} label="Chargement du catalogue de rapports" />
        </div>
      ) : catalogQuery.isError ? (
        <ErrorState
          title="Catalogue indisponible"
          message={getReportsErrorMessage(
            catalogQuery.error,
            'Le catalogue des rapports n’a pas pu être chargé.',
          )}
          onRetry={() => {
            void catalogQuery.refetch();
          }}
          retrying={catalogQuery.isFetching}
        />
      ) : catalogQuery.data.length === 0 ? (
        <EmptyState
          title="Catalogue vide"
          description="L’API n’a retourné aucun rapport disponible pour votre organisation."
          icon={<FileBarChart aria-hidden="true" className="size-5" strokeWidth={1.5} />}
        />
      ) : (
        <>
          <ReportCatalog entries={catalogQuery.data} />

          <ReportGenerationForm
            catalog={catalogQuery.data}
            events={eventsQuery.data ?? []}
            eventsLoading={eventsQuery.isPending}
            eventsError={
              eventsQuery.isError
                ? getApiErrorMessage(
                    eventsQuery.error,
                    'Les événements n’ont pas pu être chargés pour le périmètre.',
                  )
                : null
            }
            isSubmitting={createMutation.isPending}
            submitError={
              createMutation.isError
                ? getReportsErrorMessage(createMutation.error, 'L’export n’a pas pu être demandé.')
                : null
            }
            onSubmit={handleCreate}
          />
        </>
      )}

      <ExportListFiltersForm
        filters={filters}
        onChange={applyFilters}
        onReset={resetHistoryFilters}
      />

      <Card>
        <CardHeader
          title="Historique des exports"
          description="Les exports en attente ou en cours sont actualisés automatiquement. Les responsables événement et analystes ne voient que leurs propres demandes."
          action={
            <Button
              type="button"
              variant="secondary"
              size="sm"
              loading={historyQuery.isFetching && !historyQuery.isFetchingNextPage}
              icon={<RefreshCw className="size-3.5" />}
              onClick={() => {
                void historyQuery.refetch();
              }}
            >
              Actualiser
            </Button>
          }
        />

        {historyQuery.isPending ? (
          <div className="p-5">
            <PanelSkeleton label="Chargement de l’historique des exports" />
          </div>
        ) : historyQuery.isError ? (
          <div className="p-5">
            <ErrorState
              title="Historique indisponible"
              message={getReportsErrorMessage(
                historyQuery.error,
                'L’historique des exports n’a pas pu être chargé.',
              )}
              onRetry={() => {
                void historyQuery.refetch();
              }}
              retrying={historyQuery.isFetching}
            />
          </div>
        ) : exports.length === 0 ? (
          <div className="p-5">
            <EmptyState
              title={hasHistoryFilters ? 'Aucun export pour ces filtres' : 'Aucun export demandé'}
              description={
                hasHistoryFilters
                  ? 'Modifiez ou réinitialisez les filtres pour élargir la recherche.'
                  : 'Configurez un rapport ci-dessus pour lancer votre premier export.'
              }
              icon={<FileBarChart aria-hidden="true" className="size-5" strokeWidth={1.5} />}
              action={
                hasHistoryFilters ? (
                  <button
                    type="button"
                    className="text-sm font-medium text-brand-700 underline-offset-4 hover:underline"
                    onClick={resetHistoryFilters}
                  >
                    Réinitialiser les filtres
                  </button>
                ) : undefined
              }
            />
          </div>
        ) : (
          <>
            <ExportHistoryTable exports={exports} />
            <div className="px-5 pb-5">
              <LoadMoreFooter
                hasNextPage={historyQuery.hasNextPage}
                isFetchingNextPage={historyQuery.isFetchingNextPage}
                onLoadMore={() => {
                  void historyQuery.fetchNextPage();
                }}
                loadedCount={exports.length}
                itemLabel="export"
              />
            </div>
          </>
        )}
      </Card>

      <p className="text-xs leading-5 text-muted-foreground">
        Les fichiers sont générés côté serveur à partir des agrégations et données autorisées. Aucun
        contenu d’export n’est simulé ou reconstruit dans le navigateur.
      </p>
    </div>
  );
}
