# Running the server tests

## Start the tests from `D:\`, not `d:\` (Windows)
Run `npm test` from a terminal whose folder starts with an **uppercase** drive letter:

```
cd D:\Boardly\server
npm test
```

Why: VS Code often opens its terminal as `d:\Boardly`. Vitest 5 then loads itself twice
(once as `d:/`, once as `D:/`) and every test file fails with
`Cannot read properties of undefined (reading 'config')` or `Vitest failed to find the runner`.
The tests are fine; only the drive letter's case is the problem.

## Which MongoDB the integration tests use
The integration tests use `mongodb-memory-server`. It starts a real, throwaway `mongod` on a
random port with a temporary data folder, and deletes it afterwards. It never touches Atlas or
the data of a MongoDB you have installed.

### Option 1: use the MongoDB installed on your PC (no download)
If MongoDB Community is installed, set a **user environment variable** once
(Windows: Start → "Edit environment variables for your account" → New):

```
MONGOMS_SYSTEM_BINARY = C:\Program Files\MongoDB\Server\8.0\bin\mongod.exe
```

Open a new terminal afterwards. A warning "Possible version conflict … Using SystemBinary!" is
expected and harmless: your installed version differs from the library's default.

### Option 2: let it download MongoDB (~700 MB, once)
Without that variable, the first run downloads MongoDB, so do it on a stable connection.
`tests/global-setup.ts` downloads it once before any test file starts, so the test files
don't race each other for it.

The binary is saved to `C:\Users\<you>\.cache\mongodb-binaries\`, outside `node_modules`,
so reinstalling `node_modules` doesn't download it again. This is set in `server/package.json`:

```json
"config": { "mongodbMemoryServer": { "preferGlobalPath": true } }
```

Don't copy binaries into that folder by hand: mongodb-memory-server deletes any binary
without the `.md5` file it writes next to its own downloads, and downloads it again.

## How to test the admin API with Postman

### 1. Create the admin and start the server
In `server/.env`, set `ADMIN_EMAIL` and `ADMIN_PASSWORD` (8+ characters with an uppercase
letter, a lowercase letter, a digit and a symbol). Then, in `server/`:

```
npm run seed:admin
npm run dev
```

### 2. Log in as the admin
- **POST** `http://localhost:4000/api/v1/auth/login`
- Body → raw → JSON: `{ "email": "admin@boardly.app", "password": "<ADMIN_PASSWORD>" }`
- In the request's **Scripts → Post-response** (called **Tests** in older Postman), save the token:
  ```js
  pm.environment.set('accessToken', pm.response.json().data.accessToken);
  ```
  (Select an environment first, or use `pm.collectionVariables.set` instead.)
- In each admin request: **Authorization → Bearer Token →** `{{accessToken}}`.

The access token lasts 15 minutes. When requests start returning 401, call
**POST** `http://localhost:4000/api/v1/auth/refresh` (no body). Postman's cookie jar sends the
`rt` cookie from the login, and the same script line saves the new token.

### 3. The four endpoints
| Request | What to send | Expected |
|---|---|---|
| **GET** `/api/v1/admin/users?page=1&limit=20&search=anjali&role=tutor&status=active&sort=-createdAt` | all query params optional; `sort` is one of `createdAt`, `-createdAt`, `name`, `-name`, `lastLoginAt`, `-lastLoginAt` | 200, `data` = users, `meta` = `{ page, limit, total, totalPages }` |
| **GET** `/api/v1/admin/users/:id` | an id from the list | 200 `{ user }` with timezone, blockedBy, updatedAt |
| **PATCH** `/api/v1/admin/users/:id/block` | Body JSON `{ "reason": "Spam messages" }` (3–200 characters) | 200 `{ user }` with `status: "blocked"` |
| **PATCH** `/api/v1/admin/users/:id/unblock` | no body | 200 `{ user }` with `status: "active"` |

Errors worth trying:
- no token → 401
- a student's token → 403 FORBIDDEN
- `sort=password` or `limit=500` → 400 with `fields`
- `/not-an-id` → 400
- an unknown id → 404
- blocking yourself → 400
- blocking another admin → 403
- blocking twice, or unblocking an active user → 409

To see a block take effect, log in as that user in a second request tab and call
**GET** `/api/v1/auth/me`. After the block it returns 403 ACCOUNT_BLOCKED with the reason.
