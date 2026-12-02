# MAKENNA LAB — platform security checks (Vercel + TiDB Cloud)

**Status: unverified.** Every item below is marked **Requires production access —
verify manually**. This is a runbook only: it does not assert that any control is
configured, does not change platform settings, and stores no credentials or
secret values. Use your own bookmarked Vercel/TiDB Cloud consoles and the
organisation's secret store; no dashboard URLs or credentials are recorded here.

For each check, record the observed result and operator in the ops log, not in
this repository. Do not print secret values while checking.

## 1. Production `DATABASE_URL` TLS / CA

- [ ] **Requires production access — verify manually:** in the Vercel project's
      Production environment variables, confirm `DATABASE_URL` is present for
      the production deployment (and only in the intended environments).
- [ ] **Requires production access — verify manually:** confirm the connection
      string targets the production TiDB Cloud host on port 4000 and the
      expected database name, **without printing the value**.
- [ ] **Requires production access — verify manually:** confirm TLS is enabled
      with `ssl=%7B%7D` (URL-encoded `{}`); `?ssl=true` is invalid in mysql2 and
      `sslmode` is ignored. The app pool must keep
      `ssl: { rejectUnauthorized: true }` (see `docs/DATABASE.md`).
- [ ] **Requires production access — verify manually:** confirm the CA
      certificate comes from the current TiDB Cloud console/secret store and is
      trusted by the runtime. Do not accept a disabled `rejectUnauthorized`
      setting as a workaround.
- [ ] **Requires production access — verify manually:** confirm no
      `NEXT_PUBLIC_`-prefixed database variable exists and no connection string
      appears in client bundles, build output, logs, or the repository.
- [ ] **Requires production access — verify manually:** confirm a bad
      CA/hostname fails closed (connection error) rather than silently falling
      back to plaintext.

## 2. Vercel environment variables

For every variable: **Requires production access — verify manually** in Vercel
project settings → Environment Variables, comparing names and environments only
— never copy values into tickets, docs, or chat.

| Variable | Required verification | Status |
| --- | --- | --- |
| `TRUST_PROXY_HEADERS` | **Requires production access — verify manually:** confirm whether production needs proxy header trust. It is read by `src/lib/security/rate-limit.ts` when resolving client IPs; leaving it unset avoids trusting `x-forwarded-for`. | Unverified |
| `APP_URL` | **Requires production access — verify manually:** confirm it is the exact public production URL, absolute, with no trailing slash, because it is used in emailed setup/reset links. | Unverified |
| `ALLOWED_ORIGINS` | **Requires production access — verify manually:** confirm the enforced production origin list. It is read by `src/lib/security/csrf.ts` in addition to `APP_URL`/`NEXT_PUBLIC_APP_URL`/`VERCEL_URL`. | Unverified |
| `ALLOWED_DEV_ORIGINS` | **Requires production access — verify manually:** confirm this is unset in Production. It only populates Next.js `allowedDevOrigins` for local/cross-device development. | Unverified |
| `AI_WORKER_SECRET` / `CRON_SECRET` | **Requires production access — verify manually:** confirm at least one is set for Production and is a long random value; `/api/developer/ai/jobs/process` accepts `Authorization: Bearer <secret>` using `AI_WORKER_SECRET` first, then `CRON_SECRET`. Do not print the value. | Unverified |
| `ADMIN_BOOTSTRAP_TOKEN` | **Requires production access — verify manually:** confirm it is available only to the administrator bootstrap CLI/operator secret store, is not a public or client-accessible variable, and no bootstrap endpoint is exposed. | Unverified |
| `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` | **Requires production access — verify manually:** confirm both are set for Production as a matching pair generated with `npx web-push generate-vapid-keys`. The public key is served by `/api/push/vapid-public-key`; the private key must never be exposed. If either is missing, the Enable button cannot create a subscription. Do not print values. | Unverified |
| `VAPID_SUBJECT` | **Requires production access — verify manually:** optional; if set it must be a `mailto:` or `https:` URL. Falls back to `mailto:support@makennalab.com`. | Unverified |

- [ ] **Requires production access — verify manually:** confirm no secret is
      committed to the repository and no example file contains a real value.
- [ ] **Requires production access — verify manually:** confirm the rotation
      owner and last rotation date for each secret in the ops log.

## 3. Deployment protection

- [ ] **Requires production access — verify manually:** confirm the current
      Vercel Deployment Protection setting for Production and for Preview
      deployments; do not assume previews are private.
- [ ] **Requires production access — verify manually:** confirm preview or
      branch deployments cannot reach the production database or expose child
      data, and that any bypass is documented and access-restricted.
- [ ] **Requires production access — verify manually:** confirm custom domains
      and redirects point only to intended production hosts, and that stale
      deployments are not serving traffic.

## 4. Cron jobs

- [ ] **Requires production access — verify manually:** the repository now
      defines `/api/cron/retention` (Bearer-protected by `CRON_SECRET` or
      `AI_WORKER_SECRET`) and a `vercel.json` cron entry at 03:00 daily. Confirm
      the cron is actually deployed and enabled for the Production environment;
      the file alone does not prove platform configuration.
- [ ] **Requires production access — verify manually:** confirm the AI job
      worker `/api/developer/ai/jobs/process` and its 04:00 daily cron entry are
      intended for Production. If not, remove the entry before deployment.
- [ ] **Requires production access — verify manually:** confirm the schedule,
      timezone, Authorization secret source, and successful/failed run history
      for both cron paths. Do not rely on this document for cron status.

## 5. Log retention and redaction

- [ ] **Requires production access — verify manually:** confirm the Vercel log
      retention period and who can read production logs.
- [ ] **Requires production access — verify manually:** sample production logs
      and confirm no secrets, `DATABASE_URL`, bearer tokens, or child personal
      text are present. Application code only redacts the Gemini key from some
      AI error details; do not assume that covers every log path.
- [ ] **Requires production access — verify manually:** confirm application
      audit logs and deletion-request records follow the retention described in
      the Privacy Policy and are not exported to unapproved third parties.
- [ ] **Requires production access — verify manually:** confirm log access and
      export are covered by the same access controls as the production project.

## 6. Content-Security-Policy report-only rollout

- [ ] **Requires production access — verify manually:** inspect current
      production response headers. `next.config.ts` now emits
      `Content-Security-Policy-Report-Only`, `X-Frame-Options`,
      `Referrer-Policy`, and `Permissions-Policy` globally, but deployment must
      be verified; do not assume a policy is active.
- [ ] **Requires production access — verify manually:** confirm the report-only
      policy and reporting destination are acceptable. `next.config.ts` currently
      sets `report-uri /api/csp-report` and a `Reporting-Endpoints` header; verify
      the collector cannot receive child personal data and record the owner's
      sign-off.
- [ ] **Requires production access — verify manually:** confirm the global
      `Permissions-Policy` still denies `camera`, `geolocation` and `payment`,
      and that `microphone=(self)` is scoped only to
      `/student/kg/:area/pronounce-speak/:topic`. The speaking activity does not
      record or upload audio itself, but browser vendors may process speech
      recognition text/audio with their own service; confirm this is acceptable
      before enabling the activity for children.
- [ ] **Requires production access — verify manually:** review reported
      violations (including Next.js inline scripts and assets), confirm no
      legitimate feature breaks, and record the observation window before
      considering enforcement.
- [ ] **Requires production access — verify manually:** only after review and
      sign-off, consider moving from report-only to enforcement; verify again in
      production and keep a documented rollback path.

## 7. Migration tracking-table verification before deploy

- [ ] **Requires production access — verify manually:** `drizzle/0010_mixed_silver_sable.sql`
      and its journal timestamp were corrected during this security work. On a
      database where the original 0010 was already applied, the runner cannot
      match it by SQL hash and the corrected timestamp can look like a new
      migration. Before deploying, inspect `__drizzle_migrations` (hashes and
      timestamps only — never print secret values) and confirm there is no
      duplicate logical 0010 row or unexpected pending migration.
- [ ] **Requires production access — verify manually:** confirm a backup/PITR
      point from `docs/BACKUP_RESTORE.md` is available before any repair of the
      tracking table. Do not delete tracking rows without an owner-approved,
      documented repair procedure.
- `0011_security_hardening.sql` backfills legacy NULL
      `ai_conversations.expires_at` values from `created_at` before applying
      `NOT NULL`, so pre-existing rows cannot block the migration.

## 8. Web push verification

The toggle at `/parent/settings` and `/student/profile` is CSRF-protected in
both directions (`src/lib/pwa/push.ts` fetches a fresh `/api/auth/csrf` token
for each POST), and `/api/push/unsubscribe` only deletes subscriptions owned by
the signed-in parent or child.

- [ ] **Requires production access — verify manually:** confirm the app is
      served over HTTPS and `/sw.js` is registered with scope `/`; browsers
      refuse `PushManager.subscribe()` otherwise.
- [ ] **Requires production access — verify manually:** click Enable on both a
      parent and a child account; confirm the UI reports success, the browser
      network tab shows no `403 invalid_csrf`, and `push_subscriptions` has the
      expected rows (check counts/ownership only, never print keys).
- [ ] **Requires production access — verify manually:** trigger a notification
      (e.g. award a badge, publish a class lesson) and confirm it appears, and
      clicking it opens the intended page. Publish notifications deep-link to
      `/parent/notifications` for parents and `/student/lessons/[id]` or
      `/student/quizzes/[id]` for the targeted children; milestone pushes
      deep-link to the parent inbox.
- [ ] **Requires production access — verify manually:** confirm
      `VAPID_PRIVATE_KEY` never appears in client bundles or logs, and that
      rotating the VAPID pair is accompanied by re-subscribing clients (old
      subscriptions become invalid).

## Notes / uncertainty

- `TRUST_PROXY_HEADERS`, `ALLOWED_ORIGINS`, and `ALLOWED_DEV_ORIGINS` are now
  referenced by the application; production values and whether they are set at
  all still require owner verification.
- No dashboard URL, credential, or platform configuration state is asserted
  here. Every item above needs production access and manual verification.
