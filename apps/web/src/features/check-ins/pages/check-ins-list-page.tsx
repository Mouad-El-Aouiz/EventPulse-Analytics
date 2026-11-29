import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ClipboardCheck, Plus, X } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { EmptyState, ErrorState, PanelSkeleton } from '@/components/feedback/states';
import { EventScopeRequired } from '@/components/domain/event-scope-required';
import { EventSelect } from '@/components/domain/event-select';
import { Card } from '@/components/ui/card';
import { LinkButton } from '@/components/ui/link-button';
import { LoadMoreFooter } from '@/components/ui/load-more';
import { getApiErrorMessage } from '@/lib/api/messages';
import { useEventScope } from '@/hooks/use-event-scope';
import { usePermissions } from '@/hooks/use-permissions';
import { useSessionStore } from '@/stores/session.store';
import { CheckInsFilters } from '../components/check-ins-filters';
import { CheckInListTable } from '../components/check-in-list-table';
import { useCheckInsQuery } from '../hooks/use-check-ins';
import {
  isValidCheckInUuid,
  readCheckInListFilters,
  toCheckInQuery,
  writeCheckInListFilters,
  type CheckInListFilters,
} from '../utils/check-ins-filters';

const EMPTY_FILTERS: CheckInListFilters = {
  status: '',
  reason: '',
  source: '',
  from: '',
  to: '',
  sort: '-checkedInAt',
};

export function CheckInsListPage() {
  const organizationId = useSessionStore((state) => state.activeOrganization?.id ?? '');
  const role = useSessionStore((state) => state.activeOrganization?.role ?? null);
  const { can } = usePermissions();
  const [searchParams, setSearchParams] = useSearchParams();
  const { eventId, requiresEventSelection, setEventId } = useEventScope();
  const isEventManager = role === 'EVENT_MANAGER';

  const rawParticipantId = searchParams.get('participantId') ?? '';
  const participantId = isValidCheckInUuid(rawParticipantId) ? rawParticipantId : '';

  const filters = useMemo(() => readCheckInListFilters(searchParams), [searchParams]);
  const query = useMemo(
    () => toCheckInQuery(filters, eventId, participantId),
    [filters, eventId, participantId],
  );
  const checkInsQuery = useCheckInsQuery(organizationId, query, !requiresEventSelection);

  const checkIns = useMemo(
    () => checkInsQuery.data?.pages.flatMap((page) => page.data) ?? [],
    [checkInsQuery.data],
  );
  const hasFilters =
    filters.status.length > 0 ||
    filters.reason.length > 0 ||
    filters.source.length > 0 ||
    filters.from.length > 0 ||
    filters.to.length > 0 ||
    participantId.length > 0;

  function applyFilters(next: CheckInListFilters): void {
    setSearchParams(writeCheckInListFilters(next, searchParams));
  }

  function resetFilters(): void {
    const next = writeCheckInListFilters(EMPTY_FILTERS, searchParams);
    next.delete('participantId');
    setSearchParams(next);
  }

  function clearParticipantFilter(): void {
    const next = new URLSearchParams(searchParams);
    next.delete('participantId');
    setSearchParams(next);
  }

  const createTarget =
    eventId.length > 0 ? `/check-ins/new?eventId=${encodeURIComponent(eventId)}` : '/check-ins/new';

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Organisation / Opérations"
        title="Check-ins"
        description="Contrôlez l’accès des participants aux événements. Chaque tentative est enregistrée avec son statut, son motif et sa source ; les règles d’éligibilité sont appliquées par le backend."
        actions={
          can('checkins.write') ? (
            <LinkButton to={createTarget} icon={<Plus aria-hidden="true" className="size-4" />}>
              Nouveau check-in
            </LinkButton>
          ) : null
        }
      />

      {requiresEventSelection ? (
        <EventScopeRequired
          description="Votre rôle de responsable événement impose de sélectionner un événement pour consulter les check-ins."
          onSelect={setEventId}
        />
      ) : (
        <>
          <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <EventSelect
                id="check-ins-event"
                label="Événement"
                value={eventId}
                allowAll={!isEventManager}
                allLabel="Tous les événements"
                onChange={setEventId}
                className="w-full sm:max-w-sm"
              />
              {participantId.length > 0 ? (
                <div className="flex flex-wrap items-center gap-2 rounded-full border border-border bg-muted px-3 py-1.5 text-xs text-foreground">
                  <span>
                    Filtré sur{' '}
                    <Link
                      to={`/participants/${participantId}`}
                      className="font-medium text-brand-700 underline-offset-4 hover:underline"
                    >
                      un participant
                    </Link>
                  </span>
                  <button
                    type="button"
                    onClick={clearParticipantFilter}
                    className="inline-flex items-center gap-1 rounded-full px-1 text-muted-foreground hover:text-foreground"
                    aria-label="Retirer le filtre participant"
                  >
                    <X aria-hidden="true" className="size-3.5" />
                  </button>
                </div>
              ) : null}
            </div>
          </div>

          <CheckInsFilters
            filters={filters}
            onApply={applyFilters}
            onReset={resetFilters}
            disabled={checkInsQuery.isFetching && !checkInsQuery.isFetchingNextPage}
          />

          <Card>
            {checkInsQuery.isPending ? (
              <div className="p-5">
                <PanelSkeleton label="Chargement des check-ins" />
              </div>
            ) : checkInsQuery.isError ? (
              <div className="p-5">
                <ErrorState
                  title="Check-ins indisponibles"
                  message={getApiErrorMessage(
                    checkInsQuery.error,
                    'Les check-ins n’ont pas pu être chargés.',
                  )}
                  onRetry={() => {
                    void checkInsQuery.refetch();
                  }}
                  retrying={checkInsQuery.isFetching}
                />
              </div>
            ) : checkIns.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  title={hasFilters ? 'Aucun check-in pour ces filtres' : 'Aucun check-in'}
                  description={
                    hasFilters
                      ? 'Modifiez ou réinitialisez les filtres pour élargir la recherche.'
                      : 'Enregistrez un check-in manuel pour une inscription confirmée dans la fenêtre autorisée.'
                  }
                  icon={<ClipboardCheck aria-hidden="true" className="size-5" strokeWidth={1.5} />}
                  action={
                    hasFilters ? (
                      <button
                        type="button"
                        className="text-sm font-medium text-brand-700 underline-offset-4 hover:underline"
                        onClick={resetFilters}
                      >
                        Réinitialiser les filtres
                      </button>
                    ) : can('checkins.write') ? (
                      <LinkButton to={createTarget}>Enregistrer un check-in</LinkButton>
                    ) : undefined
                  }
                />
              </div>
            ) : (
              <>
                <CheckInListTable checkIns={checkIns} />
                <div className="px-5 pb-5">
                  <LoadMoreFooter
                    hasNextPage={checkInsQuery.hasNextPage}
                    isFetchingNextPage={checkInsQuery.isFetchingNextPage}
                    onLoadMore={() => {
                      void checkInsQuery.fetchNextPage();
                    }}
                    loadedCount={checkIns.length}
                    itemLabel="check-in"
                  />
                </div>
              </>
            )}
          </Card>

          <p className="text-xs leading-5 text-muted-foreground">
            Les check-ins sont immuables : aucun endpoint de modification ou de suppression n’est
            exposé. Une tentative refusée reste enregistrée comme invalide avec son motif.
          </p>
        </>
      )}
    </div>
  );
}
