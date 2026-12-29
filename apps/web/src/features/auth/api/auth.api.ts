
import { apiClient } from '@/lib/api/client';
import type { ApiResponse } from '@/lib/api/types';
import type { AuthResponse, LoginCredentials, MeResponse } from '../auth.types';

interface AuthApiClient {
  request<T>(path: string, options?: Parameters<typeof apiClient.request>[1]): Promise<T>;
}

export interface AcceptInvitationPayload {
  token: string;
  password: string;
  displayName?: string;
}

export interface ResetPasswordPayload {
  token: string;
  newPassword: string;
}

export interface AuthApi {
  login: (credentials: LoginCredentials) => Promise<AuthResponse>;
  acceptInvitation: (payload: AcceptInvitationPayload) => Promise<AuthResponse>;
  fetchMe: () => Promise<MeResponse>;
  logout: () => Promise<void>;
  switchOrganization: (organizationId: string) => Promise<AuthResponse>;
  requestPasswordReset: (email: string) => Promise<void>;
  resetPassword: (payload: ResetPasswordPayload) => Promise<void>;
}

export function createAuthApi(client: AuthApiClient = apiClient): AuthApi {
  return {
    async login(credentials) {
      const response = await client.request<ApiResponse<AuthResponse>>('/auth/login', {
        method: 'POST',
        body: credentials,
      });

      return response.data;
    },

    async acceptInvitation(payload) {
      const response = await client.request<ApiResponse<AuthResponse>>(
        '/invitations/accept-token',
        {
          method: 'POST',
          body: payload,
        },
      );

      return response.data;
    },

    async fetchMe() {
      const response = await client.request<ApiResponse<MeResponse>>('/auth/me');

      return response.data;
    },

    async logout() {
      await client.request<void>('/auth/logout', { method: 'POST' });
    },

    async switchOrganization(organizationId) {
      const response = await client.request<ApiResponse<AuthResponse>>(
        '/auth/switch-organization',
        {
          method: 'POST',
          body: { organizationId },
        },
      );

      return response.data;
    },

    async requestPasswordReset(email) {
      await client.request<void>('/auth/password/forgot', {
        method: 'POST',
        body: { email },
      });
    },

    async resetPassword(payload) {
      await client.request<void>('/auth/password/reset', {
        method: 'POST',
        body: payload,
      });
    },
  };
}

export const authApi = createAuthApi();
