import { apiClient, type ApiRequestOptions } from '@/lib/api/client';
import type { ApiResponse } from '@/lib/api/types';
import type { AnalyticsResponse } from '@/features/overview/overview.types';
import type {
  AdvancedQueryParams,
  AnalyticsQueryParams,
  EventAnalyticsResponse,
  KpiDefinition,
} from './analytics.types';

interface AnalyticsApiClient {
  request<T>(path: string, options?: ApiRequestOptions): Promise<T>;
}

export interface AnalyticsApi {
  fetchEvent: (
    eventId: string,
    params: AnalyticsQueryParams,
    signal?: AbortSignal,
  ) => Promise<EventAnalyticsResponse>;
  fetchRevenue: (params: AnalyticsQueryParams, signal?: AbortSignal) => Promise<AnalyticsResponse>;
  fetchAudience: (params: AnalyticsQueryParams, signal?: AbortSignal) => Promise<AnalyticsResponse>;
  fetchExhibitors: (
    params: AnalyticsQueryParams,
    signal?: AbortSignal,
  ) => Promise<AnalyticsResponse>;
  fetchAdvanced: (params: AdvancedQueryParams, signal?: AbortSignal) => Promise<AnalyticsResponse>;
  fetchCatalog: (signal?: AbortSignal) => Promise<KpiDefinition[]>;
}

function toQuery(params: AnalyticsQueryParams) {
  return {
    from: params.from,
    to: params.to,
    compare: params.comparePrevious ? 'previous' : undefined,
    eventIds: params.eventId === undefined ? undefined : [params.eventId],
    eventType: params.eventType,
    mode: params.mode,
    geoLevel: params.geoLevel,
  };
}

export function createAnalyticsApi(client: AnalyticsApiClient = apiClient): AnalyticsApi {
  return {
    async fetchEvent(eventId, params, signal) {
      const response = await client.request<ApiResponse<EventAnalyticsResponse>>(
        `/analytics/events/${eventId}`,
        { query: toQuery({ ...params, eventId: undefined }), signal },
      );

      return response.data;
    },
    async fetchRevenue(params, signal) {
      const response = await client.request<ApiResponse<AnalyticsResponse>>('/analytics/revenue', {
        query: toQuery(params),
        signal,
      });

      return response.data;
    },
    async fetchAudience(params, signal) {
      const response = await client.request<ApiResponse<AnalyticsResponse>>('/analytics/audience', {
        query: toQuery(params),
        signal,
      });

      return response.data;
    },
    async fetchExhibitors(params, signal) {
      const response = await client.request<ApiResponse<AnalyticsResponse>>(
        '/analytics/exhibitors',
        { query: toQuery(params), signal },
      );

      return response.data;
    },
    async fetchAdvanced(params, signal) {
      const response = await client.request<ApiResponse<AnalyticsResponse>>('/analytics/advanced', {
        query: {
          ...toQuery(params),
          kpis: params.kpis === undefined ? undefined : params.kpis,
        },
        signal,
      });

      return response.data;
    },
    async fetchCatalog(signal) {
      const response = await client.request<ApiResponse<{ kpis: KpiDefinition[] }>>(
        '/analytics/kpis',
        {
          signal,
        },
      );

      return response.data.kpis;
    },
  };
}

export const analyticsApi = createAnalyticsApi();
