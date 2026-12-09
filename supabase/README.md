# Supabase (student self-signup database)

MAKENNA LAB uses two databases:

| Database | Owner | Contents |
| --- | --- | --- |
| TiDB / MySQL (`DATABASE_URL`) | existing app | lessons, curriculum, XP, games, teacher/class data, parent accounts |
| Supabase Postgres | student self-signup | student-created accounts, verification tokens, login sessions |

Supabase is the source of truth for **who signed up**: the profile, consent,
generated username and hashed PIN. Once the learner verifies their email, the
account is linked to a matching child profile in the MySQL learning schema, so
the same username and PIN unlock lessons, games, XP and teacher class reports.

## One-time setup

1. Create a Supabase project.
2. Open the SQL editor and run, in order:
   - `migrations/20261209000000_student_self_signup.sql`
   - `migrations/20261209010000_link_student_accounts_to_mysql.sql`
3. Copy the project URL and the **service-role** key from
   *Project Settings -> API*.
4. Add them to `.env` (and to your deployment environment):

   ```dotenv
   SUPABASE_URL=https://your-project-ref.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
   ```

   Never expose the service-role key in a `NEXT_PUBLIC_*` variable or client
   component. RLS is enabled with no public policies, so only this server key
   can read the signup tables.

## Email verification

Verification emails are sent by the existing MAKENNA LAB mailer (Gmail SMTP or
Resend), not by Supabase Auth. The link points at
`/student/signup/verify?token=...`.

## Linking to MySQL

On verification, `linkSelfSignupStudentToMysql` creates:

- an isolated synthetic guardian `users` row plus `parent_profiles`, because
  the MySQL schema models every learner as a child of a parent. The guardian
  uses a non-deliverable address (`self-signup+<account-id>@...`) and a random
  password nobody knows, so it cannot sign in;
- the `children` row with the learner's name, date of birth, age group, avatar
  and interests;
- `child_credentials` reusing the exact Argon2id PIN hash from Supabase, so the
  learner keeps the PIN they chose;
- a granted `parent_consents` row for the current policy version, matching the
  consent accepted during signup;
- the learning-language preference and `child_settings` markers recording the
  source account.

Only the **teacher-portal class** chosen at signup becomes `children.class_id`.
The general school class is stored as a display label, so a teacher never sees
a learner unless they explicitly matched that teacher's class.

Linking is idempotent. If MySQL succeeds but the Supabase write-back fails, the
next verification or sign-in adopts the existing `child_credentials.username`
row instead of creating a duplicate. `student_accounts.mysql_child_id` records
the link.

## Flow

1. `/student/signup` collects the profile, consent, chosen PIN and an email.
2. The server generates a unique username, hashes the PIN with Argon2id and
   stores the account as `pending_verification` in Supabase.
3. A single-use, hashed verification token is stored and emailed.
4. Opening the link activates the account, links it to MySQL and shows the
   generated username.
5. `/student/login` accepts the username + PIN. Linked accounts sign in through
   the normal MySQL child session and land on `/student/dashboard`. If the link
   could not be created at verification time, the sign-in path retries it
   before issuing the session.
