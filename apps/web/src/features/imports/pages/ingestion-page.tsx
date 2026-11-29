import { useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { FileUp, RefreshCw } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { EmptyState, ErrorState, PanelSkeleton } from '@/components/feedback/states';
import { Button } from '@/components/ui/button';
import { Card, CardHeader } from '@/components/ui/card';
import { LoadMoreFooter } from '@/components/ui/load-more';
import { useEventOptionsQuery } from '@/features/events/hooks/use-events';
import { can } from '@/config/permissions';
import { getApiErrorMessage } from '@/lib/api/messages';
import { notifyError, notifySuccess } from '@/stores/notification.store';
import { useSessionStore } from '@/stores/session.store';
import { ImportHistoryTable } from '../components/import-history-table';
import { ImportListFiltersForm } from '../components/import-list-filters';
import { ImportUploadForm } from '../components/import-upload-form';
import {
  useCreateImportMutation,
  useImportsQuery,
  usePreviewImportMutation,
  type ImportPreviewInput,
} from '../hooks/use-imports';
import { getImportsErrorMessage } from '../utils/imports-errors';
import {
  EMPTY_IMPORT_FILTERS,
  readImportListFilters,
  toImportListQuery,
  writeImportListFilters,
} from '../utils/imports-filters';

export function IngestionPage() {
  const organization = useSessionStore((state) => state.activeOrganization);
  const organizationId = organization?.id ?? '';
  const isEventManager = organization?.role === 'EVENT_MANAGER';
  const canWrite = can(organization?.role, 'imports.write');
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const filters = useMemo(() => readImportListFilters(searchParams), [searchParams]);
  const historyEnabled = !isEventManager || filters.eventId !== '';
  const historyQuery = useImportsQuery(organizationId, toImportListQuery(filters), historyEnabled);
  const eventsQuery = useEventOptionsQuery(organizationId, true);
  const previewMutation = usePreviewImportMutation();
  const createMutation = useCreateImportMutation(organizationId);

  const events = useMemo(() => eventsQuery.data ?? [], [eventsQuery.data]);
  const eventNames = useMemo(
    () => new Map(events.map((event) => [event.id, event.name])),
    [events],
  );
  const imports = useMemo(
    () => historyQuery.data?.pages.flatMap((page) => page.data) ?? [],
    [historyQuery.data],
  );
  const hasHistoryFilters = filters.type !== '' || filters.status !== '' || filters.eventId !== '';

  function applyFilters(next: typeof filters): void {
    setSearchParams(writeImportListFilters(next, searchParams));
  }

  function resetHistoryFilters(): void {
    setSearchParams(writeImportListFilters(EMPTY_IMPORT_FILTERS, searchParams));
  }

  function resetPreview(): void {
    previewMutation.reset();
    createMutation.reset();
  }

  function handlePreview(input: ImportPreviewInput): void {
    previewMutation.mutate(input);
  }

  function handleConfirm(input: ImportPreviewInput): void {
    createMutation.mutate(input, {
      onSuccess: (record) => {
        notifySuccess('L’import a été créé et sera traité en arrière-plan.');
        navigate(`/ingestion/${record.id}`);
      },
      onError: (error) => {
        notifyError(getImportsErrorMessage(error, 'L’import n’a pas pu être créé. Réessayez.'));
      },
    });
  }

  if (organizationId.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Organisation / Données"
          title="Ingestion"
          description="Importez des participants, inscriptions, check-ins ou paiements depuis un fichier CSV."
        />
        <EmptyState
          title="Aucune organisation active"
          description="Sélectionnez une organisation pour consulter et lancer des imports."
          icon={<FileUp aria-hidden="true" className="size-5" strokeWidth={1.5} />}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Organisation / Données"
        title="Ingestion"
        description="Prévisualisez puis importez des fichiers CSV. Le traitement est asynchrone, applique votre périmètre et produit un rapport d’erreurs téléchargeable via un lien signé."
      />

      {canWrite ? (
        <ImportUploadForm
          events={events}
          eventsLoading={eventsQuery.isPending}
          eventsError={
            eventsQuery.isError
              ? getApiErrorMessage(
                  eventsQuery.error,
                  'Les événements n’ont pas pu être chargés pour le périmètre.',
                )
              : null
          }
          isEventManager={isEventManager}
          preview={previewMutation.data ?? null}
          previewError={
            previewMutation.isError
              ? getImportsErrorMessage(
                  previewMutation.error,
                  'L’aperçu de l’import n’a pas pu être généré.',
                )
              : null
          }
          isPreviewing={previewMutation.isPending}
          submitError={
            createMutation.isError
              ? getImportsErrorMessage(createMutation.error, 'L’import n’a pas pu être créé.')
              : null
          }
          isSubmitting={createMutation.isPending}
          onPreview={handlePreview}
          onConfirm={handleConfirm}
          onResetPreview={resetPreview}
        />
      ) : (
        <p className="rounded-md border border-border bg-muted px-3 py-2 text-sm text-muted-foreground">
          Votre rôle permet de consulter les imports, mais pas d’en créer. Les imports sont
          disponibles en lecture seule.
        </p>
      )}

      <ImportListFiltersForm
        filters={filters}
        events={events}
        eventsLoading={eventsQuery.isPending}
        requireEvent={isEventManager}
        onChange={applyFilters}
        onReset={resetHistoryFilters}
      />

      <Card>
        <CardHeader
          title="Historique des imports"
          description={
            isEventManager
              ? 'Les imports en attente ou en cours sont actualisés automatiquement. Votre historique est limité aux événements que vous gérez.'
              : 'Les imports en attente ou en cours sont actualisés automatiquement.'
          }
          action={
            <Button
              type="button"
              variant="secondary"
              size="sm"
              loading={historyQuery.isFetching && !historyQuery.isFetchingNextPage}
              disabled={!historyEnabled}
              icon={<RefreshCw className="size-3.5" />}
              onClick={() => {
                void historyQuery.refetch();
              }}
            >
              Actualiser
            </Button>
          }
        />

        {!historyEnabled ? (
          <div className="p-5">
            <EmptyState
              title="Sélectionnez un événement"
              description="Votre rôle de responsable événement impose de filtrer l’historique sur un événement que vous gérez."
              icon={<FileUp aria-hidden="true" className="size-5" strokeWidth={1.5} />}
            />
          </div>
        ) : historyQuery.isPending ? (
          <div className="p-5">
            <PanelSkeleton label="Chargement de l’historique des imports" />
          </div>
        ) : historyQuery.isError ? (
          <div className="p-5">
            <ErrorState
              title="Historique indisponible"
              message={getImportsErrorMessage(
                historyQuery.error,
                'L’historique des imports n’a pas pu être chargé.',
              )}
              onRetry={() => {
                void historyQuery.refetch();
              }}
              retrying={historyQuery.isFetching}
            />
          </div>
        ) : imports.length === 0 ? (
          <div className="p-5">
            <EmptyState
              title={hasHistoryFilters ? 'Aucun import pour ces filtres' : 'Aucun import'}
              description={
                hasHistoryFilters
                  ? 'Modifiez ou réinitialisez les filtres pour élargir la recherche.'
                  : 'Prévisualisez un fichier CSV ci-dessus pour lancer votre premier import.'
              }
              icon={<FileUp aria-hidden="true" className="size-5" strokeWidth={1.5} />}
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
            <ImportHistoryTable imports={imports} eventNames={eventNames} />
            <div className="px-5 pb-5">
              <LoadMoreFooter
                hasNextPage={historyQuery.hasNextPage}
                isFetchingNextPage={historyQuery.isFetchingNextPage}
                onLoadMore={() => {
                  void historyQuery.fetchNextPage();
                }}
                loadedCount={imports.length}
                itemLabel="import"
              />
            </div>
          </>
        )}
      </Card>

      <p className="text-xs leading-5 text-muted-foreground">
        Les fichiers sont analysés et traités exclusivement côté serveur. Aucun contenu d’import
        n’est simulé ou reconstruit dans le navigateur.
      </p>
    </div>
  );
}
