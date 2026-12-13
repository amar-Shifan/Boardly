import { Types } from 'mongoose';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { OtpModel } from '../../src/modules/auth/otp.model.js';
import { MongoOtpRepository } from '../../src/modules/auth/otp.mongo.repository.js';
import type { NewOtp } from '../../src/modules/auth/otp.types.js';
import { clearDb, startMongo, stopMongo } from './setup/mongo.js';

const repo = new MongoOtpRepository();
const userId = new Types.ObjectId().toString();
const otherUserId = new Types.ObjectId().toString();
const inMinutes = (minutes: number) => new Date(Date.now() + minutes * 60 * 1000);

function newOtp(overrides: Partial<NewOtp> = {}): NewOtp {
  return {
    userId,
    purpose: 'verify_email',
    codeHash: 'hash-1',
    expiresAt: inMinutes(10),
    ...overrides,
  };
}

beforeAll(startMongo);
afterAll(stopMongo);
beforeEach(clearDb);

describe('create', () => {
  it('returns a plain Otp with string ids and defaults', async () => {
    const otp = await repo.create(newOtp());

    expect(otp).toMatchObject({
      userId,
      purpose: 'verify_email',
      codeHash: 'hash-1',
      attempts: 0,
      usedAt: null,
    });
    expect(otp.id).toMatch(/^[a-f0-9]{24}$/);
    expect(otp.createdAt).toBeInstanceOf(Date);
  });
});

describe('findLatestActive', () => {
  it('returns the newest unused, unexpired code, including its hash', async () => {
    await repo.create(newOtp({ codeHash: 'older' }));
    await repo.create(newOtp({ codeHash: 'newest' }));

    const latest = await repo.findLatestActive(userId, 'verify_email');
    expect(latest?.codeHash).toBe('newest');
  });

  it('skips used and expired codes, and other users or purposes', async () => {
    const used = await repo.create(newOtp({ codeHash: 'used' }));
    await repo.markUsed(used.id);
    await repo.create(newOtp({ codeHash: 'expired', expiresAt: inMinutes(-1) }));
    await repo.create(newOtp({ codeHash: 'other-user', userId: otherUserId }));
    await repo.create(newOtp({ codeHash: 'reset', purpose: 'reset_password' }));

    expect(await repo.findLatestActive(userId, 'verify_email')).toBeNull();
  });
});

describe('findActiveByHash', () => {
  it('finds an active code by purpose and hash only', async () => {
    const created = await repo.create(
      newOtp({ purpose: 'reset_password', codeHash: 'reset-hash' }),
    );

    expect((await repo.findActiveByHash('reset_password', 'reset-hash'))?.id).toBe(created.id);
    expect(await repo.findActiveByHash('verify_email', 'reset-hash')).toBeNull();
    expect(await repo.findActiveByHash('reset_password', 'wrong-hash')).toBeNull();
  });

  it('does not return used or expired codes', async () => {
    const used = await repo.create(newOtp({ purpose: 'reset_password', codeHash: 'a' }));
    await repo.markUsed(used.id);
    await repo.create(
      newOtp({ purpose: 'reset_password', codeHash: 'b', expiresAt: inMinutes(-1) }),
    );

    expect(await repo.findActiveByHash('reset_password', 'a')).toBeNull();
    expect(await repo.findActiveByHash('reset_password', 'b')).toBeNull();
  });
});

describe('incrementAttempts / markUsed', () => {
  it('returns the new attempt count each time', async () => {
    const otp = await repo.create(newOtp());

    expect(await repo.incrementAttempts(otp.id)).toBe(1);
    expect(await repo.incrementAttempts(otp.id)).toBe(2);
    expect((await repo.findLatestActive(userId, 'verify_email'))?.attempts).toBe(2);
  });

  it('markUsed sets usedAt', async () => {
    const otp = await repo.create(newOtp());
    await repo.markUsed(otp.id);

    const stored = await OtpModel.findById(otp.id).lean().exec();
    expect(stored?.usedAt).toBeInstanceOf(Date);
  });
});

describe('invalidateAll', () => {
  it('uses up every open code of that user and purpose, and nothing else', async () => {
    await repo.create(newOtp({ codeHash: 'x' }));
    await repo.create(newOtp({ codeHash: 'y' }));
    await repo.create(newOtp({ codeHash: 'reset', purpose: 'reset_password' }));
    await repo.create(newOtp({ codeHash: 'other', userId: otherUserId }));

    await repo.invalidateAll(userId, 'verify_email');

    expect(await repo.findLatestActive(userId, 'verify_email')).toBeNull();
    expect(await repo.findLatestActive(userId, 'reset_password')).not.toBeNull();
    expect(await repo.findLatestActive(otherUserId, 'verify_email')).not.toBeNull();
  });
});

describe('indexes', () => {
  it('has a TTL index on expiresAt so MongoDB deletes expired codes', async () => {
    const indexes = await OtpModel.collection.indexes();
    expect(indexes).toContainEqual(
      expect.objectContaining({ key: { expiresAt: 1 }, expireAfterSeconds: 0 }),
    );
    expect(indexes).toContainEqual(expect.objectContaining({ key: { userId: 1, purpose: 1 } }));
    expect(indexes).toContainEqual(expect.objectContaining({ key: { purpose: 1, codeHash: 1 } }));
  });
});
