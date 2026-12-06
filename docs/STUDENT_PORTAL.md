# Phase 6 — Student portal

The student portal is a separate, database-backed learning space for parent-created child profiles. It never reuses parent credentials or the parent session.

## Routes

| Route | Purpose |
| --- | --- |
| `/student/login` | Public username + PIN sign-in; children do not need a parent session to sign in |
| `/student/dashboard` | Welcome, avatar, level/XP/stars, progress, subjects, continue learning, daily challenges, recommendations, badges, AI Tutor shortcut |
| `/student/subjects` | DB-published subjects for the student's age |
| `/student/subjects/[id]` | Lessons and quizzes for one subject |
| `/student/lessons/[id]` | Lesson sections and progress/completion |
| `/student/quizzes/[id]` | Graded quiz with DB-stored correct options |
| `/student/games` | Age-appropriate learning games and a real memory challenge |
| `/student/ai-tutor` | Gemini-backed tutor when enabled and configured |
| `/student/achievements` | Badges unlocked from real activity |
| `/student/certificates` | Certificates issued at 90%+ quiz scores |
| `/student/profile` | Profile, parent permissions, consent and eligibility |

Every route has server-side loading and error UI. Navigation is a desktop sidebar, a tablet collapsible menu and a mobile bottom tab bar.

## Security model

- Child credentials live in `child_credentials` with globally unique usernames. PINs are hashed with Argon2id and never returned to a client.
- The public sign-in endpoint verifies the child credentials, rate-limits attempts and issues only a child session; the parent account must still be active and verified, and consent and eligibility checks run before access is granted.
- Student sessions live in `child_sessions` and use the `makenna_child_session` HttpOnly cookie. Only the SHA-256 token hash is stored. Parent sessions use a separate cookie and table.
- `loadStudent()` re-checks the following on **every** page and API request:
  1. child status is `active`;
  2. parent account is `active` and email-verified;
  3. a granted `v1` row exists in `parent_consents` and has not been revoked;
  4. the current admin eligibility policy includes the child's age;
  5. the requested learning area is enabled in `child_credentials`.
- Pausing a child, resetting/changing a PIN or losing consent revokes child sessions immediately.
- Mutations require double-submit CSRF tokens and are rate limited in-process.
- DTOs never contain `pinHash`, `passwordHash`, `tokenHash`, Argon2 strings or raw session tokens.

## Database-driven learning content

`npm run db:seed` now calls `src/lib/db/student-catalog.ts`, which idempotently seeds:

- three age groups (5–7, 8–11, 12–15);
- subjects, lessons with sections, quizzes with questions/options;
- broad, explicitly non-official MAKENNA LAB strands for the six core subjects;
- games, achievements and daily challenges;
- the student tutor prompt and Gemini model configuration.

Nothing in the UI substitutes sample lessons, fabricated XP, fake quiz scores or sample student records. XP, stars, badges, certificates and daily-challenge progress are all derived from `lesson_progress`, `quiz_attempts`, `student_answers`, `game_scores`, `xp_transactions`, `student_levels` and `student_achievements`.

## Verification

```bash
npm run test:student        # service-level Phase 6 checks against TiDB
npm run test:student:http   # HTTP checks against a running server on :3100
```

The HTTP suite expects a dev server:

```bash
npm run dev -- -p 3100
TEST_BASE_URL=http://localhost:3100 npm run test:student:http
```

Tests use `EMAIL_PREVIEW_LINKS=1` and capture preview links from logs; they never send real email. In-memory rate limits are single-process only; multi-instance deployments need a shared store.
