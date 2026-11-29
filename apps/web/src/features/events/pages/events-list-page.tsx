import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CalendarPlus, CalendarX2 } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { EmptyState, ErrorState, PanelSkeleton } from '@/components/feedback/states';
import { Button } from '@/components/ui/button';
import { LinkButton } from '@/components/ui/link-button';
import { Card } from '@/components/ui/card';
import { LoadMoreFooter } from '@/components/ui/load-more';
import { getApiErrorMessage } from '@/lib/api/messages';
import { usePermissions } from '@/hooks/use-permissions';
import { useSessionStore } from '@/stores/session.store';
import { EventsFilters } from '../components/events-filters';
import { EventListTable } from '../components/event-list-table';
import { useEventsQuery } from '../hooks/use-events';
import {
  readEventListFilters,
  toEventQuery,
  writeEventListFilters,
  type EventListFilters,
} from '../utils/events-filters';

export function EventsListPage() {
  const organizationId = useSessionStore((state) => state.activeOrganization?.id ?? '');
  const { can } = usePermissions();
  const [searchParams, setSearchParams] = useSearchParams();

  const filters = useMemo(() => readEventListFilters(searchParams), [searchParams]);
  const queryParams = useMemo(() => toEventQuery(filters), [filters]);
  const eventsQuery = useEventsQuery(organizationId, queryParams);

  const events = useMemo(
    () => eventsQuery.data?.pages.flatMap((page) => page.data) ?? [],
    [eventsQuery.data],
  );
  const hasFilters =
    filters.q.length > 0 ||
    filters.status.length > 0 ||
    filters.eventType.length > 0 ||
    filters.from.length > 0 ||
    filters.to.length > 0;

  function applyFilters(next: EventListFilters): void {
    setSearchParams(writeEventListFilters(next));
  }

  function resetFilters(): void {
    setSearchParams(new URLSearchParams());
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Organisation / Gestion"
        title="Événements"
        description="Recherchez, filtrez et pilotez le cycle de vie des événements de l’organisation active."
        actions={
          can('events.manage') ? (
            <LinkButton to="/events/new" icon={<CalendarPlus className="size-4" />}>
              Créer un événement
            </LinkButton>
          ) : undefined
        }
      />

      <EventsFilters
        filters={filters}
        onApply={applyFilters}
        onReset={resetFilters}
        disabled={eventsQuery.isFetching && !eventsQuery.isFetchingNextPage}
      />

      <Card>
        {eventsQuery.isError ? (
          <div className="p-5">
            <ErrorState
              message={getApiErrorMessage(
                eventsQuery.error,
                'Les événements n’ont pas pu être chargés.',
              )}
              onRetry={() => {
                void eventsQuery.refetch();
              }}
              retrying={eventsQuery.isFetching}
            />
          </div>
        ) : eventsQuery.isPending ? (
          <div className="p-5">
            <PanelSkeleton label="Chargement des événements" />
          </div>
        ) : events.length === 0 ? (
          <div className="p-5">
            <EmptyState
              icon={<CalendarX2 aria-hidden="true" className="size-5" />}
              title={hasFilters ? 'Aucun événement ne correspond aux filtres' : 'Aucun événement'}
              description={
                hasFilters
                  ? 'Modifiez ou réinitialisez les filtres pour élargir la recherche.'
                  : 'Créez un premier événement pour commencer à gérer les inscriptions et les indicateurs.'
              }
              action={
                hasFilters ? (
                  <Button variant="secondary" onClick={resetFilters}>
                    Réinitialiser les filtres
                  </Button>
                ) : can('events.manage') ? (
                  <LinkButton to="/events/new">Créer un événement</LinkButton>
                ) : undefined
              }
            />
          </div>
        ) : (
          <>
            <EventListTable events={events} />
            <div className="px-5 pb-5">
              <LoadMoreFooter
                hasNextPage={eventsQuery.hasNextPage}
                isFetchingNextPage={eventsQuery.isFetchingNextPage}
                onLoadMore={() => {
                  void eventsQuery.fetchNextPage();
                }}
                loadedCount={events.length}
                itemLabel="événement"
              />
              {eventsQuery.isFetchNextPageError ? (
                <p className="mt-2 text-center text-xs text-danger" role="alert">
                  La suite de la liste n’a pas pu être chargée.{' '}
                  <Link className="underline" to="/events">
                    Revenir à la liste
                  </Link>
                </p>
              ) : null}
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
