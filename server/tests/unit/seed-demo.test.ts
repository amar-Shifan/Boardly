import { beforeEach, describe, expect, it } from 'vitest';
import { DEMO_PASSWORD, DEMO_USERS, demoEmail } from '../../src/modules/users/demo-users.js';
import { seedDemoUsers } from '../../src/modules/users/seed-demo.js';
import type { User } from '../../src/modules/users/user.types.js';
import { hashPassword, verifyPassword } from '../../src/shared/security/password.js';
import { passwordSchema } from '../../src/shared/validation/password.js';
import { InMemoryUserRepository } from '../fakes/in-memory-user.repository.js';

const now = new Date('2026-12-01T12:00:00.000Z');
const DAY_MS = 24 * 60 * 60 * 1000;

let users: InMemoryUserRepository;

beforeEach(() => {
  users = new InMemoryUserRepository();
});

async function allUsers(): Promise<User[]> {
  const { items } = await users.list({}, { skip: 0, limit: 100, sort: { createdAt: -1 } });
  return items;
}

describe('demo data', () => {
  it('has 40 people with unique emails and a password that passes the sign-up rules', () => {
    expect(DEMO_USERS).toHaveLength(40);
    expect(new Set(DEMO_USERS.map((u) => demoEmail(u.name))).size).toBe(40);
    expect(passwordSchema.safeParse(DEMO_PASSWORD).success).toBe(true);
  });
});

describe('seedDemoUsers', () => {
  it('creates the demo users with a realistic mix', async () => {
    expect(await seedDemoUsers(users, { password: DEMO_PASSWORD, now })).toEqual({
      created: 40,
      skipped: 0,
    });

    const all = await allUsers();
    expect(all).toHaveLength(40);
    expect(all.filter((u) => u.role === 'tutor')).toHaveLength(15);
    expect(all.some((u) => u.role === 'admin')).toBe(false);

    const blocked = all.filter((u) => u.status === 'blocked');
    expect(blocked).toHaveLength(3);
    for (const user of blocked) {
      expect(user.blockReason).toEqual(expect.any(String));
      expect(user.blockedAt!.getTime()).toBeGreaterThan(user.lastLoginAt!.getTime());
    }

    const unverified = all.filter((u) => !u.isEmailVerified);
    expect(unverified).toHaveLength(4);
    expect(unverified.every((u) => u.lastLoginAt === null)).toBe(true);

    // Every date is in the last 3 months, and nobody logged in before they signed up.
    const threeMonthsAgo = now.getTime() - 90 * DAY_MS;
    for (const user of all) {
      expect(user.createdAt.getTime()).toBeGreaterThan(threeMonthsAgo);
      expect(user.createdAt.getTime()).toBeLessThanOrEqual(now.getTime());
      if (user.lastLoginAt) {
        expect(user.lastLoginAt.getTime()).toBeGreaterThan(user.createdAt.getTime());
      }
    }
  });

  it('gives every demo user the shared password', async () => {
    await seedDemoUsers(users, { password: DEMO_PASSWORD, now });

    const auth = await users.findAuthByEmail('priya.sharma@example.com');
    expect(await verifyPassword(DEMO_PASSWORD, auth!.passwordHash)).toBe(true);
  });

  it('is idempotent: a second run creates nobody', async () => {
    await seedDemoUsers(users, { password: DEMO_PASSWORD, now });

    expect(await seedDemoUsers(users, { password: DEMO_PASSWORD, now })).toEqual({
      created: 0,
      skipped: 40,
    });
    expect(await allUsers()).toHaveLength(40);
  });

  it('leaves an existing account with a demo email untouched, even an admin', async () => {
    const admin = await users.create({
      name: 'Priya Sharma',
      email: 'priya.sharma@example.com',
      passwordHash: await hashPassword('Admin#Pass2026'),
      role: 'admin',
      isEmailVerified: true,
      termsAcceptedAt: new Date(),
    });
    const before = users.getStored(admin.id);

    const result = await seedDemoUsers(users, { password: DEMO_PASSWORD, now });

    expect(result).toEqual({ created: 39, skipped: 1 });
    expect(users.getStored(admin.id)).toEqual(before);
  });
});
