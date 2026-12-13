// Composition root: the one place that decides which implementation each interface gets.
// Everything else receives its dependencies through constructors (no DI library).
import { env } from './config/env.js';
import { MongoOtpRepository } from './modules/auth/otp.mongo.repository.js';
import { MongoRefreshTokenRepository } from './modules/auth/refresh-token.mongo.repository.js';
import { TokenService } from './modules/auth/token.service.js';
import { createEmailService } from './modules/email/email.factory.js';
import type { IEmailService } from './modules/email/email.service.js';
import { MongoUserRepository } from './modules/users/user.mongo.repository.js';
import { createAuthenticate } from './shared/middleware/authenticate.js';
import { createRateLimiters } from './shared/middleware/rate-limit.js';

export interface ContainerOverrides {
  /** Integration tests pass a FakeEmailService to read the codes that were "sent". */
  emailService?: IEmailService;
}

export function createContainer(overrides: ContainerOverrides = {}) {
  const repositories = {
    users: new MongoUserRepository(),
    otps: new MongoOtpRepository(),
    refreshTokens: new MongoRefreshTokenRepository(),
  };

  const emailService = overrides.emailService ?? createEmailService();

  const tokenService = new TokenService({
    accessSecret: env.JWT_ACCESS_SECRET,
    accessExpiresIn: env.JWT_ACCESS_EXPIRES_IN,
    isProduction: env.NODE_ENV === 'production',
  });

  // AuthService and the auth router are wired here next.
  return {
    repositories,
    emailService,
    tokenService,
    authenticate: createAuthenticate(repositories.users, tokenService),
    rateLimiters: createRateLimiters(),
  };
}

export type Container = ReturnType<typeof createContainer>;
