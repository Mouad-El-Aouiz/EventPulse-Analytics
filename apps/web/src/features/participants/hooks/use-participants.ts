import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { participantsApi, type ParticipantsApi } from '../participants.api';
import type {
  ParticipantListQuery,
  ParticipantRegistrationsQuery,
  ParticipantUpdatePayload,
  ParticipantWritePayload,
  ParticipantRegistrationCandidatesQuery,
} from '../participants.types';
import { participantKeys } from '../participants.keys';

const PAGE_SIZE = 20;
const REGISTRATIONS_PAGE_SIZE = 20;

export function useParticipantsQuery(
  organizationId: string,
  query: Omit<ParticipantListQuery, 'limit' | 'cursor'>,
  enabled: boolean,
  api: ParticipantsApi = participantsApi,
) {
  const request: ParticipantListQuery = { ...query, limit: PAGE_SIZE };

  return useInfiniteQuery({
    queryKey: participantKeys.list(organizationId, request),
    queryFn: ({ pageParam, signal }) =>
      api.list({ ...request, cursor: pageParam ?? undefined }, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.meta.nextCursor ?? undefined,
    enabled: organizationId.length > 0 && enabled,
  });
}

export function useParticipantSearchQuery(
  organizationId: string,
  query: ParticipantListQuery,
  enabled: boolean,
  api: ParticipantsApi = participantsApi,
) {
  return useQuery({
    queryKey: participantKeys.list(organizationId, query),
    queryFn: ({ signal }) => api.list(query, signal),
    enabled: organizationId.length > 0 && enabled,
    select: (response) => response.data,
  });
}

export function useParticipantRegistrationCandidatesQuery(
  organizationId: string,
  query: ParticipantRegistrationCandidatesQuery,
  enabled: boolean,
  api: ParticipantsApi = participantsApi,
) {
  return useQuery({
    queryKey: participantKeys.registrationCandidates(organizationId, query),
    queryFn: ({ signal }) => api.listRegistrationCandidates(query, signal),
    enabled: organizationId.length > 0 && enabled,
    select: (response) => response.data,
  });
}

export function useParticipantQuery(
  organizationId: string,
  participantId: string,
  api: ParticipantsApi = participantsApi,
) {
  return useQuery({
    queryKey: participantKeys.detail(organizationId, participantId),
    queryFn: ({ signal }) => api.get(participantId, signal),
    enabled: organizationId.length > 0 && participantId.length > 0,
  });
}

export function useParticipantRegistrationsQuery(
  organizationId: string,
  participantId: string,
  query: Omit<ParticipantRegistrationsQuery, 'limit' | 'cursor'>,
  enabled: boolean,
  api: ParticipantsApi = participantsApi,
) {
  const request: ParticipantRegistrationsQuery = { ...query, limit: REGISTRATIONS_PAGE_SIZE };

  return useInfiniteQuery({
    queryKey: participantKeys.registrations(organizationId, participantId, request),
    queryFn: ({ pageParam, signal }) =>
      api.listRegistrations(participantId, { ...request, cursor: pageParam ?? undefined }, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.meta.nextCursor ?? undefined,
    enabled: organizationId.length > 0 && participantId.length > 0 && enabled,
  });
}

export function useCreateParticipantMutation(
  organizationId: string,
  api: ParticipantsApi = participantsApi,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: ParticipantWritePayload) => api.create(payload),
    onSuccess: async (participant) => {
      queryClient.setQueryData(participantKeys.detail(organizationId, participant.id), participant);
      await queryClient.invalidateQueries({ queryKey: participantKeys.root(organizationId) });
    },
  });
}

export function useUpdateParticipantMutation(
  organizationId: string,
  participantId: string,
  api: ParticipantsApi = participantsApi,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: ParticipantUpdatePayload) => api.update(participantId, payload),
    onSuccess: async (participant) => {
      queryClient.setQueryData(participantKeys.detail(organizationId, participantId), participant);
      await queryClient.invalidateQueries({ queryKey: participantKeys.root(organizationId) });
    },
  });
}

export function useDeleteParticipantMutation(
  organizationId: string,
  api: ParticipantsApi = participantsApi,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (participantId: string) => api.remove(participantId),
    onSuccess: async (_result, participantId) => {
      queryClient.removeQueries({
        queryKey: participantKeys.detail(organizationId, participantId),
      });
      await queryClient.invalidateQueries({ queryKey: participantKeys.root(organizationId) });
    },
  });
}

export function useAnonymizeParticipantMutation(
  organizationId: string,
  participantId: string,
  api: ParticipantsApi = participantsApi,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => api.anonymize(participantId),
    onSuccess: async (participant) => {
      queryClient.setQueryData(participantKeys.detail(organizationId, participantId), participant);
      await queryClient.invalidateQueries({ queryKey: participantKeys.root(organizationId) });
    },
  });
}

export function useEraseParticipantMutation(
  organizationId: string,
  api: ParticipantsApi = participantsApi,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (participantId: string) => api.erase(participantId),
    onSuccess: async (_result, participantId) => {
      queryClient.removeQueries({
        queryKey: participantKeys.detail(organizationId, participantId),
      });
      await queryClient.invalidateQueries({ queryKey: participantKeys.root(organizationId) });
    },
  });
}

export function useMergeParticipantsMutation(
  organizationId: string,
  api: ParticipantsApi = participantsApi,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: { sourceParticipantId: string; targetParticipantId: string }) =>
      api.merge({ ...payload, confirm: true }),
    onSuccess: async (target) => {
      queryClient.setQueryData(participantKeys.detail(organizationId, target.id), target);
      await queryClient.invalidateQueries({ queryKey: participantKeys.root(organizationId) });
      await queryClient.invalidateQueries({ queryKey: ['registrations', organizationId] });
    },
  });
}

export { PAGE_SIZE, REGISTRATIONS_PAGE_SIZE };
