import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { overviewApi } from '../api/overview.api';
import type { AnalyticsPeriodParams, OverviewQueryParams } from '../overview.types';
import { overviewKeys } from '../utils/overview-keys';

const EVENTS_PAGE_SIZE = 6;

interface OverviewQueryInput {
  organizationId: string;
  params: OverviewQueryParams;
}

interface RevenueQueryInput {
  organizationId: string;
  params: AnalyticsPeriodParams;
}

export function useOverviewQuery({ organizationId, params }: OverviewQueryInput) {
  return useQuery({
    queryKey: overviewKeys.stats(organizationId, params),
    queryFn: ({ signal }) => overviewApi.fetchOverview(params, signal),
    enabled: organizationId.length > 0,
  });
}

export function useRevenueQuery({ organizationId, params }: RevenueQueryInput) {
  return useQuery({
    queryKey: overviewKeys.revenue(organizationId, params),
    queryFn: ({ signal }) => overviewApi.fetchRevenue(params, signal),
    enabled: organizationId.length > 0,
  });
}

export function useRecentEventsQuery(organizationId: string) {
  return useInfiniteQuery({
    queryKey: overviewKeys.events(organizationId, EVENTS_PAGE_SIZE),
    queryFn: ({ pageParam, signal }) =>
      overviewApi.fetchEvents(
        {
          limit: EVENTS_PAGE_SIZE,
          cursor: pageParam ?? undefined,
          sort: '-startAt',
        },
        signal,
      ),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.meta.nextCursor ?? undefined,
    enabled: organizationId.length > 0,
  });
}

export { EVENTS_PAGE_SIZE };
