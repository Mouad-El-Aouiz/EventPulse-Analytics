import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, ApiNetworkError } from '@/lib/api/errors';
import { emitSessionExpired, subscribeToSessionExpired } from '@/lib/api/session-events';
import { useSessionStore } from '@/stores/session.store';
import {
  AUTH_USER,
  LOGIN_RESPONSE,
  ME_RESPONSE,
  ORGANIZATION_ALPHA,
  ORGANIZATION_BETA,
  SWITCH_RESPONSE,
} from '@/test/auth-fixtures';
import type { AuthGateway } from './auth.gateway';
import { createSessionManager } from './session-manager';

function createHarness(overrides: Partial<AuthGateway> = {}) {
  let token: string | null = null;
  const queryCache = { clear: vi.fn() };
  const gateway: AuthGateway = {
    login: vi.fn(async () => LOGIN_RESPONSE),
    fetchMe: vi.fn(async () => ME_RESPONSE),
    logout: vi.fn(async () => undefined),
    fetchSessions: vi.fn(async () => []),
    revokeSession: vi.fn(async () => undefined),
    logoutAll: vi.fn(async () => undefined),
    switchOrganization: vi.fn(async () => SWITCH_RESPONSE),
    refreshSession: vi.fn(async () => ({
      status: 'refreshed' as const,
      accessToken: LOGIN_RESPONSE.accessToken,
    })),
    getAccessToken: vi.fn(() => token),
    acceptInvitation: vi.fn().mockResolvedValue(LOGIN_RESPONSE),
    setAccessToken: vi.fn((nextToken: string | null) => {
      token = nextToken;
    }),
    ...overrides,
  };
  const manager = createSessionManager({ gateway, store: useSessionStore, queryCache });

  return {
    gateway,
    manager,
    queryCache,
    getToken: () => token,
  };
}

describe('session manager', () => {
  beforeEach(() => {
    useSessionStore.getState().markUnauthenticated();
  });

  it('restores a session from the refresh cookie and loads the full profile', async () => {
    const harness = createHarness();

    await harness.manager.initialize();

    expect(harness.gateway.refreshSession).toHaveBeenCalledTimes(1);
    expect(harness.gateway.fetchMe).toHaveBeenCalledTimes(1);
    expect(useSessionStore.getState()).toMatchObject({
      status: 'authenticated',
      user: ME_RESPONSE.user,
      activeOrganization: ORGANIZATION_ALPHA,
      organizations: ME_RESPONSE.organizations,
    });
  });

  it('shares one initialization between concurrent callers', async () => {
    const harness = createHarness();

    await Promise.all([harness.manager.initialize(), harness.manager.initialize()]);

    expect(harness.gateway.refreshSession).toHaveBeenCalledTimes(1);
    expect(harness.gateway.fetchMe).toHaveBeenCalledTimes(1);
  });

  it('becomes unauthenticated when the refresh cookie is refused', async () => {
    const harness = createHarness({
      refreshSession: vi.fn(async () => ({ status: 'unauthenticated' as const })),
    });

    await harness.manager.initialize();

    expect(harness.gateway.fetchMe).not.toHaveBeenCalled();
    expect(harness.gateway.setAccessToken).toHaveBeenCalledWith(null);
    expect(harness.queryCache.clear).toHaveBeenCalledTimes(1);
    expect(useSessionStore.getState().status).toBe('unauthenticated');
  });

  it('surfaces network errors during refresh initialization without pretending the session is valid', async () => {
    const harness = createHarness({
      refreshSession: vi.fn(async () => ({
        status: 'unavailable' as const,
        error: new ApiNetworkError(),
      })),
    });

    await harness.manager.initialize();

    const state = useSessionStore.getState();

    expect(state.status).toBe('error');
    expect(state.error).toContain('Impossible de joindre le serveur');
    expect(harness.gateway.fetchMe).not.toHaveBeenCalled();
    expect(harness.queryCache.clear).not.toHaveBeenCalled();
  });

  it('surfaces network errors while loading the profile', async () => {
    const harness = createHarness({
      fetchMe: vi.fn(async () => {
        throw new ApiNetworkError();
      }),
    });

    await harness.manager.initialize();

    expect(useSessionStore.getState().status).toBe('error');
    expect(useSessionStore.getState().error).toContain('Impossible de joindre le serveur');
  });

  it('clears the session when the profile request is rejected', async () => {
    const harness = createHarness({
      fetchMe: vi.fn(async () => {
        throw new ApiError({
          status: 401,
          code: 'AUTH_TOKEN_INVALID',
          title: 'Unauthorized',
        });
      }),
    });

    await harness.manager.initialize();

    expect(useSessionStore.getState().status).toBe('unauthenticated');
    expect(harness.gateway.setAccessToken).toHaveBeenCalledWith(null);
    expect(harness.queryCache.clear).toHaveBeenCalledTimes(1);
  });

  it('logs in, stores the access token in memory, and loads the profile', async () => {
    const harness = createHarness();

    await harness.manager.login({ email: AUTH_USER.email, password: 'secret' });

    expect(harness.gateway.login).toHaveBeenCalledWith({
      email: AUTH_USER.email,
      password: 'secret',
    });
    expect(harness.gateway.setAccessToken).toHaveBeenCalledWith(LOGIN_RESPONSE.accessToken);
    expect(harness.gateway.fetchMe).toHaveBeenCalledTimes(1);
    expect(harness.queryCache.clear).toHaveBeenCalledTimes(1);
    expect(harness.getToken()).toBe(LOGIN_RESPONSE.accessToken);
    expect(useSessionStore.getState().status).toBe('authenticated');
  });

  it('keeps the user unauthenticated when login credentials are rejected', async () => {
    const error = new ApiError({
      status: 401,
      code: 'AUTH_INVALID_CREDENTIALS',
      title: 'Invalid credentials',
    });
    const harness = createHarness({
      login: vi.fn(async () => {
        throw error;
      }),
    });

    await expect(harness.manager.login({ email: AUTH_USER.email, password: 'wrong' })).rejects.toBe(
      error,
    );

    expect(harness.gateway.fetchMe).not.toHaveBeenCalled();
    expect(harness.getToken()).toBeNull();
    expect(useSessionStore.getState().status).toBe('unauthenticated');
  });

  it('revokes a newly created server session when profile loading fails after login', async () => {
    const error = new ApiNetworkError();
    const harness = createHarness({
      fetchMe: vi.fn(async () => {
        throw error;
      }),
    });

    await expect(
      harness.manager.login({ email: AUTH_USER.email, password: 'secret' }),
    ).rejects.toBe(error);

    expect(harness.gateway.logout).toHaveBeenCalledTimes(1);
    expect(harness.getToken()).toBeNull();
    expect(harness.queryCache.clear).toHaveBeenCalledTimes(1);
    expect(useSessionStore.getState().status).toBe('unauthenticated');
  });

  it('logs out through the server and clears local state and cache', async () => {
    const harness = createHarness();
    useSessionStore.getState().markAuthenticated(ME_RESPONSE);
    harness.gateway.setAccessToken('existing-token');

    await harness.manager.logout();

    expect(harness.gateway.logout).toHaveBeenCalledTimes(1);
    expect(harness.getToken()).toBeNull();
    expect(harness.queryCache.clear).toHaveBeenCalledTimes(1);
    expect(useSessionStore.getState().status).toBe('unauthenticated');
  });

  it('still clears local state when the server session is already expired', async () => {
    const harness = createHarness({
      logout: vi.fn(async () => {
        throw new ApiError({
          status: 401,
          code: 'AUTH_SESSION_EXPIRED',
          title: 'Session expired',
        });
      }),
    });
    useSessionStore.getState().markAuthenticated(ME_RESPONSE);
    harness.gateway.setAccessToken('expired-token');

    await expect(harness.manager.logout()).resolves.toBeUndefined();

    expect(harness.getToken()).toBeNull();
    expect(harness.queryCache.clear).toHaveBeenCalledTimes(1);
    expect(useSessionStore.getState().status).toBe('unauthenticated');
  });

  it('switches organization, updates the session, and invalidates the query cache', async () => {
    const harness = createHarness();
    useSessionStore.getState().markAuthenticated(ME_RESPONSE);

    await harness.manager.switchOrganization(ORGANIZATION_BETA.id);

    expect(harness.gateway.switchOrganization).toHaveBeenCalledWith(ORGANIZATION_BETA.id);
    expect(harness.getToken()).toBe(SWITCH_RESPONSE.accessToken);
    expect(harness.queryCache.clear).toHaveBeenCalledTimes(1);

    const state = useSessionStore.getState();

    expect(state.status).toBe('authenticated');
    expect(state.activeOrganization).toEqual({ ...ORGANIZATION_BETA, role: 'ADMIN' });
    expect(state.organizations).toEqual([
      ORGANIZATION_ALPHA,
      { ...ORGANIZATION_BETA, role: 'ADMIN' },
    ]);
  });

  it('rejects an organization outside the hydrated membership list', async () => {
    const harness = createHarness();
    useSessionStore.getState().markAuthenticated(ME_RESPONSE);

    await expect(harness.manager.switchOrganization('unknown-organization')).rejects.toThrow(
      'not available',
    );

    expect(harness.gateway.switchOrganization).not.toHaveBeenCalled();
  });

  it('clears the session when the API reports expiration', () => {
    const harness = createHarness();
    useSessionStore.getState().markAuthenticated(ME_RESPONSE);
    harness.gateway.setAccessToken('active-token');

    harness.manager.handleSessionExpired();

    expect(harness.getToken()).toBeNull();
    expect(harness.queryCache.clear).toHaveBeenCalledTimes(1);
    expect(useSessionStore.getState().status).toBe('unauthenticated');
  });

  it('routes client expiration events to the session manager', () => {
    const harness = createHarness();
    useSessionStore.getState().markAuthenticated(ME_RESPONSE);
    harness.gateway.setAccessToken('active-token');
    const unsubscribe = subscribeToSessionExpired(() => {
      harness.manager.handleSessionExpired();
    });

    emitSessionExpired();
    unsubscribe();

    expect(harness.getToken()).toBeNull();
    expect(useSessionStore.getState().status).toBe('unauthenticated');
  });
});
