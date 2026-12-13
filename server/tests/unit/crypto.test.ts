import * as nodeCrypto from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import {
  generateOtp,
  hmac,
  randomToken,
  safeEqual,
  sha256,
} from '../../src/shared/security/crypto.js';

// Real randomInt by default; one test makes it return a small number.
vi.mock('node:crypto', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:crypto')>();
  return { ...actual, randomInt: vi.fn(actual.randomInt) };
});

describe('randomToken', () => {
  it('returns URL-safe base64 of the requested size, different every time', () => {
    const token = randomToken(48);
    expect(token).toMatch(/^[A-Za-z0-9_-]{64}$/); // 48 bytes → 64 base64url characters
    expect(randomToken(48)).not.toBe(token);
  });
});

describe('sha256', () => {
  it('matches the standard test vector', () => {
    expect(sha256('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });
});

describe('hmac', () => {
  it('is deterministic and uses TOKEN_HASH_SECRET', () => {
    const expected = nodeCrypto
      .createHmac('sha256', process.env.TOKEN_HASH_SECRET!)
      .update('123456')
      .digest('hex');
    expect(hmac('123456')).toBe(expected);
    expect(hmac('123456')).toBe(hmac('123456'));
  });

  it('differs from a plain hash, so it cannot be reversed without the secret', () => {
    expect(hmac('123456')).not.toBe(sha256('123456'));
    expect(hmac('123456')).not.toBe(hmac('123457'));
  });
});

describe('generateOtp', () => {
  it('returns exactly 6 digits', () => {
    for (let i = 0; i < 100; i++) expect(generateOtp()).toMatch(/^\d{6}$/);
  });

  it('keeps leading zeros', () => {
    vi.mocked(nodeCrypto.randomInt).mockReturnValueOnce(42 as never);
    expect(generateOtp()).toBe('000042');
  });
});

describe('safeEqual', () => {
  it('compares strings', () => {
    expect(safeEqual('abc', 'abc')).toBe(true);
    expect(safeEqual('abc', 'abd')).toBe(false);
  });

  it('returns false (instead of throwing) for different lengths', () => {
    expect(safeEqual('abc', 'abcd')).toBe(false);
    expect(safeEqual('', 'a')).toBe(false);
  });
});
