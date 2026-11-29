const ROOT = 'analytics';

export const analyticsKeys = {
  root: (organizationId: string) => [ROOT, organizationId] as const,
  event: (organizationId: string, eventId: string, params: object) =>
    [...analyticsKeys.root(organizationId), 'event', eventId, params] as const,
  revenue: (organizationId: string, params: object) =>
    [...analyticsKeys.root(organizationId), 'revenue', params] as const,
  audience: (organizationId: string, params: object) =>
    [...analyticsKeys.root(organizationId), 'audience', params] as const,
  exhibitors: (organizationId: string, params: object) =>
    [...analyticsKeys.root(organizationId), 'exhibitors', params] as const,
  advanced: (organizationId: string, params: object) =>
    [...analyticsKeys.root(organizationId), 'advanced', params] as const,
  catalog: (organizationId: string) =>
    [...analyticsKeys.root(organizationId), 'kpi-catalog'] as const,
};
