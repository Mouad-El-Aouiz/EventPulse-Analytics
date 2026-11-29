import { Badge, type BadgeTone } from '@/components/ui/badge';
import {
  API_KEY_STATUS_LABELS,
  AUDIT_RESULT_LABELS,
  CHECK_IN_STATUS_LABELS,
  EVENT_STATUS_LABELS,
  EXPORT_STATUS_LABELS,
  IMPORT_STATUS_LABELS,
  INVITATION_STATUS_LABELS,
  MEMBERSHIP_STATUS_LABELS,
  REGISTRATION_STATUS_LABELS,
  ROLE_LABELS,
  TRANSACTION_STATUS_LABELS,
} from '@/lib/labels';
import type {
  ApiKeyStatus,
  AuditResult,
  CheckInStatus,
  EventStatus,
  ExportStatus,
  ImportStatus,
  InvitationStatus,
  MembershipStatus,
  RegistrationStatus,
  Role,
  TransactionStatus,
} from '@/types/domain';

const EVENT_TONES: Record<EventStatus, BadgeTone> = {
  DRAFT: 'neutral',
  PUBLISHED: 'info',
  ONGOING: 'success',
  COMPLETED: 'neutral',
  ARCHIVED: 'muted',
  CANCELLED: 'danger',
};

const REGISTRATION_TONES: Record<RegistrationStatus, BadgeTone> = {
  PENDING: 'warning',
  CONFIRMED: 'success',
  WAITLISTED: 'info',
  CANCELLED: 'danger',
};

const TRANSACTION_TONES: Record<TransactionStatus, BadgeTone> = {
  PENDING: 'warning',
  PAID: 'success',
  FAILED: 'danger',
  CANCELLED: 'neutral',
  PARTIALLY_REFUNDED: 'warning',
  REFUNDED: 'info',
};

export function EventStatusBadge({ status }: { status: EventStatus }) {
  return <Badge tone={EVENT_TONES[status]}>{EVENT_STATUS_LABELS[status]}</Badge>;
}

export function RegistrationStatusBadge({ status }: { status: RegistrationStatus }) {
  return <Badge tone={REGISTRATION_TONES[status]}>{REGISTRATION_STATUS_LABELS[status]}</Badge>;
}

export function TransactionStatusBadge({ status }: { status: TransactionStatus }) {
  return <Badge tone={TRANSACTION_TONES[status]}>{TRANSACTION_STATUS_LABELS[status]}</Badge>;
}

export function CheckInStatusBadge({ status }: { status: CheckInStatus }) {
  return (
    <Badge tone={status === 'VALID' ? 'success' : 'danger'}>{CHECK_IN_STATUS_LABELS[status]}</Badge>
  );
}

export function ImportStatusBadge({ status }: { status: ImportStatus }) {
  const tones: Record<ImportStatus, BadgeTone> = {
    PENDING: 'warning',
    PROCESSING: 'info',
    COMPLETED: 'success',
    FAILED: 'danger',
  };

  return <Badge tone={tones[status]}>{IMPORT_STATUS_LABELS[status]}</Badge>;
}

export function ExportStatusBadge({ status }: { status: ExportStatus }) {
  const tones: Record<ExportStatus, BadgeTone> = {
    PENDING: 'warning',
    PROCESSING: 'info',
    COMPLETED: 'success',
    FAILED: 'danger',
    EXPIRED: 'muted',
  };

  return <Badge tone={tones[status]}>{EXPORT_STATUS_LABELS[status]}</Badge>;
}

const ROLE_TONES: Record<Role, BadgeTone> = {
  OWNER: 'brand',
  ADMIN: 'info',
  EVENT_MANAGER: 'success',
  ANALYST: 'neutral',
  VIEWER: 'muted',
};

export function RoleBadge({ role }: { role: Role }) {
  return <Badge tone={ROLE_TONES[role]}>{ROLE_LABELS[role]}</Badge>;
}

export function MembershipStatusBadge({ status }: { status: MembershipStatus }) {
  return (
    <Badge tone={status === 'ACTIVE' ? 'success' : 'danger'}>
      {MEMBERSHIP_STATUS_LABELS[status]}
    </Badge>
  );
}

export function InvitationStatusBadge({ status }: { status: InvitationStatus }) {
  const tones: Record<InvitationStatus, BadgeTone> = {
    PENDING: 'warning',
    ACCEPTED: 'success',
    REVOKED: 'muted',
    EXPIRED: 'danger',
  };

  return <Badge tone={tones[status]}>{INVITATION_STATUS_LABELS[status]}</Badge>;
}

export function AuditResultBadge({ result }: { result: AuditResult }) {
  return (
    <Badge tone={result === 'SUCCESS' ? 'success' : 'danger'}>{AUDIT_RESULT_LABELS[result]}</Badge>
  );
}

export function ApiKeyStatusBadge({ status }: { status: ApiKeyStatus }) {
  return (
    <Badge tone={status === 'ACTIVE' ? 'success' : 'muted'}>{API_KEY_STATUS_LABELS[status]}</Badge>
  );
}
