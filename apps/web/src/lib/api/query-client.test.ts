import { describe, expect, it } from 'vitest';
import { ApiError, ApiNetworkError } from './errors';
import {
  createQueryClient,
  QUERY_GC_TIME_MS,
  QUERY_MAX_RETRIES,
  QUERY_STALE_TIME_MS,
  shouldRetryQuery,
} from './query-client';

describe('QueryClient configuration', () => {
  it('uses coherent query and mutation defaults', () => {
    const defaults = createQueryClient().getDefaultOptions();

    expect(defaults.queries).toMatchObject({
      staleTime: QUERY_STALE_TIME_MS,
      gcTime: QUERY_GC_TIME_MS,
      retry: shouldRetryQuery,
      refetchOnWindowFocus: false,
    });
    expect(defaults.mutations?.retry).toBe(false);
  });

  it('retries only network, server, and non-aborted failures', () => {
    const clientError = new ApiError({
      status: 404,
      code: 'NOT_FOUND',
      title: 'Not Found',
    });
    const serverError = new ApiError({
      status: 503,
      code: 'UNAVAILABLE',
      title: 'Unavailable',
    });
    const networkError = new ApiNetworkError(new TypeError('Failed to fetch'));
    const abortError = new Error('The operation was aborted.');
    abortError.name = 'AbortError';

    expect(shouldRetryQuery(1, clientError)).toBe(false);
    expect(shouldRetryQuery(1, serverError)).toBe(true);
    expect(shouldRetryQuery(QUERY_MAX_RETRIES, serverError)).toBe(false);
    expect(shouldRetryQuery(1, networkError)).toBe(true);
    expect(shouldRetryQuery(1, abortError)).toBe(false);
  });
});
