import { ApiError, ApiNetworkError } from './errors';

export const GENERIC_ERROR_MESSAGE = 'L’opération a échoué. Réessayez dans quelques instants.';

export function getApiErrorMessage(
  error: unknown,
  fallback: string = GENERIC_ERROR_MESSAGE,
  overrides: Record<string, string> = {},
): string {
  if (error instanceof ApiError && error.code in overrides) {
    return overrides[error.code] ?? fallback;
  }

  if (error instanceof ApiNetworkError) {
    return 'Le service est injoignable. Vérifiez votre connexion puis réessayez.';
  }

  if (error instanceof ApiError) {
    if (error.status === 401) {
      return 'Votre session a expiré. Reconnectez-vous pour continuer.';
    }

    if (error.status === 403) {
      return 'Vous n’avez pas les droits nécessaires pour cette action.';
    }

    if (error.status === 429) {
      return error.retryAfterSeconds === undefined
        ? 'Trop de requêtes. Patientez un instant avant de réessayer.'
        : `Trop de requêtes. Réessayez dans ${error.retryAfterSeconds} seconde${error.retryAfterSeconds > 1 ? 's' : ''}.`;
    }

    if (error.status >= 500) {
      return error.requestId === undefined
        ? 'Le service est temporairement indisponible. Réessayez dans quelques instants.'
        : `Le service est temporairement indisponible. Réessayez dans quelques instants (réf. ${error.requestId}).`;
    }
  }

  return fallback;
}

export function getFieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof ApiError)) {
    return {};
  }

  const result: Record<string, string> = {};

  for (const issue of error.fieldErrors) {
    const field = issue.path.split('.').at(-1);

    if (field !== undefined && result[field] === undefined) {
      result[field] = issue.message;
    }
  }

  return result;
}
