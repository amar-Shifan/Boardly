// Usage: npm run seed:admin  (reads ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD from server/.env)
import { connectDb, disconnectDb } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import { logger } from '../src/config/logger.js';
import { seedAdmin } from '../src/modules/users/seed-admin.js';
import { MongoUserRepository } from '../src/modules/users/user.mongo.repository.js';
import { passwordSchema } from '../src/shared/validation/password.js';

async function main(): Promise<void> {
  // Same rules as registration, so the admin can't end up with a weak password.
  const password = passwordSchema.safeParse(env.ADMIN_PASSWORD ?? '');
  if (!password.success) {
    const reasons = password.error.issues.map((issue) => `  - ${issue.message}`).join('\n');
    console.error(`ADMIN_PASSWORD in server/.env is missing or too weak:\n${reasons}`);
    process.exit(1);
  }

  await connectDb();
  try {
    const result = await seedAdmin(new MongoUserRepository(), {
      name: env.ADMIN_NAME,
      email: env.ADMIN_EMAIL,
      password: password.data,
    });
    logger.info(`Admin ${result}: ${env.ADMIN_EMAIL}`); // never log the password
  } finally {
    await disconnectDb();
  }
}

main().catch((err: unknown) => {
  logger.error('Seeding the admin failed', {
    error: err instanceof Error ? err.message : String(err),
  });
  process.exit(1);
});
