import { describe, expect, it, vi, type Mock } from 'vitest';
import { ApiClient } from './client';
import {
  API_HTTP_ERROR_CODE,
  API_INVALID_RESPONSE_CODE,
  API_NETWORK_ERROR_CODE,
  ApiError,
  ApiNetworkError,
} from './errors';
import type { AccessTokenStore } from './refresh';
import { createMemoryAccessTokenStore } from './refresh';
import type { ApiProblemDetails, ApiResponse } from './types';

type FetchMock = Mock<typeof fetch>;

const BASE_URL = '/api/v1';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function problemResponse(
  status: number,
  overrides: Partial<ApiProblemDetails> = {},
  headers: Record<string, string> = {},
): Response {
  const problem: ApiProblemDetails = {
    type: 'about:blank',
    title: 'Error',
    status,
    code: 'ERROR',
    ...overrides,
  };

  return new Response(JSON.stringify(problem), {
    status,
    headers: { 'Content-Type': 'application/problem+json', ...headers },
  });
}

function unauthorizedProblem(code = 'AUTH_TOKEN_EXPIRED'): Response {
  return problemResponse(401, {
    title: 'Unauthorized',
    code,
    detail: 'Authentication is required.',
  });
}

function createTestClient(
  fetcher: typeof fetch,
  options: { onSessionExpired?: () => void } = {},
): { client: ApiClient; tokenStore: AccessTokenStore } {
  const tokenStore = createMemoryAccessTokenStore();
  const client = new ApiClient({
    baseUrl: BASE_URL,
    fetcher,
    tokenStore,
    requestIdFactory: () => 'req-test',
    ...options,
  });

  return { client, tokenStore };
}

function getRequest(fetchMock: FetchMock, index: number): { url: string; init: RequestInit } {
  const call = fetchMock.mock.calls[index];

  if (call === undefined) {
    throw new Error(`Missing fetch call at index ${index}.`);
  }

  return {
    url: String(call[0]),
    init: call[1] ?? {},
  };
}

async function captureError(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }

  throw new Error('Expected the request to fail.');
}

function expectApiError(error: unknown): ApiError {
  expect(error).toBeInstanceOf(ApiError);

  if (!(error instanceof ApiError)) {
    throw new Error('Expected an ApiError.');
  }

  return error;
}

describe('ApiClient', () => {
  it('builds the URL, repeated parameters, headers, JSON body, and credentials', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(jsonResponse({ data: { id: 'evt_1' } }));
    const { client, tokenStore } = createTestClient(fetchMock);
    tokenStore.setAccessToken('access-token');

    const result = await client.request<ApiResponse<{ id: string }>>('/events', {
      method: 'POST',
      query: {
        status: ['PUBLISHED', 'DRAFT'],
        limit: 25,
        cursor: null,
        q: 'summer gala',
        since: new Date('2026-01-01T00:00:00.000Z'),
      },
      body: { name: 'Summer Gala' },
    });

    expect(result).toEqual({ data: { id: 'evt_1' } });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const { url, init } = getRequest(fetchMock, 0);
    const headers = new Headers(init.headers);

    expect(url).toBe(
      '/api/v1/events?status=PUBLISHED&status=DRAFT&limit=25&q=summer+gala&since=2026-01-01T00%3A00%3A00.000Z',
    );
    expect(init.method).toBe('POST');
    expect(init.body).toBe(JSON.stringify({ name: 'Summer Gala' }));
    expect(init.credentials).toBe('include');
    expect(headers.get('Accept')).toBe('application/json');
    expect(headers.get('Authorization')).toBe('Bearer access-token');
    expect(headers.get('Content-Type')).toBe('application/json');
    expect(headers.get('X-Request-Id')).toBe('req-test');
  });

  it('rejects absolute request URLs before calling fetch', async () => {
    const fetchMock = vi.fn<typeof fetch>();
    const { client } = createTestClient(fetchMock);

    await expect(client.request('https://evil.example/events')).rejects.toThrow(
      'API request paths must be root-relative.',
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('parses JSON, 202, and empty 204 responses', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse({ data: { id: 'evt_1' } }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(jsonResponse({ data: { accepted: true } }, 202));
    const { client } = createTestClient(fetchMock);

    await expect(client.request<ApiResponse<{ id: string }>>('/events/evt_1')).resolves.toEqual({
      data: { id: 'evt_1' },
    });
    await expect(
      client.request<void>('/events/evt_1', { method: 'DELETE' }),
    ).resolves.toBeUndefined();
    await expect(
      client.request<ApiResponse<{ accepted: boolean }>>('/imports', {
        method: 'POST',
        body: {},
      }),
    ).resolves.toEqual({ data: { accepted: true } });
  });

  it('normalizes Problem Details errors, validation issues, and Retry-After', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      problemResponse(
        400,
        {
          title: 'Bad Request',
          code: 'VALIDATION_ERROR',
          detail: 'The request body is invalid.',
          instance: '/api/v1/events',
          requestId: 'req-problem',
          errors: [{ path: 'body.name', code: 'too_small', message: 'Value is too small.' }],
        },
        { 'Retry-After': '7' },
      ),
    );
    const { client } = createTestClient(fetchMock);

    const error = expectApiError(
      await captureError(client.request('/events', { method: 'POST', body: {} })),
    );

    expect(error.status).toBe(400);
    expect(error.code).toBe('VALIDATION_ERROR');
    expect(error.title).toBe('Bad Request');
    expect(error.detail).toBe('The request body is invalid.');
    expect(error.instance).toBe('/api/v1/events');
    expect(error.requestId).toBe('req-problem');
    expect(error.retryAfterSeconds).toBe(7);
    expect(error.fieldErrors).toEqual([
      { path: 'body.name', code: 'too_small', message: 'Value is too small.' },
    ]);
  });

  it('falls back to a safe HTTP error when the error body is not Problem Details', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response('Bad gateway', {
        status: 502,
        statusText: 'Bad Gateway',
        headers: { 'X-Request-Id': 'edge-request' },
      }),
    );
    const { client } = createTestClient(fetchMock);

    const error = expectApiError(await captureError(client.request('/events')));

    expect(error.status).toBe(502);
    expect(error.code).toBe(API_HTTP_ERROR_CODE);
    expect(error.title).toBe('Bad Gateway');
    expect(error.detail).toBeUndefined();
    expect(error.requestId).toBe('edge-request');
    expect(error.fieldErrors).toEqual([]);
  });

  it('normalizes network failures', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockRejectedValue(new TypeError('Failed to fetch'));
    const { client } = createTestClient(fetchMock);

    const error = await captureError(client.request('/events'));

    expect(error).toBeInstanceOf(ApiNetworkError);
    expectApiError(error);
    expect((error as ApiError).status).toBe(0);
    expect((error as ApiError).code).toBe(API_NETWORK_ERROR_CODE);
  });

  it('does not convert aborted requests into network errors', async () => {
    const abortError = new DOMException('The operation was aborted.', 'AbortError');
    const fetchMock = vi.fn<typeof fetch>().mockRejectedValue(abortError);
    const { client } = createTestClient(fetchMock);

    await expect(client.request('/events')).rejects.toBe(abortError);
  });

  it('refreshes once on 401 and retries with the new in-memory token', async () => {
    let refreshCalls = 0;
    const fetchMock = vi.fn<typeof fetch>(async (input, init) => {
      const url = String(input);

      if (url === '/api/v1/auth/refresh') {
        refreshCalls += 1;
        return jsonResponse({ data: { accessToken: 'fresh-token' } });
      }

      const authorization = new Headers(init?.headers).get('Authorization');

      if (authorization === 'Bearer expired-token') {
        return unauthorizedProblem();
      }

      if (authorization === 'Bearer fresh-token') {
        return jsonResponse({ data: { ok: true } });
      }

      return unauthorizedProblem('AUTH_TOKEN_MISSING');
    });
    const { client, tokenStore } = createTestClient(fetchMock);
    tokenStore.setAccessToken('expired-token');

    await expect(client.request<ApiResponse<{ ok: boolean }>>('/events')).resolves.toEqual({
      data: { ok: true },
    });

    expect(refreshCalls).toBe(1);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(client.getAccessToken()).toBe('fresh-token');

    const refreshRequest = getRequest(fetchMock, 1);
    const refreshHeaders = new Headers(refreshRequest.init.headers);

    expect(refreshRequest.url).toBe('/api/v1/auth/refresh');
    expect(refreshRequest.init.method).toBe('POST');
    expect(refreshRequest.init.credentials).toBe('include');
    expect(refreshHeaders.has('Authorization')).toBe(false);
    expect(refreshHeaders.has('Content-Type')).toBe(false);
    expect(new Headers(getRequest(fetchMock, 2).init.headers).get('Authorization')).toBe(
      'Bearer fresh-token',
    );
  });

  it('shares one refresh request between concurrent callers', async () => {
    let refreshCalls = 0;
    let releaseRefresh!: (response: Response) => void;
    const refreshGate = new Promise<Response>((resolve) => {
      releaseRefresh = resolve;
    });
    const fetchMock = vi.fn<typeof fetch>(async (input) => {
      if (String(input) !== '/api/v1/auth/refresh') {
        throw new Error(`Unexpected request: ${String(input)}`);
      }

      refreshCalls += 1;
      return refreshGate;
    });
    const { client, tokenStore } = createTestClient(fetchMock);

    const firstRefresh = client.refreshSession();
    const secondRefresh = client.refreshSession();

    await vi.waitFor(() => {
      expect(refreshCalls).toBe(1);
    });

    releaseRefresh(jsonResponse({ data: { accessToken: 'refreshed-token' } }));

    await expect(Promise.all([firstRefresh, secondRefresh])).resolves.toEqual([
      'refreshed-token',
      'refreshed-token',
    ]);
    expect(refreshCalls).toBe(1);
    expect(tokenStore.getAccessToken()).toBe('refreshed-token');

    const { url, init } = getRequest(fetchMock, 0);

    expect(url).toBe('/api/v1/auth/refresh');
    expect(init.method).toBe('POST');
    expect(init.credentials).toBe('include');
    expect(new Headers(init.headers).has('Authorization')).toBe(false);
  });

  it('never refreshes login or refresh requests after a 401', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(unauthorizedProblem('AUTH_INVALID_CREDENTIALS'));
    const { client } = createTestClient(fetchMock);

    expectApiError(
      await captureError(
        client.request('/auth/login', {
          method: 'POST',
          body: { email: 'user@example.com', password: 'secret' },
        }),
      ),
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(getRequest(fetchMock, 0).url).toBe('/api/v1/auth/login');

    fetchMock.mockClear();

    expectApiError(await captureError(client.request('/auth/refresh', { method: 'POST' })));

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(getRequest(fetchMock, 0).url).toBe('/api/v1/auth/refresh');
  });

  it('clears the token and signals session expiry when refresh fails', async () => {
    let refreshCalls = 0;
    const onSessionExpired = vi.fn();
    const fetchMock = vi.fn<typeof fetch>(async (input) => {
      if (String(input) === '/api/v1/auth/refresh') {
        refreshCalls += 1;
        return problemResponse(401, {
          title: 'Unauthorized',
          code: 'AUTH_SESSION_REVOKED',
        });
      }

      return unauthorizedProblem();
    });
    const { client, tokenStore } = createTestClient(fetchMock, { onSessionExpired });
    tokenStore.setAccessToken('expired-token');

    const error = expectApiError(await captureError(client.request('/events')));

    expect(error.status).toBe(401);
    expect(error.code).toBe('AUTH_TOKEN_EXPIRED');
    expect(refreshCalls).toBe(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(tokenStore.getAccessToken()).toBeNull();
    expect(onSessionExpired).toHaveBeenCalledTimes(1);
  });

  it('stops after one retry when the refreshed token is still rejected', async () => {
    let refreshCalls = 0;
    let eventCalls = 0;
    const onSessionExpired = vi.fn();
    const fetchMock = vi.fn<typeof fetch>(async (input) => {
      if (String(input) === '/api/v1/auth/refresh') {
        refreshCalls += 1;
        return jsonResponse({ data: { accessToken: 'fresh-token' } });
      }

      eventCalls += 1;
      return unauthorizedProblem();
    });
    const { client, tokenStore } = createTestClient(fetchMock, { onSessionExpired });
    tokenStore.setAccessToken('expired-token');

    const error = expectApiError(await captureError(client.request('/events')));

    expect(error.status).toBe(401);
    expect(eventCalls).toBe(2);
    expect(refreshCalls).toBe(1);
    expect(tokenStore.getAccessToken()).toBeNull();
    expect(onSessionExpired).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('preserves the session when refresh is temporarily unavailable', async () => {
    const onSessionExpired = vi.fn();
    const fetchMock = vi.fn<typeof fetch>(async (input) => {
      if (String(input) === '/api/v1/auth/refresh') {
        throw new TypeError('Failed to fetch');
      }

      return unauthorizedProblem();
    });
    const { client, tokenStore } = createTestClient(fetchMock, { onSessionExpired });
    tokenStore.setAccessToken('expired-token');

    const result = await client.refreshSessionResult();

    expect(result.status).toBe('unavailable');
    expect(tokenStore.getAccessToken()).toBe('expired-token');
    expect(onSessionExpired).not.toHaveBeenCalled();
  });

  it('reports a refused refresh and clears the memory token', async () => {
    const onSessionExpired = vi.fn();
    const fetchMock = vi.fn<typeof fetch>(async () =>
      problemResponse(401, {
        title: 'Unauthorized',
        code: 'AUTH_SESSION_REVOKED',
      }),
    );
    const { client, tokenStore } = createTestClient(fetchMock, { onSessionExpired });
    tokenStore.setAccessToken('expired-token');

    const result = await client.refreshSessionResult();

    expect(result.status).toBe('unauthenticated');
    expect(tokenStore.getAccessToken()).toBeNull();
    expect(onSessionExpired).toHaveBeenCalledTimes(1);
  });

  it('rejects invalid JSON success responses without exposing the raw body', async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response('not-json', {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    const { client } = createTestClient(fetchMock);

    const error = expectApiError(await captureError(client.request('/events')));

    expect(error.status).toBe(200);
    expect(error.code).toBe(API_INVALID_RESPONSE_CODE);
    expect(error.detail).toBe('The API returned an invalid JSON payload.');
    expect(error.message).not.toContain('not-json');
  });
});
