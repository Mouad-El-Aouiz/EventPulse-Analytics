import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { eventsApi, type EventsApi } from '../events.api';
import type {
  EventListQuery,
  EventTransitionAction,
  EventUpdatePayload,
  EventWritePayload,
  TicketPayload,
} from '../events.types';
import { eventKeys } from '../events.keys';

const PAGE_SIZE = 20;
const TICKETS_PAGE_SIZE = 50;

export function useEventsQuery(
  organizationId: string,
  query: Omit<EventListQuery, 'limit' | 'cursor'>,
  api: EventsApi = eventsApi,
) {
  const request: EventListQuery = { ...query, limit: PAGE_SIZE };

  return useInfiniteQuery({
    queryKey: eventKeys.list(organizationId, request),
    queryFn: ({ pageParam, signal }) =>
      api.listEvents({ ...request, cursor: pageParam ?? undefined }, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.meta.nextCursor ?? undefined,
    enabled: organizationId.length > 0,
  });
}

export function useEventQuery(organizationId: string, eventId: string, api: EventsApi = eventsApi) {
  return useQuery({
    queryKey: eventKeys.detail(organizationId, eventId),
    queryFn: ({ signal }) => api.getEvent(eventId, signal),
    enabled: organizationId.length > 0 && eventId.length > 0,
  });
}

export function useEventOptionsQuery(
  organizationId: string,
  enabled: boolean,
  api: EventsApi = eventsApi,
) {
  return useQuery({
    queryKey: eventKeys.options(organizationId),
    queryFn: ({ signal }) => api.listEvents({ limit: 100, sort: '-startAt' }, signal),
    enabled: organizationId.length > 0 && enabled,
    staleTime: 60_000,
    select: (response) => response.data,
  });
}

export function useEventTicketsQuery(
  organizationId: string,
  eventId: string,
  enabled: boolean,
  api: EventsApi = eventsApi,
) {
  return useInfiniteQuery({
    queryKey: eventKeys.tickets(organizationId, eventId),
    queryFn: ({ pageParam, signal }) =>
      api.listTickets(
        eventId,
        { limit: TICKETS_PAGE_SIZE, cursor: pageParam ?? undefined },
        signal,
      ),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.meta.nextCursor ?? undefined,
    enabled: organizationId.length > 0 && eventId.length > 0 && enabled,
  });
}

export function useCreateEventMutation(organizationId: string, api: EventsApi = eventsApi) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: EventWritePayload) => api.createEvent(payload),
    onSuccess: async (event) => {
      queryClient.setQueryData(eventKeys.detail(organizationId, event.id), event);
      await queryClient.invalidateQueries({ queryKey: eventKeys.root(organizationId) });
    },
  });
}

export function useUpdateEventMutation(
  organizationId: string,
  eventId: string,
  api: EventsApi = eventsApi,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: EventUpdatePayload) => api.updateEvent(eventId, payload),
    onSuccess: async (event) => {
      queryClient.setQueryData(eventKeys.detail(organizationId, eventId), event);
      await queryClient.invalidateQueries({ queryKey: eventKeys.root(organizationId) });
    },
  });
}

export function useDeleteEventMutation(organizationId: string, api: EventsApi = eventsApi) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (eventId: string) => api.deleteEvent(eventId),
    onSuccess: async (_result, eventId) => {
      queryClient.removeQueries({ queryKey: eventKeys.detail(organizationId, eventId) });
      await queryClient.invalidateQueries({ queryKey: eventKeys.root(organizationId) });
    },
  });
}

export function useTransitionEventMutation(
  organizationId: string,
  eventId: string,
  api: EventsApi = eventsApi,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (action: EventTransitionAction) => api.transitionEvent(eventId, action),
    onSuccess: async (event) => {
      queryClient.setQueryData(eventKeys.detail(organizationId, eventId), event);
      await queryClient.invalidateQueries({ queryKey: eventKeys.root(organizationId) });
    },
  });
}

export function useAssignManagerMutation(
  organizationId: string,
  eventId: string,
  api: EventsApi = eventsApi,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (membershipId: string | null) => api.assignManager(eventId, membershipId),
    onSuccess: async (event) => {
      queryClient.setQueryData(eventKeys.detail(organizationId, eventId), event);
      await queryClient.invalidateQueries({ queryKey: eventKeys.root(organizationId) });
    },
  });
}

export function useCreateTicketMutation(
  organizationId: string,
  eventId: string,
  api: EventsApi = eventsApi,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: TicketPayload) => api.createTicket(eventId, payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: eventKeys.tickets(organizationId, eventId) });
    },
  });
}

export function useUpdateTicketMutation(
  organizationId: string,
  eventId: string,
  api: EventsApi = eventsApi,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ ticketId, payload }: { ticketId: string; payload: Partial<TicketPayload> }) =>
      api.updateTicket(eventId, ticketId, payload),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: eventKeys.tickets(organizationId, eventId) });
    },
  });
}

export function useDeleteTicketMutation(
  organizationId: string,
  eventId: string,
  api: EventsApi = eventsApi,
) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (ticketId: string) => api.deleteTicket(eventId, ticketId),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: eventKeys.tickets(organizationId, eventId) });
    },
  });
}

export { PAGE_SIZE, TICKETS_PAGE_SIZE };
