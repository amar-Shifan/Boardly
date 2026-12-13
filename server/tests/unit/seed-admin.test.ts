import { beforeEach, describe, expect, it } from 'vitest';
import { seedAdmin } from '../../src/modules/users/seed-admin.js';
import { hashPassword, verifyPassword } from '../../src/shared/security/password.js';
import { InMemoryUserRepository } from '../fakes/in-memory-user.repository.js';

const input = { name: 'Boardly Admin', email: 'admin@boardly.app', password: 'Admin#2026pass' };

let users: InMemoryUserRepository;

beforeEach(() => {
  users = new InMemoryUserRepository();
});

describe('seedAdmin', () => {
  it('creates a verified, active admin with a hashed password', async () => {
    expect(await seedAdmin(users, input)).toBe('created');

    const auth = await users.findAuthByEmail(input.email);
    expect(auth?.user).toMatchObject({ role: 'admin', isEmailVerified: true, status: 'active' });
    expect(auth?.passwordHash).not.toBe(input.password);
    expect(await verifyPassword(input.password, auth!.passwordHash)).toBe(true);
  });

  it('is idempotent: a second run with the same password changes nothing important', async () => {
    await seedAdmin(users, input);
    const before = await users.findAuthByEmail(input.email);

    expect(await seedAdmin(users, input)).toBe('updated');

    const after = await users.findAuthByEmail(input.email);
    expect(after?.passwordHash).toBe(before?.passwordHash);
    expect(after?.user.passwordChangedAt).toBeNull(); // existing sessions stay valid
    expect((await users.list({}, { skip: 0, limit: 10, sort: { createdAt: -1 } })).total).toBe(1);
  });

  it('re-hashes and sets passwordChangedAt when the password changes', async () => {
    await seedAdmin(users, input);

    await seedAdmin(users, { ...input, password: 'New#Password99' });

    const auth = await users.findAuthByEmail(input.email);
    expect(await verifyPassword('New#Password99', auth!.passwordHash)).toBe(true);
    expect(auth?.user.passwordChangedAt).toBeInstanceOf(Date);
  });

  it('turns an existing blocked student with that email into an active admin', async () => {
    const student = await users.create({
      name: 'Someone',
      email: input.email,
      passwordHash: await hashPassword('Old#Password1'),
      role: 'student',
      termsAcceptedAt: new Date(),
    });
    await users.update(student.id, {
      status: 'blocked',
      blockReason: 'Spam',
      blockedAt: new Date(),
    });

    expect(await seedAdmin(users, input)).toBe('updated');

    const admin = await users.findById(student.id);
    expect(admin).toMatchObject({
      name: 'Boardly Admin',
      role: 'admin',
      status: 'active',
      isEmailVerified: true,
      blockReason: null,
      blockedAt: null,
    });
  });
});
