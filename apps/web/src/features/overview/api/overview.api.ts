import { apiClient, type ApiRequestOptions } from '@/lib/api/client';
import type { ApiPaginatedResponse, ApiResponse } from '@/lib/api/types';
import type {
  AnalyticsPeriodParams,
  AnalyticsResponse,
  EventListQueryParams,
  EventSummary,
  OverviewQueryParams,
} from '../overview.types';

interface OverviewApiClient {
  request<T>(path: string, options?: ApiRequestOptions): Promise<T>;
}

export interface OverviewApi {
  fetchOverview: (params: OverviewQueryParams, signal?: AbortSignal) => Promise<AnalyticsResponse>;
  fetchRevenue: (params: AnalyticsPeriodParams, signal?: AbortSignal) => Promise<AnalyticsResponse>;
  fetchEvents: (
    params: EventListQueryParams,
    signal?: AbortSignal,
  ) => Promise<ApiPaginatedResponse<EventSummary>>;
}

export function createOverviewApi(client: OverviewApiClient = apiClient): OverviewApi {
  return {
    async fetchOverview(params, signal) {
      const response = await client.request<ApiResponse<AnalyticsResponse>>('/analytics/overview', {
        query: {
          from: params.from,
          to: params.to,
          compare: params.comparePrevious ? 'previous' : undefined,
        },
        signal,
      });

      return response.data;
    },
    async fetchRevenue(params, signal) {
      const response = await client.request<ApiResponse<AnalyticsResponse>>('/analytics/revenue', {
        query: {
          from: params.from,
          to: params.to,
        },
        signal,
      });

      return response.data;
    },
    async fetchEvents(params, signal) {
      return client.request<ApiPaginatedResponse<EventSummary>>('/events', {
        query: {
          limit: params.limit,
          cursor: params.cursor,
          sort: params.sort,
        },
        signal,
      });
    },
  };
}

export const overviewApi = createOverviewApi();
