import { getApiErrorMessage } from '@/lib/api/messages';

const REPORT_ERROR_MESSAGES: Record<string, string> = {
  EXP_NOT_FOUND: 'Cet export est introuvable dans votre organisation.',
  EXP_NOT_READY: 'L’export est encore en cours de génération. Réessayez lorsqu’il sera terminé.',
  EXP_EXPIRED: 'Cet export a expiré. Demandez un nouvel export pour obtenir un fichier à jour.',
  EXP_FAILED: 'La génération de cet export a échoué. Demandez un nouvel export.',
  EXP_LINK_INVALID:
    'Le lien de téléchargement est invalide ou a expiré. Relancez le téléchargement.',
  EXP_SCOPE_INVALID:
    'Le périmètre demandé n’est pas autorisé pour votre rôle ou vos événements affectés.',
  EXP_QUEUE_UNAVAILABLE:
    'La génération d’exports est temporairement indisponible. Réessayez plus tard.',
  EXP_FILE_MISSING: 'Le fichier de cet export n’est plus disponible. Demandez un nouvel export.',
  EXP_IDEMPOTENCY_CONFLICT:
    'Cette demande a déjà été utilisée avec des paramètres différents. Relancez un nouvel export.',
};

export function getReportsErrorMessage(
  error: unknown,
  fallback = 'L’opération sur l’export a échoué. Réessayez dans quelques instants.',
): string {
  return getApiErrorMessage(error, fallback, REPORT_ERROR_MESSAGES);
}
