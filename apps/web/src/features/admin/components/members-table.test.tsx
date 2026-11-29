// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { MembershipView } from '@/features/organizations/organizations.types';
import { MembersTable } from './members-table';

afterEach(() => {
  cleanup();
});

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

const OWNER = member({ id: 'm-owner', userId: 'u-owner', role: 'OWNER', displayName: 'Owner' });
const OWNER_2 = member({
  id: 'm-owner-2',
  userId: 'u-owner-2',
  role: 'OWNER',
  displayName: 'Owner Two',
});
const VIEWER = member({ id: 'm-viewer', userId: 'u-viewer', displayName: 'Viewer' });

function renderTable(
  members: MembershipView[],
  actorRole: 'OWNER' | 'ADMIN',
  currentUserId = 'u-admin',
) {
  const onEdit = vi.fn();
  const onRemove = vi.fn();

  render(
    <MembersTable
      members={members}
      allMembers={members}
      currentUserId={currentUserId}
      actorRole={actorRole}
      onEdit={onEdit}
      onRemove={onRemove}
    />,
  );

  return { onEdit, onRemove };
}

describe('MembersTable', () => {
  it('protects the last active owner from edit and removal', () => {
    renderTable([OWNER, VIEWER], 'OWNER');

    expect(screen.getByText('Compte protégé')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Modifier Owner' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Retirer Owner' })).toBeNull();
  });

  it('does not let an administrator act on an owner', () => {
    renderTable([OWNER, OWNER_2], 'ADMIN');

    expect(screen.getAllByText('Réservé au propriétaire')).toHaveLength(2);
    expect(screen.queryByRole('button', { name: 'Modifier Owner' })).toBeNull();
  });

  it('exposes edit and removal actions on a manageable member', () => {
    const { onEdit, onRemove } = renderTable([OWNER, OWNER_2, VIEWER], 'OWNER');

    fireEvent.click(screen.getByRole('button', { name: 'Modifier Viewer' }));
    fireEvent.click(screen.getByRole('button', { name: 'Retirer Viewer' }));

    expect(onEdit).toHaveBeenCalledWith(VIEWER);
    expect(onRemove).toHaveBeenCalledWith(VIEWER);
  });
});
