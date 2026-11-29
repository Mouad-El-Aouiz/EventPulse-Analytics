const ROOT = 'check-ins';

export const checkInKeys = {
  root: (organizationId: string) => [ROOT, organizationId] as const,
  lists: (organizationId: string) => [...checkInKeys.root(organizationId), 'list'] as const,
  list: (organizationId: string, query: object) =>
    [...checkInKeys.lists(organizationId), query] as const,
  details: (organizationId: string) => [...checkInKeys.root(organizationId), 'detail'] as const,
  detail: (organizationId: string, checkInId: string) =>
    [...checkInKeys.details(organizationId), checkInId] as const,
};
