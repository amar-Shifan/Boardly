import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { env } from '../../config/env.js';

/** Unguessable random string, URL-safe (refresh tokens, reset tokens). */
export function randomToken(bytes = 48): string {
  return randomBytes(bytes).toString('base64url');
}

/** Plain SHA-256. Fine for refresh tokens: they are long and random, so nothing to brute-force. */
export function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

/**
 * HMAC-SHA256 with our secret. Used for 6-digit codes: there are only a million of them,
 * so a plain hash could be reversed by trying them all. Without the secret, it can't.
 */
export function hmac(value: string): string {
  return createHmac('sha256', env.TOKEN_HASH_SECRET).update(value).digest('hex');
}

/** 6 digits from a cryptographically secure source (Math.random is predictable). */
export function generateOtp(): string {
  return randomInt(0, 1_000_000).toString().padStart(6, '0');
}

/**
 * Compares two strings in constant time, so the response time doesn't reveal how many
 * characters matched. timingSafeEqual throws on different lengths, hence the check first.
 */
export function safeEqual(a: string, b: string): boolean {
  const bufferA = Buffer.from(a);
  const bufferB = Buffer.from(b);
  if (bufferA.length !== bufferB.length) return false;
  return timingSafeEqual(bufferA, bufferB);
}
