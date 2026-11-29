// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useSessionStore } from '@/stores/session.store';
import { ME_RESPONSE } from '@/test/auth-fixtures';
import type { Role } from '@/types/domain';
import { App } from './App';

vi.mock('@/features/admin/pages/admin-members-page', () => ({
  AdminMembersPage: () => <div>administration des membres</div>,
}));
vi.mock('@/features/admin/pages/admin-settings-page', () => ({
  AdminSettingsPage: () => <div>paramètres de l’organisation</div>,
}));
vi.mock('@/features/admin/pages/admin-api-keys-page', () => ({
  AdminApiKeysPage: () => <div>clés d’api</div>,
}));
vi.mock('@/features/admin/pages/admin-audit-page', () => ({
  AdminAuditPage: () => <div>journal d’audit</div>,
}));
vi.mock('@/features/admin/pages/audit-log-detail-page', () => ({
  AuditLogDetailPage: () => <div>détail d’audit</div>,
}));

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

function renderRoute(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  useSessionStore.getState().markUnauthenticated();
});

afterEach(() => {
  cleanup();
  useSessionStore.getState().markUnauthenticated();
});

describe('administration routes', () => {
  it('renders the admin members route for an administrator', async () => {
    authenticate('ADMIN');

    renderRoute('/admin/members');

    expect(await screen.findByText('administration des membres')).toBeTruthy();
  });

  it('renders the audit detail route for an owner', async () => {
    authenticate('OWNER');

    renderRoute('/admin/audit/33333333-3333-4333-8333-333333333333');

    expect(await screen.findByText('détail d’audit')).toBeTruthy();
  });

  it('hides admin pages from a viewer', async () => {
    authenticate('VIEWER');

    renderRoute('/admin/api-keys');

    expect(await screen.findByText('Accès non autorisé')).toBeTruthy();
    expect(screen.queryByText('clés d’api')).toBeNull();
  });
});
