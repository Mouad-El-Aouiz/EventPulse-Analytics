import type { EventStatus, EventType } from '@/types/domain';

export interface EventView {
  id: string;
  name: string;
  type: EventType;
  status: EventStatus;
  startAt: string;
  endAt: string;
  timezone: string;
  location: string | null;
  description: string | null;
  checkInOpensOffsetMinutes: number;
  checkInClosesOffsetMinutes: number;
  managerMembershipId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TicketView {
  id: string;
  eventId: string;
  name: string;
  priceAmount: string;
  currency: string;
  createdAt: string;
  updatedAt: string;
}

export type EventSort = 'startAt' | '-startAt' | 'name' | '-name' | 'createdAt' | '-createdAt';

export interface EventListQuery {
  limit: number;
  cursor?: string;
  status?: EventStatus;
  eventType?: EventType;
  from?: string;
  to?: string;
  q?: string;
  managerMembershipId?: string;
  sort: EventSort;
}

export interface EventWritePayload {
  name: string;
  type: EventType;
  startAt: string;
  endAt: string;
  timezone: string;
  location: string | null;
  description: string | null;
  checkInOpensOffsetMinutes: number;
  checkInClosesOffsetMinutes: number;
  managerMembershipId?: string | null;
}

export type EventUpdatePayload = Partial<Omit<EventWritePayload, 'managerMembershipId'>>;

export interface TicketPayload {
  name: string;
  priceAmount: string;
  currency?: 'EUR';
}

export type EventTransitionAction = 'publish' | 'start' | 'complete' | 'archive' | 'cancel';

export const EVENT_TRANSITION_TARGETS: Partial<
  Record<EventStatus, Array<{ action: EventTransitionAction; label: string }>>
> = {
  DRAFT: [
    { action: 'publish', label: 'Publier' },
    { action: 'cancel', label: 'Annuler' },
  ],
  PUBLISHED: [
    { action: 'start', label: 'Démarrer' },
    { action: 'cancel', label: 'Annuler' },
  ],
  ONGOING: [
    { action: 'complete', label: 'Terminer' },
    { action: 'cancel', label: 'Annuler' },
  ],
  COMPLETED: [{ action: 'archive', label: 'Archiver' }],
};
