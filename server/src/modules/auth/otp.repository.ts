import type { NewOtp, Otp, OtpPurpose } from './otp.types.js';

// "Active" = not used AND not expired.
export interface IOtpRepository {
  create(data: NewOtp): Promise<Otp>;
  /** The newest active code for this user and purpose. */
  findLatestActive(userId: string, purpose: OtpPurpose): Promise<Otp | null>;
  findActiveByHash(purpose: OtpPurpose, codeHash: string): Promise<Otp | null>;
  /** Adds 1 to attempts and returns the new count. */
  incrementAttempts(id: string): Promise<number>;
  markUsed(id: string): Promise<void>;
  /** Marks every unused code of this user and purpose as used. */
  invalidateAll(userId: string, purpose: OtpPurpose): Promise<void>;
}
