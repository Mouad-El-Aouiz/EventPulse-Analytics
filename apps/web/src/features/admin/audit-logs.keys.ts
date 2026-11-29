import type { AuditLogListQuery } from './audit-logs.types';

const ROOT = 'audit-logs';

export const auditLogKeys = {
  all: [ROOT] as const,
  organization: (organizationId: string) => [ROOT, organizationId] as const,
  lists: (organizationId: string) =>
    [...auditLogKeys.organization(organizationId), 'list'] as const,
  list: (organizationId: string, query: AuditLogListQuery) =>
    [...auditLogKeys.lists(organizationId), query] as const,
  details: (organizationId: string) =>
    [...auditLogKeys.organization(organizationId), 'detail'] as const,
  detail: (organizationId: string, auditLogId: string) =>
    [...auditLogKeys.details(organizationId), auditLogId] as const,
};
