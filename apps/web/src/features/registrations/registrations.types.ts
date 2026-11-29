import type { RegistrationSource, RegistrationStatus } from '@/types/domain';

export interface RegistrationView {
  id: string;
  eventId: string;
  participantId: string;
  ticketId: string;
  status: RegistrationStatus;
  source: RegistrationSource;
  sourceDetail: string | null;
  registeredAt: string;
  cancelledAt: string | null;
  createdAt: string;
  updatedAt: string;
  event: { id: string; name: string };
  participant: { id: string; firstName: string; lastName: string; email: string };
  ticket: { id: string; name: string; priceAmount: string };
}

export type RegistrationSort = 'registeredAt' | '-registeredAt' | 'createdAt' | '-createdAt';

export interface RegistrationListQuery {
  limit: number;
  cursor?: string;
  eventId?: string;
  participantId?: string;
  ticketId?: string;
  status?: RegistrationStatus;
  source?: RegistrationSource;
  from?: string;
  to?: string;
  sort: RegistrationSort;
}

export interface RegistrationCreatePayload {
  eventId: string;
  participantId: string;
  ticketId: string;
  source: 'MANUAL';
}

export interface RegistrationUpdatePayload {
  status?: RegistrationStatus;
  ticketId?: string;
}

export interface RegistrationTicketOption {
  id: string;
  name: string;
  priceAmount: string;
}

export const ALLOWED_REGISTRATION_TRANSITIONS: Record<RegistrationStatus, RegistrationStatus[]> = {
  PENDING: ['CONFIRMED', 'CANCELLED', 'WAITLISTED'],
  WAITLISTED: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['CANCELLED'],
  CANCELLED: [],
};

export function canTransitionRegistrationStatus(
  from: RegistrationStatus,
  to: RegistrationStatus,
): boolean {
  return ALLOWED_REGISTRATION_TRANSITIONS[from].includes(to);
}
