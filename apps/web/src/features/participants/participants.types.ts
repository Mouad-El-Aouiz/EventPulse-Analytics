import type { Gender, RegistrationStatus } from '@/types/domain';

export interface ParticipantView {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  country: string | null;
  region: string | null;
  city: string | null;
  birthYear: number | null;
  gender: Gender | null;
  anonymizedAt: string | null;
  erasedAt: string | null;
  mergedIntoParticipantId: string | null;
  createdAt: string;
  updatedAt: string;
}

export type ParticipantSort =
  'lastName' | '-lastName' | 'createdAt' | '-createdAt' | 'email' | '-email';

export interface ParticipantListQuery {
  limit: number;
  cursor?: string;
  eventId?: string;
  q?: string;
  country?: string;
  region?: string;
  city?: string;
  from?: string;
  to?: string;
  sort: ParticipantSort;
}

export interface ParticipantRegistrationCandidatesQuery {
  limit: number;
  cursor?: string;
  eventId: string;
  q: string;
  sort: ParticipantSort;
}

export interface ParticipantWritePayload {
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  country: string | null;
  region: string | null;
  city: string | null;
  birthYear: number | null;
  gender: Gender | null;
}

export type ParticipantUpdatePayload = Partial<ParticipantWritePayload>;

export interface ParticipantRegistrationView {
  id: string;
  eventId: string;
  eventName: string;
  ticketId: string;
  ticketName: string;
  status: RegistrationStatus;
  registeredAt: string;
  createdAt: string;
}

export interface ParticipantRegistrationsQuery {
  limit: number;
  cursor?: string;
  eventId?: string;
}

export interface MergeParticipantsPayload {
  sourceParticipantId: string;
  targetParticipantId: string;
  confirm: true;
}
