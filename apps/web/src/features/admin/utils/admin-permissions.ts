import type { Role } from '@/types/domain';
import type { MembershipView } from '@/features/organizations/organizations.types';

const ASSIGNABLE_ROLES: Record<Role, Role[]> = {
  OWNER: ['OWNER', 'ADMIN', 'EVENT_MANAGER', 'ANALYST', 'VIEWER'],
  ADMIN: ['ADMIN', 'EVENT_MANAGER', 'ANALYST', 'VIEWER'],
  EVENT_MANAGER: [],
  ANALYST: [],
  VIEWER: [],
};

export function assignableRoles(actorRole: Role): Role[] {
  return ASSIGNABLE_ROLES[actorRole];
}

export function isOrganizationAdmin(role: Role): boolean {
  return role === 'OWNER' || role === 'ADMIN';
}

export function canManageMember(actorRole: Role, member: MembershipView): boolean {
  if (!isOrganizationAdmin(actorRole)) {
    return false;
  }

  return actorRole === 'OWNER' || member.role !== 'OWNER';
}

export function activeOwnerCount(members: MembershipView[]): number {
  return members.filter((member) => member.role === 'OWNER' && member.status === 'ACTIVE').length;
}

export function isLastActiveOwner(members: MembershipView[], member: MembershipView): boolean {
  return member.role === 'OWNER' && member.status === 'ACTIVE' && activeOwnerCount(members) <= 1;
}

export function wouldRemoveLastOwner(
  members: MembershipView[],
  member: MembershipView,
  nextRole: Role,
  nextStatus: MembershipView['status'],
): boolean {
  return isLastActiveOwner(members, member) && (nextRole !== 'OWNER' || nextStatus !== 'ACTIVE');
}
