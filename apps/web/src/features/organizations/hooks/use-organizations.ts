import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { organizationsApi, type OrganizationsApi } from '../organizations.api';
import type {
  ApiKeyCreatePayload,
  InvitationCreatePayload,
  MembershipUpdatePayload,
  OrganizationUpdatePayload,
} from '../organizations.types';
import { organizationKeys } from '../organizations.keys';

export function useCurrentOrganizationQuery(
  organizationId: string,
  enabled: boolean,
  api: OrganizationsApi = organizationsApi,
) {
  return useQuery({
    queryKey: organizationKeys.current(organizationId),
    queryFn: ({ signal }) => api.getCurrent(signal),
    enabled: organizationId.length > 0 && enabled,
  });
}

export function useMembersQuery(
  organizationId: string,
  enabled: boolean,
  api: OrganizationsApi = organizationsApi,
) {
  return useQuery({
    queryKey: organizationKeys.members(organizationId),
    queryFn: ({ signal }) => api.listMembers(signal),
    enabled: organizationId.length > 0 && enabled,
  });
}

export function useInvitationsQuery(
  organizationId: string,
  enabled: boolean,
  api: OrganizationsApi = organizationsApi,
) {
  return useQuery({
    queryKey: organizationKeys.invitations(organizationId),
    queryFn: ({ signal }) => api.listInvitations(signal),
    enabled: organizationId.length > 0 && enabled,
  });
}

export function useApiKeysQuery(
  organizationId: string,
  enabled: boolean,
  api: OrganizationsApi = organizationsApi,
) {
  return useQuery({
    queryKey: organizationKeys.apiKeys(organizationId),
    queryFn: ({ signal }) => api.listApiKeys(signal),
    enabled: organizationId.length > 0 && enabled,
  });
}

export function useUpdateOrganizationMutation(
  organizationId: string,
  api: OrganizationsApi = organizationsApi,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: OrganizationUpdatePayload) => api.updateCurrent(payload),
    onSuccess: async (organization) => {
      queryClient.setQueryData(organizationKeys.current(organizationId), organization);
      await queryClient.invalidateQueries({ queryKey: organizationKeys.root(organizationId) });
    },
  });
}

export function useUpdateMemberMutation(
  organizationId: string,
  api: OrganizationsApi = organizationsApi,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      membershipId,
      payload,
    }: {
      membershipId: string;
      payload: MembershipUpdatePayload;
    }) => api.updateMember(membershipId, payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: organizationKeys.members(organizationId) });
    },
  });
}

export function useRemoveMemberMutation(
  organizationId: string,
  api: OrganizationsApi = organizationsApi,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (membershipId: string) => api.removeMember(membershipId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: organizationKeys.members(organizationId) });
    },
  });
}

export function useCreateInvitationMutation(
  organizationId: string,
  api: OrganizationsApi = organizationsApi,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: InvitationCreatePayload) => api.createInvitation(payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: organizationKeys.invitations(organizationId),
      });
    },
  });
}

export function useRevokeInvitationMutation(
  organizationId: string,
  api: OrganizationsApi = organizationsApi,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (invitationId: string) => api.revokeInvitation(invitationId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: organizationKeys.invitations(organizationId),
      });
    },
  });
}

export function useCreateApiKeyMutation(
  organizationId: string,
  api: OrganizationsApi = organizationsApi,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: ApiKeyCreatePayload) => api.createApiKey(payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: organizationKeys.apiKeys(organizationId) });
    },
  });
}

export function useRevokeApiKeyMutation(
  organizationId: string,
  api: OrganizationsApi = organizationsApi,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (keyId: string) => api.revokeApiKey(keyId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: organizationKeys.apiKeys(organizationId) });
    },
  });
}

export function useRotateApiKeyMutation(
  organizationId: string,
  api: OrganizationsApi = organizationsApi,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (keyId: string) => api.rotateApiKey(keyId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: organizationKeys.apiKeys(organizationId) });
    },
  });
}

export function useResendInvitationMutation(
  organizationId: string,
  api: OrganizationsApi = organizationsApi,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (invitationId: string) => api.resendInvitation(invitationId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: organizationKeys.invitations(organizationId),
      });
    },
  });
}
