import type { ImportListQuery } from './imports.types';

const ROOT = 'imports';

export const importKeys = {
  all: [ROOT] as const,
  organization: (organizationId: string) => [ROOT, organizationId] as const,
  lists: (organizationId: string) => [...importKeys.organization(organizationId), 'list'] as const,
  list: (organizationId: string, query: ImportListQuery) =>
    [...importKeys.lists(organizationId), query] as const,
  details: (organizationId: string) =>
    [...importKeys.organization(organizationId), 'detail'] as const,
  detail: (organizationId: string, importId: string) =>
    [...importKeys.details(organizationId), importId] as const,
};
