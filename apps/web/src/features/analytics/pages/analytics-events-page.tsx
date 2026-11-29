import { PageHeader } from '@/components/layout/page-header';
import { EventStatusBadge } from '@/components/domain/status-badges';
import { EventSelect } from '@/components/domain/event-select';
import { EmptySection, SectionError } from '@/features/overview/components/overview-states';
import { OverviewFilters } from '@/features/overview/components/overview-filters';
import { getOverviewErrorMessage } from '@/features/overview/utils/overview-errors';
import { formatDateTime } from '@/lib/format/dates';
import { useSessionStore } from '@/stores/session.store';
import { AnalyticsKpiSection } from '../components/analytics-kpi-section';
import { AnalyticsNoOrganization } from '../components/analytics-no-organization';
import { useEventAnalyticsQuery } from '../hooks/use-analytics';
import { useAnalyticsFilters } from '../hooks/use-analytics-filters';

export function AnalyticsEventsPage() {
  const organizationId = useSessionStore((state) => state.activeOrganization?.id ?? '');
  const { filters, scope, query, setPreset, setCustomRange, setComparePrevious, setScope } =
    useAnalyticsFilters();
  const eventQuery = useEventAnalyticsQuery(
    organizationId,
    scope.eventId,
    {
      from: query.from,
      to: query.to,
      comparePrevious: query.comparePrevious,
    },
    organizationId.length > 0,
  );

  if (organizationId.length === 0) {
    return <AnalyticsNoOrganization />;
  }

  const data = eventQuery.data;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Analyse / Événements"
        title="Analytics événements"
        description="Analysez les inscriptions, la présence et les revenus d’un événement. Les indicateurs et comparaisons proviennent exclusivement de l’API Analytics."
      />

      <section
        aria-label="Sélection de l’événement"
        className="rounded-xl border border-border bg-card p-4 shadow-sm"
      >
        <EventSelect
          id="analytics-event-select"
          label="Événement analysé"
          value={scope.eventId}
          allowAll={false}
          onChange={(eventId) => setScope({ eventId })}
          className="w-full sm:max-w-sm"
        />
        <p className="mt-2 text-xs leading-5 text-muted-foreground">
          Le backend vérifie que l’événement appartient à votre périmètre analytique.
        </p>
      </section>

      <OverviewFilters
        selection={filters.selection}
        comparePrevious={filters.comparePrevious}
        warning={filters.warning}
        isUpdating={eventQuery.isFetching && !eventQuery.isPending}
        onSelectPreset={setPreset}
        onApplyCustom={setCustomRange}
        onCompareChange={setComparePrevious}
      />

      {scope.eventId.length === 0 ? (
        <EmptySection
          title="Sélectionnez un événement"
          description="Choisissez un événement pour afficher ses indicateurs analytiques."
        />
      ) : eventQuery.isError ? (
        <SectionError
          title="Indicateurs indisponibles"
          message={getOverviewErrorMessage(eventQuery.error)}
          isRetrying={eventQuery.isFetching}
          onRetry={() => {
            void eventQuery.refetch();
          }}
        />
      ) : (
        <>
          {data === undefined ? null : (
            <section className="rounded-xl border border-border bg-card p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-foreground">{data.event.name}</h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Début : {formatDateTime(data.event.startAt, data.event.timezone)} · Fuseau :{' '}
                    {data.event.timezone}
                  </p>
                </div>
                <EventStatusBadge status={data.event.status} />
              </div>
            </section>
          )}

          <AnalyticsKpiSection
            data={data}
            isPending={eventQuery.isPending}
            isError={eventQuery.isError}
            errorMessage={getOverviewErrorMessage(eventQuery.error)}
            isFetching={eventQuery.isFetching}
            onRetry={() => {
              void eventQuery.refetch();
            }}
            heading="Indicateurs de l’événement"
          />
        </>
      )}

      <p className="text-xs leading-5 text-muted-foreground">
        Le périmètre événementiel applique les règles d’inclusion du backend. Une comparaison n’est
        affichée que si l’API retourne une période précédente exploitable.
      </p>
    </div>
  );
}
