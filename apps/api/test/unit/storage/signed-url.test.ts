import { describe, expect, it } from 'vitest';
import {
  buildSignedQuery,
  createSignedUrlToken,
  signedUrlExpiry,
  verifySignedUrlToken,
} from '../../../src/shared/storage/signed-url.js';

const NOW = new Date('2026-11-28T10:00:00.000Z');

describe('signed download URLs', () => {
  it('validates a token before expiry', () => {
    const expiresAt = signedUrlExpiry(NOW);
    const token = createSignedUrlToken({ resource: 'export', id: 'abc', expiresAt });

    expect(expiresAt).toBe(Math.floor(NOW.getTime() / 1000) + 900);
    expect(verifySignedUrlToken({ resource: 'export', id: 'abc', expiresAt }, token, NOW)).toBe(
      true,
    );
  });

  it('rejects an expired token even when the signature matches', () => {
    const expiresAt = Math.floor(NOW.getTime() / 1000) - 1;
    const token = createSignedUrlToken({ resource: 'export', id: 'abc', expiresAt });

    expect(verifySignedUrlToken({ resource: 'export', id: 'abc', expiresAt }, token, NOW)).toBe(
      false,
    );
  });

  it('rejects a token reused for another resource or id', () => {
    const expiresAt = signedUrlExpiry(NOW);
    const token = createSignedUrlToken({ resource: 'export', id: 'abc', expiresAt });

    expect(verifySignedUrlToken({ resource: 'import', id: 'abc', expiresAt }, token, NOW)).toBe(
      false,
    );
    expect(verifySignedUrlToken({ resource: 'export', id: 'def', expiresAt }, token, NOW)).toBe(
      false,
    );
  });

  it('rejects a tampered expiry', () => {
    const token = createSignedUrlToken({
      resource: 'export',
      id: 'abc',
      expiresAt: signedUrlExpiry(NOW),
    });

    expect(
      verifySignedUrlToken(
        { resource: 'export', id: 'abc', expiresAt: signedUrlExpiry(NOW) + 60 },
        token,
        NOW,
      ),
    ).toBe(false);
  });

  it('builds a query string with an encoded signature', () => {
    const query = buildSignedQuery('import', 'abc', NOW);
    const params = new URLSearchParams(query);

    expect(params.get('expires')).toBe(String(signedUrlExpiry(NOW)));
    expect(params.get('signature')).toBeTruthy();
  });
});
