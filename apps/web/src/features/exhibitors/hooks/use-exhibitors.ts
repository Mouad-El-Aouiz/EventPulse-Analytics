import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { exhibitorsApi, type ExhibitorsApi } from '../exhibitors.api';
import { exhibitorKeys } from '../exhibitors.keys';
import type {
  BoothWritePayload,
  ExhibitorWritePayload,
  ReservationWritePayload,
} from '../exhibitors.types';

export function useExhibitorsQuery(
  organizationId: string,
  params: { eventId?: string; q?: string } = {},
  api: ExhibitorsApi = exhibitorsApi,
) {
  return useInfiniteQuery({
    queryKey: [...exhibitorKeys.list(organizationId), params],
    queryFn: ({ pageParam }) =>
      api.listExhibitors({ limit: 25, cursor: pageParam ?? undefined, ...params }),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.meta.nextCursor ?? undefined,
    enabled: organizationId.length > 0,
  });
}

export function useExhibitorCandidatesQuery(
  organizationId: string,
  eventId: string,
  api: ExhibitorsApi = exhibitorsApi,
) {
  return useInfiniteQuery({
    queryKey: exhibitorKeys.candidates(organizationId, eventId),
    queryFn: ({ pageParam }) =>
      api.listExhibitorCandidates(eventId, {
        limit: 25,
        cursor: pageParam ?? undefined,
      }),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.meta.nextCursor ?? undefined,
    enabled: organizationId.length > 0 && eventId.length > 0,
  });
}

export function useExhibitorQuery(
  organizationId: string,
  exhibitorId: string,
  api: ExhibitorsApi = exhibitorsApi,
) {
  return useQuery({
    queryKey: exhibitorKeys.detail(organizationId, exhibitorId),
    queryFn: () => api.getExhibitor(exhibitorId),
    enabled: organizationId.length > 0 && exhibitorId.length > 0,
  });
}

export function useCreateExhibitorMutation(
  organizationId: string,
  api: ExhibitorsApi = exhibitorsApi,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: ExhibitorWritePayload) => api.createExhibitor(payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: exhibitorKeys.list(organizationId) });
    },
  });
}

export function useUpdateExhibitorMutation(
  organizationId: string,
  exhibitorId: string,
  api: ExhibitorsApi = exhibitorsApi,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: Partial<ExhibitorWritePayload>) =>
      api.updateExhibitor(exhibitorId, payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: exhibitorKeys.list(organizationId) });
      await queryClient.invalidateQueries({
        queryKey: exhibitorKeys.detail(organizationId, exhibitorId),
      });
    },
  });
}

export function useDeleteExhibitorMutation(
  organizationId: string,
  api: ExhibitorsApi = exhibitorsApi,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (exhibitorId: string) => api.deleteExhibitor(exhibitorId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: exhibitorKeys.list(organizationId) });
    },
  });
}

export function useBoothsQuery(
  organizationId: string,
  eventId: string,
  params: { status?: string; zone?: string; q?: string } = {},
  api: ExhibitorsApi = exhibitorsApi,
) {
  return useInfiniteQuery({
    queryKey: [...exhibitorKeys.booths(organizationId, eventId), params],
    queryFn: ({ pageParam }) =>
      api.listBooths(eventId, { limit: 25, cursor: pageParam ?? undefined, ...params }),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.meta.nextCursor ?? undefined,
    enabled: organizationId.length > 0 && eventId.length > 0,
  });
}

export function useCreateBoothMutation(
  organizationId: string,
  eventId: string,
  api: ExhibitorsApi = exhibitorsApi,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: BoothWritePayload) => api.createBooth(eventId, payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: exhibitorKeys.booths(organizationId, eventId),
      });
    },
  });
}

export function useUpdateBoothMutation(
  organizationId: string,
  eventId: string,
  boothId: string,
  api: ExhibitorsApi = exhibitorsApi,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: Partial<BoothWritePayload>) => api.updateBooth(eventId, boothId, payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: exhibitorKeys.booths(organizationId, eventId),
      });
    },
  });
}

export function useDeleteBoothMutation(
  organizationId: string,
  eventId: string,
  api: ExhibitorsApi = exhibitorsApi,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (boothId: string) => api.deleteBooth(eventId, boothId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: exhibitorKeys.booths(organizationId, eventId),
      });
      await queryClient.invalidateQueries({
        queryKey: exhibitorKeys.reservations(organizationId, eventId),
      });
    },
  });
}

export function useReservationsQuery(
  organizationId: string,
  eventId: string,
  params: { status?: string; exhibitorId?: string } = {},
  api: ExhibitorsApi = exhibitorsApi,
) {
  return useInfiniteQuery({
    queryKey: [...exhibitorKeys.reservations(organizationId, eventId), params],
    queryFn: ({ pageParam }) =>
      api.listReservations(eventId, { limit: 25, cursor: pageParam ?? undefined, ...params }),
    initialPageParam: null as string | null,
    getNextPageParam: (last) => last.meta.nextCursor ?? undefined,
    enabled: organizationId.length > 0 && eventId.length > 0,
  });
}

export function useCreateReservationMutation(
  organizationId: string,
  eventId: string,
  api: ExhibitorsApi = exhibitorsApi,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: ReservationWritePayload) => api.createReservation(eventId, payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: exhibitorKeys.booths(organizationId, eventId),
      });
      await queryClient.invalidateQueries({
        queryKey: exhibitorKeys.reservations(organizationId, eventId),
      });
    },
  });
}

export function useReleaseReservationMutation(
  organizationId: string,
  eventId: string,
  api: ExhibitorsApi = exhibitorsApi,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (reservationId: string) => api.releaseReservation(reservationId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: exhibitorKeys.booths(organizationId, eventId),
      });
      await queryClient.invalidateQueries({
        queryKey: exhibitorKeys.reservations(organizationId, eventId),
      });
    },
  });
}
