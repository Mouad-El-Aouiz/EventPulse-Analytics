// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useSessionStore } from '@/stores/session.store';
import { ME_RESPONSE } from '@/test/auth-fixtures';
import type { Role } from '@/types/domain';
import { RequireCapability } from '@/components/layout/route-guards';

function authenticate(role: Role): void {
  useSessionStore.getState().markAuthenticated({
    ...ME_RESPONSE,
    activeOrganization: { ...ME_RESPONSE.activeOrganization, role },
    organizations: ME_RESPONSE.organizations.map((organization) =>
      organization.id === ME_RESPONSE.activeOrganization.id
        ? { ...organization, role }
        : organization,
    ),
  });
}

function renderAdminRoute(role: Role) {
  authenticate(role);

  return render(
    <MemoryRouter>
      <RequireCapability capability="admin.members">
        <div>gestion des membres</div>
      </RequireCapability>
    </MemoryRouter>,
  );
}

describe('administration capability guard', () => {
  beforeEach(() => {
    useSessionStore.getState().markUnauthenticated();
  });

  afterEach(() => {
    cleanup();
    useSessionStore.getState().markUnauthenticated();
  });

  it('shows a forbidden page instead of admin content for a viewer', () => {
    renderAdminRoute('VIEWER');

    expect(screen.getByText('Accès non autorisé')).toBeTruthy();
    expect(screen.queryByText('gestion des membres')).toBeNull();
  });

  it('allows an administrator to reach the admin content', () => {
    renderAdminRoute('ADMIN');

    expect(screen.getByText('gestion des membres')).toBeTruthy();
    expect(screen.queryByText('Accès non autorisé')).toBeNull();
  });
});
