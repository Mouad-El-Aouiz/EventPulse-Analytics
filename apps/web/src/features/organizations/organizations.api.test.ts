import { describe, expect, it } from 'vitest';
import type { ApiRequestOptions } from '@/lib/api/client';
import { createOrganizationsApi } from './organizations.api';
import type {
  ApiKeyView,
  CreatedApiKeyView,
  InvitationView,
  MembershipView,
  OrganizationView,
  RotatedApiKeyView,
} from './organizations.types';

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

const MEMBER: MembershipView = {
  id: '22222222-2222-4222-8222-222222222222',
  userId: '99999999-9999-4999-8999-999999999999',
  email: 'member@example.com',
  displayName: 'Membre',
  role: 'VIEWER',
  status: 'ACTIVE',
  joinedAt: '2026-01-01T00:00:00.000Z',
  disabledAt: null,
};

const INVITATION: InvitationView = {
  id: '33333333-3333-4333-8333-333333333333',
  email: 'invite@example.com',
  role: 'ANALYST',
  status: 'PENDING',
  invitedByUserId: MEMBER.userId,
  expiresAt: '2026-02-01T00:00:00.000Z',
  acceptedAt: null,
  revokedAt: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  mailStatus: 'PENDING',
};

const API_KEY: ApiKeyView = {
  id: '44444444-4444-4444-8444-444444444444',
  name: 'Ingestion',
  keyPrefix: 'epk_abcdef',
  scopes: ['ingestion:write'],
  status: 'ACTIVE',
  lastUsedAt: null,
  expiresAt: null,
  revokedAt: null,
  createdAt: '2026-01-01T00:00:00.000Z',
};

const CREATED_KEY: CreatedApiKeyView = { ...API_KEY, secret: 'epk_abcdef_secret' };
const ROTATED_KEY: RotatedApiKeyView = {
  ...API_KEY,
  id: '55555555-5555-4555-8555-555555555555',
  secret: 'epk_123456_secret',
  replacedKeyId: API_KEY.id,
};

interface RecordedCall {
  path: string;
  options: ApiRequestOptions | undefined;
}

function createRecordingApi() {
  const calls: RecordedCall[] = [];
  const api = createOrganizationsApi({
    async request<T>(path: string, options?: ApiRequestOptions): Promise<T> {
      calls.push({ path, options });

      if (path === '/organizations/current') {
        return { data: ORGANIZATION } as unknown as T;
      }

      if (path === '/organizations/current/members') {
        return { data: [MEMBER] } as unknown as T;
      }

      if (path === '/organizations/current/invitations') {
        return options?.method === 'POST'
          ? ({ data: INVITATION } as unknown as T)
          : ({ data: [INVITATION] } as unknown as T);
      }

      if (path === '/organizations/current/api-keys') {
        return options?.method === 'POST'
          ? ({ data: CREATED_KEY } as unknown as T)
          : ({ data: [API_KEY] } as unknown as T);
      }

      if (path.endsWith('/rotate')) {
        return { data: ROTATED_KEY } as unknown as T;
      }

      if (path.includes('/members/')) {
        return { data: MEMBER } as unknown as T;
      }

      if (options?.method === 'DELETE' || path.endsWith('/revoke')) {
        return undefined as unknown as T;
      }

      return { data: INVITATION } as unknown as T;
    },
  });

  return { api, calls };
}

describe('organizations administration API contracts', () => {
  it('updates the current organization with only the provided fields', async () => {
    const { api, calls } = createRecordingApi();

    await expect(
      api.updateCurrent({ name: 'Nouveau nom', timezone: 'Africa/Casablanca' }),
    ).resolves.toEqual(ORGANIZATION);

    expect(calls[0]).toEqual({
      path: '/organizations/current',
      options: {
        method: 'PATCH',
        body: { name: 'Nouveau nom', timezone: 'Africa/Casablanca' },
      },
    });
  });

  it('lists, updates and removes members', async () => {
    const { api, calls } = createRecordingApi();

    await expect(api.listMembers()).resolves.toEqual([MEMBER]);
    await expect(api.updateMember(MEMBER.id, { role: 'ANALYST' })).resolves.toEqual(MEMBER);
    await expect(api.removeMember(MEMBER.id)).resolves.toBeUndefined();

    expect(calls[0]).toEqual({
      path: '/organizations/current/members',
      options: { signal: undefined },
    });
    expect(calls[1]).toEqual({
      path: `/organizations/current/members/${MEMBER.id}`,
      options: { method: 'PATCH', body: { role: 'ANALYST' } },
    });
    expect(calls[2]).toEqual({
      path: `/organizations/current/members/${MEMBER.id}`,
      options: { method: 'DELETE' },
    });
  });

  it('lists, creates and revokes invitations', async () => {
    const { api, calls } = createRecordingApi();

    await expect(api.listInvitations()).resolves.toEqual([INVITATION]);
    await expect(
      api.createInvitation({ email: 'invite@example.com', role: 'ANALYST' }),
    ).resolves.toEqual(INVITATION);
    await expect(api.revokeInvitation(INVITATION.id)).resolves.toBeUndefined();

    expect(calls[0]?.path).toBe('/organizations/current/invitations');
    expect(calls[1]).toEqual({
      path: '/organizations/current/invitations',
      options: {
        method: 'POST',
        body: { email: 'invite@example.com', role: 'ANALYST' },
      },
    });
    expect(calls[2]).toEqual({
      path: `/organizations/current/invitations/${INVITATION.id}`,
      options: { method: 'DELETE' },
    });
  });

  it('lists, creates, revokes and rotates API keys', async () => {
    const { api, calls } = createRecordingApi();

    await expect(api.listApiKeys()).resolves.toEqual([API_KEY]);
    await expect(
      api.createApiKey({ name: 'Ingestion', scopes: ['ingestion:write'] }),
    ).resolves.toEqual(CREATED_KEY);
    await expect(api.revokeApiKey(API_KEY.id)).resolves.toBeUndefined();
    await expect(api.rotateApiKey(API_KEY.id)).resolves.toEqual(ROTATED_KEY);

    expect(calls[0]).toEqual({
      path: '/organizations/current/api-keys',
      options: { signal: undefined },
    });
    expect(calls[1]).toEqual({
      path: '/organizations/current/api-keys',
      options: {
        method: 'POST',
        body: { name: 'Ingestion', scopes: ['ingestion:write'] },
      },
    });
    expect(calls[2]).toEqual({
      path: `/organizations/current/api-keys/${API_KEY.id}/revoke`,
      options: { method: 'POST' },
    });
    expect(calls[3]).toEqual({
      path: `/organizations/current/api-keys/${API_KEY.id}/rotate`,
      options: { method: 'POST', body: {} },
    });
  });
});
