import type { ExportListQuery } from './reports.types';

const ROOT = 'reports';

export const reportKeys = {
  all: [ROOT] as const,
  organization: (organizationId: string) => [ROOT, organizationId] as const,
  catalog: (organizationId: string) =>
    [...reportKeys.organization(organizationId), 'catalog'] as const,
  lists: (organizationId: string) =>
    [...reportKeys.organization(organizationId), 'exports'] as const,
  list: (organizationId: string, query: ExportListQuery) =>
    [...reportKeys.lists(organizationId), query] as const,
  details: (organizationId: string) =>
    [...reportKeys.organization(organizationId), 'detail'] as const,
  detail: (organizationId: string, exportId: string) =>
    [...reportKeys.details(organizationId), exportId] as const,
};
