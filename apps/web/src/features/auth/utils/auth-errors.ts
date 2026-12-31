import { ApiError, ApiNetworkError } from '@/lib/api/errors';
import type { AuthOrganization, AuthRole } from '../auth.types';

const NETWORK_MESSAGE =
  'Impossible de joindre le serveur. Vérifiez votre connexion puis réessayez.';
const GENERIC_LOGIN_MESSAGE = 'La connexion a échoué. Réessayez.';
const GENERIC_SESSION_MESSAGE = 'La session n’a pas pu être vérifiée. Réessayez.';
const SERVICE_UNAVAILABLE_MESSAGE =
  'Le service est temporairement indisponible. Réessayez dans quelques instants.';

const AUTH_ROLES = new Set<AuthRole>(['OWNER', 'ADMIN', 'EVENT_MANAGER', 'ANALYST', 'VIEWER']);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isAuthOrganization(value: unknown): value is AuthOrganization {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    value.id.length > 0 &&
    typeof value.name === 'string' &&
    value.name.length > 0 &&
    typeof value.slug === 'string' &&
    value.slug.length > 0 &&
    typeof value.role === 'string' &&
    AUTH_ROLES.has(value.role as AuthRole)
  );
}

export function getLoginOrganizations(error: unknown): AuthOrganization[] | null {
  if (!(error instanceof ApiError) || error.code !== 'AUTH_ORGANIZATION_REQUIRED') {
    return null;
  }

  const organizations = error.extensions.organizations;

  if (
    !Array.isArray(organizations) ||
    organizations.length < 2 ||
    !organizations.every(isAuthOrganization)
  ) {
    return null;
  }

  return organizations;
}

export function getLoginErrorMessage(error: unknown): string {
  if (error instanceof ApiNetworkError) {
    return NETWORK_MESSAGE;
  }

  if (!(error instanceof ApiError)) {
    return GENERIC_LOGIN_MESSAGE;
  }

  switch (error.code) {
    case 'AUTH_INVALID_CREDENTIALS':
      return 'Email ou mot de passe incorrect.';
    case 'AUTH_ACCOUNT_DISABLED':
      return 'Ce compte est désactivé.';
    case 'AUTH_NO_ACTIVE_MEMBERSHIP':
      return 'Votre compte ne dispose d’aucune organisation active.';
    case 'AUTH_ORGANIZATION_REQUIRED':
      return 'La liste des organisations n’a pas pu être chargée. Réessayez.';
    case 'AUTH_RATE_LIMITED':
      return error.retryAfterSeconds === undefined
        ? 'Trop de tentatives. Réessayez plus tard.'
        : `Trop de tentatives. Réessayez dans ${error.retryAfterSeconds} secondes.`;
    case 'VALIDATION_ERROR':
      return 'Les informations saisies sont invalides.';
    default:
      return error.status >= 500 ? SERVICE_UNAVAILABLE_MESSAGE : GENERIC_LOGIN_MESSAGE;
  }
}

export function getOrganizationSwitchErrorMessage(error: unknown): string {
  if (error instanceof ApiNetworkError) {
    return NETWORK_MESSAGE;
  }

  if (error instanceof ApiError && error.code === 'AUTH_NO_ACTIVE_MEMBERSHIP') {
    return 'Vous n’avez plus accès à cette organisation.';
  }

  return 'Le changement d’organisation a échoué. Réessayez.';
}

export function getSessionErrorMessage(error: unknown): string {
  if (error instanceof ApiNetworkError) {
    return NETWORK_MESSAGE;
  }

  if (error instanceof ApiError && error.status >= 500) {
    return SERVICE_UNAVAILABLE_MESSAGE;
  }

  return GENERIC_SESSION_MESSAGE;
}

export function getInvitationAcceptErrorMessage(error: unknown): string {
  if (error instanceof ApiNetworkError) {
    return NETWORK_MESSAGE;
  }

  if (!(error instanceof ApiError)) {
    return 'L’acceptation de l’invitation a échoué. Réessayez.';
  }

  switch (error.code) {
    case 'INVITATION_INVALID':
      return 'Ce lien d’invitation est invalide, expiré ou déjà utilisé. Demandez une nouvelle invitation à votre administrateur.';

    case 'MEMBERSHIP_ALREADY_EXISTS':
      return 'Vous êtes déjà membre de cette organisation. Essayez de vous connecter.';

    case 'AUTH_RATE_LIMITED':
      return error.retryAfterSeconds === undefined
        ? 'Trop de tentatives. Réessayez plus tard.'
        : `Trop de tentatives. Réessayez dans ${error.retryAfterSeconds} secondes.`;

    case 'VALIDATION_ERROR':
      return 'Les informations saisies sont invalides. Vérifiez votre mot de passe.';

    default:
      return error.status >= 500
        ? SERVICE_UNAVAILABLE_MESSAGE
        : 'L’acceptation de l’invitation a échoué. Vérifiez votre lien et réessayez.';
  }
}
