import { describe, expect, it } from 'vitest';
import type { ApiRequestOptions } from '@/lib/api/client';
import { LOGIN_RESPONSE, ME_RESPONSE, SWITCH_RESPONSE } from '@/test/auth-fixtures';
import { createAuthApi } from './auth.api';

interface RecordedCall {
  path: string;
  options: ApiRequestOptions | undefined;
}

function createRecordingApi() {
  const calls: RecordedCall[] = [];
  const api = createAuthApi({
    async request<T>(path: string, options?: ApiRequestOptions): Promise<T> {
      calls.push({ path, options });

      if (path === '/auth/login') {
        return { data: LOGIN_RESPONSE } as T;
      }

      if (path === '/auth/me') {
        return { data: ME_RESPONSE } as T;
      }

      if (path === '/auth/switch-organization') {
        return { data: SWITCH_RESPONSE } as T;
      }

      return undefined as T;
    },
  });

  return { api, calls };
}

describe('auth API contracts', () => {
  it('posts login credentials and unwraps the auth payload', async () => {
    const { api, calls } = createRecordingApi();

    await expect(api.login({ email: 'alice@example.com', password: 'secret' })).resolves.toEqual(
      LOGIN_RESPONSE,
    );
    expect(calls).toEqual([
      {
        path: '/auth/login',
        options: {
          method: 'POST',
          body: { email: 'alice@example.com', password: 'secret' },
        },
      },
    ]);
  });

  it('loads the profile from GET /auth/me', async () => {
    const { api, calls } = createRecordingApi();

    await expect(api.fetchMe()).resolves.toEqual(ME_RESPONSE);
    expect(calls).toEqual([{ path: '/auth/me', options: undefined }]);
  });

  it('logs out with POST /auth/logout', async () => {
    const { api, calls } = createRecordingApi();

    await expect(api.logout()).resolves.toBeUndefined();
    expect(calls).toEqual([{ path: '/auth/logout', options: { method: 'POST' } }]);
  });

  it('switches organization with the backend organizationId body', async () => {
    const { api, calls } = createRecordingApi();
    const organizationId = SWITCH_RESPONSE.activeOrganization.id;

    await expect(api.switchOrganization(organizationId)).resolves.toEqual(SWITCH_RESPONSE);
    expect(calls).toEqual([
      {
        path: '/auth/switch-organization',
        options: { method: 'POST', body: { organizationId } },
      },
    ]);
  });
});
