import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { checkInsApi, type CheckInsApi } from '../check-ins.api';
import type { CheckInListQuery, CreateCheckInPayload } from '../check-ins.types';
import { checkInKeys } from '../check-ins.keys';

const PAGE_SIZE = 20;

export function useCheckInsQuery(
  organizationId: string,
  query: Omit<CheckInListQuery, 'limit' | 'cursor'>,
  enabled: boolean,
  api: CheckInsApi = checkInsApi,
) {
  const request: CheckInListQuery = { ...query, limit: PAGE_SIZE };

  return useInfiniteQuery({
    queryKey: checkInKeys.list(organizationId, request),
    queryFn: ({ pageParam, signal }) =>
      api.list({ ...request, cursor: pageParam ?? undefined }, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.meta.nextCursor ?? undefined,
    enabled: organizationId.length > 0 && enabled,
  });
}

export function useCheckInQuery(
  organizationId: string,
  checkInId: string,
  api: CheckInsApi = checkInsApi,
) {
  return useQuery({
    queryKey: checkInKeys.detail(organizationId, checkInId),
    queryFn: ({ signal }) => api.get(checkInId, signal),
    enabled: organizationId.length > 0 && checkInId.length > 0,
  });
}

export function useCreateCheckInMutation(organizationId: string, api: CheckInsApi = checkInsApi) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateCheckInPayload) => api.create(payload),
    onSuccess: async (checkIn) => {
      queryClient.setQueryData(checkInKeys.detail(organizationId, checkIn.id), checkIn);
      await queryClient.invalidateQueries({ queryKey: checkInKeys.root(organizationId) });
    },
  });
}

export { PAGE_SIZE };
