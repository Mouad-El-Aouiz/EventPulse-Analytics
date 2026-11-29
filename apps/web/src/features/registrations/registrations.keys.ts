const ROOT = 'registrations';

export const registrationKeys = {
  root: (organizationId: string) => [ROOT, organizationId] as const,
  lists: (organizationId: string) => [...registrationKeys.root(organizationId), 'list'] as const,
  list: (organizationId: string, query: object) =>
    [...registrationKeys.lists(organizationId), query] as const,
  details: (organizationId: string) =>
    [...registrationKeys.root(organizationId), 'detail'] as const,
  detail: (organizationId: string, registrationId: string) =>
    [...registrationKeys.details(organizationId), registrationId] as const,
};
