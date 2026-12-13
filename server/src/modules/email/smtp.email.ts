import nodemailer, { type Transporter } from 'nodemailer';
import { env } from '../../config/env.js';
import type { IEmailService } from './email.service.js';
import { passwordResetEmail, verificationCodeEmail, type EmailContent } from './templates.js';

export class SmtpEmailService implements IEmailService {
  private readonly transporter: Transporter;

  constructor() {
    this.transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      // Port 465 speaks TLS from the start; 587 starts plain and upgrades (STARTTLS).
      secure: env.SMTP_PORT === 465,
      auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
    });
  }

  async sendVerificationCode(to: string, name: string, code: string): Promise<void> {
    await this.send(to, verificationCodeEmail(name, code));
  }

  async sendPasswordReset(to: string, name: string, resetUrl: string): Promise<void> {
    await this.send(to, passwordResetEmail(name, resetUrl));
  }

  private async send(to: string, email: EmailContent): Promise<void> {
    await this.transporter.sendMail({ from: env.EMAIL_FROM, to, ...email });
  }
}
