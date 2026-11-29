import { PageHeader } from '@/components/layout/page-header';
import { OverviewFilters } from '@/features/overview/components/overview-filters';
import { getOverviewErrorMessage } from '@/features/overview/utils/overview-errors';
import { useSessionStore } from '@/stores/session.store';
import { AnalyticsKpiSection } from '../components/analytics-kpi-section';
import { AnalyticsBreakdownCard } from '../components/analytics-breakdown-card';
import { AnalyticsNoOrganization } from '../components/analytics-no-organization';
import { AnalyticsScopeFilters } from '../components/analytics-scope-filters';
import { useAnalyticsFilters } from '../hooks/use-analytics-filters';
import { useRevenueAnalyticsQuery } from '../hooks/use-analytics';

export function AnalyticsRevenuePage() {
  const organizationId = useSessionStore((state) => state.activeOrganization?.id ?? '');
  const { filters, scope, query, setPreset, setCustomRange, setComparePrevious, setScope } =
    useAnalyticsFilters();
  const revenueQuery = useRevenueAnalyticsQuery(organizationId, query, organizationId.length > 0);

  if (organizationId.length === 0) {
    return <AnalyticsNoOrganization />;
  }

  const data = revenueQuery.data;
  const statusBreakdown = data?.kpis.find((kpi) => kpi.code === 'REV-008');

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Analyse / Revenus"
        title="Analytics revenus"
        description="Suivez les revenus billets et stands, les remboursements et les transactions par statut. Les montants et taux sont calculés par l’API Analytics, sans recalcul local."
      />

      <AnalyticsScopeFilters scope={scope} onChange={setScope} />

      <OverviewFilters
        selection={filters.selection}
        comparePrevious={filters.comparePrevious}
        warning={filters.warning}
        isUpdating={revenueQuery.isFetching && !revenueQuery.isPending}
        onSelectPreset={setPreset}
        onApplyCustom={setCustomRange}
        onCompareChange={setComparePrevious}
      />

      <AnalyticsKpiSection
        data={data}
        isPending={revenueQuery.isPending}
        isError={revenueQuery.isError}
        errorMessage={getOverviewErrorMessage(revenueQuery.error)}
        isFetching={revenueQuery.isFetching}
        onRetry={() => {
          void revenueQuery.refetch();
        }}
        heading="Indicateurs de revenus"
      />

      <AnalyticsBreakdownCard
        kpi={statusBreakdown}
        title="Transactions par statut"
        description="Nombre de transactions par statut sur la période. Aucun montant n’est additionné comme revenu."
        metric="count"
      />

      <p className="text-xs leading-5 text-muted-foreground">
        Les remboursements sont comptabilisés à leur date de remboursement ; les montants restent
        fournis par le backend. Une comparaison n’est affichée que si l’API la retourne.
      </p>
    </div>
  );
}
