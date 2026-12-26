import { getApiErrorMessage } from '@/lib/api/messages';

const ADMIN_ERROR_MESSAGES: Record<string, string> = {
  ORGANIZATION_NOT_FOUND: 'L’organisation n’est plus disponible.',
  ORGANIZATION_SLUG_TAKEN: 'Ce slug est déjà utilisé par une autre organisation.',
  MEMBERSHIP_NOT_FOUND: 'Ce membre est introuvable dans l’organisation.',
  MEMBERSHIP_ALREADY_EXISTS: 'Cette personne est déjà membre de l’organisation.',
  LAST_OWNER_PROTECTED:
    'L’organisation doit conserver au moins un propriétaire actif. Nommez un autre propriétaire avant de retirer le dernier.',
  INVITATION_NOT_FOUND: 'Cette invitation est introuvable.',
  INVITATION_INVALID: 'Cette invitation est invalide, expirée ou n’est plus en attente.',
  INVITATION_EMAIL_MISMATCH: 'Cette invitation a été émise pour une autre adresse email.',
  INVITATION_ALREADY_PENDING: 'Une invitation en attente existe déjà pour cette adresse email.',
  INVITATION_NOT_PENDING: 'Seule une invitation en attente peut être révoquée.',
  INVITATION_DELIVERY_FAILED:
    'L’email d’invitation n’a pas pu être délivré. L’invitation a été annulée, réessayez.',
  API_KEY_NOT_FOUND: 'Cette clé d’API est introuvable.',
  API_KEY_SCOPES_INVALID: 'Les scopes de la clé d’API sont invalides.',
  API_KEY_EXPIRY_INVALID: 'La date d’expiration de la clé d’API est invalide ou passée.',
  API_KEY_NOT_ACTIVE: 'Seule une clé d’API active et non expirée peut être renouvelée.',
  AUDIT_LOG_NOT_FOUND: 'Cette entrée du journal d’audit est introuvable.',
  INVITATION_MAIL_NOT_FAILED:
    'Cette invitation ne nécessite pas de renvoi : son email n’est pas en échec.',
};

export function getAdminErrorMessage(
  error: unknown,
  fallback = 'L’opération d’administration a échoué. Réessayez.',
): string {
  return getApiErrorMessage(error, fallback, ADMIN_ERROR_MESSAGES);
}
