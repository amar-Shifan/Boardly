import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { MongoUserRepository } from '../../src/modules/users/user.mongo.repository.js';
import type { NewUser, PageQuery } from '../../src/modules/users/user.types.js';
import { AppError } from '../../src/shared/errors/app-error.js';
import { clearDb, startMongo, stopMongo } from './setup/mongo.js';

const repo = new MongoUserRepository();

function newUser(overrides: Partial<NewUser> = {}): NewUser {
  return {
    name: 'Anjali Menon',
    email: 'anjali@gmail.com',
    passwordHash: '$2b$12$fakehashfakehashfakehashfakehashfakehashfakehashfake',
    role: 'tutor',
    termsAcceptedAt: new Date(),
    ...overrides,
  };
}

const firstPage = (limit = 20, sort: PageQuery['sort'] = { createdAt: -1 }): PageQuery => ({
  skip: 0,
  limit,
  sort,
});

beforeAll(startMongo);
afterAll(stopMongo);
beforeEach(clearDb);

describe('create', () => {
  it('returns a plain User with an id string, defaults and no password hash', async () => {
    const user = await repo.create(newUser({ email: '  Anjali@GMAIL.com ' }));

    expect(user.id).toMatch(/^[a-f0-9]{24}$/);
    expect(user).toMatchObject({
      email: 'anjali@gmail.com',
      timezone: 'Asia/Kolkata',
      status: 'active',
      planCode: 'free',
      isEmailVerified: false,
      avatarUrl: null,
      blockedBy: null,
      deletedAt: null,
    });
    expect(user.createdAt).toBeInstanceOf(Date);
    expect(user).not.toHaveProperty('passwordHash');
    expect(user).not.toHaveProperty('_id');
  });

  it('throws CONFLICT for an email that already exists, whatever its case', async () => {
    await repo.create(newUser());

    const error = await repo.create(newUser({ email: 'ANJALI@gmail.com' })).catch((e) => e);
    expect(error).toBeInstanceOf(AppError);
    expect(error).toMatchObject({ status: 409, code: 'CONFLICT' });
  });

  it('accepts valid IANA zones and rejects unknown ones', async () => {
    await expect(repo.create(newUser({ timezone: 'UTC' }))).resolves.toMatchObject({
      timezone: 'UTC',
    });
    await expect(
      repo.create(newUser({ email: 'b@b.co', timezone: 'Mars/Olympus' })),
    ).rejects.toThrow('Invalid IANA time zone');
  });

  it('keeps a createdAt given by a seed instead of using "now"', async () => {
    const joinedAt = new Date('2026-09-01T10:00:00.000Z');
    const user = await repo.create(newUser({ createdAt: joinedAt }));

    expect(user.createdAt.toISOString()).toBe(joinedAt.toISOString());
    expect((await repo.findById(user.id))?.createdAt.toISOString()).toBe(joinedAt.toISOString());
  });
});

describe('findByEmail / findAuthByEmail', () => {
  it('findByEmail is case-insensitive because emails are stored lowercase', async () => {
    const created = await repo.create(newUser());

    const found = await repo.findByEmail('  Anjali@GMAIL.com ');
    expect(found?.id).toBe(created.id);
    expect(found).not.toHaveProperty('passwordHash');
  });

  it('findAuthByEmail returns the user and the password hash', async () => {
    const created = await repo.create(newUser());

    const auth = await repo.findAuthByEmail('anjali@gmail.com');
    expect(auth?.user.id).toBe(created.id);
    expect(auth?.passwordHash).toBe(newUser().passwordHash);
    expect(auth?.user).not.toHaveProperty('passwordHash');
  });

  it('returns null for an unknown email', async () => {
    expect(await repo.findByEmail('nobody@gmail.com')).toBeNull();
    expect(await repo.findAuthByEmail('nobody@gmail.com')).toBeNull();
  });
});

describe('findById / update', () => {
  it('updates the given fields and returns the new values', async () => {
    const created = await repo.create(newUser());

    const updated = await repo.update(created.id, { isEmailVerified: true, role: 'admin' });
    expect(updated).toMatchObject({ isEmailVerified: true, role: 'admin', name: 'Anjali Menon' });
    expect((await repo.findById(created.id))?.isEmailVerified).toBe(true);
  });

  it('returns null for an invalid or unknown id instead of throwing', async () => {
    expect(await repo.findById('not-an-id')).toBeNull();
    expect(await repo.findById('64b7f0f0f0f0f0f0f0f0f0f0')).toBeNull();
    expect(await repo.update('not-an-id', { name: 'X Y' })).toBeNull();
  });
});

describe('soft delete', () => {
  it('hides a soft-deleted user from every read and from update', async () => {
    const created = await repo.create(newUser());
    await repo.update(created.id, { deletedAt: new Date() });

    expect(await repo.findById(created.id)).toBeNull();
    expect(await repo.findByEmail('anjali@gmail.com')).toBeNull();
    expect(await repo.findAuthByEmail('anjali@gmail.com')).toBeNull();
    expect(await repo.update(created.id, { name: 'Back Again' })).toBeNull();
    expect(await repo.list({}, firstPage())).toEqual({ items: [], total: 0 });
  });
});

describe('list', () => {
  beforeEach(async () => {
    await repo.create(newUser({ name: 'Anjali Menon', email: 'anjali.menon@gmail.com' }));
    await repo.create(newUser({ name: 'Rahul Nair', email: 'rahul@yahoo.com', role: 'student' }));
    await repo.create(
      newUser({ name: 'Priya Das', email: 'priya.das@gmail.com', role: 'student' }),
    );
    const blocked = await repo.create(
      newUser({ name: 'Arjun K', email: 'arjun@outlook.com', role: 'student' }),
    );
    await repo.update(blocked.id, { status: 'blocked', blockReason: 'Spam' });
  });

  it('filters by role and by status', async () => {
    const students = await repo.list({ role: 'student' }, firstPage());
    expect(students.total).toBe(3);

    const blockedStudents = await repo.list({ role: 'student', status: 'blocked' }, firstPage());
    expect(blockedStudents.items.map((u) => u.name)).toEqual(['Arjun K']);
  });

  it('searches name or email, case-insensitively', async () => {
    expect((await repo.list({ search: 'MENON' }, firstPage())).total).toBe(1);
    expect((await repo.list({ search: 'gmail' }, firstPage())).total).toBe(2);
  });

  it('treats regex characters in the search as plain text', async () => {
    // Unescaped, "." means "any character", so "an.ali" would match "anjali". Escaped, it doesn't.
    expect((await repo.list({ search: 'an.ali' }, firstPage())).total).toBe(0);
    // The literal text "i.m" does exist, in "anjali.menon@gmail.com".
    expect((await repo.list({ search: 'i.m' }, firstPage())).total).toBe(1);
    expect((await repo.list({ search: 'i*m' }, firstPage())).total).toBe(0);
    expect((await repo.list({ search: '(' }, firstPage())).total).toBe(0);
  });

  it('paginates with skip and limit while total stays the full count', async () => {
    const sort = { name: 1 as const };
    const page1 = await repo.list({}, { skip: 0, limit: 3, sort });
    const page2 = await repo.list({}, { skip: 3, limit: 3, sort });

    expect(page1.total).toBe(4);
    expect(page2.total).toBe(4);
    expect(page1.items.map((u) => u.name)).toEqual(['Anjali Menon', 'Arjun K', 'Priya Das']);
    expect(page2.items.map((u) => u.name)).toEqual(['Rahul Nair']);
  });

  it('never repeats or skips a user across pages when sort values tie', async () => {
    // Every user has lastLoginAt null, so only the _id tie-breaker decides the order.
    const sort = { lastLoginAt: -1 as const };
    const seen: string[] = [];
    for (let skip = 0; skip < 4; skip += 1) {
      const { items } = await repo.list({}, { skip, limit: 1, sort });
      seen.push(...items.map((u) => u.id));
    }
    expect(new Set(seen).size).toBe(4);
  });
});
