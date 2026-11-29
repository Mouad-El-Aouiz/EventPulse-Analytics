import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { auditLogsApi, type AuditLogsApi } from '../audit-logs.api';
import type { AuditLogListQuery } from '../audit-logs.types';
import { auditLogKeys } from '../audit-logs.keys';

export const AUDIT_PAGE_SIZE = 25;

export function useAuditLogsQuery(
  organizationId: string,
  query: Omit<AuditLogListQuery, 'limit' | 'cursor'>,
  enabled: boolean,
  api: AuditLogsApi = auditLogsApi,
) {
  const request: AuditLogListQuery = { ...query, limit: AUDIT_PAGE_SIZE };

  return useInfiniteQuery({
    queryKey: auditLogKeys.list(organizationId, request),
    queryFn: ({ pageParam, signal }) =>
      api.listAuditLogs({ ...request, cursor: pageParam ?? undefined }, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.meta.nextCursor ?? undefined,
    enabled: organizationId.length > 0 && enabled,
  });
}

export function useAuditLogQuery(
  organizationId: string,
  auditLogId: string,
  enabled: boolean,
  api: AuditLogsApi = auditLogsApi,
) {
  return useQuery({
    queryKey: auditLogKeys.detail(organizationId, auditLogId),
    queryFn: ({ signal }) => api.getAuditLog(auditLogId, signal),
    enabled: organizationId.length > 0 && enabled && auditLogId.length > 0,
  });
}
