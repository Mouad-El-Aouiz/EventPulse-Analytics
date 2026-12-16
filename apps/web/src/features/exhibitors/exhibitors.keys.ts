export const exhibitorKeys = {
  root: (organizationId: string) => ['exhibitors', organizationId] as const,
  list: (organizationId: string) => [...exhibitorKeys.root(organizationId), 'list'] as const,
  detail: (organizationId: string, exhibitorId: string) =>
    [...exhibitorKeys.root(organizationId), 'detail', exhibitorId] as const,
  booths: (organizationId: string, eventId: string) =>
    [...exhibitorKeys.root(organizationId), 'booths', eventId] as const,
  reservations: (organizationId: string, eventId: string) =>
    [...exhibitorKeys.root(organizationId), 'reservations', eventId] as const,
  candidates: (organizationId: string, eventId: string) =>
    [...exhibitorKeys.root(organizationId), 'candidates', eventId] as const,
};
