import { useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useSessionStore } from '@/stores/session.store';
import { useOverviewQuery, useRecentEventsQuery, useRevenueQuery } from '../hooks/use-overview';
import { KpiGrid } from '../components/kpi-grid';
import { OverviewCharts } from '../components/overview-charts';
import { OverviewEventsTable } from '../components/overview-events-table';
import { OverviewFilters } from '../components/overview-filters';
import { OverviewHeader, OverviewPageHeading } from '../components/overview-header';
import { KpiGridSkeleton, SectionError } from '../components/overview-states';
import { getOverviewErrorMessage } from '../utils/overview-errors';
import {
  buildOverviewSearchParams,
  getPeriodLabel,
  readOverviewFilters,
  type OverviewPeriodSelection,
  type PresetDays,
} from '../utils/overview-filters';
import { formatPeriodRange } from '../utils/overview-format';
import { overviewKeys } from '../utils/overview-keys';

export function OverviewPage() {
  const organizationId = useSessionStore((state) => state.activeOrganization?.id ?? '');
  const [searchParams, setSearchParams] = useSearchParams();
  const [anchor, setAnchor] = useState(() => new Date());
  const queryClient = useQueryClient();

  const filters = useMemo(() => readOverviewFilters(searchParams, anchor), [searchParams, anchor]);
  const queryParams = useMemo(
    () => ({
      from: filters.from.toISOString(),
      to: filters.to.toISOString(),
      comparePrevious: filters.comparePrevious,
    }),
    [filters],
  );

  const overviewQuery = useOverviewQuery({ organizationId, params: queryParams });
  const revenueQuery = useRevenueQuery({
    organizationId,
    params: { from: queryParams.from, to: queryParams.to },
  });
  const eventsQuery = useRecentEventsQuery(organizationId);

  const events = useMemo(
    () => eventsQuery.data?.pages.flatMap((page) => page.data) ?? [],
    [eventsQuery.data],
  );
  const overviewData = overviewQuery.data;
  const timezone = overviewData?.scope.timezone ?? null;
  const periodRange =
    overviewData?.period === null || overviewData?.period === undefined
      ? formatPeriodRange(queryParams.from, queryParams.to, timezone ?? undefined)
      : formatPeriodRange(overviewData.period.from, overviewData.period.to, timezone ?? undefined);
  const isRefreshing =
    overviewQuery.isFetching || revenueQuery.isFetching || eventsQuery.isFetching;

  if (organizationId.length === 0) {
    return (
      <main className="flex min-h-dvh items-center justify-center px-4">
        <p className="text-sm text-danger" role="alert">
          Aucune organisation active n’est disponible pour ce compte.
        </p>
      </main>
    );
  }

  function applySelection(selection: OverviewPeriodSelection): void {
    if (
      filters.warning === null &&
      selection.kind === 'preset' &&
      filters.selection.kind === 'preset' &&
      selection.days === filters.selection.days
    ) {
      return;
    }

    if (
      filters.warning === null &&
      selection.kind === 'custom' &&
      filters.selection.kind === 'custom' &&
      selection.from === filters.selection.from &&
      selection.to === filters.selection.to
    ) {
      return;
    }

    setSearchParams(buildOverviewSearchParams(searchParams, selection, filters.comparePrevious));
  }

  function handlePresetChange(days: PresetDays): void {
    applySelection({ kind: 'preset', days });
  }

  function handleCustomRange(from: string, to: string): void {
    applySelection({ kind: 'custom', from, to });
  }

  function handleCompareChange(checked: boolean): void {
    setSearchParams(buildOverviewSearchParams(searchParams, filters.selection, checked));
  }

  function handleRefresh(): void {
    setAnchor(new Date());
    void queryClient.invalidateQueries({ queryKey: overviewKeys.organization(organizationId) });
  }

  return (
    <div className="min-h-dvh bg-background">
      <a
        href="#overview-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-card focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-foreground focus:shadow-md"
      >
        Aller au contenu principal
      </a>

      <OverviewHeader />

      <main
        id="overview-main"
        tabIndex={-1}
        className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8"
      >
        <div className="flex flex-col gap-6">
          <OverviewPageHeading
            periodLabel={getPeriodLabel(filters.selection)}
            periodRange={periodRange}
            timezone={timezone}
            includedEventCount={overviewData?.scope.eventIds.length ?? null}
            isRefreshing={isRefreshing}
            onRefresh={handleRefresh}
          />

          <OverviewFilters
            selection={filters.selection}
            comparePrevious={filters.comparePrevious}
            warning={filters.warning}
            isUpdating={overviewQuery.isFetching && !overviewQuery.isPending}
            onSelectPreset={handlePresetChange}
            onApplyCustom={handleCustomRange}
            onCompareChange={handleCompareChange}
          />

          {overviewQuery.isError ? (
            <SectionError
              title="Indicateurs indisponibles"
              message={getOverviewErrorMessage(overviewQuery.error)}
              isRetrying={overviewQuery.isFetching}
              onRetry={() => {
                void overviewQuery.refetch();
              }}
            />
          ) : overviewQuery.isPending || overviewData === undefined ? (
            <KpiGridSkeleton />
          ) : (
            <KpiGrid kpis={overviewData.kpis} />
          )}

          <OverviewCharts
            data={revenueQuery.data}
            isPending={revenueQuery.isPending}
            isError={revenueQuery.isError}
            errorMessage={getOverviewErrorMessage(revenueQuery.error)}
            isRetrying={revenueQuery.isFetching}
            onRetry={() => {
              void revenueQuery.refetch();
            }}
          />

          <OverviewEventsTable
            events={events}
            isPending={eventsQuery.isPending}
            isError={eventsQuery.isError}
            errorMessage={getOverviewErrorMessage(eventsQuery.error)}
            isRetrying={eventsQuery.isFetching && !eventsQuery.isFetchingNextPage}
            isFetchingNextPage={eventsQuery.isFetchingNextPage}
            isFetchNextPageError={eventsQuery.isFetchNextPageError}
            hasNextPage={eventsQuery.hasNextPage}
            onRetry={() => {
              void eventsQuery.refetch();
            }}
            onLoadMore={() => {
              void eventsQuery.fetchNextPage();
            }}
          />

          <p className="text-xs leading-5 text-muted-foreground">
            Source : API Analytics EventPulse. Les KPI, comparaisons et répartitions sont calculés
            côté serveur pour l’organisation active.
          </p>
        </div>
      </main>
    </div>
  );
}
