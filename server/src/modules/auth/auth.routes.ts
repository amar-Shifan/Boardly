import { Router, type RequestHandler } from 'express';
import { validate } from '../../shared/middleware/validate.js';
import type { AuthController } from './auth.controller.js';
import { loginSchema, registerSchema, resendOtpSchema, verifyEmailSchema } from './auth.schemas.js';

interface AuthRouterDeps {
  controller: AuthController;
  authenticate: RequestHandler;
  rateLimiters: { register: RequestHandler; login: RequestHandler; otp: RequestHandler };
}

// Each route reads left to right: rate limit → validate the body → controller
export function createAuthRouter({ controller, authenticate, rateLimiters }: AuthRouterDeps) {
  const router = Router();

  router.post(
    '/register',
    rateLimiters.register,
    validate({ body: registerSchema }),
    controller.register,
  );
  router.post(
    '/verify-email',
    rateLimiters.otp,
    validate({ body: verifyEmailSchema }),
    controller.verifyEmail,
  );
  router.post(
    '/resend-otp',
    rateLimiters.otp,
    validate({ body: resendOtpSchema }),
    controller.resendOtp,
  );
  router.post('/login', rateLimiters.login, validate({ body: loginSchema }), controller.login);
  // Uses the cookie, no body. On failure, clear the cookie before the error handler answers.
  router.post('/refresh', controller.refresh, controller.clearRefreshCookieOnError);
  router.post('/logout', controller.logout); // works even with an expired access token
  router.get('/me', authenticate, controller.me);

  return router;
}
