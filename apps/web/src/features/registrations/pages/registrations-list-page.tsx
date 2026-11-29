import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus, Ticket, X } from 'lucide-react';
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
import { RegistrationsFilters } from '../components/registrations-filters';
import { RegistrationListTable } from '../components/registration-list-table';
import { useRegistrationsQuery } from '../hooks/use-registrations';
import {
  isValidUuid,
  readRegistrationListFilters,
  toRegistrationQuery,
  writeRegistrationListFilters,
  type RegistrationListFilters,
} from '../utils/registrations-filters';

const EMPTY_FILTERS: RegistrationListFilters = {
  status: '',
  source: '',
  from: '',
  to: '',
  sort: '-registeredAt',
};

export function RegistrationsListPage() {
  const organizationId = useSessionStore((state) => state.activeOrganization?.id ?? '');
  const role = useSessionStore((state) => state.activeOrganization?.role ?? null);
  const { can } = usePermissions();
  const [searchParams, setSearchParams] = useSearchParams();
  const { eventId, requiresEventSelection, setEventId } = useEventScope();
  const isEventManager = role === 'EVENT_MANAGER';

  const rawParticipantId = searchParams.get('participantId') ?? '';
  const participantId = isValidUuid(rawParticipantId) ? rawParticipantId : '';

  const filters = useMemo(() => readRegistrationListFilters(searchParams), [searchParams]);
  const query = useMemo(
    () => toRegistrationQuery(filters, eventId, participantId),
    [filters, eventId, participantId],
  );
  const registrationsQuery = useRegistrationsQuery(organizationId, query, !requiresEventSelection);

  const registrations = useMemo(
    () => registrationsQuery.data?.pages.flatMap((page) => page.data) ?? [],
    [registrationsQuery.data],
  );
  const hasFilters =
    filters.status.length > 0 ||
    filters.source.length > 0 ||
    filters.from.length > 0 ||
    filters.to.length > 0 ||
    participantId.length > 0;

  function applyFilters(next: RegistrationListFilters): void {
    setSearchParams(writeRegistrationListFilters(next, searchParams));
  }

  function resetFilters(): void {
    const next = writeRegistrationListFilters(EMPTY_FILTERS, searchParams);
    next.delete('participantId');
    setSearchParams(next);
  }

  function clearParticipantFilter(): void {
    const next = new URLSearchParams(searchParams);
    next.delete('participantId');
    setSearchParams(next);
  }

  const createTarget =
    eventId.length > 0
      ? `/registrations/new?eventId=${encodeURIComponent(eventId)}`
      : '/registrations/new';

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Organisation / Inscriptions"
        title="Inscriptions"
        description="Gérez les inscriptions des participants aux événements. Les actions disponibles dépendent de votre rôle et les opérations sensibles sont confirmées par le backend."
        actions={
          can('registrations.write') ? (
            <LinkButton to={createTarget} icon={<Plus aria-hidden="true" className="size-4" />}>
              Nouvelle inscription
            </LinkButton>
          ) : null
        }
      />

      {requiresEventSelection ? (
        <EventScopeRequired
          description="Votre rôle de responsable événement impose de sélectionner un événement pour consulter les inscriptions."
          onSelect={setEventId}
        />
      ) : (
        <>
          <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <EventSelect
                id="registrations-event"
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

          <RegistrationsFilters
            filters={filters}
            onApply={applyFilters}
            onReset={resetFilters}
            disabled={registrationsQuery.isFetching && !registrationsQuery.isFetchingNextPage}
          />

          <Card>
            {registrationsQuery.isPending ? (
              <div className="p-5">
                <PanelSkeleton label="Chargement des inscriptions" />
              </div>
            ) : registrationsQuery.isError ? (
              <div className="p-5">
                <ErrorState
                  title="Inscriptions indisponibles"
                  message={getApiErrorMessage(
                    registrationsQuery.error,
                    'Les inscriptions n’ont pas pu être chargées.',
                  )}
                  onRetry={() => {
                    void registrationsQuery.refetch();
                  }}
                  retrying={registrationsQuery.isFetching}
                />
              </div>
            ) : registrations.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  title={hasFilters ? 'Aucune inscription pour ces filtres' : 'Aucune inscription'}
                  description={
                    hasFilters
                      ? 'Modifiez ou réinitialisez les filtres pour élargir la recherche.'
                      : 'Créez une inscription manuelle pour un participant et un tarif existants.'
                  }
                  icon={<Ticket aria-hidden="true" className="size-5" strokeWidth={1.5} />}
                  action={
                    hasFilters ? (
                      <button
                        type="button"
                        className="text-sm font-medium text-brand-700 underline-offset-4 hover:underline"
                        onClick={resetFilters}
                      >
                        Réinitialiser les filtres
                      </button>
                    ) : can('registrations.write') ? (
                      <LinkButton to={createTarget}>Créer une inscription</LinkButton>
                    ) : undefined
                  }
                />
              </div>
            ) : (
              <>
                <RegistrationListTable registrations={registrations} />
                <div className="px-5 pb-5">
                  <LoadMoreFooter
                    hasNextPage={registrationsQuery.hasNextPage}
                    isFetchingNextPage={registrationsQuery.isFetchingNextPage}
                    onLoadMore={() => {
                      void registrationsQuery.fetchNextPage();
                    }}
                    loadedCount={registrations.length}
                    itemLabel="inscription"
                  />
                </div>
              </>
            )}
          </Card>

          <p className="text-xs leading-5 text-muted-foreground">
            La création manuelle utilise la source « Manuelle ». La suppression définitive est
            réservée aux administrateurs et refusée par le backend si des transactions ou des
            check-ins sont rattachés à l’inscription.
          </p>
        </>
      )}
    </div>
  );
}
