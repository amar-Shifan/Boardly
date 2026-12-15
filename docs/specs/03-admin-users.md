# 03 · Admin user management

Matches the Postman "Admin" folder and the Figma screens `14-AdminUsers`, `30-AdminUsersPage`, `31-DialogBlockUser`.
All routes: `authenticate` + `requireRole('admin')`. Base `/api/v1/admin/users`.
Out of scope for now: CSV export.

## GET /admin/users
Query (validated with Zod):
| param | rules |
|---|---|
| page | int ≥ 1, default 1 |
| limit | int 1–100, default 20 |
| search | optional, trimmed, max 60; matches name **or** email, case-insensitive. Escape regex special characters before building the RegExp. |
| role | optional `tutor` \| `student` \| `admin` |
| status | optional `active` \| `blocked` |
| sort | allow-list: `createdAt`, `-createdAt` (default), `name`, `-name`, `lastLoginAt`, `-lastLoginAt` |

Excludes soft-deleted users. Response:
```json
{
  "success": true,
  "data": [
    { "id": "…", "name": "Anjali Menon", "email": "anjali.menon@gmail.com", "role": "tutor",
      "status": "active", "isEmailVerified": true, "planCode": "pro", "avatarUrl": null,
      "createdAt": "2026-11-23T11:30:00.000Z", "lastLoginAt": "2026-12-10T08:02:11.000Z",
      "blockReason": null, "blockedAt": null }
  ],
  "meta": { "page": 1, "limit": 20, "total": 134, "totalPages": 7 }
}
```
Implementation: the repository's `list(filter, page)` runs `find(...).sort().skip().limit()` and `countDocuments()` together with `Promise.all`. The `{ role, status, createdAt }` index supports the common filters.

## GET /admin/users/:id
`:id` must be a valid ObjectId (validate → 400). Not found → 404. Returns the same item shape plus `timezone`, `blockedBy` (id), `blockedByName` (that admin's name, or null when no admin is recorded or the account no longer exists) and `updatedAt`.

## PATCH /admin/users/:id/block
Body `{ reason }`: trimmed, 3–200 chars.
1. Not found → 404.
2. Target is the admin themself → 400 VALIDATION_ERROR "You can't block your own account".
3. Target is an admin → 403 FORBIDDEN.
4. Already blocked → 409 CONFLICT.
5. Set `status: 'blocked'`, `blockedAt: now`, `blockedBy: adminId`, `blockReason`.
6. `refreshTokens.revokeAllForUser(id)`. The user's current access token stops working at the next request because `authenticate` checks the status. (Socket disconnects come later with the meeting module.)
7. 200 `{ user: <item shape> }`

## PATCH /admin/users/:id/unblock
Not blocked → 409 CONFLICT. Otherwise `status: 'active'` and clear blockedAt/blockedBy/blockReason. 200 `{ user }`.

## Service
`AdminUsersService(userRepo, refreshTokenRepo)` with `list`, `getById`, `block(adminId, userId, reason)`, `unblock(userId)`. No Mongoose inside.

## Tests required
Unit: block self → error; block an admin → FORBIDDEN; block → status blocked + all refresh tokens revoked; block twice → CONFLICT; unblock a non-blocked user → CONFLICT.
Integration: non-admin gets 403, no token gets 401; list pagination (`total`, `totalPages`), search by email, role and status filters, invalid sort → 400; a blocked user's next request to /auth/me → 403 ACCOUNT_BLOCKED and their refresh → 401.
