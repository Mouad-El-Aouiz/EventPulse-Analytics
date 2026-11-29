import { useQuery } from '@tanstack/react-query';
import { analyticsApi, type AnalyticsApi } from '../analytics.api';
import type { AdvancedQueryParams, AnalyticsQueryParams } from '../analytics.types';
import { analyticsKeys } from '../analytics.keys';

export function useEventAnalyticsQuery(
  organizationId: string,
  eventId: string,
  params: Omit<AnalyticsQueryParams, 'eventId'>,
  enabled = true,
  api: AnalyticsApi = analyticsApi,
) {
  return useQuery({
    queryKey: analyticsKeys.event(organizationId, eventId, params),
    queryFn: ({ signal }) => api.fetchEvent(eventId, params, signal),
    enabled: organizationId.length > 0 && eventId.length > 0 && enabled,
  });
}

export function useRevenueAnalyticsQuery(
  organizationId: string,
  params: AnalyticsQueryParams,
  enabled: boolean,
  api: AnalyticsApi = analyticsApi,
) {
  return useQuery({
    queryKey: analyticsKeys.revenue(organizationId, params),
    queryFn: ({ signal }) => api.fetchRevenue(params, signal),
    enabled: organizationId.length > 0 && enabled,
  });
}

export function useAudienceAnalyticsQuery(
  organizationId: string,
  params: AnalyticsQueryParams,
  enabled: boolean,
  api: AnalyticsApi = analyticsApi,
) {
  return useQuery({
    queryKey: analyticsKeys.audience(organizationId, params),
    queryFn: ({ signal }) => api.fetchAudience(params, signal),
    enabled: organizationId.length > 0 && enabled,
  });
}

export function useExhibitorAnalyticsQuery(
  organizationId: string,
  params: AnalyticsQueryParams,
  enabled: boolean,
  api: AnalyticsApi = analyticsApi,
) {
  return useQuery({
    queryKey: analyticsKeys.exhibitors(organizationId, params),
    queryFn: ({ signal }) => api.fetchExhibitors(params, signal),
    enabled: organizationId.length > 0 && enabled,
  });
}

export function useAdvancedAnalyticsQuery(
  organizationId: string,
  params: AdvancedQueryParams,
  enabled: boolean,
  api: AnalyticsApi = analyticsApi,
) {
  return useQuery({
    queryKey: analyticsKeys.advanced(organizationId, params),
    queryFn: ({ signal }) => api.fetchAdvanced(params, signal),
    enabled: organizationId.length > 0 && enabled,
  });
}

export function useKpiCatalogQuery(
  organizationId: string,
  enabled: boolean,
  api: AnalyticsApi = analyticsApi,
) {
  return useQuery({
    queryKey: analyticsKeys.catalog(organizationId),
    queryFn: ({ signal }) => api.fetchCatalog(signal),
    enabled: organizationId.length > 0 && enabled,
    staleTime: 5 * 60_000,
  });
}
