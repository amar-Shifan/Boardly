import { z } from 'zod';
import { passwordSchema } from '../../shared/validation/password.js';
import { isValidTimezone } from '../../shared/validation/timezone.js';

// Trim and lowercase before checking, so " Anjali@Gmail.com " is accepted and stored once.
const emailField = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, 'Email is too long')
  .pipe(z.email('Enter a valid email address'));

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(60, 'Name must be at most 60 characters'),
  email: emailField,
  password: passwordSchema,
  // Admins are created by the seed script, never by sign-up.
  role: z.enum(['tutor', 'student'], 'Choose tutor or student'),
  timezone: z.string().refine(isValidTimezone, 'Unknown time zone').optional(),
  acceptTerms: z.literal(true, 'You must accept the terms'),
});

export const verifyEmailSchema = z.object({
  email: emailField,
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Enter the 6-digit code'),
});

export const resendOtpSchema = z.object({ email: emailField });

export const loginSchema = z.object({
  email: emailField,
  // No strength rules here: an old password that predates a rule change must still log in.
  password: z.string().min(1, 'Enter your password').max(72, 'Password is too long'),
  rememberMe: z.boolean().default(false),
});

export const forgotPasswordSchema = z.object({ email: emailField });

export const resetPasswordSchema = z.object({
  token: z.string().min(1, 'Reset token is missing'),
  password: passwordSchema,
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type VerifyEmailInput = z.infer<typeof verifyEmailSchema>;
export type ResendOtpInput = z.infer<typeof resendOtpSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
