// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { useSessionStore } from '@/stores/session.store';
import { ME_RESPONSE } from '@/test/auth-fixtures';
import { GuestOnlyRoute } from './guest-only-route';
import { ProtectedRoute } from './protected-route';

function LocationProbe() {
  const location = useLocation();

  return <div data-testid="location">{`${location.pathname}${location.search}`}</div>;
}

function renderProtected(initialEntry: string) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route element={<ProtectedRoute />}>
          <Route path="/private" element={<div>private content</div>} />
        </Route>
        <Route path="/login" element={<LocationProbe />} />
      </Routes>
    </MemoryRouter>,
  );
}

function renderGuest(initialEntry: string) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route element={<GuestOnlyRoute />}>
          <Route path="/login" element={<div>login form</div>} />
        </Route>
        <Route path="/private" element={<div>private content</div>} />
        <Route path="/" element={<div>home</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('route guards', () => {
  beforeEach(() => {
    useSessionStore.getState().markUnauthenticated();
  });

  afterEach(() => {
    cleanup();
  });

  it('redirects unauthenticated users to login with an internal returnTo', () => {
    renderProtected('/private?tab=1');

    expect(screen.getByTestId('location').textContent).toBe('/login?returnTo=%2Fprivate%3Ftab%3D1');
    expect(screen.queryByText('private content')).toBeNull();
  });

  it('blocks protected content while the session is loading', () => {
    useSessionStore.getState().markLoading();

    renderProtected('/private');

    expect(screen.getByRole('status').textContent).toContain('Vérification de votre session');
    expect(screen.queryByText('private content')).toBeNull();
  });

  it('shows a retry state when session initialization fails', () => {
    useSessionStore.getState().markError('Service indisponible');

    renderProtected('/private');

    expect(screen.getByText('Session indisponible')).toBeTruthy();
    expect(screen.getByText('Service indisponible')).toBeTruthy();
    expect(screen.queryByText('private content')).toBeNull();
  });

  it('renders protected content for an authenticated session', () => {
    useSessionStore.getState().markAuthenticated(ME_RESPONSE);

    renderProtected('/private');

    expect(screen.getByText('private content')).toBeTruthy();
  });

  it('shows the login route to unauthenticated users', () => {
    renderGuest('/login');

    expect(screen.getByText('login form')).toBeTruthy();
  });

  it('redirects authenticated users away from login to the safe returnTo', () => {
    useSessionStore.getState().markAuthenticated(ME_RESPONSE);

    renderGuest('/login?returnTo=%2Fprivate%3Ftab%3D1');

    expect(screen.getByText('private content')).toBeTruthy();
    expect(screen.queryByText('login form')).toBeNull();
  });

  it('refuses external returnTo destinations after login', () => {
    useSessionStore.getState().markAuthenticated(ME_RESPONSE);

    renderGuest(`/login?returnTo=${encodeURIComponent('https://evil.example/steal')}`);

    expect(screen.getByText('home')).toBeTruthy();
    expect(screen.queryByText('login form')).toBeNull();
  });
});
