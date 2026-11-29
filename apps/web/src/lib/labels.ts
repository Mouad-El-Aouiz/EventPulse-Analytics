import type {
  ApiKeyStatus,
  AuditCategory,
  AuditResult,
  CheckInReason,
  CheckInSource,
  DuplicateStrategy,
  EventStatus,
  EventType,
  ExportFormat,
  ExportStatus,
  Gender,
  ImportStatus,
  ImportType,
  InvitationStatus,
  MembershipStatus,
  RegistrationSource,
  RegistrationStatus,
  ReportType,
  Role,
  TransactionStatus,
  TransactionType,
} from '@/types/domain';

export const ROLE_LABELS: Record<Role, string> = {
  OWNER: 'Propriétaire',
  ADMIN: 'Administrateur',
  EVENT_MANAGER: 'Responsable événement',
  ANALYST: 'Analyste',
  VIEWER: 'Lecteur',
};

export const EVENT_TYPE_LABELS: Record<EventType, string> = {
  EXHIBITION: 'Exposition',
  CONFERENCE: 'Conférence',
  WORKSHOP: 'Atelier',
  TRADE_SHOW: 'Salon professionnel',
  OTHER: 'Autre',
};

export const EVENT_STATUS_LABELS: Record<EventStatus, string> = {
  DRAFT: 'Brouillon',
  PUBLISHED: 'Publié',
  ONGOING: 'En cours',
  COMPLETED: 'Terminé',
  ARCHIVED: 'Archivé',
  CANCELLED: 'Annulé',
};

export const REGISTRATION_STATUS_LABELS: Record<RegistrationStatus, string> = {
  PENDING: 'En attente',
  CONFIRMED: 'Confirmée',
  CANCELLED: 'Annulée',
  WAITLISTED: "Liste d'attente",
};

export const REGISTRATION_SOURCE_LABELS: Record<RegistrationSource, string> = {
  MANUAL: 'Manuelle',
  IMPORT: 'Import',
  INGESTION_API: 'API d’ingestion',
  PARTNER: 'Partenaire',
  OTHER: 'Autre',
};

export const TRANSACTION_TYPE_LABELS: Record<TransactionType, string> = {
  TICKET: 'Billet',
  BOOTH: 'Stand',
};

export const TRANSACTION_STATUS_LABELS: Record<TransactionStatus, string> = {
  PENDING: 'En attente',
  PAID: 'Payée',
  FAILED: 'Échouée',
  CANCELLED: 'Annulée',
  PARTIALLY_REFUNDED: 'Partiellement remboursée',
  REFUNDED: 'Remboursée',
};

export const CHECK_IN_STATUS_LABELS: Record<'VALID' | 'INVALID', string> = {
  VALID: 'Valide',
  INVALID: 'Invalide',
};

export const CHECK_IN_REASON_LABELS: Record<CheckInReason, string> = {
  OUTSIDE_WINDOW: 'Hors fenêtre de check-in',
  DUPLICATE: 'Doublon',
  REGISTRATION_CANCELLED: 'Inscription annulée',
  REGISTRATION_NOT_CONFIRMED: 'Inscription non confirmée',
  REGISTRATION_NOT_FOUND: 'Inscription introuvable',
  PARTICIPANT_NOT_FOUND: 'Participant introuvable',
  EVENT_NOT_FOUND: 'Événement introuvable',
  EVENT_CANCELLED: 'Événement annulé',
};

export const CHECK_IN_SOURCE_LABELS: Record<CheckInSource, string> = {
  MANUAL: 'Manuel',
  CSV: 'CSV',
  INGESTION_API: 'API d’ingestion',
};

export const GENDER_LABELS: Record<Gender, string> = {
  FEMALE: 'Femme',
  MALE: 'Homme',
  NON_BINARY: 'Non binaire',
  UNDISCLOSED: 'Non communiqué',
  UNKNOWN: 'Inconnu',
};

export const IMPORT_TYPE_LABELS: Record<ImportType, string> = {
  PARTICIPANTS: 'Participants',
  REGISTRATIONS: 'Inscriptions',
  CHECKINS: 'Check-ins',
  PAYMENTS: 'Paiements',
};

export const IMPORT_STATUS_LABELS: Record<ImportStatus, string> = {
  PENDING: 'En attente',
  PROCESSING: 'En cours',
  COMPLETED: 'Terminé',
  FAILED: 'Échoué',
};

export const DUPLICATE_STRATEGY_LABELS: Record<DuplicateStrategy, string> = {
  SKIP: 'Ignorer',
  UPDATE: 'Mettre à jour',
  ERROR: 'Signaler une erreur',
};

export const REPORT_TYPE_LABELS: Record<ReportType, string> = {
  EVENT_PERFORMANCE: 'Performance d’événement',
  FINANCIAL: 'Financier',
  ATTENDANCE: 'Fréquentation',
  EXHIBITORS: 'Exposants',
  EVENT_COMPARISON: 'Comparaison inter-événements',
};

export const EXPORT_FORMAT_LABELS: Record<ExportFormat, string> = {
  CSV: 'CSV',
  XLSX: 'Excel',
  PDF: 'PDF',
};

export const EXPORT_STATUS_LABELS: Record<ExportStatus, string> = {
  PENDING: 'En attente',
  PROCESSING: 'En cours',
  COMPLETED: 'Terminé',
  FAILED: 'Échoué',
  EXPIRED: 'Expiré',
};

export const AUDIT_CATEGORY_LABELS: Record<AuditCategory, string> = {
  AUTH: 'Authentification',
  USERS_ROLES: 'Utilisateurs et rôles',
  ORGANIZATION: 'Organisation',
  SENSITIVE_DATA: 'Données sensibles',
  FINANCIAL: 'Financier',
  INGESTION: 'Ingestion',
};

export const AUDIT_RESULT_LABELS: Record<AuditResult, string> = {
  SUCCESS: 'Succès',
  FAILURE: 'Échec',
};

export const MEMBERSHIP_STATUS_LABELS: Record<MembershipStatus, string> = {
  ACTIVE: 'Actif',
  DISABLED: 'Désactivé',
};

export const INVITATION_STATUS_LABELS: Record<InvitationStatus, string> = {
  PENDING: 'En attente',
  ACCEPTED: 'Acceptée',
  REVOKED: 'Révoquée',
  EXPIRED: 'Expirée',
};

export const API_KEY_STATUS_LABELS: Record<ApiKeyStatus, string> = {
  ACTIVE: 'Active',
  REVOKED: 'Révoquée',
};

export function getOptionLabel<T extends string>(
  labels: Record<T, string>,
  value: T | null | undefined,
): string {
  return value === null || value === undefined ? '—' : labels[value];
}
