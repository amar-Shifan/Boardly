// Usage: npm run seed:demo  (adds about 40 demo tutors and students to the MONGODB_URI database)
import { connectDb, disconnectDb } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import { logger } from '../src/config/logger.js';
import { DEMO_PASSWORD } from '../src/modules/users/demo-users.js';
import { seedDemoUsers } from '../src/modules/users/seed-demo.js';
import { MongoUserRepository } from '../src/modules/users/user.mongo.repository.js';

async function main(): Promise<void> {
  // Checked before connecting: demo accounts with a known password must never reach production.
  if (env.NODE_ENV === 'production') {
    console.error('seed:demo refuses to run when NODE_ENV=production.');
    process.exit(1);
  }

  await connectDb();
  try {
    const { created, skipped } = await seedDemoUsers(new MongoUserRepository(), {
      password: DEMO_PASSWORD,
    });
    logger.info(`Demo users: ${created} created, ${skipped} skipped (already there)`);
  } finally {
    await disconnectDb();
  }

  // Printed once, on purpose: it is a known dev-only password, and the person seeding needs it to log in.
  console.log(`\nAll demo users share the password: ${DEMO_PASSWORD}`);
  console.log(
    'Their emails look like firstname.lastname@example.com, e.g. priya.sharma@example.com',
  );
}

main().catch((err: unknown) => {
  logger.error('Seeding the demo users failed', {
    error: err instanceof Error ? err.message : String(err),
  });
  process.exit(1);
});
