import type {
  CheckInReason,
  CheckInSource,
  CheckInStatus,
  RegistrationStatus,
} from '@/types/domain';

export interface CheckInView {
  id: string;
  eventId: string | null;
  participantId: string | null;
  registrationId: string | null;
  status: CheckInStatus;
  reason: CheckInReason | null;
  source: CheckInSource;
  checkedInAt: string;
  createdAt: string;
  event: { id: string; name: string } | null;
  participant: { id: string; firstName: string; lastName: string } | null;
  registration: {
    id: string;
    status: RegistrationStatus;
    eventId: string;
    participantId: string;
  } | null;
}

export type CheckInSort = 'checkedInAt' | '-checkedInAt' | 'createdAt' | '-createdAt';

export interface CheckInListQuery {
  limit: number;
  cursor?: string;
  eventId?: string;
  participantId?: string;
  status?: CheckInStatus[];
  reason?: CheckInReason[];
  source?: CheckInSource[];
  from?: string;
  to?: string;
  sort: CheckInSort;
}

export interface CreateCheckInPayload {
  eventId: string;
  participantId: string;
  registrationId: string;
  source: 'MANUAL';
  checkedInAt?: string;
}

export const CHECK_IN_REASON_EXPLANATIONS: Record<CheckInReason, string> = {
  OUTSIDE_WINDOW:
    'L’heure du check-in se situe en dehors de la fenêtre autorisée par l’événement. Vérifiez les horaires et les marges d’ouverture et de fermeture configurées.',
  DUPLICATE:
    'Un check-in valide existe déjà pour ce participant sur cet événement. Un seul check-in valide est autorisé.',
  REGISTRATION_CANCELLED:
    'L’inscription associée est annulée. Réactivez l’inscription avant de retenter un check-in.',
  REGISTRATION_NOT_CONFIRMED:
    'L’inscription existe mais n’est pas confirmée. Seule une inscription confirmée peut produire un check-in valide.',
  REGISTRATION_NOT_FOUND:
    'Aucune inscription correspondante n’a été trouvée pour ce participant et cet événement.',
  PARTICIPANT_NOT_FOUND:
    'Le participant est introuvable dans cette organisation. Vérifiez l’identifiant ou la fusion de doublons.',
  EVENT_NOT_FOUND: 'L’événement est introuvable dans cette organisation. Vérifiez la sélection.',
  EVENT_CANCELLED: 'L’événement est annulé. Aucun check-in valide ne peut être enregistré.',
};
