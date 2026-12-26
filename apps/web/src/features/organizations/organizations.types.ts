import type { ApiKeyStatus, InvitationStatus, MembershipStatus, Role } from '@/types/domain';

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

export interface ApiKeyView {
  id: string;
  name: string;
  keyPrefix: string;
  scopes: string[];
  status: ApiKeyStatus;
  lastUsedAt: string | null;
  expiresAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

export interface CreatedApiKeyView extends ApiKeyView {
  secret: string;
}

export interface RotatedApiKeyView extends CreatedApiKeyView {
  replacedKeyId: string;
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

export interface ApiKeyCreatePayload {
  name: string;
  scopes: ['ingestion:write'];
  expiresAt?: string;
}

export type InvitationMailStatus = 'PENDING' | 'SENT' | 'FAILED';
