import { describe, expect, it } from 'vitest';
import type { MembershipView } from '@/features/organizations/organizations.types';
import {
  activeOwnerCount,
  assignableRoles,
  canManageMember,
  isLastActiveOwner,
  membershipChangeError,
  wouldRemoveLastOwner,
} from './admin-permissions';

function member(
  overrides: Partial<MembershipView> & Pick<MembershipView, 'id' | 'userId'>,
): MembershipView {
  return {
    email: `${overrides.userId}@example.com`,
    displayName: overrides.userId,
    role: 'VIEWER',
    status: 'ACTIVE',
    joinedAt: '2026-01-01T00:00:00.000Z',
    disabledAt: null,
    ...overrides,
  };
}

const OWNER = member({ id: 'm-owner', userId: 'u-owner', role: 'OWNER' });
const OWNER_2 = member({ id: 'm-owner-2', userId: 'u-owner-2', role: 'OWNER' });
const ADMIN = member({ id: 'm-admin', userId: 'u-admin', role: 'ADMIN' });
const VIEWER = member({ id: 'm-viewer', userId: 'u-viewer', role: 'VIEWER' });

describe('admin permission helpers', () => {
  it('limits assignable roles for administrators', () => {
    expect(assignableRoles('OWNER')).toEqual([
      'OWNER',
      'ADMIN',
      'EVENT_MANAGER',
      'ANALYST',
      'VIEWER',
    ]);
    expect(assignableRoles('ADMIN')).toEqual(['ADMIN', 'EVENT_MANAGER', 'ANALYST', 'VIEWER']);
    expect(assignableRoles('EVENT_MANAGER')).toEqual([]);
  });

  it('prevents administrators from managing owners', () => {
    expect(canManageMember('ADMIN', OWNER)).toBe(false);
    expect(canManageMember('ADMIN', ADMIN)).toBe(true);
    expect(canManageMember('OWNER', OWNER)).toBe(true);
    expect(canManageMember('VIEWER', VIEWER)).toBe(false);
  });

  it('identifies the last active owner', () => {
    expect(activeOwnerCount([OWNER, ADMIN])).toBe(1);
    expect(isLastActiveOwner([OWNER, ADMIN], OWNER)).toBe(true);
    expect(isLastActiveOwner([OWNER, OWNER_2], OWNER)).toBe(false);
    expect(isLastActiveOwner([OWNER], { ...OWNER, status: 'DISABLED' })).toBe(false);
  });

  it('detects changes that would remove the last owner', () => {
    const members = [OWNER, ADMIN];

    expect(wouldRemoveLastOwner(members, OWNER, 'ADMIN', 'ACTIVE')).toBe(true);
    expect(wouldRemoveLastOwner(members, OWNER, 'OWNER', 'DISABLED')).toBe(true);
    expect(wouldRemoveLastOwner([OWNER, OWNER_2], OWNER, 'ADMIN', 'ACTIVE')).toBe(false);
    expect(wouldRemoveLastOwner(members, OWNER, 'OWNER', 'ACTIVE')).toBe(false);
  });

  it('explains no-op and protected membership changes', () => {
    const members = [OWNER, ADMIN];

    expect(membershipChangeError(members, OWNER, 'OWNER', 'ACTIVE')).toBe(
      'Aucune modification à enregistrer.',
    );
    expect(membershipChangeError(members, OWNER, 'ADMIN', 'ACTIVE')).toBe(
      'L’organisation doit conserver au moins un propriétaire actif.',
    );
    expect(membershipChangeError(members, ADMIN, 'ANALYST', 'ACTIVE')).toBeNull();
    expect(membershipChangeError([OWNER, OWNER_2], OWNER_2, 'ADMIN', 'ACTIVE')).toBeNull();
  });
});
