import type { IEmailService } from '../../src/modules/email/email.service.js';

export type SentEmail =
  | { type: 'verification'; to: string; name: string; code: string }
  | { type: 'password-reset'; to: string; name: string; resetUrl: string };

/** Records emails instead of sending them, so tests can read the code that was "sent". */
export class FakeEmailService implements IEmailService {
  readonly outbox: SentEmail[] = [];

  async sendVerificationCode(to: string, name: string, code: string): Promise<void> {
    this.outbox.push({ type: 'verification', to, name, code });
  }

  async sendPasswordReset(to: string, name: string, resetUrl: string): Promise<void> {
    this.outbox.push({ type: 'password-reset', to, name, resetUrl });
  }

  /** The most recent verification code sent to this address. */
  lastCodeFor(email: string): string | undefined {
    const sent = this.outbox.findLast((e) => e.type === 'verification' && e.to === email);
    return sent?.type === 'verification' ? sent.code : undefined;
  }

  /** The most recent reset link sent to this address. */
  lastResetUrlFor(email: string): string | undefined {
    const sent = this.outbox.findLast((e) => e.type === 'password-reset' && e.to === email);
    return sent?.type === 'password-reset' ? sent.resetUrl : undefined;
  }
}
