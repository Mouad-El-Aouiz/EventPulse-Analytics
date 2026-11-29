import { PageHeader } from '@/components/layout/page-header';
import { OverviewFilters } from '@/features/overview/components/overview-filters';
import { getOverviewErrorMessage } from '@/features/overview/utils/overview-errors';
import { useSessionStore } from '@/stores/session.store';
import { AnalyticsBreakdownCard } from '../components/analytics-breakdown-card';
import { AnalyticsKpiSection } from '../components/analytics-kpi-section';
import { AnalyticsNoOrganization } from '../components/analytics-no-organization';
import { AnalyticsScopeFilters } from '../components/analytics-scope-filters';
import { useAudienceAnalyticsQuery } from '../hooks/use-analytics';
import { useAnalyticsFilters } from '../hooks/use-analytics-filters';

export function AnalyticsAudiencePage() {
  const organizationId = useSessionStore((state) => state.activeOrganization?.id ?? '');
  const { filters, scope, query, setPreset, setCustomRange, setComparePrevious, setScope } =
    useAnalyticsFilters();
  const audienceQuery = useAudienceAnalyticsQuery(organizationId, query, organizationId.length > 0);

  if (organizationId.length === 0) {
    return <AnalyticsNoOrganization />;
  }

  const data = audienceQuery.data;
  const demographic = data?.kpis.find((kpi) => kpi.code === 'AUD-001');
  const geographic = data?.kpis.find((kpi) => kpi.code === 'AUD-002');
  const sources = data?.kpis.find((kpi) => kpi.code === 'AUD-003');

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Analyse / Audience"
        title="Analytics audience"
        description="Analysez les profils démographiques, la répartition géographique et les sources d’inscription. Les pourcentages sont calculés par l’API sur les valeurs renseignées uniquement."
      />

      <AnalyticsScopeFilters scope={scope} onChange={setScope} showGeoLevel />

      <OverviewFilters
        selection={filters.selection}
        comparePrevious={filters.comparePrevious}
        warning={filters.warning}
        isUpdating={audienceQuery.isFetching && !audienceQuery.isPending}
        onSelectPreset={setPreset}
        onApplyCustom={setCustomRange}
        onCompareChange={setComparePrevious}
      />

      <AnalyticsKpiSection
        data={data}
        isPending={audienceQuery.isPending}
        isError={audienceQuery.isError}
        errorMessage={getOverviewErrorMessage(audienceQuery.error)}
        isFetching={audienceQuery.isFetching}
        onRetry={() => {
          void audienceQuery.refetch();
        }}
        heading="Indicateurs d’audience"
      />

      <div className="grid gap-4 xl:grid-cols-2">
        <AnalyticsBreakdownCard
          kpi={demographic}
          title="Répartition démographique"
          description="Répartition par âge et genre parmi les participants dont les données sont renseignées."
          metric="percent"
        />
        <AnalyticsBreakdownCard
          kpi={geographic}
          title="Répartition géographique"
          description={`Répartition par ${scope.geoLevel === 'city' ? 'ville' : scope.geoLevel === 'region' ? 'région' : 'pays'} parmi les participants géolocalisés.`}
          metric="percent"
        />
        <AnalyticsBreakdownCard
          kpi={sources}
          title="Sources d’inscription"
          description="Répartition des inscriptions par source d’origine sur la période."
          metric="percent"
        />
      </div>

      <p className="text-xs leading-5 text-muted-foreground">
        Les catégories inconnues sont exclues des dénominateurs. Les indicateurs N/A ne sont jamais
        remplacés par zéro et aucune répartition n’est recalculée dans l’interface.
      </p>
    </div>
  );
}
