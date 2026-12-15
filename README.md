# Boardly

Boardly is an online tutoring app. Tutors run classrooms, teach over live video on a shared
whiteboard, and get paid; students join their classes, and both get automatic lesson notes.
This repository is being built feature by feature. What exists today is the foundation that
everything else stands on: **authentication** (sign-up with email verification, login, sessions,
forgot/reset password) and **admin user management** (a searchable, filterable list of users,
plus blocking and unblocking).

## Tech stack

| Part        | Tools                                                                                                                                                             |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **server/** | Node 22, TypeScript (strict), Express 5, MongoDB with Mongoose, Zod, jsonwebtoken, bcryptjs, cookie-parser, helmet, cors, express-rate-limit, nodemailer, winston |
| **client/** | React + Vite + TypeScript, Tailwind CSS, shadcn/ui, React Router, TanStack Query, Zustand, axios, React Hook Form + Zod, sonner, lucide-react                     |
| Tests       | Vitest, Supertest, mongodb-memory-server                                                                                                                          |
| Tooling     | npm, ESLint (flat config + typescript-eslint), Prettier, Husky + lint-staged, commitlint (Conventional Commits)                                                   |

## Folder structure

```
boardly/
├── package.json             shared tooling: ESLint, Prettier, Husky, lint-staged, commitlint
├── docs/
│   ├── specs/               the feature specs (architecture, auth, admin users, frontend)
│   ├── design/              HTML design screens the pages are built from
│   └── testing.md           test setup notes and a Postman walkthrough of the admin API
├── server/
│   ├── .env.example         every environment variable, with placeholders
│   ├── scripts/             seed-admin.ts, seed-demo.ts
│   ├── src/
│   │   ├── app.ts           builds the Express app (no listen, so tests can use it)
│   │   ├── server.ts        connects to MongoDB, then starts listening
│   │   ├── container.ts     composition root: creates repositories → services → controllers
│   │   ├── config/          env (validated with Zod), db connection, logger
│   │   ├── modules/
│   │   │   ├── auth/        routes, controller, service, tokens, OTP + refresh-token storage
│   │   │   ├── admin/       admin user list, block, unblock
│   │   │   ├── users/       User model, repository interface + Mongo repository, seeds
│   │   │   └── email/       IEmailService with console (dev) and SMTP versions
│   │   └── shared/          errors, response helpers, middleware, security, validation
│   └── tests/
│       ├── unit/            services and middleware, with in-memory fakes
│       ├── integration/     real HTTP calls with Supertest against a throwaway MongoDB
│       └── fakes/           in-memory repositories and a fake email service
└── client/
    └── src/
        ├── router.tsx       all routes, with guards (ProtectedRoute, GuestRoute)
        ├── lib/             api.ts (axios + token refresh), error helpers, query client
        ├── stores/          auth.store.ts (Zustand, in memory)
        ├── features/
        │   ├── auth/        login, sign-up, OTP, forgot and reset password pages
        │   └── admin-users/ the admin users page, its table, filters and dialogs
        ├── components/      layouts, routing guards, shadcn/ui components
        ├── hooks/           small shared hooks (debounced value)
        └── pages/           home placeholder, 404
```

## Backend layers

Every module follows the same layers. Each layer only talks to the one below it:

```
route → controller → service → repository interface ← Mongo repository (Mongoose)
```

| Layer                    | Job                                                                                                                                          |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| **Route**                | The URL and its middleware (rate limit, validate, authenticate, requireRole), then a controller method. Nothing else.                        |
| **Controller**           | Reads the request, calls **one** service method, sends the response with the shared helpers. No business rules, no database.                 |
| **Service**              | All business rules. Depends on **interfaces** (`IUserRepository`, `IEmailService`, …), never on Mongoose. Throws `AppError` for known cases. |
| **Repository interface** | What the service needs from storage, e.g. `findAuthByEmail(email)`.                                                                          |
| **Mongo repository**     | The only code that touches Mongoose. Returns plain objects with `id: string`, never Mongoose documents.                                      |

`src/container.ts` wires it all together with plain constructor injection (no DI library).
Because services only see interfaces, unit tests can give them in-memory fakes instead of a
database.

### Example: `POST /api/v1/auth/login`

1. **Route** (`auth.routes.ts`): the `login` rate limiter (5 failed tries per 15 minutes for each
   IP + email), then `validate({ body: loginSchema })`. Bad input stops here with a
   `400 VALIDATION_ERROR` and a `fields` object.
2. **Controller** (`AuthController.login`): passes the body, IP and user agent to
   `authService.login(...)`.
3. **Service** (`AuthService.login`):
   - asks the repository for the user and password hash with `users.findAuthByEmail(email)`;
   - always runs bcrypt, even for an unknown email, so response times don't reveal which emails exist;
   - rejects a wrong password (401), a blocked account (403 `ACCOUNT_BLOCKED`, with the reason) and an
     unverified email (403 `EMAIL_NOT_VERIFIED`);
   - records `lastLoginAt`, then creates an access token and a refresh token.
4. **Repository** (`MongoUserRepository.findAuthByEmail`): the one Mongoose query that selects the
   hidden `passwordHash` field. It returns a plain object.
5. **Back in the controller**: the refresh token goes into the httpOnly cookie, and the response is
   `{ success: true, data: { accessToken, user } }`.
6. **Errors**: any `AppError` thrown along the way reaches the error middleware (Express 5 forwards
   errors from async handlers). The middleware sends
   `{ success: false, error: { code, message, requestId } }`.

## Auth design, in short

- **Access token:** a JWT that lasts 15 minutes. The client keeps it **in memory only** (a Zustand
  store, never localStorage) and sends it as `Authorization: Bearer …`.
- **Refresh token:**
  - It is 48 random bytes, kept in an **httpOnly** cookie (`sameSite=strict`, `secure` in
    production, path limited to `/api/v1/auth`). JavaScript can't read it.
  - It lasts 1 day, or 30 days with "keep me logged in".
  - The database stores only its SHA-256 hash.
  - **Rotation:** every refresh swaps the token for a new one and revokes the old one.
  - **Reuse detection:** if a revoked token is used again, someone has an old copy, so the server
    revokes the whole login session (the token "family") and logs a warning.
- **Session restore:** on page load, the client calls `/auth/refresh` to get a new access token
  from the cookie. If an API call gets a 401, the client refreshes once and retries the call.
- **OTP codes and reset tokens:** OTP codes are 6 digits, sent by email. They are stored as an
  **HMAC** (keyed with `TOKEN_HASH_SECRET`), never in plain text. A code expires after 10 minutes
  and allows 5 wrong attempts. You can ask for a new one after a 60-second cooldown.
- **Passwords:** hashed with bcrypt (cost 12). A password reset sets `passwordChangedAt`, so older
  access tokens stop working, and it revokes every refresh token, so every device is logged out.
- **Blocking:** `authenticate` loads the user on every request, so a blocked user is stopped at once
  with `403 ACCOUNT_BLOCKED`, and the client sends them back to the login page with the reason.

## Running it locally

You need **Node 22** and a **MongoDB** database (MongoDB Atlas, or MongoDB installed locally).

1. **Install** (three `package.json` files: the root one holds the shared tooling):

   ```bash
   npm install
   cd server && npm install
   cd ../client && npm install
   ```

2. **Environment:** copy `server/.env.example` to `server/.env` and fill it in. The server checks
   every variable at start-up and stops with a clear message if one is missing or wrong.

   | Variable                                           | What it is                                                                                        |
   | -------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
   | `NODE_ENV`, `PORT`                                 | `development` and `4000` locally                                                                  |
   | `CLIENT_URL`                                       | the React app's address (`http://localhost:5173`), used in email links and CORS                   |
   | `MONGODB_URI`                                      | your MongoDB connection string                                                                    |
   | `JWT_ACCESS_SECRET`, `TOKEN_HASH_SECRET`           | two different random strings, 32+ characters each (the file shows a command to make one)          |
   | `JWT_ACCESS_EXPIRES_IN`                            | access token lifetime, `15m`                                                                      |
   | `EMAIL_TRANSPORT`, `EMAIL_FROM`                    | `console` prints emails (OTP codes, reset links) in the server terminal; `smtp` really sends them |
   | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | only for `EMAIL_TRANSPORT=smtp` (required in production)                                          |
   | `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`      | the admin account that `seed:admin` creates                                                       |

3. **Seed the data** (from `server/`):

   ```bash
   npm run seed:admin   # creates or repairs the admin from ADMIN_* in .env
   npm run seed:demo    # adds 40 demo tutors and students (optional)
   ```

   `seed:demo` creates realistic users with Indian names. A few are unverified and three are
   blocked with a reason, and their sign-up and last-login dates are spread over the last three
   months. Every demo account uses the password **`Demo#Boardly2026`**, with emails like
   `priya.sharma@example.com`. Running it again adds nobody twice. It never changes an existing
   account (admins included), and it refuses to run when `NODE_ENV=production`.

4. **Start both dev servers** in two terminals:

   ```bash
   cd server && npm run dev   # API on http://localhost:4000 (restarts on change)
   cd client && npm run dev   # app on http://localhost:5173
   ```

   Open http://localhost:5173. The Vite dev server forwards every `/api` request to port 4000,
   so the browser sees one origin and the refresh cookie just works. Log in as the admin to reach
   `/admin/users`.

## Running the tests and checks

```bash
cd server
npm test            # all unit + integration tests (Vitest)
npm run typecheck
npm run lint

cd ../client
npm run typecheck
npm run lint
npm run build

# from the root
npm run format:check   # Prettier
```

- **Unit tests** (`server/tests/unit`) test services and middleware with in-memory fake
  repositories and a fake email service. They don't need a database and run in milliseconds.
- **Integration tests** (`server/tests/integration`) send real HTTP requests to the Express app
  with Supertest. They run against `mongodb-memory-server`, a throwaway MongoDB on a random port
  that is deleted afterwards, so they never touch your own database. The first run downloads
  MongoDB, unless you point it at a local install.
- On Windows, start the server tests from a terminal whose path has an uppercase drive letter
  (`D:\…`). [docs/testing.md](docs/testing.md) explains why. It also covers how to use an
  installed MongoDB for the tests, and how to try the admin API in Postman.
- Commits run ESLint and Prettier on staged files (Husky + lint-staged), and commit messages
  must follow Conventional Commits.

## API endpoints

Base path: `/api/v1`. JSON keys are camelCase. Dates are UTC ISO strings.

Every response has the same shape:

```jsonc
// success
{ "success": true, "data": { ... }, "meta": { "page": 1, "limit": 20, "total": 134, "totalPages": 7 } } // meta only on lists
// error
{ "success": false, "error": { "code": "VALIDATION_ERROR", "message": "...", "fields": { "email": "..." }, "requestId": "..." } }
```

### Health

| Method | Path      | Access | Purpose                    |
| ------ | --------- | ------ | -------------------------- |
| GET    | `/health` | public | `{ status: "ok", uptime }` |

### Auth (`/auth`)

| Method | Path               | Access          | Purpose                                                                                |
| ------ | ------------------ | --------------- | -------------------------------------------------------------------------------------- |
| POST   | `/register`        | public (5/hour) | Create a tutor or student account and email a 6-digit code                             |
| POST   | `/verify-email`    | public          | Check the code. On success, log the user in (access token + refresh cookie)            |
| POST   | `/resend-otp`      | public          | Send a new code (60 s cooldown; a 429 response includes `retryAfter`)                  |
| POST   | `/login`           | public          | Email + password (+ `rememberMe`). Returns an access token and sets the refresh cookie |
| POST   | `/refresh`         | refresh cookie  | Swap the refresh token for a new pair (rotation + reuse detection)                     |
| POST   | `/logout`          | refresh cookie  | Revoke the refresh token and clear the cookie                                          |
| POST   | `/forgot-password` | public (3/hour) | Email a reset link. The answer is the same whether or not the email exists             |
| POST   | `/reset-password`  | public          | Set a new password with the link's token. This logs out every session                  |
| GET    | `/me`              | logged in       | The current user                                                                       |

`verify-email`, `resend-otp` and `reset-password` share a limit of 10 requests per 15 minutes.

### Admin users (`/admin/users`, admins only)

| Method | Path           | Purpose                                                                                                                                                                         |
| ------ | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| GET    | `/`            | List users. Query: `page`, `limit` (max 100), `search` (name or email), `role`, `status`, `sort` (`createdAt`, `name`, `lastLoginAt`, each with an optional `-` for descending) |
| GET    | `/:id`         | One user's details, including the name of the admin who blocked them (if any)                                                                                                   |
| PATCH  | `/:id/block`   | Block a user. Body: `{ reason }` (3–200 characters). Admins can't block themselves or other admins                                                                              |
| PATCH  | `/:id/unblock` | Unblock a user                                                                                                                                                                  |

A blocked user is logged out on their next request and can't log in again until an admin
unblocks them; the login error shows the block reason.
