import { ApiError, ApiNetworkError } from '@/lib/api/errors';

export function getOverviewErrorMessage(error: unknown): string {
  if (error instanceof ApiNetworkError) {
    return 'Le service est injoignable. Vérifiez votre connexion puis réessayez.';
  }

  if (error instanceof ApiError) {
    if (error.status === 401) {
      return 'Votre session a expiré. Reconnectez-vous pour retrouver le tableau de bord.';
    }

    if (error.status === 403) {
      return 'Vous n’avez pas accès à ces données pour l’organisation active.';
    }

    if (error.status === 429) {
      const retry = error.retryAfterSeconds;

      return retry === undefined
        ? 'Trop de requêtes. Patientez un instant avant de réessayer.'
        : `Trop de requêtes. Réessayez dans ${retry} seconde${retry > 1 ? 's' : ''}.`;
    }

    if (error.status >= 500) {
      return error.requestId === undefined
        ? 'Le service est temporairement indisponible. Réessayez dans quelques instants.'
        : `Le service est temporairement indisponible. Réessayez dans quelques instants (réf. ${error.requestId}).`;
    }
  }

  return 'Les données n’ont pas pu être chargées. Réessayez dans quelques instants.';
}
