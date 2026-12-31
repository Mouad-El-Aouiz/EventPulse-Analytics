import type { ApiValidationIssue } from './types';

export const API_HTTP_ERROR_CODE = 'API_HTTP_ERROR';
export const API_INVALID_RESPONSE_CODE = 'API_INVALID_RESPONSE';
export const API_NETWORK_ERROR_CODE = 'API_NETWORK_ERROR';

export interface ApiErrorInit {
  status: number;
  code: string;
  title: string;
  detail?: string;
  type?: string;
  instance?: string;
  requestId?: string;
  fieldErrors?: readonly ApiValidationIssue[];
  retryAfterSeconds?: number;
  cause?: unknown;
  extensions?: Readonly<Record<string, unknown>>;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly title: string;
  readonly detail: string | undefined;
  readonly type: string | undefined;
  readonly instance: string | undefined;
  readonly requestId: string | undefined;
  readonly fieldErrors: readonly ApiValidationIssue[];
  readonly retryAfterSeconds: number | undefined;
  readonly extensions: Readonly<Record<string, unknown>>;

  constructor(init: ApiErrorInit) {
    super(init.detail ?? init.title, init.cause === undefined ? undefined : { cause: init.cause });

    this.name = 'ApiError';
    this.status = init.status;
    this.code = init.code;
    this.title = init.title;
    this.detail = init.detail;
    this.type = init.type;
    this.instance = init.instance;
    this.requestId = init.requestId;
    this.fieldErrors = init.fieldErrors ?? [];
    this.retryAfterSeconds = init.retryAfterSeconds;
    this.extensions = init.extensions ?? {};
  }
}

export class ApiNetworkError extends ApiError {
  constructor(cause?: unknown) {
    super({
      status: 0,
      code: API_NETWORK_ERROR_CODE,
      title: 'Network Error',
      detail: 'The API could not be reached.',
      cause,
    });

    this.name = 'ApiNetworkError';
  }
}
