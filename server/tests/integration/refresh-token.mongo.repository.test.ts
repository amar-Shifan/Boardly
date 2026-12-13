import { Types } from 'mongoose';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { RefreshTokenModel } from '../../src/modules/auth/refresh-token.model.js';
import { MongoRefreshTokenRepository } from '../../src/modules/auth/refresh-token.mongo.repository.js';
import type { NewRefreshToken } from '../../src/modules/auth/refresh-token.types.js';
import { clearDb, startMongo, stopMongo } from './setup/mongo.js';

const repo = new MongoRefreshTokenRepository();
const userId = new Types.ObjectId().toString();
const otherUserId = new Types.ObjectId().toString();

let counter = 0;
function newToken(overrides: Partial<NewRefreshToken> = {}): NewRefreshToken {
  counter += 1;
  return {
    userId,
    tokenHash: `hash-${counter}`,
    familyId: 'family-a',
    persistent: false,
    userAgent: 'vitest',
    ip: '127.0.0.1',
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    ...overrides,
  };
}

async function revokedAtOf(tokenHash: string): Promise<Date | null | undefined> {
  return (await repo.findByHash(tokenHash))?.revokedAt;
}

beforeAll(startMongo);
afterAll(stopMongo);
beforeEach(clearDb);

describe('create / findByHash', () => {
  it('stores the token and returns it without the hash', async () => {
    const created = await repo.create(newToken({ tokenHash: 'abc' }));

    expect(created).toMatchObject({
      userId,
      familyId: 'family-a',
      persistent: false,
      revokedAt: null,
    });
    expect(created).not.toHaveProperty('tokenHash');
    expect((await repo.findByHash('abc'))?.id).toBe(created.id);
    expect(await repo.findByHash('unknown')).toBeNull();
  });

  it('still finds a revoked token, so the service can detect reuse', async () => {
    const created = await repo.create(newToken({ tokenHash: 'abc' }));
    await repo.revoke(created.id);

    expect(await revokedAtOf('abc')).toBeInstanceOf(Date);
  });

  it('rejects a duplicate hash (unique index)', async () => {
    await repo.create(newToken({ tokenHash: 'same' }));
    await expect(repo.create(newToken({ tokenHash: 'same' }))).rejects.toThrow(/duplicate key/);
  });
});

describe('revoking', () => {
  it('revoke touches only that token and keeps the first revoke time', async () => {
    const a = await repo.create(newToken({ tokenHash: 'a' }));
    await repo.create(newToken({ tokenHash: 'b' }));

    await repo.revoke(a.id);
    const firstTime = await revokedAtOf('a');
    await repo.revoke(a.id);

    expect(await revokedAtOf('a')).toEqual(firstTime);
    expect(await revokedAtOf('b')).toBeNull();
  });

  it('revokeFamily revokes every token of one login session only', async () => {
    await repo.create(newToken({ tokenHash: 'a1', familyId: 'family-a' }));
    await repo.create(newToken({ tokenHash: 'a2', familyId: 'family-a' }));
    await repo.create(newToken({ tokenHash: 'b1', familyId: 'family-b' }));

    await repo.revokeFamily('family-a');

    expect(await revokedAtOf('a1')).toBeInstanceOf(Date);
    expect(await revokedAtOf('a2')).toBeInstanceOf(Date);
    expect(await revokedAtOf('b1')).toBeNull();
  });

  it('revokeAllForUser logs the user out everywhere, other users untouched', async () => {
    await repo.create(newToken({ tokenHash: 'u1', familyId: 'phone' }));
    await repo.create(newToken({ tokenHash: 'u2', familyId: 'laptop' }));
    await repo.create(newToken({ tokenHash: 'o1', familyId: 'other', userId: otherUserId }));

    await repo.revokeAllForUser(userId);

    expect(await revokedAtOf('u1')).toBeInstanceOf(Date);
    expect(await revokedAtOf('u2')).toBeInstanceOf(Date);
    expect(await revokedAtOf('o1')).toBeNull();
  });
});

describe('indexes', () => {
  it('has the unique hash, lookup and TTL indexes from the spec', async () => {
    const indexes = await RefreshTokenModel.collection.indexes();
    expect(indexes).toContainEqual(
      expect.objectContaining({ key: { tokenHash: 1 }, unique: true }),
    );
    expect(indexes).toContainEqual(expect.objectContaining({ key: { familyId: 1 } }));
    expect(indexes).toContainEqual(expect.objectContaining({ key: { userId: 1 } }));
    expect(indexes).toContainEqual(
      expect.objectContaining({ key: { expiresAt: 1 }, expireAfterSeconds: 0 }),
    );
  });
});
