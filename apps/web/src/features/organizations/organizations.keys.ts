const ROOT = 'organizations';

export const organizationKeys = {
  root: (organizationId: string) => [ROOT, organizationId] as const,
  current: (organizationId: string) =>
    [...organizationKeys.root(organizationId), 'current'] as const,
  members: (organizationId: string) =>
    [...organizationKeys.root(organizationId), 'members'] as const,
  invitations: (organizationId: string) =>
    [...organizationKeys.root(organizationId), 'invitations'] as const,
  apiKeys: (organizationId: string) =>
    [...organizationKeys.root(organizationId), 'api-keys'] as const,
};
