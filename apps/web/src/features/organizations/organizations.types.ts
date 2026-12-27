import type { InvitationStatus, MembershipStatus, Role } from '@/types/domain';

export interface OrganizationView {
  id: string;
  name: string;
  slug: string;
  timezone: string;
  currency: string;
  exportRetentionDays: number;
  role: Role;
  createdAt: string;
  updatedAt: string;
}

export interface MembershipView {
  id: string;
  userId: string;
  email: string;
  displayName: string;
  role: Role;
  status: MembershipStatus;
  joinedAt: string;
  disabledAt: string | null;
}

export interface InvitationView {
  id: string;
  email: string;
  role: Role;
  status: InvitationStatus;
  invitedByUserId: string;
  expiresAt: string;
  acceptedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
  mailStatus: InvitationMailStatus | null;
}

export interface OrganizationUpdatePayload {
  name?: string;
  slug?: string;
  timezone?: string;
  currency?: 'EUR';
  exportRetentionDays?: number;
}

export interface MembershipUpdatePayload {
  role?: Role;
  status?: MembershipStatus;
}

export interface InvitationCreatePayload {
  email: string;
  role: Role;
}

export type InvitationMailStatus = 'PENDING' | 'SENT' | 'FAILED';
