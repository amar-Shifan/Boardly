export const OTP_PURPOSES = ['verify_email', 'reset_password'] as const;
export type OtpPurpose = (typeof OTP_PURPOSES)[number];

/**
 * A one-time code (verify email) or reset token (reset password), stored only as an HMAC.
 * codeHash is included because the service must compare it; nobody else reads it.
 */
export interface Otp {
  id: string;
  userId: string;
  purpose: OtpPurpose;
  codeHash: string;
  attempts: number;
  expiresAt: Date;
  usedAt: Date | null;
  createdAt: Date;
}

export interface NewOtp {
  userId: string;
  purpose: OtpPurpose;
  codeHash: string;
  expiresAt: Date;
}
