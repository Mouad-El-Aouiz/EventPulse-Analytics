export type Role = 'OWNER' | 'ADMIN' | 'EVENT_MANAGER' | 'ANALYST' | 'VIEWER';

export type EventType = 'EXHIBITION' | 'CONFERENCE' | 'WORKSHOP' | 'TRADE_SHOW' | 'OTHER';

export type EventStatus =
  'DRAFT' | 'PUBLISHED' | 'ONGOING' | 'COMPLETED' | 'ARCHIVED' | 'CANCELLED';

export type RegistrationStatus = 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'WAITLISTED';

export type RegistrationSource = 'MANUAL' | 'IMPORT' | 'INGESTION_API' | 'PARTNER' | 'OTHER';

export type TransactionType = 'TICKET' | 'BOOTH';

export type TransactionStatus =
  'PENDING' | 'PAID' | 'FAILED' | 'CANCELLED' | 'PARTIALLY_REFUNDED' | 'REFUNDED';

export type CheckInStatus = 'VALID' | 'INVALID';

export type CheckInReason =
  | 'OUTSIDE_WINDOW'
  | 'DUPLICATE'
  | 'REGISTRATION_CANCELLED'
  | 'REGISTRATION_NOT_CONFIRMED'
  | 'REGISTRATION_NOT_FOUND'
  | 'PARTICIPANT_NOT_FOUND'
  | 'EVENT_NOT_FOUND'
  | 'EVENT_CANCELLED';

export type CheckInSource = 'MANUAL' | 'CSV' | 'INGESTION_API';

export type Gender = 'FEMALE' | 'MALE' | 'NON_BINARY' | 'UNDISCLOSED' | 'UNKNOWN';

export type ImportType = 'PARTICIPANTS' | 'REGISTRATIONS' | 'CHECKINS' | 'PAYMENTS';

export type ImportStatus = 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED';

export type DuplicateStrategy = 'SKIP' | 'UPDATE' | 'ERROR';

export type ReportType =
  'EVENT_PERFORMANCE' | 'FINANCIAL' | 'ATTENDANCE' | 'EXHIBITORS' | 'EVENT_COMPARISON';

export type ExportFormat = 'CSV' | 'XLSX' | 'PDF';

export type ExportStatus = 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'EXPIRED';

export type AuditCategory =
  'AUTH' | 'USERS_ROLES' | 'ORGANIZATION' | 'SENSITIVE_DATA' | 'FINANCIAL' | 'INGESTION';

export type AuditResult = 'SUCCESS' | 'FAILURE';

export type MembershipStatus = 'ACTIVE' | 'DISABLED';

export type InvitationStatus = 'PENDING' | 'ACCEPTED' | 'REVOKED' | 'EXPIRED';

export type ApiKeyStatus = 'ACTIVE' | 'REVOKED';
