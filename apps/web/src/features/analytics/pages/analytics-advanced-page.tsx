import { PageHeader } from '@/components/layout/page-header';
import { PanelSkeleton } from '@/components/feedback/states';
import { Button } from '@/components/ui/button';
import { EmptySection, SectionError } from '@/features/overview/components/overview-states';
import { OverviewFilters } from '@/features/overview/components/overview-filters';
import { getOverviewErrorMessage } from '@/features/overview/utils/overview-errors';
import type { KpiCode } from '@/features/overview/overview.types';
import { useSessionStore } from '@/stores/session.store';
import { AnalyticsKpiSection } from '../components/analytics-kpi-section';
import { AnalyticsNoOrganization } from '../components/analytics-no-organization';
import { AnalyticsScopeFilters } from '../components/analytics-scope-filters';
import { KpiDefinitionsTable } from '../components/kpi-definitions-table';
import { useAdvancedAnalyticsQuery, useKpiCatalogQuery } from '../hooks/use-analytics';
import { useAnalyticsFilters } from '../hooks/use-analytics-filters';
import { KPI_FAMILY_LABELS } from '../analytics.types';
import { readAdvancedKpiCodes, writeAdvancedKpiCodes } from '../utils/analytics-filters';

export function AnalyticsAdvancedPage() {
  const organizationId = useSessionStore((state) => state.activeOrganization?.id ?? '');
  const {
    searchParams,
    setSearchParams,
    filters,
    scope,
    query,
    setPreset,
    setCustomRange,
    setComparePrevious,
    setScope,
  } = useAnalyticsFilters();
  const catalogQuery = useKpiCatalogQuery(organizationId, organizationId.length > 0);
  const catalog = catalogQuery.data ?? [];
  const catalogCodes = catalog.map((definition) => definition.code);
  const requested = readAdvancedKpiCodes(searchParams);
  const knownRequested = requested.filter((code) =>
    catalogCodes.includes(code as KpiCode),
  ) as KpiCode[];
  const hasUnknownCodes = requested.length > 0 && knownRequested.length !== requested.length;
  const selectedCodes =
    requested.length === 0
      ? catalogCodes
      : knownRequested.length === 0
        ? catalogCodes
        : knownRequested;
  const selectedSet = new Set(selectedCodes);
  const advancedQuery = useAdvancedAnalyticsQuery(
    organizationId,
    {
      ...query,
      kpis:
        catalog.length === 0 || selectedCodes.length === catalog.length ? undefined : selectedCodes,
    },
    organizationId.length > 0 && catalogQuery.isSuccess,
  );

  if (organizationId.length === 0) {
    return <AnalyticsNoOrganization />;
  }

  function toggleCode(code: KpiCode): void {
    const next = new Set(selectedSet);

    if (next.has(code)) {
      if (next.size === 1) {
        return;
      }

      next.delete(code);
    } else {
      next.add(code);
    }

    const ordered = catalogCodes.filter((candidate) => next.has(candidate));
    setSearchParams(
      writeAdvancedKpiCodes(ordered.length === catalogCodes.length ? null : ordered, searchParams),
    );
  }

  function selectAll(): void {
    setSearchParams(writeAdvancedKpiCodes(null, searchParams));
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Analyse / Avancées"
        title="Analytics avancées"
        description="Composez votre jeu d’indicateurs parmi le catalogue exposé par l’API. Les valeurs, unités et comparaisons restent calculées côté serveur."
      />

      <AnalyticsScopeFilters scope={scope} onChange={setScope} showGeoLevel />

      <OverviewFilters
        selection={filters.selection}
        comparePrevious={filters.comparePrevious}
        warning={filters.warning}
        isUpdating={advancedQuery.isFetching && !advancedQuery.isPending}
        onSelectPreset={setPreset}
        onApplyCustom={setCustomRange}
        onCompareChange={setComparePrevious}
      />

      <section
        aria-labelledby="advanced-kpi-selection-title"
        className="rounded-xl border border-border bg-card p-5 shadow-sm"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="advanced-kpi-selection-title" className="text-sm font-semibold text-foreground">
              Sélection des indicateurs
            </h2>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              Sans sélection, l’API retourne l’ensemble du catalogue. Au moins un indicateur doit
              rester sélectionné.
            </p>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={catalogQuery.isPending || catalog.length === 0}
            onClick={selectAll}
          >
            Tout sélectionner
          </Button>
        </div>

        {hasUnknownCodes ? (
          <p
            className="mt-3 rounded-md border border-warning-border bg-warning-soft px-3 py-2 text-xs text-warning"
            role="status"
          >
            Certains codes d’indicateurs de l’URL ne figurent pas dans le catalogue et sont ignorés.
          </p>
        ) : null}

        {catalogQuery.isPending ? (
          <div className="mt-4">
            <PanelSkeleton rows={4} label="Chargement du catalogue d’indicateurs" />
          </div>
        ) : catalogQuery.isError ? (
          <div className="mt-4">
            <SectionError
              title="Catalogue indisponible"
              message={getOverviewErrorMessage(catalogQuery.error)}
              isRetrying={catalogQuery.isFetching}
              onRetry={() => {
                void catalogQuery.refetch();
              }}
            />
          </div>
        ) : (
          <fieldset className="mt-4">
            <legend className="sr-only">Indicateurs disponibles</legend>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {catalog.map((definition) => (
                <label
                  key={definition.code}
                  className="flex items-start gap-3 rounded-md border border-border bg-background px-3 py-2 text-sm hover:bg-muted"
                >
                  <input
                    type="checkbox"
                    className="mt-0.5 size-4 rounded border-border-strong accent-primary"
                    checked={selectedSet.has(definition.code)}
                    onChange={() => toggleCode(definition.code)}
                  />
                  <span className="min-w-0">
                    <span className="block text-foreground">
                      <span className="font-mono text-xs text-muted-foreground">
                        {definition.code}
                      </span>{' '}
                      {definition.name}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {KPI_FAMILY_LABELS[definition.family]}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        )}
      </section>

      <AnalyticsKpiSection
        data={advancedQuery.data}
        isPending={advancedQuery.isPending}
        isError={advancedQuery.isError}
        errorMessage={getOverviewErrorMessage(advancedQuery.error)}
        isFetching={advancedQuery.isFetching}
        onRetry={() => {
          void advancedQuery.refetch();
        }}
        heading="Indicateurs sélectionnés"
      />

      {catalog.length === 0 ? (
        catalogQuery.isSuccess ? (
          <EmptySection
            title="Catalogue vide"
            description="L’API n’a retourné aucune définition d’indicateur."
          />
        ) : null
      ) : (
        <KpiDefinitionsTable definitions={catalog} />
      )}

      <p className="text-xs leading-5 text-muted-foreground">
        Cette page est réservée aux rôles Propriétaire et Analyste. Les calculs, dénominateurs et
        motifs N/A ne sont jamais reconstruits dans le navigateur.
      </p>
    </div>
  );
}
