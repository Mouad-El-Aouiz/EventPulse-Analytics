import type {
  InvitationMailOutboxStatus,
  InvitationStatus,
  MembershipStatus,
  Role,
} from '@prisma/client';

export interface RequestMetadata {
  ipAddress: string | null;
  userAgent: string | null;
}

export interface OrganizationView {
  id: string;
  name: string;
  slug: string;
  timezone: string;
  currency: string;
  exportRetentionDays: number;
  role: Role;
  createdAt: Date;
  updatedAt: Date;
}

export interface MembershipView {
  id: string;
  userId: string;
  email: string;
  displayName: string;
  role: Role;
  status: MembershipStatus;
  joinedAt: Date;
  disabledAt: Date | null;
}

export interface InvitationView {
  id: string;
  email: string;
  role: Role;
  status: InvitationStatus;
  invitedByUserId: string;
  expiresAt: Date;
  acceptedAt: Date | null;
  revokedAt: Date | null;
  createdAt: Date;
  mailStatus: InvitationMailOutboxStatus | null;
}

export interface UpdateOrganizationInput {
  name?: string;
  slug?: string;
  timezone?: string;
  currency?: 'EUR';
  exportRetentionDays?: number;
}

export interface UpdateMembershipInput {
  role?: Role;
  status?: MembershipStatus;
}

export interface CreateInvitationInput {
  email: string;
  role: Role;
}

export interface AcceptInvitationWithTokenInput {
  token: string;
  password: string;
  displayName?: string;
}
