# Supabase (student self-signup database)

MAKENNA LAB uses two databases:

| Database | Owner | Contents |
| --- | --- | --- |
| TiDB / MySQL (`DATABASE_URL`) | existing app | lessons, curriculum, XP, games, teacher/class data, parent accounts |
| Supabase Postgres | student self-signup | student-created accounts, verification tokens, login sessions |

Self-signup data is written **only** to Supabase. It is not mirrored into MySQL,
so a self-signup learner can register and sign in but does not yet unlock the
lesson/game/teacher features that live in the MySQL schema.

## One-time setup

1. Create a Supabase project.
2. Open the SQL editor and run `migrations/20261209000000_student_self_signup.sql`.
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

## Flow

1. `/student/signup` collects the profile, consent, generated PIN and a
   confirmed email.
2. The server generates a unique username, hashes the PIN with Argon2id and
   stores the account as `pending_verification`.
3. A single-use, hashed verification token is stored and emailed.
4. Opening the link activates the account and shows the generated username.
5. `/student/login` accepts the username + PIN. Accounts whose data lives in
   Supabase are signed in with a separate self-signup session cookie and land
   on `/student/welcome`.
