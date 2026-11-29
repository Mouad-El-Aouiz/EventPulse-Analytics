// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useSessionStore } from '@/stores/session.store';
import { ME_RESPONSE } from '@/test/auth-fixtures';
import { App } from './App';

vi.mock('@/features/overview/pages/overview-page', () => ({
  OverviewPage: () => <div>tableau de bord</div>,
}));

beforeEach(() => {
  useSessionStore.getState().markAuthenticated(ME_RESPONSE);
});

afterEach(() => {
  cleanup();
  useSessionStore.getState().markUnauthenticated();
});

describe('overview routing', () => {
  it('renders the protected overview route', async () => {
    render(
      <MemoryRouter initialEntries={['/overview']}>
        <App />
      </MemoryRouter>,
    );

    expect(await screen.findByText('tableau de bord')).toBeTruthy();
  });

  it('redirects the authenticated root route to the overview', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    );

    expect(await screen.findByText('tableau de bord')).toBeTruthy();
  });
});
