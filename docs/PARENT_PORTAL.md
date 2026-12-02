# Parent Portal & Child Profiles (Phase 5)

The parent portal is a real, database-backed area of MAKENNA LAB. It reuses the
Phase 4 session, CSRF, rate-limit, validation and DTO layers; there is no mock
authentication or client-side ownership check.

## Routes

| Route | Purpose |
| --- | --- |
| `/parent/dashboard` | Welcome message, account status, child count, learning summaries, recent lessons, quiz performance, achievements, 7-day XP activity and notifications |
| `/parent/children` | List of the signed-in parent's children with pause/resume controls |
| `/parent/children/new` | Create a child profile and parent-set login PIN |
| `/parent/children/[id]` | Edit profile, manage permissions, reset PIN, request deletion |
| `/parent/progress` | Lesson progress for the parent's own children |
| `/parent/reports` | Quiz attempts, achievements and XP totals |
| `/parent/ai-settings` | Per-child AI Tutor access |
| `/parent/notifications` | Family inbox for publishes, milestone alerts and announcements |
| `/parent/settings` | Parent account information and deletion request |

`/dashboard` redirects to `/parent/dashboard`.

## Child profiles

Each profile stores first name, optional last name, date of birth, school class,
learning interests (1–5) and an avatar. Age is calculated from the date of birth
on every read/write and mapped to:

| Age | Group |
| --- | --- |
| 5–7 | Little Explorers |
| 8–11 | Young Discoverers |
| 12–15 | Future Innovators |

The default eligibility range is 5–15. Only an administrator can change it with
`npm run admin:set-child-policy -- admin@example.com 3 18`, which writes the
`child_eligibility_policy` system setting. Public forms can never change this
policy.

## Child login credentials

- A globally unique username is generated server-side from the child's name, or
  supplied by the parent and checked for uniqueness.
- The parent sets a 4–6 digit PIN. Obvious sequences and any PIN derived from
  the child's date of birth are rejected.
- Only an Argon2id hash is stored in `child_credentials`. Raw PINs never enter
  the database and `pinHash` is never selected by a portal query or returned by
  an API.
- PIN resets are parent-only. Changing a child's date of birth requires a new
  PIN that is not derived from the new birth date.
- AI Tutor access defaults to `false`; lessons, quizzes and games default to
  `true`. A paused child account cannot use any learning area.
- Creating a child records a granted `v1` guardian consent. That consent, the
  child's status, the parent's status and the child's permissions are all
  re-checked on every student-portal request (see `docs/STUDENT_PORTAL.md`).
- The child signs in at `/student/login` with the username and PIN. Parent and
  student sessions are separate cookies; changing the PIN or pausing the child
  revokes all of that child's student sessions.

## Ownership and security

- `requirePortalUser()` checks the database-backed session on every page.
- `requireParentProfileId()` resolves the authenticated user to their parent
  profile. Every child read or write is filtered by that profile ID.
- A missing child and a child owned by another parent both return `not_found`
  (404), so child existence is never disclosed.
- All mutations require the Phase 4 double-submit CSRF token and are
  rate-limited per user.
- Zod validates every input before database access.
- PIN hashes, password hashes and token hashes are excluded from all DTOs.

## API routes

| Method | Route | Action |
| --- | --- | --- |
| `GET` | `/api/parent/children` | List owned children |
| `POST` | `/api/parent/children` | Create a child |
| `GET` `PATCH` | `/api/parent/children/[id]` | Read or update a child |
| `POST` | `/api/parent/children/[id]/status` | Pause/resume access |
| `PATCH` | `/api/parent/children/[id]/permissions` | Update learning permissions |
| `POST` | `/api/parent/children/[id]/pin` | Reset the child PIN |
| `POST` | `/api/parent/children/[id]/deletion-request` | Queue a deletion request |
| `POST` | `/api/parent/notifications/[id]/read` | Mark a notification read |
| `POST` | `/api/parent/notifications/read-all` | Mark every notification read |
| `GET` | `/api/parent/notifications` | List the signed-in parent's notifications (optional `?limit=`) |

## Tests

```bash
npm run test:parent
npm run test:auth:http   # with the dev server running
npm run test:parent:http # with the dev server running
```

`test:parent` covers multiple profiles, age calculation, duplicate usernames,
cross-parent access prevention, profile updates, pause/resume, PIN resets,
birth-date PIN rejection, permissions, eligibility policy, scoped dashboards
and queued deletion requests. `test:parent:http` repeats the critical flows
over HTTP and asserts that no credential hashes are returned or rendered.

## Family notifications

Every learner-facing event that deserves a family glance lands in the parent's
in-app inbox and fires a best-effort push:

- Published content (`lesson`, `quiz`, `material`) — class-targeted publishes
  notify the class families automatically; the developer opt-in defaults to off for
  catalogue-wide publishes.
- Milestones — quiz passes, first lesson completions, badge unlocks and claimed
  daily challenges push a parent-facing alert naming the child and the reward.

The parent inbox lives at `/parent/notifications`; the developer broadcast and
publish pushes deep-link there (never to the developer portal). Parents enable
phone alerts with the shared push toggle and can send themselves a test push from
the inbox page.

## Migration note

`drizzle/0001_handy_jetstream.sql` adds the child credential table and profile
columns. It was applied successfully to the empty development database with
`npm run db:migrate` (never `drizzle-kit migrate`). On a database containing
existing child rows, the `NOT NULL` columns require a backfill before applying
this migration.
