import { hashPassword, verifyPassword } from '../../shared/security/password.js';
import type { IUserRepository } from './user.repository.js';

export interface AdminSeedInput {
  name: string;
  email: string;
  password: string;
}

/**
 * Creates the admin, or brings an existing account with that email back to "active, verified admin".
 * Safe to run many times. Depends only on IUserRepository, so unit tests can pass the in-memory fake.
 */
export async function seedAdmin(
  users: IUserRepository,
  input: AdminSeedInput,
): Promise<'created' | 'updated'> {
  const existing = await users.findAuthByEmail(input.email);

  if (!existing) {
    await users.create({
      name: input.name,
      email: input.email,
      passwordHash: await hashPassword(input.password),
      role: 'admin',
      isEmailVerified: true,
      termsAcceptedAt: new Date(),
    });
    return 'created';
  }

  // Re-hash only when the password really changed. bcrypt salts every hash, so hashing the same
  // password gives a new string, and setting passwordChangedAt would log the admin out for nothing.
  const samePassword = await verifyPassword(input.password, existing.passwordHash);
  const passwordPatch = samePassword
    ? {}
    : { passwordHash: await hashPassword(input.password), passwordChangedAt: new Date() };

  await users.update(existing.user.id, {
    name: input.name,
    role: 'admin',
    isEmailVerified: true,
    status: 'active',
    blockedAt: null,
    blockedBy: null,
    blockReason: null,
    ...passwordPatch,
  });
  return 'updated';
}
