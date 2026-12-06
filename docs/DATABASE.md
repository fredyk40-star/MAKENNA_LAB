# MAKENNA LAB — Database Architecture & Setup

This document covers the Phase 3 database layer for MAKENNA LAB: the Drizzle ORM
schema, migration workflow, seed scripts, health check and required TiDB Cloud
setup.

## Stack

- **Database:** TiDB Cloud (MySQL compatible)
- **ORM:** Drizzle ORM (`drizzle-orm` + `drizzle-orm/mysql2`)
- **Migrations:** Drizzle Kit (`drizzle-kit`)
- **Driver:** `mysql2`

## Environment

`DATABASE_URL` must be set in `.env` (see `.env.example`):

```
DATABASE_URL=mysql://<username>:<password>@<host>:4000/makenna_lab?ssl=%7B%7D
```

- Host/port: TiDB Cloud clusters expose MySQL-compatible traffic on port **4000**.
- **TLS is required** by TiDB Cloud. In mysql2, `ssl` must be an **object**, not a
  boolean — `?ssl=true` throws `SSL profile must be an object, instead it's a
  boolean`, and the PostgreSQL-style `sslmode` parameter is ignored entirely.
  `?ssl=%7B%7D` is URL-encoded `{}`; mysql2 JSON-parses it into an empty object
  and enables verified TLS. The app's connection pool additionally enforces
  `ssl: { rejectUnauthorized: true }`.

If `DATABASE_URL` is not configured, the app fails fast at startup with a clear
error, and the database scripts must not be run.

## Schema organization

Schemas live in `src/lib/db/schema/` and are organised by domain:

```
src/lib/db/schema/
  index.ts         # aggregates all domain tables into the Drizzle `schema`
  identity.ts      # users, roles, user_roles, sessions, email_verifications,
                   # password_resets, login_attempts, admin_permissions
  parent-child.ts  # parent_profiles, children, parent_consents, child_preferences,
                   # child_settings
  curriculum.ts    # curricula, education_levels, classes, age_groups, subjects,
                   # curriculum_subjects, strands, sub_strands, content_standards,
                   # curriculum_indicators, learning_objectives
  learning.ts      # lessons, lesson_sections, lesson_resources, lesson_curriculum_map,
                   # lesson_progress, lesson_reviews
  ai.ts            # ai_generation_jobs, ai_generated_content, ai_prompts,
                   # ai_model_configs, ai_conversations, ai_messages,
                   # ai_usage_logs, ai_safety_events
  assessment.ts    # quizzes, questions, question_options, quiz_attempts,
                   # student_answers
  gamification.ts  # games, game_scores, achievements, student_achievements,
                   # xp_transactions, student_levels, certificates
  administration.ts# notifications, announcements, audit_logs, system_settings,
                   # data_deletion_requests, feature_flags
```

## Database rules implemented

1. **UUID identifiers** — all primary keys are UUID strings (`varchar(36)`)
   generated with `crypto.randomUUID()` via Drizzle `$defaultFn`.
2. **Foreign keys** — every relationship is declared with a Drizzle
   `foreignKey()` including cascade deletes/updates where appropriate.
   (MySQL does not support composite foreign keys, so junction tables such as
   `user_roles` use unique constraints instead.)
3. **Indexes & unique constraints** — added per table via Drizzle index /
   unique config.
4. **UTC timestamps** — all `*_at` / `*_at` columns use Drizzle `timestamp`
   columns in `date` mode.
5. **Transactions** — used in seed flows where multiple writes must be atomic.
6. **No plaintext secrets** — passwords and PINs are stored only as hashes;
   session/reset/verification tokens are stored only as SHA-256 hashes.
7. **Migration files** — schema changes are made through Drizzle Kit migrations
   only (see below).
8. **No destructive migrations** — generated migrations are additive for the
   initial baseline and reviewed before applying.

## Migrations

- Config: `drizzle.config.ts` (dialect `mysql`, schema
  `./src/lib/db/schema/index.ts`, migrations folder `./drizzle`).
- Generate: `npm run db:generate` (`npx drizzle-kit generate`)
- Apply: `npm run db:migrate` (`tsx src/lib/db/migrate.ts`)

The initial migration creates all tables across the eight domains.

**Why not `drizzle-kit migrate`?** TiDB implicitly commits DDL statements, which
breaks drizzle-kit's transaction-wrapped migrator: all 56 tables get created but
the `__drizzle_migrations` tracking row is lost, so every later run fails.
`src/lib/db/migrate.ts` applies each statement individually and records the
migration afterwards. It uses drizzle's exact hash format (`sha256` of the SQL
file) and journal timestamp, so generated migrations remain compatible.
Both `db:migrate` and `db:seed` are idempotent.

**Foreign key names:** MySQL/TiDB caps identifiers at 64 characters. Long
auto-generated FK names are given explicit short names via `foreignKey({ name, … })`.

## Seed

- Script: `src/lib/db/seed.ts`
- Seeds: `roles` (parent, child, admin) and `education_levels`
  (primary, jhs, shs).
- Run: `npm run db:seed` (`npx tsx src/lib/db/seed.ts`)

## Database health check

`src/lib/db/index.ts` exposes:

```ts
import { checkDatabaseHealth } from "@/lib/db";

const healthy = await checkDatabaseHealth();
```

It executes `SELECT 1 AS ok` and returns a boolean; connection failures resolve
to `false` rather than throwing out of the check.

## Ghana curriculum indicator codes

Indicator codes (e.g. content standards / curriculum indicators) are stored in
nullable columns until official Ghana curriculum documentation is onboarded.
**No unofficial Ghana curriculum indicator codes are invented** during seeding
or schema creation.

The broad strands seeded for subjects in `MAKENNA LAB Core Curriculum` are
platform-internal learning categories, with provenance explicitly marked
non-official. They are not NaCCA/GES strands and do not imply official
curriculum alignment. Official curriculum records and references remain
separate.

## Current status

- Drizzle schema for all requested domains: **created** (56 tables).
- Initial migration: **generated** via `drizzle-kit generate` (folder `./drizzle`).
- Live TiDB Cloud database `makenna_lab`: **provisioned, migrated and seeded**.
- Verified against the live cluster: 56 user tables + `__drizzle_migrations`
  with 1 applied migration; roles `admin, child, parent`; education levels
  `primary, jhs, shs`. Re-running migrate/seed is a no-op.

To set up a new environment:

```bash
# 1. Set DATABASE_URL in .env (see .env.example), pointing at an existing database.
# 2. If the database does not exist yet, create it from the TiDB Cloud console
#    or connect to `sys` and run: CREATE DATABASE makenna_lab;
npm run db:migrate   # applies initial migration
npm run db:seed      # seeds roles + education levels
```

## Security & retention notes

- Passwords: Argon2id hash only (`password_hash`).
- Child PINs: hashed only (`pin_hash`).
- Tokens: SHA-256 hash only, single-use where applicable, with expiry.
- Sessions: server-side session rows with hashed token, expiry and last-seen.
- Audit logs retained for administrative actions; data deletion requests
  processed through the deletion workflow.
