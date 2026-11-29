import type { AuditCategory, AuditResult } from '@/types/domain';

export const AUDIT_CATEGORY_VALUES: readonly AuditCategory[] = [
  'AUTH',
  'USERS_ROLES',
  'ORGANIZATION',
  'SENSITIVE_DATA',
  'FINANCIAL',
  'INGESTION',
];

export const AUDIT_RESULT_VALUES: readonly AuditResult[] = ['SUCCESS', 'FAILURE'];

export interface AuditLogView {
  id: string;
  category: AuditCategory;
  actorUserId: string | null;
  actionType: string;
  resourceType: string;
  resourceId: string | null;
  result: AuditResult;
  metadata: unknown;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
}

export interface AuditLogListQuery {
  limit: number;
  cursor?: string;
  category?: AuditCategory;
  actorUserId?: string;
  actionType?: string;
  resourceType?: string;
  resourceId?: string;
  result?: AuditResult;
  from?: string;
  to?: string;
}
