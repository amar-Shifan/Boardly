import { env } from '../../config/env.js';
import { ConsoleEmailService } from './console.email.js';
import type { IEmailService } from './email.service.js';
import { SmtpEmailService } from './smtp.email.js';

export function createEmailService(): IEmailService {
  return env.EMAIL_TRANSPORT === 'smtp' ? new SmtpEmailService() : new ConsoleEmailService();
}
