import { hashPassword } from '../../shared/security/password.js';
import { DEMO_USERS, demoEmail } from './demo-users.js';
import type { IUserRepository } from './user.repository.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

export interface DemoSeedInput {
  password: string;
  now?: Date; // tests pass a fixed "now"
}

/**
 * Creates the demo users that don't exist yet. An account that already has a demo email is
 * skipped and left exactly as it is, so re-running creates no duplicates and never changes an
 * admin (or anyone else). Depends only on IUserRepository, so unit tests can pass the fake.
 */
export async function seedDemoUsers(
  users: IUserRepository,
  { password, now = new Date() }: DemoSeedInput,
): Promise<{ created: number; skipped: number }> {
  // bcrypt is slow on purpose: hash once and share the hash, instead of 40 times.
  const passwordHash = await hashPassword(password);
  let created = 0;
  let skipped = 0;

  for (const [index, demo] of DEMO_USERS.entries()) {
    const email = demoEmail(demo.name);
    if (await users.findByEmail(email)) {
      skipped++;
      continue;
    }

    // A different hour for each person, so the times in the admin table don't all match.
    // It is under 12 hours and every date gap is at least a day, so the order stays right.
    const hours = (index * 5) % 12;
    const daysAgo = (days: number): Date =>
      new Date(now.getTime() - days * DAY_MS - hours * HOUR_MS);
    const joinedAt = daysAgo(demo.joinedDaysAgo);

    const user = await users.create({
      name: demo.name,
      email,
      passwordHash,
      role: demo.role,
      isEmailVerified: !demo.unverified,
      termsAcceptedAt: joinedAt,
      createdAt: joinedAt,
    });

    // Fields that registration doesn't set: plan, last login, and the block details.
    await users.update(user.id, {
      planCode: demo.plan,
      lastLoginAt: demo.lastLoginDaysAgo === null ? null : daysAgo(demo.lastLoginDaysAgo),
      ...(demo.blocked && {
        status: 'blocked' as const,
        blockReason: demo.blocked.reason,
        blockedAt: daysAgo(demo.blocked.daysAgo),
        blockedBy: null, // no real admin did it
      }),
    });
    created++;
  }

  return { created, skipped };
}
