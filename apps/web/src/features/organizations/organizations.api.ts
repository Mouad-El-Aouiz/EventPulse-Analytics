import { apiClient, type ApiRequestOptions } from '@/lib/api/client';
import type { ApiCollectionResponse, ApiResponse } from '@/lib/api/types';
import type {
  ApiKeyCreatePayload,
  ApiKeyView,
  CreatedApiKeyView,
  InvitationCreatePayload,
  InvitationView,
  MembershipUpdatePayload,
  MembershipView,
  OrganizationUpdatePayload,
  OrganizationView,
  RotatedApiKeyView,
} from './organizations.types';

interface OrganizationsApiClient {
  request<T>(path: string, options?: ApiRequestOptions): Promise<T>;
}

export interface OrganizationsApi {
  getCurrent: (signal?: AbortSignal) => Promise<OrganizationView>;
  updateCurrent: (payload: OrganizationUpdatePayload) => Promise<OrganizationView>;
  listMembers: (signal?: AbortSignal) => Promise<MembershipView[]>;
  updateMember: (membershipId: string, payload: MembershipUpdatePayload) => Promise<MembershipView>;
  removeMember: (membershipId: string) => Promise<void>;
  listInvitations: (signal?: AbortSignal) => Promise<InvitationView[]>;
  createInvitation: (payload: InvitationCreatePayload) => Promise<InvitationView>;
  revokeInvitation: (invitationId: string) => Promise<void>;
  listApiKeys: (signal?: AbortSignal) => Promise<ApiKeyView[]>;
  createApiKey: (payload: ApiKeyCreatePayload) => Promise<CreatedApiKeyView>;
  revokeApiKey: (keyId: string) => Promise<void>;
  rotateApiKey: (keyId: string) => Promise<RotatedApiKeyView>;
  resendInvitation: (invitationId: string) => Promise<InvitationView>;
}

export function createOrganizationsApi(
  client: OrganizationsApiClient = apiClient,
): OrganizationsApi {
  return {
    async getCurrent(signal) {
      const response = await client.request<ApiResponse<OrganizationView>>(
        '/organizations/current',
        {
          signal,
        },
      );

      return response.data;
    },
    async updateCurrent(payload) {
      const response = await client.request<ApiResponse<OrganizationView>>(
        '/organizations/current',
        {
          method: 'PATCH',
          body: payload,
        },
      );

      return response.data;
    },
    async listMembers(signal) {
      const response = await client.request<ApiCollectionResponse<MembershipView>>(
        '/organizations/current/members',
        { signal },
      );

      return response.data;
    },
    async updateMember(membershipId, payload) {
      const response = await client.request<ApiResponse<MembershipView>>(
        `/organizations/current/members/${membershipId}`,
        { method: 'PATCH', body: payload },
      );

      return response.data;
    },
    async removeMember(membershipId) {
      await client.request<void>(`/organizations/current/members/${membershipId}`, {
        method: 'DELETE',
      });
    },
    async listInvitations(signal) {
      const response = await client.request<ApiCollectionResponse<InvitationView>>(
        '/organizations/current/invitations',
        { signal },
      );

      return response.data;
    },
    async createInvitation(payload) {
      const response = await client.request<ApiResponse<InvitationView>>(
        '/organizations/current/invitations',
        { method: 'POST', body: payload },
      );

      return response.data;
    },
    async revokeInvitation(invitationId) {
      await client.request<void>(`/organizations/current/invitations/${invitationId}`, {
        method: 'DELETE',
      });
    },
    async resendInvitation(invitationId) {
      const response = await client.request<ApiResponse<InvitationView>>(
        `/organizations/current/invitations/${invitationId}/resend`,
        { method: 'POST', body: {} },
      );

      return response.data;
    },
    async listApiKeys(signal) {
      const response = await client.request<ApiCollectionResponse<ApiKeyView>>(
        '/organizations/current/api-keys',
        { signal },
      );

      return response.data;
    },
    async createApiKey(payload) {
      const response = await client.request<ApiResponse<CreatedApiKeyView>>(
        '/organizations/current/api-keys',
        { method: 'POST', body: payload },
      );

      return response.data;
    },
    async revokeApiKey(keyId) {
      await client.request<void>(`/organizations/current/api-keys/${keyId}/revoke`, {
        method: 'POST',
      });
    },
    async rotateApiKey(keyId) {
      const response = await client.request<ApiResponse<RotatedApiKeyView>>(
        `/organizations/current/api-keys/${keyId}/rotate`,
        { method: 'POST', body: {} },
      );

      return response.data;
    },
  };
}

export const organizationsApi = createOrganizationsApi();
