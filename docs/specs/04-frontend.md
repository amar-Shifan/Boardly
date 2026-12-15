# 04 · Frontend: auth pages and admin users

The design screens are HTML files in `docs/design/` (exported from the Figma file). Open them in a browser and match the layout, spacing and copy. Rebuild them with Tailwind + shadcn components; don't copy their inline styles.

## Design tokens (Boardly style: friendly and colourful)
| token | value |
|---|---|
| primary (purple) | `#5B3DF5` |
| coral | `#FF6B4A` (hover `#FF8A6B`) |
| yellow | `#FFD449` |
| mint | `#22B8A0` (light `#3DD6B5`) |
| ink (text) | `#1F1A3D` |
| background | `#F7F5FF` |
| headings font | Fredoka (Google Fonts) |
| body font | Nunito (Google Fonts) |
| radius | cards 20px, inputs and buttons 12px |

Set these as Tailwind theme variables and as the shadcn CSS variables so shadcn components use them.

## Setup
- Vite React TypeScript in `client/`. Path alias `@/` → `src/`.
- Vite dev proxy: `/api` → `http://localhost:4000` (same origin, so the `rt` cookie just works and no CORS is needed in development).
- shadcn components to add: button, input, label, card, form, dialog, alert-dialog, table, badge, select, dropdown-menu, input-otp, skeleton, sonner, avatar, pagination.

## Folders
```
client/src/
├── main.tsx, App.tsx, router.tsx
├── lib/api.ts            axios instance + refresh interceptor
├── lib/query-client.ts
├── lib/errors.ts         getErrorMessage(err), getFieldErrors(err)
├── stores/auth.store.ts  Zustand: { accessToken, user, setSession, clear }
├── features/auth/        api.ts (calls), schemas.ts (Zod, same rules as server), pages/, components/
├── features/admin-users/ api.ts, hooks.ts (TanStack Query), pages/, components/
├── components/layout/    AuthSplitLayout (login, signup), AuthCardLayout (OTP, forgot, reset), AdminLayout
│                         (AppLayout, the tutor/student sidebar, comes with the dashboard module)
├── components/routing/   ProtectedRoute({ roles? }), GuestRoute
└── components/ui/        shadcn
```

## Session handling
- On app start, call `POST /auth/refresh` once (a "bootstrapping" state shows a full-page loader). Success → `setSession(accessToken, user)`; failure → stay logged out.
- `lib/api.ts`: `baseURL: '/api/v1'`, `withCredentials: true`; a request interceptor adds `Authorization: Bearer <accessToken>`.
- Response interceptor: on 401 from a non-`/auth/` URL, call `/auth/refresh` **once** (share one promise if several requests fail at the same time), store the new token, retry the original request. If the refresh fails → `clear()` and go to `/login`.
- On 403 ACCOUNT_BLOCKED → clear the session and show the blocked message on the login page.
- Access token in memory only (Zustand without persist). Never localStorage: an XSS bug could steal it from there.

## Routes
| path | page | design | access |
|---|---|---|---|
| /login | Login | 06-Login | guest |
| /signup | Sign up (role picker tutor/student, timezone from `Intl.DateTimeFormat().resolvedOptions().timeZone`) | 07-Signup | guest |
| /verify-email?email= | OTP (6 boxes, paste support, resend with 60 s countdown) | 08-Otp | guest |
| /forgot-password | Forgot password | 21-ForgotPassword | guest |
| /reset-password?token= | Reset password | 22-ResetPassword | guest |
| /tutor, /student | Placeholder home: "Welcome, {name}" + logout | — | tutor / student |
| /admin/users | Admin users | 30-AdminUsersPage (+ 14-AdminUsers) | admin |
| * | Not found | 23-NotFound | all |

After login: admin → `/admin/users`, tutor → `/tutor`, student → `/student`. A logged-in user opening a guest page is redirected to their home.

## Page behaviour
- **Login**: email, password (show/hide), "Keep me logged in" checkbox (rememberMe), forgot link. EMAIL_NOT_VERIFIED → call resend-otp and go to `/verify-email?email=…`. ACCOUNT_BLOCKED → show the reason in an alert.
- **Signup**: name, email, password with a live strength checklist (same 5 rules as the server), role cards, terms checkbox. Success → `/verify-email?email=…`.
- **OTP**: shadcn input-otp; auto-submit when 6 digits are entered; show attempts left from the error; resend button disabled during the countdown. Success → session set → redirect home.
- **Forgot**: always shows the same "check your email" state after submit.
- **Reset**: new password + confirm; invalid/expired token → message with a link back to forgot-password.
- Show server `fields` errors under the inputs; other errors as a toast (sonner) with the requestId.

## Admin users page
- Filters synced with the URL (`?page=&search=&role=&status=&sort=`), so refresh and back/forward keep them.
- Search input debounced 400 ms; role and status selects; sortable "Joined" and "Last active" columns.
- Table: avatar + name + email, role badge, status badge (blocked = the error red `#D93036` family, not coral, because red text on a light red pill reads better), plan, joined date and last active, shown in the **admin's own time zone** with `Intl.DateTimeFormat`, row actions menu (View, Block / Unblock; admins only get View).
- **View** opens a side sheet (shadcn sheet) that loads `GET /admin/users/:id`: avatar, name, email, role, status (if blocked: reason, blocked date and who blocked them), plan, time zone, email verified, joined, last active (dates in the admin's time zone), with Block / Unblock buttons that open the same dialogs. Skeleton while loading, error state with retry.
- TanStack Query `useQuery(['admin-users', params])` with `placeholderData: keepPreviousData` (no flicker when paging); skeleton rows while loading; empty state.
- Block → dialog (31-DialogBlockUser) with a required reason (3–200 chars) → `useMutation` → toast → invalidate the list. Unblock → confirm alert-dialog.
- Server-side pagination controls: previous/next, page numbers, "Showing 21–40 of 134".
