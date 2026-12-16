import type { Role } from '@/types/domain';

export type Capability =
  | 'events.view'
  | 'events.manage'
  | 'events.delete'
  | 'events.assignManager'
  | 'participants.view'
  | 'participants.write'
  | 'participants.admin'
  | 'registrations.view'
  | 'registrations.write'
  | 'registrations.delete'
  | 'payments.view'
  | 'payments.write'
  | 'checkins.view'
  | 'checkins.write'
  | 'imports.view'
  | 'imports.write'
  | 'exhibitors.view'
  | 'exhibitors.manage'
  | 'analytics.view'
  | 'analytics.advanced'
  | 'reports.view'
  | 'admin.members'
  | 'admin.settings'
  | 'admin.audit'
  | 'admin.apiKeys';

const ALL_ROLES: Role[] = ['OWNER', 'ADMIN', 'EVENT_MANAGER', 'ANALYST', 'VIEWER'];
const ADMIN_ROLES: Role[] = ['OWNER', 'ADMIN'];
const OPERATIONAL_ROLES: Role[] = ['OWNER', 'ADMIN', 'EVENT_MANAGER'];
const REPORT_ROLES: Role[] = ['OWNER', 'ADMIN', 'EVENT_MANAGER', 'ANALYST'];

const MATRIX: Record<Capability, Role[]> = {
  'events.view': ALL_ROLES,
  'events.manage': OPERATIONAL_ROLES,
  'events.delete': ADMIN_ROLES,
  'events.assignManager': ADMIN_ROLES,
  'participants.view': OPERATIONAL_ROLES,
  'participants.write': OPERATIONAL_ROLES,
  'participants.admin': ADMIN_ROLES,
  'registrations.view': OPERATIONAL_ROLES,
  'registrations.write': OPERATIONAL_ROLES,
  'registrations.delete': ADMIN_ROLES,
  'payments.view': OPERATIONAL_ROLES,
  'payments.write': OPERATIONAL_ROLES,
  'checkins.view': OPERATIONAL_ROLES,
  'checkins.write': OPERATIONAL_ROLES,
  'imports.view': OPERATIONAL_ROLES,
  'imports.write': OPERATIONAL_ROLES,
  'exhibitors.view': OPERATIONAL_ROLES,
  'exhibitors.manage': OPERATIONAL_ROLES,
  'analytics.view': ALL_ROLES,
  'analytics.advanced': ['OWNER', 'ANALYST'],
  'reports.view': REPORT_ROLES,
  'admin.members': ADMIN_ROLES,
  'admin.settings': ADMIN_ROLES,
  'admin.audit': ADMIN_ROLES,
  'admin.apiKeys': ADMIN_ROLES,
};

export function can(role: Role | null | undefined, capability: Capability): boolean {
  return role === null || role === undefined ? false : MATRIX[capability].includes(role);
}

export function canAny(role: Role | null | undefined, capabilities: Capability[]): boolean {
  return capabilities.some((capability) => can(role, capability));
}

export function hasCapability(role: Role | null | undefined, capability: Capability): boolean {
  return can(role, capability);
}

export { ALL_ROLES, ADMIN_ROLES, OPERATIONAL_ROLES, REPORT_ROLES };
