import { randomBytes } from 'node:crypto';
import type { IOtpRepository } from '../../src/modules/auth/otp.repository.js';
import type { NewOtp, Otp, OtpPurpose } from '../../src/modules/auth/otp.types.js';

/** IOtpRepository in memory, with the same "active = unused and not expired" rule as Mongo. */
export class InMemoryOtpRepository implements IOtpRepository {
  private readonly otps = new Map<string, Otp>();

  async create(data: NewOtp): Promise<Otp> {
    const otp: Otp = {
      id: randomBytes(12).toString('hex'),
      ...data,
      attempts: 0,
      usedAt: null,
      createdAt: new Date(),
    };
    this.otps.set(otp.id, otp);
    return { ...otp };
  }

  async findLatestActive(userId: string, purpose: OtpPurpose): Promise<Otp | null> {
    const active = this.active().filter((o) => o.userId === userId && o.purpose === purpose);
    // Newest first; insertion order breaks ties (same millisecond).
    const latest = active
      .reverse()
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0];
    return latest ? { ...latest } : null;
  }

  async findActiveByHash(purpose: OtpPurpose, codeHash: string): Promise<Otp | null> {
    const otp = this.active().find((o) => o.purpose === purpose && o.codeHash === codeHash);
    return otp ? { ...otp } : null;
  }

  async incrementAttempts(id: string): Promise<number> {
    const otp = this.otps.get(id);
    if (!otp) return 0;
    otp.attempts += 1;
    return otp.attempts;
  }

  async markUsed(id: string): Promise<void> {
    const otp = this.otps.get(id);
    if (otp) otp.usedAt = new Date();
  }

  async invalidateAll(userId: string, purpose: OtpPurpose): Promise<void> {
    for (const otp of this.otps.values()) {
      if (otp.userId === userId && otp.purpose === purpose && otp.usedAt === null) {
        otp.usedAt = new Date();
      }
    }
  }

  /** Test helper: every stored otp, active or not. */
  all(): Otp[] {
    return [...this.otps.values()].map((o) => ({ ...o }));
  }

  private active(): Otp[] {
    const now = Date.now();
    return [...this.otps.values()].filter((o) => o.usedAt === null && o.expiresAt.getTime() > now);
  }
}
