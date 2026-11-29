import { queryClient } from '@/lib/api/query-client';
import { ApiError } from '@/lib/api/errors';
import type { SessionState } from '@/stores/session.store';
import { useSessionStore } from '@/stores/session.store';
import type { AuthResponse, LoginCredentials, MeResponse } from '../auth.types';
import { getSessionErrorMessage } from '../utils/auth-errors';
import { authGateway, type AuthGateway } from './auth.gateway';

export interface SessionStateReader {
  getState(): SessionState;
}

export interface QueryCachePort {
  clear(): void;
}

export interface SessionManagerDependencies {
  gateway: AuthGateway;
  store: SessionStateReader;
  queryCache: QueryCachePort;
}

export interface SessionManager {
  initialize: () => Promise<void>;
  retryInitialization: () => Promise<void>;
  login: (credentials: LoginCredentials) => Promise<void>;
  logout: () => Promise<void>;
  switchOrganization: (organizationId: string) => Promise<void>;
  handleSessionExpired: () => void;
}

function isAuthenticationFailure(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 401 || error.status === 403);
}

function withActiveOrganization(
  session: MeResponse,
  organization: AuthResponse['activeOrganization'],
): MeResponse {
  const exists = session.organizations.some((item) => item.id === organization.id);

  return {
    user: session.user,
    activeOrganization: organization,
    organizations: exists
      ? session.organizations.map((item) => (item.id === organization.id ? organization : item))
      : [...session.organizations, organization],
  };
}

export function createSessionManager({
  gateway,
  store,
  queryCache,
}: SessionManagerDependencies): SessionManager {
  let initialization: Promise<void> | null = null;

  async function bootstrap(): Promise<void> {
    store.getState().markLoading();

    if (gateway.getAccessToken() === null) {
      const refresh = await gateway.refreshSession();

      if (refresh.status === 'unauthenticated') {
        gateway.setAccessToken(null);
        queryCache.clear();
        store.getState().markUnauthenticated();
        return;
      }

      if (refresh.status === 'unavailable') {
        store.getState().markError(getSessionErrorMessage(refresh.error));
        return;
      }
    }

    try {
      const session = await gateway.fetchMe();
      store.getState().markAuthenticated(session);
    } catch (error) {
      if (isAuthenticationFailure(error)) {
        gateway.setAccessToken(null);
        queryCache.clear();
        store.getState().markUnauthenticated();
        return;
      }

      store.getState().markError(getSessionErrorMessage(error));
    }
  }

  function initialize(): Promise<void> {
    initialization ??= bootstrap();

    return initialization;
  }

  function retryInitialization(): Promise<void> {
    initialization = bootstrap();

    return initialization;
  }

  async function login(credentials: LoginCredentials): Promise<void> {
    const response = await gateway.login(credentials);
    gateway.setAccessToken(response.accessToken);

    try {
      const session = await gateway.fetchMe();
      queryCache.clear();
      store.getState().markAuthenticated(session);
    } catch (error) {
      try {
        await gateway.logout();
      } catch {
        // The local session must still be cleared even when the server is unreachable.
      }

      gateway.setAccessToken(null);
      queryCache.clear();
      store.getState().markUnauthenticated();
      throw error;
    }
  }

  async function logout(): Promise<void> {
    try {
      await gateway.logout();
    } catch {
      // Logging out locally must not depend on the server session still being valid.
    } finally {
      gateway.setAccessToken(null);
      queryCache.clear();
      store.getState().markUnauthenticated();
    }
  }

  async function switchOrganization(organizationId: string): Promise<void> {
    const current = store.getState();

    if (
      current.status !== 'authenticated' ||
      current.user === null ||
      current.activeOrganization === null
    ) {
      throw new Error('An authenticated session is required to switch organization.');
    }

    if (!current.organizations.some((organization) => organization.id === organizationId)) {
      throw new Error('The requested organization is not available.');
    }

    const response = await gateway.switchOrganization(organizationId);
    gateway.setAccessToken(response.accessToken);

    const session = withActiveOrganization(
      {
        user: response.user,
        activeOrganization: current.activeOrganization,
        organizations: current.organizations,
      },
      response.activeOrganization,
    );

    store.getState().markAuthenticated(session);
    queryCache.clear();
  }

  function handleSessionExpired(): void {
    gateway.setAccessToken(null);
    queryCache.clear();
    store.getState().markUnauthenticated();
  }

  return {
    initialize,
    retryInitialization,
    login,
    logout,
    switchOrganization,
    handleSessionExpired,
  };
}

export const sessionManager = createSessionManager({
  gateway: authGateway,
  store: useSessionStore,
  queryCache: queryClient,
});
