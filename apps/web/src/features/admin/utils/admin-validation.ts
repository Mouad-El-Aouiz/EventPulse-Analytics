import type { Role } from '@/types/domain';
import type {
  ApiKeyCreatePayload,
  ApiKeyView,
  InvitationCreatePayload,
  OrganizationUpdatePayload,
  OrganizationView,
} from '@/features/organizations/organizations.types';
import { assignableRoles } from './admin-permissions';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MAX_EMAIL_LENGTH = 320;
const MAX_ACTION_TYPE_LENGTH = 80;
const MAX_RESOURCE_TYPE_LENGTH = 50;
const MAX_RESOURCE_ID_LENGTH = 200;

export const API_KEY_SCOPE = 'ingestion:write' as const;

export interface OrganizationSettingsDraft {
  name: string;
  slug: string;
  timezone: string;
  exportRetentionDays: string;
}

export type OrganizationSettingsErrors = Partial<Record<keyof OrganizationSettingsDraft, string>>;

export function organizationSettingsFromView(view: OrganizationView): OrganizationSettingsDraft {
  return {
    name: view.name,
    slug: view.slug,
    timezone: view.timezone,
    exportRetentionDays: String(view.exportRetentionDays),
  };
}

export function isValidTimezone(value: string): boolean {
  const trimmed = value.trim();

  if (trimmed.length === 0 || trimmed.length > 64) {
    return false;
  }

  try {
    new Intl.DateTimeFormat('en-US', { timeZone: trimmed });
    return true;
  } catch {
    return false;
  }
}

export function buildOrganizationUpdate(
  current: OrganizationView,
  draft: OrganizationSettingsDraft,
  actorRole: Role,
): { payload: OrganizationUpdatePayload | null; errors: OrganizationSettingsErrors } {
  const errors: OrganizationSettingsErrors = {};
  const name = draft.name.trim();
  const timezone = draft.timezone.trim();
  const retention = draft.exportRetentionDays.trim();
  const isOwner = actorRole === 'OWNER';

  if (name.length === 0) {
    errors.name = 'Le nom est obligatoire.';
  } else if (name.length > 150) {
    errors.name = 'Le nom ne peut pas dépasser 150 caractères.';
  }

  if (isOwner) {
    const slug = draft.slug.trim();

    if (slug.length < 2 || slug.length > 80) {
      errors.slug = 'Le slug doit contenir entre 2 et 80 caractères.';
    } else if (!SLUG_PATTERN.test(slug)) {
      errors.slug = 'Utilisez uniquement des minuscules, des chiffres et des tirets simples.';
    }
  }

  if (!isValidTimezone(timezone)) {
    errors.timezone = 'Indiquez un fuseau IANA valide, par exemple Europe/Paris.';
  }

  if (!/^\d+$/.test(retention)) {
    errors.exportRetentionDays = 'Indiquez un nombre entier de jours.';
  } else {
    const parsed = Number(retention);

    if (parsed < 1 || parsed > 365) {
      errors.exportRetentionDays = 'La durée doit être comprise entre 1 et 365 jours.';
    }
  }

  const payload: OrganizationUpdatePayload = {};

  if (name !== current.name) {
    payload.name = name;
  }

  if (isOwner && draft.slug.trim() !== current.slug) {
    payload.slug = draft.slug.trim();
  }

  if (timezone !== current.timezone) {
    payload.timezone = timezone;
  }

  if (/^\d+$/.test(retention) && Number(retention) !== current.exportRetentionDays) {
    payload.exportRetentionDays = Number(retention);
  }

  return {
    payload: Object.keys(errors).length === 0 && Object.keys(payload).length > 0 ? payload : null,
    errors,
  };
}

export function buildInvitationPayload(
  values: { email: string; role: Role },
  actorRole: Role,
): { payload: InvitationCreatePayload | null; errors: { email?: string; role?: string } } {
  const errors: { email?: string; role?: string } = {};
  const email = values.email.trim().toLowerCase();

  if (email.length === 0) {
    errors.email = 'L’email est obligatoire.';
  } else if (email.length > MAX_EMAIL_LENGTH) {
    errors.email = 'L’email est trop long.';
  } else if (!EMAIL_PATTERN.test(email)) {
    errors.email = 'Saisissez une adresse email valide.';
  }

  if (!assignableRoles(actorRole).includes(values.role)) {
    errors.role = 'Vous ne pouvez pas attribuer ce rôle.';
  }

  return {
    payload: Object.keys(errors).length === 0 ? { email, role: values.role } : null,
    errors,
  };
}

export function buildApiKeyCreatePayload(
  values: { name: string; expiresAtLocal: string },
  now: Date = new Date(),
): {
  payload: ApiKeyCreatePayload | null;
  errors: { name?: string; expiresAt?: string };
} {
  const errors: { name?: string; expiresAt?: string } = {};
  const name = values.name.trim();
  const expiresAtLocal = values.expiresAtLocal.trim();

  if (name.length === 0) {
    errors.name = 'Le nom est obligatoire.';
  } else if (name.length > 100) {
    errors.name = 'Le nom ne peut pas dépasser 100 caractères.';
  }

  let expiresAt: string | undefined;

  if (expiresAtLocal.length > 0) {
    const parsed = new Date(expiresAtLocal);

    if (Number.isNaN(parsed.getTime())) {
      errors.expiresAt = 'Indiquez une date d’expiration valide.';
    } else if (parsed.getTime() <= now.getTime()) {
      errors.expiresAt = 'La date d’expiration doit être future.';
    } else {
      expiresAt = parsed.toISOString();
    }
  }

  return {
    payload:
      Object.keys(errors).length === 0
        ? {
            name,
            scopes: [API_KEY_SCOPE],
            ...(expiresAt === undefined ? {} : { expiresAt }),
          }
        : null,
    errors,
  };
}

export function isApiKeyExpired(key: ApiKeyView, now: Date = new Date()): boolean {
  return key.expiresAt !== null && new Date(key.expiresAt).getTime() <= now.getTime();
}

export function validateAuditTextFilters(filters: {
  actionType: string;
  resourceType: string;
  resourceId: string;
}): string | null {
  if (filters.actionType.trim().length > MAX_ACTION_TYPE_LENGTH) {
    return `Le type d’action ne peut pas dépasser ${MAX_ACTION_TYPE_LENGTH} caractères.`;
  }

  if (filters.resourceType.trim().length > MAX_RESOURCE_TYPE_LENGTH) {
    return `Le type de ressource ne peut pas dépasser ${MAX_RESOURCE_TYPE_LENGTH} caractères.`;
  }

  if (filters.resourceId.trim().length > MAX_RESOURCE_ID_LENGTH) {
    return `L’identifiant de ressource ne peut pas dépasser ${MAX_RESOURCE_ID_LENGTH} caractères.`;
  }

  return null;
}
