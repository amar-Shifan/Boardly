# 02 · Users and authentication

Matches the Boardly DB design v2 (dbdiagram) and the Postman collection "Boardly API" (Auth folder).
Out of scope for now: Google login (`POST /auth/google`), change-email, profile editing, avatar.

## Collections

### users (only the fields needed now; the rest come in later modules)
| field | type | rules |
|---|---|---|
| name | string | required, trimmed, 2–60 chars |
| email | string | required, unique, lowercase, trimmed |
| passwordHash | string | bcryptjs, cost 12, `select: false` |
| role | enum `tutor` \| `student` \| `admin` | required |
| avatarUrl | string \| null | default null |
| timezone | string | IANA zone, default `Asia/Kolkata`; valid if `new Intl.DateTimeFormat('en', { timeZone })` doesn't throw (`Intl.supportedValuesOf` misses aliases like Asia/Kolkata and UTC) |
| isEmailVerified | boolean | default false |
| termsAcceptedAt | Date | required |
| passwordChangedAt | Date \| null | set on reset/change |
| status | enum `active` \| `blocked` | default `active` |
| blockedAt, blockedBy (ObjectId → users), blockReason | | null unless blocked |
| planCode | enum `free` \| `pro` | default `free` |
| lastLoginAt | Date \| null | |
| deletedAt | Date \| null | soft delete; repositories exclude deleted users by default |
| createdAt, updatedAt | | `timestamps: true` |

Indexes: `{ email: 1 }` unique · `{ role: 1, status: 1, createdAt: -1 }` (admin filters).

`User` domain type (returned by the repository): the fields above with `id: string` instead of `_id`, and **without** passwordHash. A separate repository method returns the hash when needed for login.

`toPublicUser(user)` → `{ id, name, email, role, avatarUrl, timezone, planCode, isEmailVerified }` (what the client receives).

### otps
| field | type | rules |
|---|---|---|
| userId | ObjectId → users | required |
| purpose | enum `verify_email` \| `reset_password` | required |
| codeHash | string | HMAC-SHA256(code, TOKEN_HASH_SECRET), `select: false` |
| attempts | number | default 0, max 5 |
| expiresAt | Date | 10 min (verify_email) / 15 min (reset_password) |
| usedAt | Date \| null | |
| createdAt | Date | |

Indexes: `{ expiresAt: 1 }` with `expireAfterSeconds: 0` (TTL: MongoDB deletes expired docs) · `{ userId: 1, purpose: 1 }` · `{ purpose: 1, codeHash: 1 }` (find a reset token).

### refreshTokens
| field | type | rules |
|---|---|---|
| userId | ObjectId → users | required |
| tokenHash | string | SHA-256 of the raw token, unique, `select: false` |
| familyId | string | random id shared by every token in one login session (rotation family) |
| persistent | boolean | rememberMe → 30 days, else 1 day |
| userAgent, ip | string | for "active sessions" later |
| expiresAt | Date | TTL index |
| revokedAt | Date \| null | |
| createdAt | Date | |

Indexes: `{ tokenHash: 1 }` unique · `{ familyId: 1 }` · `{ userId: 1 }` · `{ expiresAt: 1 }` TTL.

## Repository interfaces (services depend only on these)
```ts
interface IUserRepository {
  create(data: NewUser): Promise<User>
  findById(id: string): Promise<User | null>
  findByEmail(email: string): Promise<User | null>
  findAuthByEmail(email: string): Promise<{ user: User; passwordHash: string } | null>
  update(id: string, patch: Partial<UserUpdate>): Promise<User | null>
  list(filter: UserListFilter, page: PageQuery): Promise<{ items: User[]; total: number }>   // used by admin
}
interface IOtpRepository {
  create(data: NewOtp): Promise<Otp>
  findLatestActive(userId: string, purpose: OtpPurpose): Promise<Otp | null>   // unused, newest first
  findActiveByHash(purpose: OtpPurpose, codeHash: string): Promise<Otp | null>
  incrementAttempts(id: string): Promise<number>                               // returns new count
  markUsed(id: string): Promise<void>
  invalidateAll(userId: string, purpose: OtpPurpose): Promise<void>           // sets usedAt on unused ones
}
interface IRefreshTokenRepository {
  create(data: NewRefreshToken): Promise<RefreshToken>
  findByHash(tokenHash: string): Promise<RefreshToken | null>
  revoke(id: string): Promise<void>
  revokeFamily(familyId: string): Promise<void>
  revokeAllForUser(userId: string): Promise<void>
}
interface IEmailService {
  sendVerificationCode(to: string, name: string, code: string): Promise<void>
  sendPasswordReset(to: string, name: string, resetUrl: string): Promise<void>
}
```
`ConsoleEmailService` prints the email (including the code) to the terminal: used when `EMAIL_TRANSPORT=console` (development). `SmtpEmailService` uses nodemailer. Tests use a fake that stores sent emails in an array (`outbox`).

## Tokens
- **Access token**: JWT (HS256) signed with `JWT_ACCESS_SECRET`, expires in `JWT_ACCESS_EXPIRES_IN` (15m). Payload `{ sub: userId, role }`. Returned in the response body. The client keeps it **in memory only**.
- **Refresh token**: 48 random bytes (base64url), **not** a JWT. Stored hashed (SHA-256). Sent only as a cookie:
  - name `rt`, `httpOnly: true`, `secure: NODE_ENV === 'production'`, `sameSite: 'strict'`, `path: '/api/v1/auth'`, `maxAge` = 30 days if rememberMe else 1 day.
- **Rotation**: every `/auth/refresh` revokes the presented token and issues a new one in the same `familyId`.
- **Reuse detection**: if a token that is already revoked is presented, revoke the whole family (someone stole an old token) → 401.
- Why hash tokens and codes? If the database leaks, the attacker gets hashes, not usable tokens.

## Endpoints (`/api/v1/auth`)

### POST /register (public · limiter `register`: 5 per hour per IP)
Body: `{ name, email, password, role: 'tutor'|'student', timezone?, acceptTerms: true }`
- password: 8–72 chars with an uppercase letter, a lowercase letter, a digit and a special character (72 = the bcrypt limit).
1. If the email exists → 409 CONFLICT "An account with this email already exists".
2. Hash the password, create the user (`isEmailVerified: false`, `termsAcceptedAt: now`).
3. Create an OTP (`verify_email`, 6 digits, 10 min) and email it.
4. 201 `{ user: { id, email, isEmailVerified: false } }`

### POST /verify-email (public · limiter `otp`)
Body: `{ email, code }` (code = 6 digits)
1. Find the user by email; if not found or already verified → 400 OTP_INVALID (same message, so attackers can't tell which).
2. `findLatestActive(userId, 'verify_email')`; none or expired → 400 OTP_INVALID "Code expired, request a new one".
3. attempts ≥ 5 → 429 RATE_LIMITED "Too many attempts, request a new code".
4. Compare HMAC with `crypto.timingSafeEqual`. Wrong → increment attempts → 400 OTP_INVALID with `attemptsLeft` in the message.
5. Correct → markUsed, set `isEmailVerified: true`, `lastLoginAt: now`, issue tokens (as login, rememberMe false).
6. 200 `{ accessToken, user: toPublicUser }` + `rt` cookie.

### POST /resend-otp (public · limiter `otp`)
Body: `{ email }`
- Always 200 `{ message: "If the account exists, a new code was sent" }`.
- Only acts if the user exists and is unverified. Cooldown: if the latest code was created < 60 s ago → 429 RATE_LIMITED with `retryAfter` seconds (sent as the `Retry-After` header and as `error.retryAfter`; every 429, including the rate limiters', does the same). Otherwise invalidate old codes, create and send a new one.

### POST /login (public · limiter `login`: 5 failed attempts per 15 min per IP + email)
Body: `{ email, password, rememberMe?: boolean }`
1. `findAuthByEmail`; missing user or wrong password → 401 UNAUTHORIZED "Invalid email or password" (same message for both).
2. status `blocked` → 403 ACCOUNT_BLOCKED (message includes blockReason).
3. not verified → 403 EMAIL_NOT_VERIFIED (client then opens the OTP page and calls resend-otp).
4. Update `lastLoginAt`, create a new refresh token family.
5. 200 `{ accessToken, user: toPublicUser }` + `rt` cookie.

### POST /refresh (refresh cookie)
1. No cookie → 401. Hash it, `findByHash`. Not found or expired → clear cookie, 401.
2. Already revoked → **reuse**: `revokeFamily`, clear cookie, log a warning, 401.
3. Load the user; blocked or deleted → revoke family, 401/403.
4. Revoke the old token, create a new one with the same familyId and persistence, set the new cookie.
5. 200 `{ accessToken, user: toPublicUser }` (the client uses this on page load to restore the session).

### POST /logout (refresh cookie, no access token needed)
Revoke the current refresh token if present, clear the cookie, 200 `{ message: "Logged out" }`.

### GET /me (authenticated)
200 `{ user: toPublicUser }`

### POST /forgot-password (public · limiter `forgot`: 3 per hour per IP)
Body: `{ email }`. Always 200 `{ message: "If an account exists, we've emailed a reset link" }`.
Only if the user exists, is active and verified: invalidate old reset tokens, create a token (32 random bytes, base64url) stored as an otp (`reset_password`, 15 min, codeHash = HMAC of the token), email `${CLIENT_URL}/reset-password?token=<token>`.

### POST /reset-password (public · limiter `otp`)
Body: `{ token, password }` (same password rules).
1. `findActiveByHash('reset_password', hmac(token))`; none/expired/used → 400 OTP_INVALID "This reset link is invalid or has expired".
2. Update passwordHash and `passwordChangedAt: now`, markUsed, `revokeAllForUser` (logs out every device).
3. 200 `{ message: "Password updated. Please log in." }`

## Middleware
- `authenticate`: reads `Authorization: Bearer <token>`, verifies the JWT, loads the user (`findById`). Rejects with 401 if missing/invalid/expired or the user is gone; 403 ACCOUNT_BLOCKED if blocked; 401 if the token was issued (`iat`) before `passwordChangedAt`. Sets `req.user = { id, role }`.
  (One DB read per request so blocking takes effect immediately. Later: cache in Redis.)
- `requireRole(...roles)`: 403 FORBIDDEN if `req.user.role` is not in the list.
- Rate limiters (express-rate-limit, memory store for now; Redis store later): respond with the standard error shape, code RATE_LIMITED.

## Seed script
`npm run seed:admin` creates (or updates) the admin from `ADMIN_NAME/EMAIL/PASSWORD`: role `admin`, verified, active. Idempotent.

## Tests required
Unit (AuthService with fakes):
- register: creates an unverified user and sends a 6-digit code; duplicate email → CONFLICT.
- verifyEmail: right code → verified + tokens; wrong code increments attempts; 5 wrong → RATE_LIMITED; expired → OTP_INVALID.
- resendOtp: cooldown under 60 s → RATE_LIMITED; unknown email → still succeeds silently.
- login: wrong password and unknown email give the same UNAUTHORIZED; unverified → EMAIL_NOT_VERIFIED; blocked → ACCOUNT_BLOCKED.
- refresh: rotates (old revoked, new works); reusing the old token revokes the family.
- resetPassword: valid token changes the password and revokes all refresh tokens; used/expired token → OTP_INVALID.

Integration (Supertest):
- register → read the code from the fake outbox → verify-email → GET /me with the token → refresh with the cookie → logout → refresh fails.
- validation error shape (`fields`) on register; 401 on /me without a token.
