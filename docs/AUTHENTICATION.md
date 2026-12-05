# Authentication & Account Management (Phase 4)

MAKENNA LAB uses real, database-backed authentication only. There is no mock or
demo login: sessions, tokens and account state all live in TiDB Cloud.

## Public routes

| Route | Purpose |
| --- | --- |
| `/register` | Parent-only registration with password strength feedback and three required consents |
| `/login` | Parent sign-in |
| `/forgot-password` | Request a one-hour reset link |
| `/reset-password?token=…` | Choose a new password |
| `/verify-email?token=…` | Verify the account (token is applied on page load) |
| `/dashboard` | Redirects to the full parent portal at `/parent/dashboard` |

## API routes

All state-changing endpoints require a double-submit CSRF token.

- `GET /api/auth/csrf` — issues the token in an HttpOnly cookie and returns it in the JSON body
- `POST /api/auth/register`
- `POST /api/auth/verify-email`
- `POST /api/auth/resend-verification`
- `POST /api/auth/login`
- `POST /api/auth/logout`
- `POST /api/auth/forgot-password`
- `POST /api/auth/reset-password`
- `GET /api/auth/me`
- `POST /api/auth/delete-request`
- `GET|POST /api/children` — stricter alias of `GET|POST /api/parent/children`

Send the issued token in the `X-CSRF-Token` header. The Origin header is also
checked against the request host when present.

## Security model

- **Passwords** — Argon2id (`m=19456 KiB, t=2, p=1`). Optional HIBP k-anonymity
  breach check via `PASSWORD_BREACH_CHECK=1` (only a 5-character SHA-1 prefix
  leaves the server). A local denylist is always active.
- **Validation** — every request is parsed with Zod before any database work.
- **Sessions** — opaque 256-bit tokens; only their SHA-256 hashes are stored.
  Cookies are `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` in production,
  with a 7-day server-side expiry. Sessions are revoked on logout, on password
  reset, and when an account is suspended.
- **Tokens** — verification (24 h) and reset (1 h) tokens are single-use and
  stored only as SHA-256 hashes. Re-use invalidates the whole token family.
- **Enumeration** — login, forgot-password and resend-verification always use
  the same generic response. Login performs one Argon2 verification even for
  unknown accounts to reduce timing differences.
- **Rate limits** — in-memory sliding window on register, login, verification,
  reset, resend, deletion and child creation. For a multi-instance deployment,
  move the store to Redis or a TiDB table.
- **DTOs** — `PublicUser` explicitly excludes `passwordHash`, `pinHash`, and all
  token hashes; no query used by a page or API response selects those columns.
- **Account status** — only `active` accounts authenticate. Newly registered
  accounts are `pending` until email verification; `suspended` accounts are
  rejected with the same generic login error.
- **Cookie flags** — the CSRF cookie is also HttpOnly; the session cookie never
  leaves JavaScript.

## Account rules

- Public registration creates **only** the seeded `parent` role, in one
  transaction with the parent profile. There is no role field in the form.
- Administrators can only be provisioned out of band with the
  `ADMIN_BOOTSTRAP_TOKEN` secret, never through HTTP:

  ```bash
  ADMIN_BOOTSTRAP_TOKEN=<long-random-secret> npm run admin:bootstrap -- \
    admin@example.com 'A-Strong-Password-42!' 'Site Administrator'
  ```

  Rotate the token after provisioning.
- A parent must have a verified email before `POST /api/children` can create an
  active child profile.
- Account deletion is a request, not an immediate delete. It requires an
  authenticated session, a CSRF token and password confirmation, and is queued
  in `data_deletion_requests` for administrative review.

## Email (Gmail SMTP app password)

The primary transport is Gmail SMTP using an app password:

```
GMAIL_APP_PASSWORD_API_KEY=<16-character Gmail app password>
EMAIL_FROM="MAKENNA LAB" <your-address@gmail.com>
APP_URL=http://localhost:3000
```

The SMTP user defaults to the address inside `EMAIL_FROM`; override it with
`GMAIL_USER` if needed. Host/port default to `smtp.gmail.com:465` and can be
changed with `EMAIL_SMTP_HOST` / `EMAIL_SMTP_PORT`.

Set `APP_URL` to the canonical public application URL in production so emailed
verification and recovery links open the correct site. If it is unset on
Vercel, the deployment URL is used as a fallback; outside production, links
default to `http://localhost:3000`.

`RESEND_API_KEY` remains supported as an optional fallback when no Gmail app
password is configured. Production fails fast if neither transport is
configured. `EMAIL_PREVIEW_LINKS=1` prints links instead of sending; reserved
`@example.com` recipients used by the test suites are always previewed and
never sent real email.

## Route protection

`src/proxy.ts` redirects anonymous visitors away from `/dashboard` by checking
for the session cookie. Real validation (expiry, status, revocation) happens in
`getCurrentUser()` inside the dashboard page and every authenticated API route,
so a stale or revoked cookie cannot grant access.

## Tests

```bash
npm run test:auth                  # service-level checks against live TiDB
npm run dev -- -p 3100             # in one terminal
npm run test:auth:http             # HTTP/CSRF/cookie checks in another
npm run build && npm run lint
```

Both test scripts clean up the accounts they create. They never use production
user data.
