import { queryClient } from '@/lib/api/query-client';
import { ApiError } from '@/lib/api/errors';
import type { SessionState } from '@/stores/session.store';
import { useSessionStore } from '@/stores/session.store';
import type { AuthResponse, LoginCredentials, MeResponse } from '../auth.types';
import { getSessionErrorMessage } from '../utils/auth-errors';
import { authGateway, type AuthGateway } from './auth.gateway';
import type { AcceptInvitationPayload, AuthSession } from '../api/auth.api';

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
  fetchSessions: () => Promise<AuthSession[]>;
  revokeSession: (sessionId: string) => Promise<void>;
  logoutAll: () => Promise<void>;
  switchOrganization: (organizationId: string) => Promise<void>;
  handleSessionExpired: () => void;
  acceptInvitation: (payload: AcceptInvitationPayload) => Promise<void>;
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

  async function fetchSessions(): Promise<AuthSession[]> {
    return gateway.fetchSessions();
  }

  async function revokeSession(sessionId: string): Promise<void> {
    const sessions = await gateway.fetchSessions();
    const sessionToRevoke = sessions.find((session) => session.id === sessionId);

    if (!sessionToRevoke) {
      throw new Error('The requested session was not found.');
    }

    await gateway.revokeSession(sessionId);

    if (sessionToRevoke.current) {
      gateway.setAccessToken(null);
      queryCache.clear();
      store.getState().markUnauthenticated();
    }
  }

  async function logoutAll(): Promise<void> {
    await gateway.logoutAll();

    gateway.setAccessToken(null);
    queryCache.clear();
    store.getState().markUnauthenticated();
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

  async function acceptInvitation(payload: AcceptInvitationPayload): Promise<void> {
    const previousAccessToken = gateway.getAccessToken();

    gateway.setAccessToken(null);

    let response: AuthResponse;

    try {
      response = await gateway.acceptInvitation(payload);
    } catch (error) {
      gateway.setAccessToken(previousAccessToken);
      throw error;
    }

    gateway.setAccessToken(response.accessToken);

    // L'invitation est désormais acceptée côté serveur.
    // On ne doit plus restaurer l'ancienne identité en cas d'échec.
    queryCache.clear();
    store.getState().markLoading();

    try {
      const session = await gateway.fetchMe();
      store.getState().markAuthenticated(session);
    } catch {
      // Le compte existe et l'invitation est consommée.
      // On conserve la nouvelle session pour permettre une nouvelle initialisation.
      store
        .getState()
        .markError(
          'Votre invitation a été acceptée, mais le chargement de votre profil a échoué. Vous pouvez réessayer ou vous connecter.',
        );

      throw new Error('INVITATION_ACCEPTED_SESSION_UNAVAILABLE');
    }
  }

  return {
    initialize,
    retryInitialization,
    login,
    logout,
    fetchSessions,
    revokeSession,
    logoutAll,
    switchOrganization,
    handleSessionExpired,
    acceptInvitation,
  };
}

export const sessionManager = createSessionManager({
  gateway: authGateway,
  store: useSessionStore,
  queryCache: queryClient,
});
