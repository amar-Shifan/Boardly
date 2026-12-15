import { afterEach, describe, expect, it, vi } from 'vitest';
import { AdminUsersService } from '../../src/modules/admin/admin-users.service.js';
import type { ListUsersQuery } from '../../src/modules/admin/admin-users.schemas.js';
import type { NewUser, User } from '../../src/modules/users/user.types.js';
import { InMemoryRefreshTokenRepository } from '../fakes/in-memory-refresh-token.repository.js';
import { InMemoryUserRepository } from '../fakes/in-memory-user.repository.js';

function setup() {
  const users = new InMemoryUserRepository();
  const refreshTokens = new InMemoryRefreshTokenRepository();
  const service = new AdminUsersService(users, refreshTokens);
  return { service, users, refreshTokens };
}

let emailCounter = 0;
function createUser(
  users: InMemoryUserRepository,
  overrides: Partial<NewUser> = {},
): Promise<User> {
  emailCounter += 1;
  return users.create({
    name: 'Anjali Menon',
    email: `user${emailCounter}@gmail.com`,
    passwordHash: 'hash',
    role: 'student',
    termsAcceptedAt: new Date(),
    isEmailVerified: true,
    ...overrides,
  });
}

// What validate() would produce for an empty query string
const defaultQuery: ListUsersQuery = { page: 1, limit: 20, sort: '-createdAt' };

// The exact keys of a list item in docs/specs/03-admin-users.md
const ITEM_KEYS = [
  'avatarUrl',
  'blockReason',
  'blockedAt',
  'createdAt',
  'email',
  'id',
  'isEmailVerified',
  'lastLoginAt',
  'name',
  'planCode',
  'role',
  'status',
];

async function sessionFor(
  refreshTokens: InMemoryRefreshTokenRepository,
  userId: string,
  n: number,
) {
  await refreshTokens.create({
    userId,
    tokenHash: `hash-${userId}-${n}`,
    familyId: `family-${userId}-${n}`,
    persistent: false,
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
  });
}

afterEach(() => {
  vi.useRealTimers();
});

describe('AdminUsersService.list', () => {
  it('returns one page of items and the pagination meta', async () => {
    const { service, users } = setup();
    for (let i = 0; i < 25; i++) await createUser(users);

    const result = await service.list({ ...defaultQuery, page: 3, limit: 10 });

    expect(result.items).toHaveLength(5);
    expect(result.meta).toEqual({ page: 3, limit: 10, total: 25, totalPages: 3 });
  });

  it('returns exactly the spec item shape (no password or internal fields)', async () => {
    const { service, users } = setup();
    await createUser(users);

    const { items } = await service.list(defaultQuery);

    expect(Object.keys(items[0]).sort()).toEqual(ITEM_KEYS);
  });

  it('passes search, role and status filters to the repository', async () => {
    const { service, users } = setup();
    await createUser(users, { name: 'Rahul Nair', role: 'tutor' });
    const priya = await createUser(users, { name: 'Priya Das', role: 'tutor' });
    await createUser(users, { name: 'Arjun K' });
    await users.update(priya.id, { status: 'blocked' });

    const tutors = await service.list({ ...defaultQuery, role: 'tutor' });
    expect(tutors.meta.total).toBe(2);

    const blockedTutors = await service.list({ ...defaultQuery, role: 'tutor', status: 'blocked' });
    expect(blockedTutors.items.map((u) => u.name)).toEqual(['Priya Das']);

    const search = await service.list({ ...defaultQuery, search: 'rahul' });
    expect(search.items.map((u) => u.name)).toEqual(['Rahul Nair']);
  });

  it('sorts newest first by default', async () => {
    const { service, users } = setup();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-01T10:00:00Z'));
    await createUser(users, { name: 'Older User' });
    vi.setSystemTime(new Date('2026-12-02T10:00:00Z'));
    await createUser(users, { name: 'Newer User' });

    const { items } = await service.list(defaultQuery);

    expect(items.map((u) => u.name)).toEqual(['Newer User', 'Older User']);
  });
});

describe('AdminUsersService.getById', () => {
  it('returns the detail shape: the item plus timezone, blockedBy and updatedAt', async () => {
    const { service, users } = setup();
    const user = await createUser(users);

    const { user: detail } = await service.getById(user.id);

    expect(Object.keys(detail).sort()).toEqual(
      [...ITEM_KEYS, 'blockedBy', 'blockedByName', 'timezone', 'updatedAt'].sort(),
    );
    expect(detail).toMatchObject({
      id: user.id,
      timezone: 'Asia/Kolkata',
      blockedBy: null,
      blockedByName: null,
    });
  });

  it("includes the blocking admin's name for a blocked user", async () => {
    const { service, users } = setup();
    const admin = await createUser(users, { role: 'admin', name: 'Meera Admin' });
    const target = await createUser(users);
    await service.block(admin.id, target.id, 'Spam messages');

    const { user: detail } = await service.getById(target.id);

    expect(detail).toMatchObject({ blockedBy: admin.id, blockedByName: 'Meera Admin' });
  });

  it('throws 404 NOT_FOUND for an unknown or deleted user', async () => {
    const { service, users } = setup();
    const deleted = await createUser(users);
    await users.update(deleted.id, { deletedAt: new Date() });

    await expect(service.getById('64b7f0f0f0f0f0f0f0f0f0f0')).rejects.toMatchObject({
      status: 404,
      code: 'NOT_FOUND',
    });
    await expect(service.getById(deleted.id)).rejects.toMatchObject({ status: 404 });
  });
});

describe('AdminUsersService.block', () => {
  it('blocks the user, records who/when/why and revokes all their refresh tokens', async () => {
    const { service, users, refreshTokens } = setup();
    const admin = await createUser(users, { role: 'admin' });
    const target = await createUser(users);
    const bystander = await createUser(users);
    await sessionFor(refreshTokens, target.id, 1);
    await sessionFor(refreshTokens, target.id, 2);
    await sessionFor(refreshTokens, bystander.id, 1);

    const { user } = await service.block(admin.id, target.id, 'Spam messages');

    expect(user).toMatchObject({ status: 'blocked', blockReason: 'Spam messages' });
    expect(user.blockedAt).toBeInstanceOf(Date);
    expect((await users.findById(target.id))?.blockedBy).toBe(admin.id);

    const tokens = refreshTokens.all();
    expect(tokens.filter((t) => t.userId === target.id).every((t) => t.revokedAt)).toBe(true);
    expect(tokens.find((t) => t.userId === bystander.id)?.revokedAt).toBeNull();
  });

  it('refuses to block yourself with 400 VALIDATION_ERROR', async () => {
    const { service, users } = setup();
    const admin = await createUser(users, { role: 'admin' });

    await expect(service.block(admin.id, admin.id, 'Testing')).rejects.toMatchObject({
      status: 400,
      code: 'VALIDATION_ERROR',
      message: "You can't block your own account",
    });
  });

  it('refuses to block another admin with 403 FORBIDDEN', async () => {
    const { service, users } = setup();
    const admin = await createUser(users, { role: 'admin' });
    const otherAdmin = await createUser(users, { role: 'admin' });

    await expect(service.block(admin.id, otherAdmin.id, 'Testing')).rejects.toMatchObject({
      status: 403,
      code: 'FORBIDDEN',
    });
    expect((await users.findById(otherAdmin.id))?.status).toBe('active');
  });

  it('refuses to block a user twice with 409 CONFLICT', async () => {
    const { service, users } = setup();
    const admin = await createUser(users, { role: 'admin' });
    const target = await createUser(users);
    await service.block(admin.id, target.id, 'First reason');

    await expect(service.block(admin.id, target.id, 'Second reason')).rejects.toMatchObject({
      status: 409,
      code: 'CONFLICT',
    });
    // The first block's reason is kept
    expect((await users.findById(target.id))?.blockReason).toBe('First reason');
  });

  it('throws 404 for an unknown user', async () => {
    const { service, users } = setup();
    const admin = await createUser(users, { role: 'admin' });

    await expect(
      service.block(admin.id, '64b7f0f0f0f0f0f0f0f0f0f0', 'Testing'),
    ).rejects.toMatchObject({ status: 404, code: 'NOT_FOUND' });
  });
});

describe('AdminUsersService.unblock', () => {
  it('makes the user active again and clears every block field', async () => {
    const { service, users } = setup();
    const admin = await createUser(users, { role: 'admin' });
    const target = await createUser(users);
    await service.block(admin.id, target.id, 'Spam messages');

    const { user } = await service.unblock(target.id);

    expect(user).toMatchObject({ status: 'active', blockReason: null, blockedAt: null });
    expect((await users.findById(target.id))?.blockedBy).toBeNull();
  });

  it('refuses to unblock a user who is not blocked with 409 CONFLICT', async () => {
    const { service, users } = setup();
    const target = await createUser(users);

    await expect(service.unblock(target.id)).rejects.toMatchObject({
      status: 409,
      code: 'CONFLICT',
    });
  });

  it('throws 404 for an unknown user', async () => {
    const { service } = setup();

    await expect(service.unblock('64b7f0f0f0f0f0f0f0f0f0f0')).rejects.toMatchObject({
      status: 404,
    });
  });
});
