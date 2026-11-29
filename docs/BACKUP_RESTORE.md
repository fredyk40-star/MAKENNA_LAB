# MAKENNA LAB — TiDB Cloud backup & restore runbook

Scope: production database operations only. **Every step marked _Verify manually_
requires production access and must be confirmed by an operator at the time.**
Nothing in this document is a record that a backup, restore, or drill has
actually succeeded.

No dashboard URL, cluster ID, connection string, password, or CA certificate is
recorded here. Use your own bookmarked TiDB Cloud console and the organisation's
secret store; never paste secrets into this repo, tickets, or chat.

## What is known and what must be verified

- The application uses TiDB Cloud (MySQL-compatible, port 4000) with verified
  TLS; see `docs/DATABASE.md`. `DATABASE_URL` uses `ssl=%7B%7D` (URL-encoded
  `{}`) and the pool enforces `ssl: { rejectUnauthorized: true }`.
- TiDB Cloud offers managed backup and point-in-time recovery (PITR). The exact
  backup window, console location, restore target options, and region are
  subscription configuration — **verify manually**, do not assume any specific
  retention period.
- Schema changes are applied with `npm run db:migrate` (the custom TiDB-safe
  runner), not `drizzle-kit migrate`.

## Backup configuration — verify manually

1. **Verify manually:** sign in to the TiDB Cloud console using your own
   bookmark (no URL is stored here) and confirm automatic backups / continuous
   backup (PITR) are enabled for the **production** cluster.
2. **Verify manually:** read the configured retention/PITR window from the
   console and compare it with the team's recovery objective. Record the
   observed value and the last successful backup timestamp in the ops log, not
   in this repository.
3. **Verify manually:** confirm the latest backup/PITR point is newer than the
   last production migration and that it can be listed in the console.
4. **Verify manually:** confirm the CA certificate used by clients is still
   valid and available from the console/secret store. Do not disable certificate
   verification to make a restore connection work.
5. **Verify manually:** confirm the backup target/region and network path are
   compatible with a scratch restore (see below) before an incident occurs.

## Restore drill cadence

- **Full restore drill:** at least quarterly, and after any change to TiDB Cloud
  backup settings, cluster region, or migration tooling.
- **PITR drill:** at least twice yearly; choose a point shortly before a known
  schema or data change so recovery behaviour is exercised.
- **Migration-tracking check:** after every production migration (`npm run
  db:migrate`), verify `__drizzle_migrations` as described below. This is not a
  substitute for a restore drill.
- **Verify manually:** confirm each drill's date, operator, target, result, and
  sign-off in the ops log. This runbook alone is not evidence a drill ran.

## Restore procedure (scratch target — never overwrite production implicitly)

1. **Verify manually:** create or select a scratch database/cluster in the TiDB
   Cloud console. Confirm its identifier, region, and that it is **not** serving
   production traffic.
2. **Verify manually:** use the console's Backup / PITR restore flow to restore
   to that scratch target. Confirm the selected backup or point-in-time and the
   completion status shown in the console before continuing.
3. **Verify manually:** obtain the scratch connection details and CA from the
   console/secret store. Keep them out of the repository and out of shell
   history where possible.
4. **Verify manually:** connect with verified TLS (`rejectUnauthorized: true`
   in mysql2, or an equivalent verified-TLS MySQL client setting) and confirm the
   connection succeeds only with the correct CA.

## Pre-restore checks (capture a production baseline)

Run these against production **before** a drill or incident restore. They read
migration metadata only — no secrets and no application data values.

- [ ] **Verify manually:** `SELECT COUNT(*) FROM \`__drizzle_migrations\`;` —
      record the row count.
- [ ] **Verify manually:**
      `SELECT \`hash\`, \`created_at\` FROM \`__drizzle_migrations\` ORDER BY \`created_at\`;`
      — record the hashes/timestamps in the ops log.
- [ ] **Verify manually:** compare that count with the number of entries in
      `drizzle/meta/_journal.json` and confirm the hashes match the SHA-256 of
      the corresponding SQL files in `drizzle/` (the format used by
      `src/lib/db/migrate.ts`). Do not edit an applied migration.
- [ ] **Verify manually:** record row counts for a few representative tables
      (for example `users`, `children`, `lesson_progress`, `ai_conversations`)
      for post-restore comparison.

## Post-restore checks (scratch target)

- [ ] **Verify manually:** the expected database exists and the table count
      matches the production baseline (56 user tables plus
      `__drizzle_migrations` for the current baseline — verify against the
      current schema, do not assume the number is unchanged).
- [ ] **Verify manually:**
      `SELECT COUNT(*) FROM \`__drizzle_migrations\`;` returns the same row
      count as the pre-restore baseline, and the recorded hashes/timestamps
      match. A missing or partial tracking row is a stop condition.
- [ ] **Verify manually:** run `npm run db:migrate` with a scratch-target
      `DATABASE_URL` from the secret store. Expected output: `No pending
      migrations.` If it applies migrations, investigate why the restored
      snapshot lacked tracking rows before considering the restore complete.
- [ ] **Verify manually:** run `npm run db:seed` against the scratch target and
      confirm it is a no-op (roles and education levels already present).
- [ ] **Verify manually:** compare representative table row counts with the
      pre-restore baseline; explain any difference before sign-off.
- [ ] **Verify manually:** smoke-test the application against the scratch
      target (health check, parent sign-in, child list, student dashboard, AI
      tutor configuration read). Do not use real child data in a drill.
- [ ] **Verify manually:** obtain explicit approval before any cutover that
      points production at a restored target. A successful restore in the
      console is not itself a cutover decision.

## TiDB DDL and migration tracking

- **TiDB implicitly commits DDL statements.** A transaction-wrapped migration
  cannot be rolled back: `drizzle-kit migrate` can create the tables and still
  lose the `__drizzle_migrations` tracking row, so the next run fails.
- Use `npm run db:migrate` only. It applies each statement individually, checks
  the SQL hash against `drizzle/meta/_journal.json`, and records the tracking
  row afterwards; it is idempotent for already-applied migrations.
- **Verify manually:** after any DDL executed outside that runner (console SQL,
  ad-hoc repair, or a restore), re-check `__drizzle_migrations` before running
  migrations again. Tables can exist without a tracking row.
- **Verify manually:** never delete or rewrite `__drizzle_migrations` rows as a
  quick fix. Any repair requires a reviewed plan and a fresh backup first.

## Failure handling

- **Verify manually:** if the restored `__drizzle_migrations` state does not
  match the baseline, stop the drill/restore and escalate; do not point the app
  at the target.
- **Verify manually:** if TLS validation fails, keep verification enabled and
  fix the CA/hostname configuration using console-provided values.
- **Verify manually:** after an incident restore, record the chosen recovery
  point, the operator, the checks above, and the sign-off in the ops log.
