import { describe, expect, it } from 'vitest';
import { DEFAULT_AUTH_DESTINATION, getSafeReturnTo } from './return-to';

describe('getSafeReturnTo', () => {
  it('preserves safe internal paths including query and hash', () => {
    expect(getSafeReturnTo('/events?status=DRAFT#list')).toBe('/events?status=DRAFT#list');
  });

  it.each([
    'https://evil.example/steal',
    '//evil.example/steal',
    '/\\evil.example/steal',
    'javascript:alert(1)',
    'http://localhost/login',
    '/login',
    '/login?returnTo=%2Fevents',
    'events',
    '',
  ])('rejects the unsafe returnTo value %j', (value) => {
    expect(getSafeReturnTo(value)).toBe(DEFAULT_AUTH_DESTINATION);
  });

  it('rejects control characters and falls back safely', () => {
    expect(getSafeReturnTo('/events\nheader: value', '/safe-fallback')).toBe('/safe-fallback');
  });

  it('uses the default destination when the fallback itself is unsafe', () => {
    expect(getSafeReturnTo(null, 'https://evil.example')).toBe(DEFAULT_AUTH_DESTINATION);
  });
});
