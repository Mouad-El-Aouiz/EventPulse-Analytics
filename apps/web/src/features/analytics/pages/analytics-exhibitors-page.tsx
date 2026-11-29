import { PageHeader } from '@/components/layout/page-header';
import { OverviewFilters } from '@/features/overview/components/overview-filters';
import { getOverviewErrorMessage } from '@/features/overview/utils/overview-errors';
import { useSessionStore } from '@/stores/session.store';
import { AnalyticsKpiSection } from '../components/analytics-kpi-section';
import { AnalyticsNoOrganization } from '../components/analytics-no-organization';
import { AnalyticsScopeFilters } from '../components/analytics-scope-filters';
import { useExhibitorAnalyticsQuery } from '../hooks/use-analytics';
import { useAnalyticsFilters } from '../hooks/use-analytics-filters';

export function AnalyticsExhibitorsPage() {
  const organizationId = useSessionStore((state) => state.activeOrganization?.id ?? '');
  const { filters, scope, query, setPreset, setCustomRange, setComparePrevious, setScope } =
    useAnalyticsFilters();
  const exhibitorQuery = useExhibitorAnalyticsQuery(
    organizationId,
    query,
    organizationId.length > 0,
  );

  if (organizationId.length === 0) {
    return <AnalyticsNoOrganization />;
  }

  const data = exhibitorQuery.data;
  const bookingValue = data?.kpis.find((kpi) => kpi.code === 'EXH-003');

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Analyse / Exposants"
        title="Analytics exposants"
        description="Consultez les indicateurs agrégés des exposants et stands. La gestion opérationnelle des exposants n’est pas exposée par le backend."
      />

      <AnalyticsScopeFilters scope={scope} onChange={setScope} />

      <OverviewFilters
        selection={filters.selection}
        comparePrevious={filters.comparePrevious}
        warning={filters.warning}
        isUpdating={exhibitorQuery.isFetching && !exhibitorQuery.isPending}
        onSelectPreset={setPreset}
        onApplyCustom={setCustomRange}
        onCompareChange={setComparePrevious}
      />

      <AnalyticsKpiSection
        data={data}
        isPending={exhibitorQuery.isPending}
        isError={exhibitorQuery.isError}
        errorMessage={getOverviewErrorMessage(exhibitorQuery.error)}
        isFetching={exhibitorQuery.isFetching}
        onRetry={() => {
          void exhibitorQuery.refetch();
        }}
        heading="Indicateurs exposants"
      />

      {bookingValue?.coverage === undefined ? null : (
        <div className="rounded-xl border border-border bg-card p-5 text-sm text-foreground shadow-sm">
          <p className="font-medium">Couverture de la valorisation des réservations</p>
          <p className="mt-1 text-muted-foreground">
            {bookingValue.coverage.valued} réservation(s) valorisée(s) sur{' '}
            {bookingValue.coverage.total}. Les réservations sans montant ne sont pas extrapolées.
          </p>
        </div>
      )}

      <div className="rounded-xl border border-border bg-card p-5 text-sm leading-6 text-muted-foreground shadow-sm">
        <p className="font-medium text-foreground">Gestion des exposants limitée</p>
        <p className="mt-1">
          Le backend ne monte aucune route de création, modification, réservation ou libération
          d’exposant ou de stand. Cette page se limite donc aux KPI agrégés fournis par l’API
          Analytics ; aucune action simulée n’est proposée.
        </p>
      </div>

      <p className="text-xs leading-5 text-muted-foreground">
        Les indicateurs EXH-* sont des instantanés calculés par le backend sur le périmètre résolu.
        Les périodes de réservation valorisées suivent les contrats Analytics.
      </p>
    </div>
  );
}
