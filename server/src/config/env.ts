import { existsSync } from 'node:fs';
import { z } from 'zod';

// Tests get their variables from vitest.config.ts; a developer's .env must not leak into them.
if (process.env.NODE_ENV !== 'test' && existsSync('.env')) {
  process.loadEnvFile('.env');
}

// An empty line like `SMTP_HOST=` means "not set", so optional() and default() work as expected.
const optionalString = z.preprocess((v) => (v === '' ? undefined : v), z.string().optional());

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(4000),
    MONGODB_URI: z
      .string()
      .regex(/^mongodb(\+srv)?:\/\//, 'must start with mongodb:// or mongodb+srv://'),
    CLIENT_URL: z.url(),
    JWT_ACCESS_SECRET: z.string().min(32, 'must be at least 32 characters'),
    // A number of seconds or a number + unit, as jsonwebtoken understands it: 900, 15m, 1h, 7d.
    JWT_ACCESS_EXPIRES_IN: z
      .string()
      .regex(/^\d+(ms|s|m|h|d)?$/, 'must look like 900, 15m, 1h or 7d')
      .default('15m'),
    TOKEN_HASH_SECRET: z.string().min(32, 'must be at least 32 characters'),
    EMAIL_TRANSPORT: z.enum(['console', 'smtp']).default('console'),
    SMTP_HOST: optionalString,
    SMTP_PORT: z.coerce.number().int().positive().default(587),
    SMTP_USER: optionalString,
    SMTP_PASS: optionalString,
    EMAIL_FROM: z.string().min(1),
    ADMIN_NAME: z.string().min(1).default('Boardly Admin'),
    ADMIN_EMAIL: z.email(),
    // Only the seed script needs it, and it checks for it itself.
    ADMIN_PASSWORD: optionalString,
  })
  .superRefine((value, ctx) => {
    // The console transport prints OTP codes and reset links to the log: fine on a laptop, never in production.
    if (value.NODE_ENV === 'production' && value.EMAIL_TRANSPORT === 'console') {
      ctx.addIssue({
        code: 'custom',
        path: ['EMAIL_TRANSPORT'],
        message: 'must be smtp in production (console prints OTP codes to the log)',
      });
    }
    if (value.EMAIL_TRANSPORT !== 'smtp') return;
    for (const key of ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS'] as const) {
      if (!value[key]) {
        ctx.addIssue({
          code: 'custom',
          path: [key],
          message: 'required when EMAIL_TRANSPORT=smtp',
        });
      }
    }
  });

export type Env = z.infer<typeof envSchema>;

function loadEnv(): Env {
  const result = envSchema.safeParse(process.env);
  if (!result.success) {
    // Print names and messages only: the values may be secrets.
    const lines = result.error.issues.map(
      (issue) => `  - ${issue.path.join('.')}: ${issue.message}`,
    );
    console.error(`Invalid environment variables:\n${lines.join('\n')}`);
    process.exit(1);
  }
  return Object.freeze(result.data);
}

export const env = loadEnv();
