import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { participantKeys } from '@/features/participants/participants.keys';
import { registrationsApi, type RegistrationsApi } from '../registrations.api';
import type {
  RegistrationCreatePayload,
  RegistrationListQuery,
  RegistrationUpdatePayload,
} from '../registrations.types';
import { registrationKeys } from '../registrations.keys';

const PAGE_SIZE = 20;

export function useRegistrationsQuery(
  organizationId: string,
  query: Omit<RegistrationListQuery, 'limit' | 'cursor'>,
  enabled: boolean,
  api: RegistrationsApi = registrationsApi,
) {
  const request: RegistrationListQuery = { ...query, limit: PAGE_SIZE };

  return useInfiniteQuery({
    queryKey: registrationKeys.list(organizationId, request),
    queryFn: ({ pageParam, signal }) =>
      api.list({ ...request, cursor: pageParam ?? undefined }, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.meta.nextCursor ?? undefined,
    enabled: organizationId.length > 0 && enabled,
  });
}

export function useRegistrationQuery(
  organizationId: string,
  registrationId: string,
  api: RegistrationsApi = registrationsApi,
) {
  return useQuery({
    queryKey: registrationKeys.detail(organizationId, registrationId),
    queryFn: ({ signal }) => api.get(registrationId, signal),
    enabled: organizationId.length > 0 && registrationId.length > 0,
  });
}

function useRegistrationMutationInvalidation(organizationId: string, participantId?: string) {
  const queryClient = useQueryClient();

  return async (): Promise<void> => {
    await queryClient.invalidateQueries({ queryKey: registrationKeys.root(organizationId) });
    await queryClient.invalidateQueries({ queryKey: participantKeys.root(organizationId) });

    if (participantId !== undefined) {
      await queryClient.invalidateQueries({
        queryKey: participantKeys.registrationLists(organizationId, participantId),
      });
    }
  };
}

export function useCreateRegistrationMutation(
  organizationId: string,
  api: RegistrationsApi = registrationsApi,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: RegistrationCreatePayload) => api.create(payload),
    onSuccess: async (registration) => {
      queryClient.setQueryData(
        registrationKeys.detail(organizationId, registration.id),
        registration,
      );
      await queryClient.invalidateQueries({ queryKey: registrationKeys.root(organizationId) });
      await queryClient.invalidateQueries({ queryKey: participantKeys.root(organizationId) });
    },
  });
}

export function useUpdateRegistrationMutation(
  organizationId: string,
  registrationId: string,
  api: RegistrationsApi = registrationsApi,
) {
  const queryClient = useQueryClient();
  const invalidate = useRegistrationMutationInvalidation(organizationId);

  return useMutation({
    mutationFn: (payload: RegistrationUpdatePayload) => api.update(registrationId, payload),
    onSuccess: async (registration) => {
      queryClient.setQueryData(
        registrationKeys.detail(organizationId, registrationId),
        registration,
      );
      await invalidate();
    },
  });
}

export function useConfirmRegistrationMutation(
  organizationId: string,
  registrationId: string,
  api: RegistrationsApi = registrationsApi,
) {
  const queryClient = useQueryClient();
  const invalidate = useRegistrationMutationInvalidation(organizationId);

  return useMutation({
    mutationFn: () => api.confirm(registrationId),
    onSuccess: async (registration) => {
      queryClient.setQueryData(
        registrationKeys.detail(organizationId, registrationId),
        registration,
      );
      await invalidate();
    },
  });
}

export function useCancelRegistrationMutation(
  organizationId: string,
  registrationId: string,
  api: RegistrationsApi = registrationsApi,
) {
  const queryClient = useQueryClient();
  const invalidate = useRegistrationMutationInvalidation(organizationId);

  return useMutation({
    mutationFn: () => api.cancel(registrationId),
    onSuccess: async (registration) => {
      queryClient.setQueryData(
        registrationKeys.detail(organizationId, registrationId),
        registration,
      );
      await invalidate();
    },
  });
}

export function useDeleteRegistrationMutation(
  organizationId: string,
  api: RegistrationsApi = registrationsApi,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (registrationId: string) => api.remove(registrationId),
    onSuccess: async (_result, registrationId) => {
      queryClient.removeQueries({
        queryKey: registrationKeys.detail(organizationId, registrationId),
      });
      await queryClient.invalidateQueries({ queryKey: registrationKeys.root(organizationId) });
      await queryClient.invalidateQueries({ queryKey: participantKeys.root(organizationId) });
    },
  });
}

export { PAGE_SIZE };
