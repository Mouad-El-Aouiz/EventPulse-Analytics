import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { UserPlus, Users } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { EmptyState, ErrorState, PanelSkeleton } from '@/components/feedback/states';
import { EventScopeRequired } from '@/components/domain/event-scope-required';
import { LinkButton } from '@/components/ui/link-button';
import { Card } from '@/components/ui/card';
import { LoadMoreFooter } from '@/components/ui/load-more';
import { getApiErrorMessage } from '@/lib/api/messages';
import { useEventScope } from '@/hooks/use-event-scope';
import { usePermissions } from '@/hooks/use-permissions';
import { useSessionStore } from '@/stores/session.store';
import { ParticipantsFilters } from '../components/participants-filters';
import { ParticipantListTable } from '../components/participant-list-table';
import { useParticipantsQuery } from '../hooks/use-participants';
import {
  readParticipantListFilters,
  toParticipantQuery,
  writeParticipantListFilters,
  type ParticipantListFilters,
} from '../utils/participants-filters';

const EMPTY_FILTERS: ParticipantListFilters = {
  q: '',
  country: '',
  region: '',
  city: '',
  from: '',
  to: '',
  sort: '-createdAt',
};

export function ParticipantsListPage() {
  const organizationId = useSessionStore((state) => state.activeOrganization?.id ?? '');
  const { can } = usePermissions();
  const [searchParams, setSearchParams] = useSearchParams();
  const { eventId, requiresEventSelection, setEventId } = useEventScope();

  const filters = useMemo(() => readParticipantListFilters(searchParams), [searchParams]);
  const query = useMemo(() => toParticipantQuery(filters, eventId), [filters, eventId]);
  const participantsQuery = useParticipantsQuery(organizationId, query, !requiresEventSelection);

  const participants = useMemo(
    () => participantsQuery.data?.pages.flatMap((page) => page.data) ?? [],
    [participantsQuery.data],
  );
  const hasFilters =
    filters.q.length > 0 ||
    filters.country.length > 0 ||
    filters.region.length > 0 ||
    filters.city.length > 0 ||
    filters.from.length > 0 ||
    filters.to.length > 0;

  function applyFilters(next: ParticipantListFilters): void {
    setSearchParams(writeParticipantListFilters(next, searchParams));
  }

  function resetFilters(): void {
    setSearchParams(writeParticipantListFilters(EMPTY_FILTERS, searchParams));
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Organisation / Participants"
        title="Participants"
        description="Consultez et gérez les participants de l’organisation. Les données affichées sont limitées par votre rôle et, le cas échéant, à l’événement sélectionné."
        actions={
          can('participants.write') ? (
            <LinkButton
              to="/participants/new"
              icon={<UserPlus aria-hidden="true" className="size-4" />}
            >
              Nouveau participant
            </LinkButton>
          ) : null
        }
      />

      {requiresEventSelection ? (
        <EventScopeRequired
          description="Votre rôle de responsable événement impose de sélectionner un événement pour consulter les participants."
          onSelect={setEventId}
        />
      ) : (
        <>
          <ParticipantsFilters
            filters={filters}
            onApply={applyFilters}
            onReset={resetFilters}
            disabled={participantsQuery.isFetching && !participantsQuery.isFetchingNextPage}
          />

          <Card>
            {participantsQuery.isPending ? (
              <div className="p-5">
                <PanelSkeleton label="Chargement des participants" />
              </div>
            ) : participantsQuery.isError ? (
              <div className="p-5">
                <ErrorState
                  title="Participants indisponibles"
                  message={getApiErrorMessage(
                    participantsQuery.error,
                    'Les participants n’ont pas pu être chargés.',
                  )}
                  onRetry={() => {
                    void participantsQuery.refetch();
                  }}
                  retrying={participantsQuery.isFetching}
                />
              </div>
            ) : participants.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  title={hasFilters ? 'Aucun participant pour ces filtres' : 'Aucun participant'}
                  description={
                    hasFilters
                      ? 'Modifiez ou réinitialisez les filtres pour élargir la recherche.'
                      : 'Créez un participant ou importez un fichier pour commencer.'
                  }
                  icon={<Users aria-hidden="true" className="size-5" strokeWidth={1.5} />}
                  action={
                    hasFilters ? (
                      <button
                        type="button"
                        className="text-sm font-medium text-brand-700 underline-offset-4 hover:underline"
                        onClick={resetFilters}
                      >
                        Réinitialiser les filtres
                      </button>
                    ) : can('participants.write') ? (
                      <LinkButton to="/participants/new">Créer un participant</LinkButton>
                    ) : undefined
                  }
                />
              </div>
            ) : (
              <>
                <ParticipantListTable participants={participants} />
                <div className="px-5 pb-5">
                  <LoadMoreFooter
                    hasNextPage={participantsQuery.hasNextPage}
                    isFetchingNextPage={participantsQuery.isFetchingNextPage}
                    onLoadMore={() => {
                      void participantsQuery.fetchNextPage();
                    }}
                    loadedCount={participants.length}
                    itemLabel="participant"
                  />
                </div>
              </>
            )}
          </Card>

          <p className="text-xs leading-5 text-muted-foreground">
            Les participants fusionnés, anonymisés ou effacés restent soumis aux règles du backend.
            Les opérations sensibles sont réservées aux administrateurs.
          </p>
        </>
      )}
    </div>
  );
}
