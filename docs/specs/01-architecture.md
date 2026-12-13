# 01 · Architecture and project setup

## Repository layout
```
boardly/
├── CLAUDE.md
├── package.json            root: husky, lint-staged, commitlint, prettier, eslint (shared)
├── eslint.config.js
├── .prettierrc
├── commitlint.config.js
├── docs/                   specs, design screens, prompts
├── server/
│   ├── package.json
│   ├── tsconfig.json
│   ├── vitest.config.ts
│   ├── .env.example
│   ├── src/
│   │   ├── app.ts                  builds and exports the Express app (no listen, so tests can use it)
│   │   ├── server.ts               connects MongoDB, then app.listen
│   │   ├── container.ts            composition root (wires repos → services → controllers)
│   │   ├── config/
│   │   │   ├── env.ts              reads process.env, validates with Zod, exports typed `env`
│   │   │   ├── db.ts               connectDb() / disconnectDb() with Mongoose
│   │   │   └── logger.ts           winston logger (JSON in production, pretty in development)
│   │   ├── shared/
│   │   │   ├── errors/app-error.ts         class AppError(status, code, message, fields?)
│   │   │   ├── errors/error-codes.ts       the code list below
│   │   │   ├── http/response.ts            ok(res, data, status?), paginated(res, items, meta)
│   │   │   ├── http/pagination.ts          parsePagination(query) → { page, limit, skip, sort }
│   │   │   ├── middleware/request-id.ts    sets req.id = "BRD-" + 6 random uppercase chars, header X-Request-Id
│   │   │   ├── middleware/validate.ts      validate({ body?, query?, params? }) with Zod
│   │   │   ├── middleware/authenticate.ts  Bearer access token → req.user
│   │   │   ├── middleware/require-role.ts  requireRole('admin') etc.
│   │   │   ├── middleware/rate-limit.ts    named limiters (see auth spec)
│   │   │   ├── middleware/not-found.ts     404 NOT_FOUND
│   │   │   ├── middleware/error-handler.ts AppError → its status; ZodError → 400; unknown → 500 (logged)
│   │   │   ├── security/crypto.ts          randomToken(), sha256(), hmac(), generateOtp()
│   │   │   └── types/express.d.ts          adds req.id and req.user
│   │   └── modules/
│   │       ├── users/        user.types.ts, user.model.ts, user.repository.ts (interface),
│   │       │                 user.mongo.repository.ts, user.mapper.ts (toPublicUser)
│   │       ├── auth/         auth.routes.ts, auth.controller.ts, auth.service.ts, auth.schemas.ts,
│   │       │                 token.service.ts, otp.*.ts, refresh-token.*.ts (model, interface, mongo repo)
│   │       ├── email/        email.service.ts (IEmailService), console.email.ts, smtp.email.ts, templates.ts
│   │       └── admin/        admin-users.routes.ts, .controller.ts, .service.ts, .schemas.ts
│   ├── scripts/seed-admin.ts
│   └── tests/
│       ├── fakes/            in-memory repositories + fake email outbox
│       ├── unit/
│       └── integration/      setup with mongodb-memory-server
└── client/                   see 04-frontend.md
```

## Scripts
server/package.json
- `dev`: `tsx watch src/server.ts`
- `build`: `tsc -p tsconfig.build.json` (emits to dist/)
- `start`: `node dist/server.js`
- `typecheck`: `tsc --noEmit`
- `lint`: `eslint .`
- `test`: `vitest run`, `test:watch`: `vitest`
- `seed:admin`: `tsx scripts/seed-admin.ts`

root package.json: `prepare` (husky), lint-staged runs `eslint --fix` + `prettier --write` on staged files; commit-msg hook runs commitlint.

## Environment (server/.env.example)
```
NODE_ENV=development
PORT=4000
MONGODB_URI=mongodb://127.0.0.1:27017/boardly
CLIENT_URL=http://localhost:5173
JWT_ACCESS_SECRET=change-me-at-least-32-characters-long
JWT_ACCESS_EXPIRES_IN=15m
TOKEN_HASH_SECRET=change-me-another-long-random-string
EMAIL_TRANSPORT=console          # console | smtp
SMTP_HOST=
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=
EMAIL_FROM="Boardly <no-reply@boardly.app>"
ADMIN_NAME=Boardly Admin
ADMIN_EMAIL=admin@boardly.app
ADMIN_PASSWORD=
```
`config/env.ts` validates all of these with Zod at start-up and exits with a clear message if any are missing or invalid.

## Error codes
| HTTP | code | when |
|---|---|---|
| 400 | VALIDATION_ERROR | Zod validation failed (`fields` filled) |
| 400 | OTP_INVALID | wrong, expired or used code / reset token |
| 401 | UNAUTHORIZED | missing/invalid/expired access token, bad login, bad refresh token |
| 403 | FORBIDDEN | logged in but not allowed (role) |
| 403 | EMAIL_NOT_VERIFIED | login before verifying email |
| 403 | ACCOUNT_BLOCKED | blocked user tries to log in / use the API (message includes the reason) |
| 404 | NOT_FOUND | unknown route or record |
| 409 | CONFLICT | duplicate email, already blocked/unblocked |
| 429 | RATE_LIMITED | rate limit hit, OTP resend cooldown, too many OTP attempts |
| 500 | INTERNAL_ERROR | anything unexpected (message hidden in production) |

## Pagination (shared)
Query: `page` (default 1), `limit` (default 20, max 100), `sort` (field name, `-` prefix = descending, only fields on an allow-list), `search`.
Response `meta`: `{ page, limit, total, totalPages }`. Use `Promise.all([find().skip().limit(), countDocuments()])`.

## Middleware order in app.ts
requestId → helmet → cors({ origin: CLIENT_URL, credentials: true }) → express.json({ limit: '100kb' }) → cookieParser → request logger → `GET /api/v1/health` → module routers → notFound → errorHandler.
