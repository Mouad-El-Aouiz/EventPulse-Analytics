import { apiClient, type ApiRequestOptions } from '@/lib/api/client';
import type { ApiPaginatedResponse, ApiResponse } from '@/lib/api/types';
import type {
  BoothView,
  BoothWritePayload,
  BoothReservationView,
  ExhibitorView,
  ExhibitorWritePayload,
  ReservationWritePayload,
} from './exhibitors.types';

interface ApiClientLike {
  request<T>(path: string, options?: ApiRequestOptions): Promise<T>;
}

export interface ExhibitorsApi {
  listExhibitors: (params: {
    limit: number;
    cursor?: string;
    eventId?: string;
    q?: string;
  }) => Promise<ApiPaginatedResponse<ExhibitorView>>;
  listExhibitorCandidates: (
    eventId: string,
    params: { limit: number; cursor?: string; q?: string },
  ) => Promise<ApiPaginatedResponse<ExhibitorView>>;
  getExhibitor: (id: string) => Promise<ExhibitorView>;
  createExhibitor: (payload: ExhibitorWritePayload) => Promise<ExhibitorView>;
  updateExhibitor: (id: string, payload: Partial<ExhibitorWritePayload>) => Promise<ExhibitorView>;
  deleteExhibitor: (id: string) => Promise<void>;
  listBooths: (
    eventId: string,
    params: { limit: number; cursor?: string; status?: string; zone?: string; q?: string },
  ) => Promise<ApiPaginatedResponse<BoothView>>;
  getBooth: (eventId: string, boothId: string) => Promise<BoothView>;
  createBooth: (eventId: string, payload: BoothWritePayload) => Promise<BoothView>;
  updateBooth: (
    eventId: string,
    boothId: string,
    payload: Partial<BoothWritePayload>,
  ) => Promise<BoothView>;
  deleteBooth: (eventId: string, boothId: string) => Promise<void>;
  listReservations: (
    eventId: string,
    params: { limit: number; cursor?: string; status?: string; exhibitorId?: string },
  ) => Promise<ApiPaginatedResponse<BoothReservationView>>;
  createReservation: (
    eventId: string,
    payload: ReservationWritePayload,
  ) => Promise<BoothReservationView>;
  getReservation: (reservationId: string) => Promise<BoothReservationView>;
  releaseReservation: (reservationId: string) => Promise<BoothReservationView>;
}

export function createExhibitorsApi(client: ApiClientLike = apiClient): ExhibitorsApi {
  return {
    async listExhibitors(params) {
      return client.request<ApiPaginatedResponse<ExhibitorView>>('/exhibitors', { query: params });
    },
    async listExhibitorCandidates(eventId, params) {
      return client.request<ApiPaginatedResponse<ExhibitorView>>(`/events/${eventId}/exhibitors`, {
        query: params,
      });
    },
    async getExhibitor(id) {
      const response = await client.request<ApiResponse<ExhibitorView>>(`/exhibitors/${id}`);
      return response.data;
    },
    async createExhibitor(payload) {
      const response = await client.request<ApiResponse<ExhibitorView>>('/exhibitors', {
        method: 'POST',
        body: payload,
      });
      return response.data;
    },
    async updateExhibitor(id, payload) {
      const response = await client.request<ApiResponse<ExhibitorView>>(`/exhibitors/${id}`, {
        method: 'PATCH',
        body: payload,
      });
      return response.data;
    },
    async deleteExhibitor(id) {
      await client.request<void>(`/exhibitors/${id}`, { method: 'DELETE' });
    },
    async listBooths(eventId, params) {
      return client.request<ApiPaginatedResponse<BoothView>>(`/events/${eventId}/booths`, {
        query: params,
      });
    },
    async getBooth(eventId, boothId) {
      const response = await client.request<ApiResponse<BoothView>>(
        `/events/${eventId}/booths/${boothId}`,
      );
      return response.data;
    },
    async createBooth(eventId, payload) {
      const response = await client.request<ApiResponse<BoothView>>(`/events/${eventId}/booths`, {
        method: 'POST',
        body: payload,
      });
      return response.data;
    },
    async updateBooth(eventId, boothId, payload) {
      const response = await client.request<ApiResponse<BoothView>>(
        `/events/${eventId}/booths/${boothId}`,
        { method: 'PATCH', body: payload },
      );
      return response.data;
    },
    async deleteBooth(eventId, boothId) {
      await client.request<void>(`/events/${eventId}/booths/${boothId}`, { method: 'DELETE' });
    },
    async listReservations(eventId, params) {
      return client.request<ApiPaginatedResponse<BoothReservationView>>(
        `/events/${eventId}/booth-reservations`,
        { query: params },
      );
    },
    async createReservation(eventId, payload) {
      const response = await client.request<ApiResponse<BoothReservationView>>(
        `/events/${eventId}/booth-reservations`,
        { method: 'POST', body: payload },
      );
      return response.data;
    },
    async getReservation(reservationId) {
      const response = await client.request<ApiResponse<BoothReservationView>>(
        `/booth-reservations/${reservationId}`,
      );
      return response.data;
    },
    async releaseReservation(reservationId) {
      const response = await client.request<ApiResponse<BoothReservationView>>(
        `/booth-reservations/${reservationId}/release`,
        { method: 'POST' },
      );
      return response.data;
    },
  };
}

export const exhibitorsApi = createExhibitorsApi();
