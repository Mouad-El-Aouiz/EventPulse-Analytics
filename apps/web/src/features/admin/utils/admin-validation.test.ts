import { describe, expect, it } from 'vitest';
import type { ApiKeyView, OrganizationView } from '@/features/organizations/organizations.types';
import {
  API_KEY_SCOPE,
  buildApiKeyCreatePayload,
  buildInvitationPayload,
  buildOrganizationUpdate,
  isApiKeyExpired,
  organizationSettingsFromView,
  validateAuditTextFilters,
} from './admin-validation';

const ORGANIZATION: OrganizationView = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'EventPulse',
  slug: 'eventpulse',
  timezone: 'Europe/Paris',
  currency: 'EUR',
  exportRetentionDays: 30,
  role: 'OWNER',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-02T00:00:00.000Z',
};

const API_KEY: ApiKeyView = {
  id: '33333333-3333-4333-8333-333333333333',
  name: 'Ingestion',
  keyPrefix: 'epk_abcdef',
  scopes: ['ingestion:write'],
  status: 'ACTIVE',
  lastUsedAt: null,
  expiresAt: null,
  revokedAt: null,
  createdAt: '2026-01-01T00:00:00.000Z',
};

describe('organization settings validation', () => {
  it('sends only changed fields and never sends the slug for an administrator', () => {
    const draft = {
      ...organizationSettingsFromView(ORGANIZATION),
      name: 'EventPulse Analytics',
      slug: 'nouveau-slug',
    };

    expect(buildOrganizationUpdate(ORGANIZATION, draft, 'ADMIN')).toEqual({
      payload: { name: 'EventPulse Analytics' },
      errors: {},
    });
  });

  it('includes slug, timezone and retention changes for an owner', () => {
    const draft = {
      ...organizationSettingsFromView(ORGANIZATION),
      slug: 'eventpulse-analytics',
      timezone: 'Africa/Casablanca',
      exportRetentionDays: '90',
    };

    expect(buildOrganizationUpdate(ORGANIZATION, draft, 'OWNER')).toEqual({
      payload: {
        slug: 'eventpulse-analytics',
        timezone: 'Africa/Casablanca',
        exportRetentionDays: 90,
      },
      errors: {},
    });
  });

  it('returns no payload when nothing changed', () => {
    expect(
      buildOrganizationUpdate(ORGANIZATION, organizationSettingsFromView(ORGANIZATION), 'OWNER'),
    ).toEqual({ payload: null, errors: {} });
  });

  it('rejects invalid slug, timezone and retention values', () => {
    const draft = {
      ...organizationSettingsFromView(ORGANIZATION),
      slug: 'Slug Invalide',
      timezone: 'Mars/Olympus',
      exportRetentionDays: '0',
    };
    const result = buildOrganizationUpdate(ORGANIZATION, draft, 'OWNER');

    expect(result.payload).toBeNull();
    expect(result.errors.slug).toBeDefined();
    expect(result.errors.timezone).toBeDefined();
    expect(result.errors.exportRetentionDays).toBe(
      'La durée doit être comprise entre 1 et 365 jours.',
    );
  });
});

describe('invitation validation', () => {
  it('normalizes the email and keeps the selected role', () => {
    expect(
      buildInvitationPayload({ email: '  NEW.MEMBER@Example.com ', role: 'ANALYST' }, 'ADMIN'),
    ).toEqual({
      payload: { email: 'new.member@example.com', role: 'ANALYST' },
      errors: {},
    });
  });

  it('prevents an administrator from inviting an owner', () => {
    const result = buildInvitationPayload({ email: 'owner@example.com', role: 'OWNER' }, 'ADMIN');

    expect(result.payload).toBeNull();
    expect(result.errors.role).toBe('Vous ne pouvez pas attribuer ce rôle.');
  });

  it('rejects malformed emails', () => {
    const result = buildInvitationPayload({ email: 'not-an-email', role: 'VIEWER' }, 'OWNER');

    expect(result.payload).toBeNull();
    expect(result.errors.email).toBe('Saisissez une adresse email valide.');
  });
});

describe('API key validation', () => {
  const now = new Date('2026-01-01T12:00:00.000Z');

  it('builds a scoped payload with an ISO future expiry', () => {
    const result = buildApiKeyCreatePayload(
      { name: '  Partenaire  ', expiresAtLocal: '2026-06-01T10:00' },
      now,
    );

    expect(result.errors).toEqual({});
    expect(result.payload?.name).toBe('Partenaire');
    expect(result.payload?.scopes).toEqual([API_KEY_SCOPE]);
    expect(result.payload?.expiresAt).toBe(new Date('2026-06-01T10:00').toISOString());
  });

  it('accepts a missing expiry and rejects a past expiry', () => {
    expect(buildApiKeyCreatePayload({ name: 'Sans expiration', expiresAtLocal: '' }, now)).toEqual({
      payload: { name: 'Sans expiration', scopes: [API_KEY_SCOPE] },
      errors: {},
    });

    const past = buildApiKeyCreatePayload(
      { name: 'Ancienne', expiresAtLocal: '2025-12-01T10:00' },
      now,
    );
    expect(past.payload).toBeNull();
    expect(past.errors.expiresAt).toBe('La date d’expiration doit être future.');
  });

  it('requires a name and detects expired keys', () => {
    const missing = buildApiKeyCreatePayload({ name: '  ', expiresAtLocal: '' }, now);
    expect(missing.payload).toBeNull();
    expect(missing.errors.name).toBe('Le nom est obligatoire.');

    expect(isApiKeyExpired(API_KEY, now)).toBe(false);
    expect(isApiKeyExpired({ ...API_KEY, expiresAt: '2025-12-31T00:00:00.000Z' }, now)).toBe(true);
    expect(isApiKeyExpired({ ...API_KEY, status: 'REVOKED' }, now)).toBe(false);
  });
});

describe('audit text validation', () => {
  it('enforces backend length limits', () => {
    expect(
      validateAuditTextFilters({
        actionType: 'A'.repeat(81),
        resourceType: '',
        resourceId: '',
      }),
    ).toContain('80');
    expect(
      validateAuditTextFilters({
        actionType: '',
        resourceType: 'R'.repeat(51),
        resourceId: '',
      }),
    ).toContain('50');
    expect(
      validateAuditTextFilters({
        actionType: '',
        resourceType: '',
        resourceId: 'I'.repeat(201),
      }),
    ).toContain('200');
    expect(
      validateAuditTextFilters({
        actionType: 'AUTH_LOGIN',
        resourceType: 'session',
        resourceId: 'x',
      }),
    ).toBeNull();
  });
});
