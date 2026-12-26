
import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
} from 'node:crypto';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;
const KEY_LENGTH = 32;

export interface EncryptedMailToken {
  ciphertext: string;
  iv: string;
  authTag: string;
}

function assertValidKey(key: Buffer): void {
  if (key.length !== KEY_LENGTH) {
    throw new Error('MAIL_ENCRYPTION_KEY must contain exactly 32 bytes');
  }
}

export function encryptMailToken(
  token: string,
  key: Buffer,
  invitationId: string,
): EncryptedMailToken {
  assertValidKey(key);

  if (!token || !invitationId) {
    throw new Error('Token and invitation ID are required');
  }

  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv(ALGORITHM, key, iv);

  cipher.setAAD(Buffer.from(invitationId, 'utf8'));

  const encrypted = Buffer.concat([
    cipher.update(token, 'utf8'),
    cipher.final(),
  ]);

  return {
    ciphertext: encrypted.toString('base64'),
    iv: iv.toString('hex'),
    authTag: cipher.getAuthTag().toString('hex'),
  };
}

export function decryptMailToken(
  encrypted: EncryptedMailToken,
  key: Buffer,
  invitationId: string,
): string {
  assertValidKey(key);

  const iv = Buffer.from(encrypted.iv, 'hex');
  const authTag = Buffer.from(encrypted.authTag, 'hex');

  if (
    iv.length !== IV_LENGTH ||
    authTag.length !== AUTH_TAG_LENGTH ||
    !invitationId
  ) {
    throw new Error('Invalid encrypted mail token');
  }

  const decipher = createDecipheriv(ALGORITHM, key, iv);

  decipher.setAAD(Buffer.from(invitationId, 'utf8'));
  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(encrypted.ciphertext, 'base64')),
    decipher.final(),
  ]);

  return decrypted.toString('utf8');
}

