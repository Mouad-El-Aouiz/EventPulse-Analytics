import { describe, expect, it } from 'vitest';
import { ME_RESPONSE } from '@/test/auth-fixtures';
import { useSessionStore } from './session.store';

describe('session store', () => {
  it('moves between loading, authenticated, error, and unauthenticated states', () => {
    const store = useSessionStore.getState();

    store.markLoading();
    expect(useSessionStore.getState()).toMatchObject({
      status: 'loading',
      user: null,
      activeOrganization: null,
      organizations: [],
      error: null,
    });

    store.markAuthenticated(ME_RESPONSE);
    expect(useSessionStore.getState()).toMatchObject({
      status: 'authenticated',
      user: ME_RESPONSE.user,
      activeOrganization: ME_RESPONSE.activeOrganization,
      organizations: ME_RESPONSE.organizations,
      error: null,
    });

    store.markError('Session unavailable');
    expect(useSessionStore.getState()).toMatchObject({
      status: 'error',
      user: null,
      activeOrganization: null,
      organizations: [],
      error: 'Session unavailable',
    });

    store.markUnauthenticated();
    expect(useSessionStore.getState()).toMatchObject({
      status: 'unauthenticated',
      user: null,
      activeOrganization: null,
      organizations: [],
      error: null,
    });
  });
});
