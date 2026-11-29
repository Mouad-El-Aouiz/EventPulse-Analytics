export const DEFAULT_API_BASE_URL = '/api/v1';

function stripTrailingSlashes(value: string): string {
  const normalized = value.replace(/\/+$/, '');

  if (normalized.length === 0) {
    throw new Error('VITE_API_BASE_URL must target an API path.');
  }

  return normalized;
}

export function normalizeApiBaseUrl(rawValue: string | undefined): string {
  const value = rawValue?.trim();

  if (value === undefined || value.length === 0) {
    return DEFAULT_API_BASE_URL;
  }

  if (value.startsWith('/')) {
    if (value.startsWith('//')) {
      throw new Error('VITE_API_BASE_URL must not be protocol-relative.');
    }

    if (/[?#]/.test(value)) {
      throw new Error('VITE_API_BASE_URL must not contain a query string or fragment.');
    }

    return stripTrailingSlashes(value);
  }

  let url: URL;

  try {
    url = new URL(value);
  } catch {
    throw new Error('VITE_API_BASE_URL must be a relative path or an absolute HTTP(S) URL.');
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error('VITE_API_BASE_URL must use the HTTP or HTTPS protocol.');
  }

  if (url.username.length > 0 || url.password.length > 0) {
    throw new Error('VITE_API_BASE_URL must not contain credentials.');
  }

  if (url.search.length > 0 || url.hash.length > 0) {
    throw new Error('VITE_API_BASE_URL must not contain a query string or fragment.');
  }

  return stripTrailingSlashes(url.toString());
}

export const apiConfig = Object.freeze({
  baseUrl: normalizeApiBaseUrl(import.meta.env.VITE_API_BASE_URL),
});
