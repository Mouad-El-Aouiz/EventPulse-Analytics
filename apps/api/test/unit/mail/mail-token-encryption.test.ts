
import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  decryptMailToken,
  encryptMailToken,
} from '../../../src/shared/crypto/mail-token-encryption.js';

describe('mail token encryption', () => {
  const key = randomBytes(32);
  const invitationId = 'a6a4c0c0-9a11-4f1b-9a0e-2e0f7c1d1234';
  const token = 'secret-invitation-token';

  it('encrypts and decrypts a token', () => {
    const encrypted = encryptMailToken(token, key, invitationId);

    expect(encrypted.ciphertext).not.toContain(token);
    expect(decryptMailToken(encrypted, key, invitationId)).toBe(token);
  });

  it('uses a different IV for each encryption', () => {
    const first = encryptMailToken(token, key, invitationId);
    const second = encryptMailToken(token, key, invitationId);

    expect(first.iv).not.toBe(second.iv);
    expect(first.ciphertext).not.toBe(second.ciphertext);
  });

  it('rejects decryption with another key', () => {
    const encrypted = encryptMailToken(token, key, invitationId);

    expect(() =>
      decryptMailToken(encrypted, randomBytes(32), invitationId),
    ).toThrow();
  });

  it('rejects decryption with another invitation ID', () => {
    const encrypted = encryptMailToken(token, key, invitationId);

    expect(() =>
      decryptMailToken(
        encrypted,
        key,
        'another-invitation-id',
      ),
    ).toThrow();
  });

  it('rejects a modified authentication tag', () => {
    const encrypted = encryptMailToken(token, key, invitationId);

    const tampered = {
      ...encrypted,
      authTag: `${encrypted.authTag.slice(0, -2)}00`,
    };

    expect(() =>
      decryptMailToken(tampered, key, invitationId),
    ).toThrow();
  });

  it('rejects a key with an invalid length', () => {
    expect(() =>
      encryptMailToken(token, randomBytes(16), invitationId),
    ).toThrow();
  });
});
