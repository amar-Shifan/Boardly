// Composition root: the one place that decides which implementation each interface gets.
// Everything else receives its dependencies through constructors (no DI library).
import { Router } from 'express';
import { env } from './config/env.js';
import { AdminUsersController } from './modules/admin/admin-users.controller.js';
import { createAdminUsersRouter } from './modules/admin/admin-users.routes.js';
import { AdminUsersService } from './modules/admin/admin-users.service.js';
import { AuthController } from './modules/auth/auth.controller.js';
import { createAuthRouter } from './modules/auth/auth.routes.js';
import { AuthService } from './modules/auth/auth.service.js';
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
  // 1. Data access
  const repositories = {
    users: new MongoUserRepository(),
    otps: new MongoOtpRepository(),
    refreshTokens: new MongoRefreshTokenRepository(),
  };

  // 2. Helpers
  const emailService = overrides.emailService ?? createEmailService();
  const tokenService = new TokenService({
    accessSecret: env.JWT_ACCESS_SECRET,
    accessExpiresIn: env.JWT_ACCESS_EXPIRES_IN,
    isProduction: env.NODE_ENV === 'production',
  });

  // 3. Business logic
  const authService = new AuthService(
    repositories.users,
    repositories.otps,
    repositories.refreshTokens,
    emailService,
    tokenService,
    env.CLIENT_URL,
  );
  const adminUsersService = new AdminUsersService(repositories.users, repositories.refreshTokens);

  // 4. HTTP layer
  const authenticate = createAuthenticate(repositories.users, tokenService);
  const rateLimiters = createRateLimiters();
  const authController = new AuthController(authService, tokenService);
  const adminUsersController = new AdminUsersController(adminUsersService);

  // 5. All API routes, mounted by app.ts at /api/v1
  const apiRouter = Router();
  apiRouter.use(
    '/auth',
    createAuthRouter({ controller: authController, authenticate, rateLimiters }),
  );
  apiRouter.use(
    '/admin/users',
    createAdminUsersRouter({ controller: adminUsersController, authenticate }),
  );

  return {
    repositories,
    emailService,
    tokenService,
    authService,
    adminUsersService,
    authenticate,
    rateLimiters,
    apiRouter,
  };
}

export type Container = ReturnType<typeof createContainer>;
