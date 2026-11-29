import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { EventSummary } from '../overview.types';
import {
  EVENT_STATUS_CLASSES,
  EVENT_STATUS_LABELS,
  EVENT_TYPE_LABELS,
  formatEventDateRange,
} from '../utils/overview-format';
import { EmptySection, EventsTableSkeleton, SectionError } from './overview-states';

interface OverviewEventsTableProps {
  events: EventSummary[];
  isPending: boolean;
  isError: boolean;
  errorMessage: string;
  isRetrying: boolean;
  isFetchingNextPage: boolean;
  isFetchNextPageError: boolean;
  hasNextPage: boolean;
  onRetry: () => void;
  onLoadMore: () => void;
}

export function OverviewEventsTable({
  events,
  isPending,
  isError,
  errorMessage,
  isRetrying,
  isFetchingNextPage,
  isFetchNextPageError,
  hasNextPage,
  onRetry,
  onLoadMore,
}: OverviewEventsTableProps) {
  return (
    <section aria-labelledby="overview-events-title" className="space-y-4">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 id="overview-events-title" className="text-lg font-semibold text-foreground">
            Événements récents
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Événements accessibles à votre rôle, triés par date de début décroissante.
          </p>
        </div>
        {events.length === 0 ? null : (
          <p className="text-xs text-muted-foreground" aria-live="polite">
            {events.length} événement{events.length === 1 ? '' : 's'} affiché
            {events.length === 1 ? '' : 's'}
          </p>
        )}
      </div>

      {isError ? (
        <SectionError
          title="Événements indisponibles"
          message={errorMessage}
          isRetrying={isRetrying}
          onRetry={onRetry}
        />
      ) : isPending ? (
        <div className="rounded-xl border border-border bg-card p-5 shadow-sm">
          <span className="sr-only" role="status">
            Chargement des événements…
          </span>
          <EventsTableSkeleton />
        </div>
      ) : events.length === 0 ? (
        <EmptySection
          title="Aucun événement accessible"
          description="Aucun événement n’est disponible pour l’organisation active et votre rôle."
        />
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-left text-sm">
              <caption className="sr-only">Événements récents de l’organisation active</caption>
              <thead>
                <tr className="border-b border-border bg-background text-caption text-muted-foreground">
                  <th scope="col" className="px-4 py-3 font-medium">
                    Événement
                  </th>
                  <th scope="col" className="hidden px-4 py-3 font-medium md:table-cell">
                    Type
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Statut
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Dates
                  </th>
                </tr>
              </thead>
              <tbody>
                {events.map((event) => (
                  <tr
                    key={event.id}
                    className="border-b border-border last:border-0 hover:bg-background"
                  >
                    <th scope="row" className="px-4 py-3 font-medium text-foreground">
                      <span className="block max-w-80 truncate" title={event.name}>
                        {event.name}
                      </span>
                      <span className="mt-1 block max-w-80 truncate text-xs font-normal text-muted-foreground">
                        {event.location ?? 'Lieu non renseigné'}
                      </span>
                    </th>
                    <td className="hidden px-4 py-3 text-muted-foreground md:table-cell">
                      {EVENT_TYPE_LABELS[event.type]}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={cn(
                          'inline-flex rounded-sm border px-2 py-1 text-caption font-medium',
                          EVENT_STATUS_CLASSES[event.status],
                        )}
                      >
                        {EVENT_STATUS_LABELS[event.status]}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      <span className="block">
                        {formatEventDateRange(event.startAt, event.endAt, event.timezone)}
                      </span>
                      <span className="mt-1 block text-xs">{event.timezone}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col gap-3 border-t border-border px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs leading-5 text-muted-foreground">
              Les inscriptions et participants par événement ne sont pas exposés par la liste des
              événements.
            </p>
            {hasNextPage ? (
              <button
                type="button"
                disabled={isFetchingNextPage}
                className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-md border border-border-strong bg-card px-4 text-sm font-medium text-foreground shadow-sm transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:opacity-60"
                onClick={onLoadMore}
              >
                {isFetchingNextPage ? (
                  <Loader2
                    aria-hidden="true"
                    className="size-4 animate-spin motion-reduce:animate-none"
                  />
                ) : null}
                {isFetchingNextPage ? 'Chargement…' : 'Charger plus'}
              </button>
            ) : (
              <p className="text-xs text-muted-foreground">
                Tous les événements accessibles sont affichés.
              </p>
            )}
          </div>
        </div>
      )}

      {isFetchNextPageError ? (
        <p className="text-sm text-danger" role="alert">
          Les événements suivants n’ont pas pu être chargés. Réessayez avec « Charger plus ».
        </p>
      ) : null}
    </section>
  );
}
