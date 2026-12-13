import { logger } from '../../config/logger.js';
import type { IEmailService } from './email.service.js';
import { passwordResetEmail, verificationCodeEmail, type EmailContent } from './templates.js';

/**
 * Development only: "sends" email by printing it, so you can copy the code from the terminal.
 * This is the one deliberate exception to "never log codes"; env.ts refuses this transport in production.
 */
export class ConsoleEmailService implements IEmailService {
  async sendVerificationCode(to: string, name: string, code: string): Promise<void> {
    this.print(to, verificationCodeEmail(name, code));
  }

  async sendPasswordReset(to: string, name: string, resetUrl: string): Promise<void> {
    this.print(to, passwordResetEmail(name, resetUrl));
  }

  private print(to: string, email: EmailContent): void {
    logger.info(`[email] To: ${to} | ${email.subject}\n${email.text}`);
  }
}
