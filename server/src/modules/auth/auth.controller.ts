import type { NextFunction, Request, Response } from 'express';
import { ok } from '../../shared/http/response.js';
import type {
  ForgotPasswordInput,
  LoginInput,
  RegisterInput,
  ResendOtpInput,
  ResetPasswordInput,
  VerifyEmailInput,
} from './auth.schemas.js';
import type { AuthService, SessionContext } from './auth.service.js';
import { REFRESH_COOKIE_NAME, type TokenService } from './token.service.js';

// What verifyEmail, login and refresh return: { accessToken, user, refreshToken }
type Session = Awaited<ReturnType<AuthService['login']>>;

/**
 * Turns HTTP requests into service calls and service results into HTTP responses.
 * No business rules here. Handlers are arrow functions so `this` still works when
 * Express calls them (router.post('/login', controller.login)).
 */
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly tokens: TokenService,
  ) {}

  register = async (req: Request, res: Response) => {
    const result = await this.auth.register(req.body as RegisterInput);
    ok(res, result, 201);
  };

  verifyEmail = async (req: Request, res: Response) => {
    const session = await this.auth.verifyEmail(req.body as VerifyEmailInput, contextOf(req));
    this.sendSession(res, session);
  };

  resendOtp = async (req: Request, res: Response) => {
    const result = await this.auth.resendOtp(req.body as ResendOtpInput);
    ok(res, result);
  };

  login = async (req: Request, res: Response) => {
    const session = await this.auth.login(req.body as LoginInput, contextOf(req));
    this.sendSession(res, session);
  };

  // If this throws, clearRefreshCookieOnError (next in the route) removes the useless cookie.
  refresh = async (req: Request, res: Response) => {
    const session = await this.auth.refresh(readRefreshCookie(req), contextOf(req));
    this.sendSession(res, session);
  };

  /**
   * Error middleware for the refresh route (4 parameters = Express only calls it after an error).
   * A failed refresh means the cookie is useless: remove it, then pass the error to the error handler.
   */
  clearRefreshCookieOnError = (err: unknown, _req: Request, res: Response, next: NextFunction) => {
    res.clearCookie(REFRESH_COOKIE_NAME, this.tokens.clearRefreshCookieOptions());
    next(err);
  };

  logout = async (req: Request, res: Response) => {
    const result = await this.auth.logout(readRefreshCookie(req));
    res.clearCookie(REFRESH_COOKIE_NAME, this.tokens.clearRefreshCookieOptions());
    ok(res, result);
  };

  forgotPassword = async (req: Request, res: Response) => {
    const result = await this.auth.forgotPassword(req.body as ForgotPasswordInput);
    ok(res, result);
  };

  resetPassword = async (req: Request, res: Response) => {
    const result = await this.auth.resetPassword(req.body as ResetPasswordInput);
    ok(res, result);
  };

  me = async (req: Request, res: Response) => {
    // authenticate ran before this, so req.user is always set here
    const result = await this.auth.me(req.user!.id);
    ok(res, result);
  };

  /** Refresh token → httpOnly cookie; access token + user → JSON body. */
  private sendSession(res: Response, session: Session) {
    const { refreshToken, ...body } = session;
    res.cookie(
      REFRESH_COOKIE_NAME,
      refreshToken.token,
      this.tokens.refreshCookieOptions(refreshToken.persistent),
    );
    ok(res, body);
  }
}

function contextOf(req: Request): SessionContext {
  return { ip: req.ip, userAgent: req.get('user-agent') };
}

function readRefreshCookie(req: Request): string | undefined {
  const value: unknown = req.cookies?.[REFRESH_COOKIE_NAME];
  return typeof value === 'string' ? value : undefined;
}
