import { apiClient, type ApiRequestOptions } from '@/lib/api/client';
import type { ApiPaginatedResponse, ApiResponse } from '@/lib/api/types';
import type {
  EventListQuery,
  EventTransitionAction,
  EventUpdatePayload,
  EventView,
  EventWritePayload,
  TicketPayload,
  TicketView,
} from './events.types';

interface EventsApiClient {
  request<T>(path: string, options?: ApiRequestOptions): Promise<T>;
}

export interface EventsApi {
  listEvents: (
    query: EventListQuery,
    signal?: AbortSignal,
  ) => Promise<ApiPaginatedResponse<EventView>>;
  getEvent: (eventId: string, signal?: AbortSignal) => Promise<EventView>;
  createEvent: (payload: EventWritePayload) => Promise<EventView>;
  updateEvent: (eventId: string, payload: EventUpdatePayload) => Promise<EventView>;
  deleteEvent: (eventId: string) => Promise<void>;
  transitionEvent: (eventId: string, action: EventTransitionAction) => Promise<EventView>;
  assignManager: (eventId: string, membershipId: string | null) => Promise<EventView>;
  listTickets: (
    eventId: string,
    query: { limit: number; cursor?: string },
    signal?: AbortSignal,
  ) => Promise<ApiPaginatedResponse<TicketView>>;
  createTicket: (eventId: string, payload: TicketPayload) => Promise<TicketView>;
  updateTicket: (
    eventId: string,
    ticketId: string,
    payload: Partial<TicketPayload>,
  ) => Promise<TicketView>;
  deleteTicket: (eventId: string, ticketId: string) => Promise<void>;
}

export function createEventsApi(client: EventsApiClient = apiClient): EventsApi {
  return {
    async listEvents(query, signal) {
      return client.request<ApiPaginatedResponse<EventView>>('/events', {
        query: {
          limit: query.limit,
          cursor: query.cursor,
          status: query.status,
          eventType: query.eventType,
          from: query.from,
          to: query.to,
          q: query.q,
          managerMembershipId: query.managerMembershipId,
          sort: query.sort,
        },
        signal,
      });
    },
    async getEvent(eventId, signal) {
      const response = await client.request<ApiResponse<EventView>>(`/events/${eventId}`, {
        signal,
      });

      return response.data;
    },
    async createEvent(payload) {
      const response = await client.request<ApiResponse<EventView>>('/events', {
        method: 'POST',
        body: payload,
      });

      return response.data;
    },
    async updateEvent(eventId, payload) {
      const response = await client.request<ApiResponse<EventView>>(`/events/${eventId}`, {
        method: 'PATCH',
        body: payload,
      });

      return response.data;
    },
    async deleteEvent(eventId) {
      await client.request<void>(`/events/${eventId}`, { method: 'DELETE' });
    },
    async transitionEvent(eventId, action) {
      const response = await client.request<ApiResponse<EventView>>(
        `/events/${eventId}/${action}`,
        { method: 'POST' },
      );

      return response.data;
    },
    async assignManager(eventId, membershipId) {
      const response = await client.request<ApiResponse<EventView>>(`/events/${eventId}/manager`, {
        method: 'PATCH',
        body: { membershipId },
      });

      return response.data;
    },
    async listTickets(eventId, query, signal) {
      return client.request<ApiPaginatedResponse<TicketView>>(`/events/${eventId}/tickets`, {
        query: { limit: query.limit, cursor: query.cursor },
        signal,
      });
    },
    async createTicket(eventId, payload) {
      const response = await client.request<ApiResponse<TicketView>>(`/events/${eventId}/tickets`, {
        method: 'POST',
        body: payload,
      });

      return response.data;
    },
    async updateTicket(eventId, ticketId, payload) {
      const response = await client.request<ApiResponse<TicketView>>(
        `/events/${eventId}/tickets/${ticketId}`,
        { method: 'PATCH', body: payload },
      );

      return response.data;
    },
    async deleteTicket(eventId, ticketId) {
      await client.request<void>(`/events/${eventId}/tickets/${ticketId}`, { method: 'DELETE' });
    },
  };
}

export const eventsApi = createEventsApi();
