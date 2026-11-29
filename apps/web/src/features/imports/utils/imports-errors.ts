import { getApiErrorMessage } from '@/lib/api/messages';

const IMPORT_ERROR_MESSAGES: Record<string, string> = {
  IMP_NOT_FOUND: 'Cet import est introuvable dans votre organisation.',
  IMP_DUPLICATE:
    'Un import identique existe déjà pour cette organisation. Consultez l’historique pour le retrouver.',
  IMP_UNSUPPORTED_MEDIA_TYPE:
    'Le fichier doit être envoyé en multipart/form-data avec un contenu CSV.',
  IMP_UNSUPPORTED_FORMAT:
    'Seuls les fichiers CSV sont pris en charge. Les fichiers Excel ne sont pas encore disponibles.',
  IMP_FILE_TOO_LARGE: 'Le fichier dépasse la taille maximale autorisée par le serveur.',
  IMP_FILE_INVALID: 'Le fichier n’est pas un document CSV UTF-8 valide.',
  IMP_FIELD_MISSING:
    'Le formulaire d’import est incomplet : un fichier et les champs requis doivent être fournis.',
  IMP_EVENT_REQUIRED:
    'Un événement est obligatoire pour les imports d’inscriptions, de check-ins et de paiements.',
  IMP_EVENT_FORBIDDEN: 'Cet événement ne fait pas partie de votre périmètre de gestion.',
  IMP_QUEUE_UNAVAILABLE:
    'Le traitement des imports est temporairement indisponible. Réessayez dans quelques instants.',
  IMP_REPORT_NOT_READY: 'Aucun rapport d’erreurs n’est disponible pour cet import.',
  IMP_ROWS_LIMIT_EXCEEDED: 'Le fichier contient plus de lignes que la limite autorisée.',
  IMP_STATE_INVALID: 'Cet import n’est pas dans un état permettant cette opération.',
  IMP_HEADER_INVALID:
    'L’en-tête CSV ne correspond pas aux colonnes attendues pour ce type d’import.',
  IMP_REPORT_LINK_INVALID:
    'Le lien du rapport d’erreurs est invalide ou expiré. Relancez le téléchargement depuis la fiche de l’import.',
  IMPORT_SOURCE_MISSING: 'Le fichier source de cet import n’est plus disponible sur le serveur.',
  IMPORT_FILE_INVALID: 'Le fichier source n’est pas un document CSV UTF-8 valide.',
  IMPORT_HEADER_INVALID: 'L’en-tête du fichier source est invalide.',
  IMPORT_ROWS_LIMIT_EXCEEDED: 'Le fichier source dépasse la limite de lignes autorisée.',
  IMPORT_EVENT_NOT_FOUND: 'L’événement ciblé par cet import n’existe plus.',
  IMPORT_JOB_INVALID: 'La tâche d’import est invalide. Contactez un administrateur.',
  IMPORT_FAILED: 'Le traitement de cet import a échoué.',
};

export function getImportsErrorMessage(
  error: unknown,
  fallback = 'L’opération sur l’import a échoué. Réessayez dans quelques instants.',
): string {
  return getApiErrorMessage(error, fallback, IMPORT_ERROR_MESSAGES);
}

export function getImportErrorCodeMessage(code: string | null): string | null {
  return code === null ? null : (IMPORT_ERROR_MESSAGES[code] ?? null);
}
