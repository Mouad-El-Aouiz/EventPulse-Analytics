const ROOT = 'participants';

export const participantKeys = {
  root: (organizationId: string) => [ROOT, organizationId] as const,
  lists: (organizationId: string) => [...participantKeys.root(organizationId), 'list'] as const,
  list: (organizationId: string, query: object) =>
    [...participantKeys.lists(organizationId), query] as const,
  details: (organizationId: string) => [...participantKeys.root(organizationId), 'detail'] as const,
  detail: (organizationId: string, participantId: string) =>
    [...participantKeys.details(organizationId), participantId] as const,
  registrationLists: (organizationId: string, participantId: string) =>
    [...participantKeys.detail(organizationId, participantId), 'registrations'] as const,
  registrations: (organizationId: string, participantId: string, query: object) =>
    [...participantKeys.registrationLists(organizationId, participantId), query] as const,
  registrationCandidateLists: (organizationId: string) =>
    [...participantKeys.root(organizationId), 'registration-candidates'] as const,
  registrationCandidates: (organizationId: string, query: object) =>
    [...participantKeys.registrationCandidateLists(organizationId), query] as const,
};
