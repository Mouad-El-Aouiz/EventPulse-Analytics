import { createHmac, timingSafeEqual } from 'node:crypto';
import { env } from '../../config/env.js';

const SIGNING_KEY = env.JWT_ACCESS_SECRET ?? 'development-only-jwt-secret-change-before-production';

export interface SignedUrlPayload {
  resource: string;
  id: string;
  expiresAt: number;
}

function signatureMessage(resource: string, id: string, expiresAt: number): string {
  return `signed-url:${resource}:${id}:${expiresAt}`;
}

export function createSignedUrlToken(payload: SignedUrlPayload): string {
  return createHmac('sha256', SIGNING_KEY)
    .update(signatureMessage(payload.resource, payload.id, payload.expiresAt))
    .digest('base64url');
}

export function verifySignedUrlToken(
  payload: SignedUrlPayload,
  token: string,
  now: Date = new Date(),
): boolean {
  if (!Number.isInteger(payload.expiresAt) || payload.expiresAt * 1000 <= now.getTime()) {
    return false;
  }

  const expected = Buffer.from(createSignedUrlToken(payload), 'utf8');
  const provided = Buffer.from(token, 'utf8');

  if (expected.length !== provided.length) {
    return false;
  }

  return timingSafeEqual(expected, provided);
}

export function signedUrlExpiry(now: Date = new Date()): number {
  return Math.floor(now.getTime() / 1000) + env.EXPORT_SIGNED_URL_TTL_SECONDS;
}

export function buildSignedQuery(resource: string, id: string, now: Date = new Date()): string {
  const expiresAt = signedUrlExpiry(now);
  const signature = createSignedUrlToken({ resource, id, expiresAt });
  return `expires=${expiresAt}&signature=${encodeURIComponent(signature)}`;
}
