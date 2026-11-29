import { describe, expect, it } from 'vitest';
import { DEFAULT_API_BASE_URL, normalizeApiBaseUrl } from './env';

describe('normalizeApiBaseUrl', () => {
  it.each([undefined, '', '   '])('falls back to the default for %j', (value) => {
    expect(normalizeApiBaseUrl(value)).toBe(DEFAULT_API_BASE_URL);
  });

  it('normalizes relative and absolute URLs without trailing slashes', () => {
    expect(normalizeApiBaseUrl('/api/v1/')).toBe('/api/v1');
    expect(normalizeApiBaseUrl('https://api.eventpulse.test/v1/')).toBe(
      'https://api.eventpulse.test/v1',
    );
  });

  it.each([
    '//api.eventpulse.test/v1',
    '/',
    'api/v1',
    'ftp://api.eventpulse.test',
    'https://user:password@api.eventpulse.test',
    'https://api.eventpulse.test/v1?token=secret',
    'https://api.eventpulse.test/v1#fragment',
  ])('rejects the invalid value %s', (value) => {
    expect(() => normalizeApiBaseUrl(value)).toThrow(/VITE_API_BASE_URL/);
  });
});
