import { apiClient } from '@/lib/api/client';
import type { RefreshSessionResult } from '@/lib/api/refresh';
import {
  authApi,
  type AcceptInvitationPayload,
  type AuthSession,
} from '../api/auth.api';
import type { AuthResponse, LoginCredentials, MeResponse } from '../auth.types';

export interface AuthGateway {
  login: (credentials: LoginCredentials) => Promise<AuthResponse>;
  fetchMe: () => Promise<MeResponse>;
  logout: () => Promise<void>;
  fetchSessions: () => Promise<AuthSession[]>;
  revokeSession: (sessionId: string) => Promise<void>;
  logoutAll: () => Promise<void>;
  switchOrganization: (organizationId: string) => Promise<AuthResponse>;
  refreshSession: () => Promise<RefreshSessionResult>;
  getAccessToken: () => string | null;
  setAccessToken: (token: string | null) => void;
  acceptInvitation: (payload: AcceptInvitationPayload) => Promise<AuthResponse>;
}

export const authGateway: AuthGateway = {
  login: (credentials) => authApi.login(credentials),
  fetchMe: () => authApi.fetchMe(),
  logout: () => authApi.logout(),
  fetchSessions: () => authApi.fetchSessions(),
  revokeSession: (sessionId) => authApi.revokeSession(sessionId),
  logoutAll: () => authApi.logoutAll(),
  switchOrganization: (organizationId) => authApi.switchOrganization(organizationId),
  refreshSession: () => apiClient.refreshSessionResult(),
  getAccessToken: () => apiClient.getAccessToken(),
  setAccessToken: (token) => {
    if (token === null) {
      apiClient.clearAccessToken();
      return;
    }

    apiClient.setAccessToken(token);
  },
  acceptInvitation: (payload) => authApi.acceptInvitation(payload),
};
