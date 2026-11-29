import type { OverviewQueryParams, AnalyticsPeriodParams } from '../overview.types';

export const overviewKeys = {
  all: ['overview'] as const,
  organization: (organizationId: string) => ['overview', organizationId] as const,
  stats: (organizationId: string, params: OverviewQueryParams) =>
    [
      'overview',
      organizationId,
      'stats',
      params.from,
      params.to,
      params.comparePrevious ? 'previous' : 'none',
    ] as const,
  revenue: (organizationId: string, params: AnalyticsPeriodParams) =>
    ['overview', organizationId, 'revenue', params.from, params.to] as const,
  events: (organizationId: string, limit: number) =>
    ['overview', organizationId, 'events', limit] as const,
};
