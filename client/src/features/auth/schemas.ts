import { z } from 'zod';

// Same rules and messages as server/src/modules/auth/auth.schemas.ts, so the user sees
// a problem before submitting instead of after.

const emailField = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, 'Email is too long')
  .pipe(z.email('Enter a valid email address'));

/**
 * The password rules (server/src/shared/validation/password.ts). The schema and the
 * signup checklist are both built from this list, so they can never disagree.
 */
export const PASSWORD_RULES = [
  {
    label: '8+ characters',
    message: 'Password must be at least 8 characters',
    test: (value: string) => value.length >= 8,
  },
  {
    label: 'An uppercase letter',
    message: 'Password needs an uppercase letter',
    test: (value: string) => /[A-Z]/.test(value),
  },
  {
    label: 'A lowercase letter',
    message: 'Password needs a lowercase letter',
    test: (value: string) => /[a-z]/.test(value),
  },
  {
    label: 'A number',
    message: 'Password needs a digit',
    test: (value: string) => /\d/.test(value),
  },
  {
    label: 'A special character',
    message: 'Password needs a special character',
    test: (value: string) => /[^A-Za-z0-9]/.test(value),
  },
] as const;

function buildPasswordSchema() {
  // 72 is bcrypt's limit, as on the server.
  let schema = z.string().max(72, 'Password must be at most 72 characters');
  for (const rule of PASSWORD_RULES) {
    schema = schema.refine(rule.test, rule.message);
  }
  return schema;
}

export const passwordSchema = buildPasswordSchema();

const passwordsMatch = {
  check: (data: { password: string; confirmPassword: string }) =>
    data.password === data.confirmPassword,
  error: { message: "Passwords don't match", path: ['confirmPassword'] },
};

export const loginSchema = z.object({
  email: emailField,
  // No strength rules: an old password made before a rule change must still log in.
  password: z.string().min(1, 'Enter your password').max(72, 'Password is too long'),
  rememberMe: z.boolean(),
});

export const signupSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Name must be at least 2 characters')
      .max(60, 'Name must be at most 60 characters'),
    email: emailField,
    password: passwordSchema,
    // Client-only: catches typos, never sent to the server.
    confirmPassword: z.string(),
    role: z.enum(['tutor', 'student'], 'Choose tutor or student'),
    acceptTerms: z.boolean().refine((accepted) => accepted, 'You must accept the terms'),
  })
  .refine(passwordsMatch.check, passwordsMatch.error);

export const forgotPasswordSchema = z.object({ email: emailField });

export const resetPasswordSchema = z
  .object({ password: passwordSchema, confirmPassword: z.string() })
  .refine(passwordsMatch.check, passwordsMatch.error);

export type LoginValues = z.output<typeof loginSchema>;
export type SignupValues = z.output<typeof signupSchema>;
