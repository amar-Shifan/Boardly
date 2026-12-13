// Services send email through this, never through nodemailer directly, so tests can use a fake.
export interface IEmailService {
  sendVerificationCode(to: string, name: string, code: string): Promise<void>;
  sendPasswordReset(to: string, name: string, resetUrl: string): Promise<void>;
}
