// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { MembershipView } from '@/features/organizations/organizations.types';
import { MemberEditDialog } from './member-edit-dialog';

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

const OWNER = member({ id: 'm-owner', userId: 'u-owner', role: 'OWNER' });
const OWNER_2 = member({ id: 'm-owner-2', userId: 'u-owner-2', role: 'OWNER' });
const ADMIN = member({ id: 'm-admin', userId: 'u-admin', role: 'ADMIN' });

function renderDialog(
  target: MembershipView,
  members: MembershipView[],
  actorRole: 'OWNER' | 'ADMIN',
) {
  const onSave = vi.fn();

  render(
    <MemberEditDialog
      member={target}
      members={members}
      actorRole={actorRole}
      currentUserId="u-admin"
      isSubmitting={false}
      error={null}
      onSave={onSave}
      onClose={vi.fn()}
    />,
  );

  return { onSave };
}

describe('MemberEditDialog', () => {
  it('blocks demoting the last active owner', () => {
    const { onSave } = renderDialog(OWNER, [OWNER, ADMIN], 'OWNER');

    fireEvent.change(screen.getByLabelText(/^Rôle/), { target: { value: 'ADMIN' } });

    expect(screen.getByText(/doit conserver au moins un propriétaire actif/)).toBeTruthy();

    const save = screen.getByRole('button', { name: 'Enregistrer' }) as HTMLButtonElement;
    expect(save.disabled).toBe(true);
    expect(onSave).not.toHaveBeenCalled();
  });

  it('sends only the changed role when another owner remains', () => {
    const { onSave } = renderDialog(OWNER_2, [OWNER, OWNER_2, ADMIN], 'OWNER');

    fireEvent.change(screen.getByLabelText(/^Rôle/), { target: { value: 'ADMIN' } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }));

    expect(onSave).toHaveBeenCalledWith('m-owner-2', { role: 'ADMIN' });
  });

  it('does not expose the owner role to an administrator', () => {
    renderDialog(ADMIN, [OWNER, ADMIN], 'ADMIN');

    const roleSelect = screen.getByLabelText(/^Rôle/) as HTMLSelectElement;
    const values = Array.from(roleSelect.options).map((option) => option.value);

    expect(values).toEqual(['ADMIN', 'EVENT_MANAGER', 'ANALYST', 'VIEWER']);
  });

  it('disables saving when nothing changed', () => {
    renderDialog(ADMIN, [OWNER, ADMIN], 'ADMIN');

    expect(
      (screen.getByRole('button', { name: 'Enregistrer' }) as HTMLButtonElement).disabled,
    ).toBe(true);
  });
});
