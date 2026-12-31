import { apiConfig } from '@/config/env';
import {
  API_HTTP_ERROR_CODE,
  API_INVALID_RESPONSE_CODE,
  ApiError,
  ApiNetworkError,
} from './errors';
import { queryClient } from './query-client';
import {
  accessTokenStore,
  createSingleFlight,
  type AccessTokenStore,
  type RefreshSessionResult,
} from './refresh';
import { emitSessionExpired } from './session-events';
import type { ApiProblemDetails, ApiValidationIssue } from './types';

export type HttpMethod = 'GET' | 'POST' | 'PATCH' | 'DELETE';

export type ApiQueryScalar = string | number | boolean | Date;

export type ApiQueryValue = ApiQueryScalar | null | undefined | readonly ApiQueryScalar[];

export type ApiQueryParams = Record<string, ApiQueryValue>;

export interface ApiRequestOptions {
  method?: HttpMethod;
  query?: ApiQueryParams;
  body?: unknown;
  headers?: HeadersInit;
  signal?: AbortSignal;
}

export interface ApiDownloadResult {
  blob: Blob;
  filename: string | null;
  contentType: string | null;
}

export interface ApiClientOptions {
  baseUrl: string;
  fetcher?: typeof fetch;
  tokenStore?: AccessTokenStore;
  requestIdFactory?: () => string;
  onSessionExpired?: () => void;
}

const REFRESH_PATH = '/auth/refresh';
const NO_REFRESH_PATHS = new Set<string>([
  '/auth/login',
  '/invitations/accept-token',
  REFRESH_PATH,
  '/auth/password/forgot',
  '/auth/password/reset',
]);
const REQUEST_ID_HEADER = 'X-Request-Id';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isAbortError(error: unknown): boolean {
  return (
    typeof error === 'object' && error !== null && 'name' in error && error.name === 'AbortError'
  );
}

function createRequestId(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }

  return `web-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function isQueryScalarArray(
  value: ApiQueryScalar | readonly ApiQueryScalar[],
): value is readonly ApiQueryScalar[] {
  return Array.isArray(value);
}

function appendQueryScalar(
  searchParams: URLSearchParams,
  key: string,
  value: ApiQueryScalar,
): void {
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) {
      throw new TypeError(`Invalid Date query parameter "${key}".`);
    }

    searchParams.append(key, value.toISOString());
    return;
  }

  if (typeof value === 'number' && !Number.isFinite(value)) {
    throw new TypeError(`Invalid numeric query parameter "${key}".`);
  }

  searchParams.append(key, String(value));
}

function buildQueryString(query?: ApiQueryParams): string {
  if (query === undefined) {
    return '';
  }

  const searchParams = new URLSearchParams();

  for (const [key, value] of Object.entries(query)) {
    if (value === null || value === undefined) {
      continue;
    }

    if (isQueryScalarArray(value)) {
      for (const item of value) {
        appendQueryScalar(searchParams, key, item);
      }

      continue;
    }

    appendQueryScalar(searchParams, key, value);
  }

  const serialized = searchParams.toString();

  return serialized.length === 0 ? '' : `?${serialized}`;
}

function buildRequestUrl(baseUrl: string, path: string, query?: ApiQueryParams): string {
  if (!path.startsWith('/') || path.startsWith('//')) {
    throw new Error('API request paths must be root-relative.');
  }

  if (path.includes('?') || path.includes('#')) {
    throw new Error('API request paths must not contain a query string or fragment.');
  }

  return `${baseUrl}${path}${buildQueryString(query)}`;
}

function parseRetryAfterSeconds(value: string | null): number | undefined {
  if (value === null || !/^\d+$/.test(value)) {
    return undefined;
  }

  return Number(value);
}

function readValidationIssues(value: unknown): ApiValidationIssue[] | undefined {
  if (!Array.isArray(value)) {
    return undefined;
  }

  const issues = value.flatMap((issue): ApiValidationIssue[] => {
    if (
      !isRecord(issue) ||
      typeof issue.path !== 'string' ||
      typeof issue.code !== 'string' ||
      typeof issue.message !== 'string'
    ) {
      return [];
    }

    return [{ path: issue.path, code: issue.code, message: issue.message }];
  });

  return issues.length === 0 ? undefined : issues;
}

const PROBLEM_DETAILS_STANDARD_FIELDS = new Set([
  'type',
  'title',
  'status',
  'detail',
  'instance',
  'code',
  'requestId',
  'errors',
]);

function parseProblemDetails(value: unknown): ApiProblemDetails | null {
  if (
    !isRecord(value) ||
    typeof value.type !== 'string' ||
    typeof value.title !== 'string' ||
    typeof value.status !== 'number' ||
    typeof value.code !== 'string'
  ) {
    return null;
  }

  const errors = readValidationIssues(value.errors);
  const extensions = Object.fromEntries(
    Object.entries(value).filter(([key]) => !PROBLEM_DETAILS_STANDARD_FIELDS.has(key)),
  );

  return {
    type: value.type,
    title: value.title,
    status: value.status,
    code: value.code,
    ...(typeof value.detail === 'string' ? { detail: value.detail } : {}),
    ...(typeof value.instance === 'string' ? { instance: value.instance } : {}),
    ...(typeof value.requestId === 'string' ? { requestId: value.requestId } : {}),
    ...(errors === undefined ? {} : { errors }),
    ...(Object.keys(extensions).length === 0 ? {} : { extensions }),
  };
}

async function readSuccessBody<T>(response: Response): Promise<T> {
  let text: string;

  try {
    text = await response.text();
  } catch (error) {
    if (isAbortError(error)) {
      throw error;
    }

    throw new ApiNetworkError(error);
  }

  if (response.status === 204 || text.length === 0) {
    return undefined as T;
  }

  try {
    return JSON.parse(text) as T;
  } catch (error) {
    throw new ApiError({
      status: response.status,
      code: API_INVALID_RESPONSE_CODE,
      title: 'Invalid API response',
      detail: 'The API returned an invalid JSON payload.',
      requestId: response.headers.get(REQUEST_ID_HEADER) ?? undefined,
      cause: error,
    });
  }
}

async function readApiError(response: Response): Promise<ApiError> {
  const requestId = response.headers.get(REQUEST_ID_HEADER) ?? undefined;
  const retryAfterSeconds = parseRetryAfterSeconds(response.headers.get('Retry-After'));
  let problem: ApiProblemDetails | null = null;

  try {
    const text = await response.text();

    if (text.length > 0) {
      problem = parseProblemDetails(JSON.parse(text));
    }
  } catch (error) {
    if (isAbortError(error)) {
      throw error;
    }
  }

  if (problem !== null) {
    return new ApiError({
      status: response.status,
      code: problem.code,
      title: problem.title,
      detail: problem.detail,
      type: problem.type,
      instance: problem.instance,
      requestId: problem.requestId ?? requestId,
      fieldErrors: problem.errors,
      retryAfterSeconds,
      extensions: problem.extensions,
    });
  }

  return new ApiError({
    status: response.status,
    code: API_HTTP_ERROR_CODE,
    title: response.statusText || 'Request failed',
    requestId,
    retryAfterSeconds,
  });
}

function isUnavailableRefreshError(error: unknown): boolean {
  return error instanceof ApiNetworkError || (error instanceof ApiError && error.status >= 500);
}

function extractAccessToken(payload: unknown): string | null {
  if (!isRecord(payload) || !isRecord(payload.data)) {
    return null;
  }

  const { accessToken } = payload.data;

  return typeof accessToken === 'string' && accessToken.length > 0 ? accessToken : null;
}

function parseDownloadFilename(value: string | null): string | null {
  if (value === null) {
    return null;
  }

  const encoded = /filename\*=UTF-8''([^;]+)/i.exec(value)?.[1];

  if (encoded !== undefined) {
    try {
      return decodeURIComponent(encoded.trim());
    } catch {
      return encoded.trim();
    }
  }

  return (
    /filename="([^"]+)"/i.exec(value)?.[1] ?? /filename=([^;]+)/i.exec(value)?.[1]?.trim() ?? null
  );
}

function normalizeBaseUrl(value: string): string {
  const normalized = value.trim().replace(/\/+$/, '');

  if (normalized.length === 0) {
    throw new Error('The API base URL must not be empty.');
  }

  return normalized;
}

export class ApiClient {
  private readonly baseUrl: string;
  private readonly fetcher: typeof fetch;
  private readonly tokenStore: AccessTokenStore;
  private readonly requestIdFactory: () => string;
  private readonly onSessionExpired: (() => void) | undefined;
  private readonly refreshAccessToken: () => Promise<RefreshSessionResult>;

  constructor(options: ApiClientOptions) {
    this.baseUrl = normalizeBaseUrl(options.baseUrl);
    this.fetcher = options.fetcher ?? globalThis.fetch.bind(globalThis);
    this.tokenStore = options.tokenStore ?? accessTokenStore;
    this.requestIdFactory = options.requestIdFactory ?? createRequestId;
    this.onSessionExpired = options.onSessionExpired;
    this.refreshAccessToken = createSingleFlight(() => this.performRefresh());
  }

  getAccessToken(): string | null {
    return this.tokenStore.getAccessToken();
  }

  setAccessToken(token: string): void {
    this.tokenStore.setAccessToken(token);
  }

  clearAccessToken(): void {
    this.tokenStore.setAccessToken(null);
  }

  async refreshSession(): Promise<string | null> {
    const result = await this.refreshAccessToken();

    return result.status === 'refreshed' ? result.accessToken : null;
  }

  refreshSessionResult(): Promise<RefreshSessionResult> {
    return this.refreshAccessToken();
  }

  request<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
    return this.execute<T>(path, options, true, true);
  }

  async download(path: string, options: ApiRequestOptions = {}): Promise<ApiDownloadResult> {
    const response = await this.performRequest(path, options, true, true, false);
    let blob: Blob;

    try {
      blob = await response.blob();
    } catch (error) {
      if (isAbortError(error)) {
        throw error;
      }

      throw new ApiNetworkError(error);
    }

    return {
      blob,
      filename: parseDownloadFilename(response.headers.get('Content-Disposition')),
      contentType: response.headers.get('Content-Type'),
    };
  }

  private expireSession(): void {
    this.tokenStore.setAccessToken(null);
    this.onSessionExpired?.();
  }

  private async performRefresh(): Promise<RefreshSessionResult> {
    try {
      const payload = await this.execute<unknown>(REFRESH_PATH, { method: 'POST' }, false, false);
      const accessToken = extractAccessToken(payload);

      if (accessToken === null) {
        throw new ApiError({
          status: 200,
          code: API_INVALID_RESPONSE_CODE,
          title: 'Invalid refresh response',
          detail: 'The API did not return an access token.',
        });
      }

      this.tokenStore.setAccessToken(accessToken);
      return { status: 'refreshed', accessToken };
    } catch (error) {
      if (isUnavailableRefreshError(error)) {
        return { status: 'unavailable', error };
      }

      this.expireSession();
      return { status: 'unauthenticated' };
    }
  }

  private async execute<T>(
    path: string,
    options: ApiRequestOptions,
    allowRefresh: boolean,
    sendAuth: boolean,
  ): Promise<T> {
    const response = await this.performRequest(path, options, allowRefresh, sendAuth, true);

    return readSuccessBody<T>(response);
  }

  private async performRequest(
    path: string,
    options: ApiRequestOptions,
    allowRefresh: boolean,
    sendAuth: boolean,
    acceptJson: boolean,
  ): Promise<Response> {
    const headers = new Headers(options.headers);
    headers.set('Accept', acceptJson ? 'application/json' : '*/*');

    if (!headers.has(REQUEST_ID_HEADER)) {
      headers.set(REQUEST_ID_HEADER, this.requestIdFactory());
    }

    if (sendAuth) {
      const accessToken = this.tokenStore.getAccessToken();

      if (accessToken !== null) {
        headers.set('Authorization', `Bearer ${accessToken}`);
      }
    }

    let body: RequestInit['body'];

    if (options.body instanceof FormData) {
      body = options.body;
    } else if (options.body !== undefined) {
      headers.set('Content-Type', 'application/json');
      body = JSON.stringify(options.body);
    }

    const url = buildRequestUrl(this.baseUrl, path, options.query);
    let response: Response;

    try {
      response = await this.fetcher(url, {
        method: options.method ?? 'GET',
        headers,
        credentials: 'include',
        ...(body === undefined ? {} : { body }),
        ...(options.signal === undefined ? {} : { signal: options.signal }),
      });
    } catch (error) {
      if (isAbortError(error)) {
        throw error;
      }

      throw new ApiNetworkError(error);
    }

    if (response.ok) {
      return response;
    }

    const error = await readApiError(response);

    if (response.status !== 401 || !allowRefresh || NO_REFRESH_PATHS.has(path)) {
      throw error;
    }

    const refreshResult = await this.refreshAccessToken();

    if (refreshResult.status !== 'refreshed') {
      throw error;
    }

    try {
      return await this.performRequest(path, options, false, sendAuth, acceptJson);
    } catch (retryError) {
      if (retryError instanceof ApiError && retryError.status === 401) {
        this.expireSession();
      }

      throw retryError;
    }
  }
}

export const apiClient = new ApiClient({
  baseUrl: apiConfig.baseUrl,
  tokenStore: accessTokenStore,
  onSessionExpired: () => {
    queryClient.clear();
    emitSessionExpired();
  },
});
