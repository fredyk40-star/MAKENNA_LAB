# MAKENNA LAB

**Discover. Learn. Experiment. Create.**

MAKENNA LAB is a premium, AI-powered educational Progressive Web App for children
aged 5–15, primarily following the Ghanaian education curriculum.

## Current phase

Phase 12 — Production-ready PWA with offline learning, secure sync and background updates (complete).

## Stack

- Next.js (App Router) + React + TypeScript (strict)
- Tailwind CSS
- shadcn/ui
- Motion
- Lucide React
- Zod
- Drizzle ORM + TiDB Cloud (MySQL compatible)
- OpenAI / Gemini / Groq / Makenna AI APIs
- Recharts
- PWA (manifest + service worker)
- Vercel

## Getting started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Environment variables

Copy `.env.example` to `.env` and fill in the values.

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | TiDB Cloud / MySQL connection string |
| `AUTH_SECRET` | Session signing secret |
| `MAKENNA_AI_API_KEY` | AI (Makenna AI) API key — the in-house tutor backend; auto-selected when set |
| `MAKENNA_AI_API_BASE_URL` | Optional Makenna AI endpoint override; defaults to the in-project backend |
| `MAKENNA_AI_MODEL` | Optional Makenna AI model override; defaults to `makenna-tutor-1b` |
| `MAKENNA_AI_BACKEND_PROVIDER` | Underlying provider for the in-house backend: `groq` or `gemini` |
| `GEMINI_API_KEY` | AI (Gemini) API key |
| `GEMINI_MODEL` | Optional Gemini model override; defaults to `gemini-3.5-flash-lite` |
| `GROQ_API_KEY` | AI (Groq) API key — free tier, OpenAI-compatible |
| `GROQ_MODEL` | Optional Groq model override; defaults to `openai/gpt-oss-120b` |
| `AI_PROVIDER` | `gemini`, `groq` or `makenna`; unset auto-selects Makenna AI when `MAKENNA_AI_API_KEY` is present, else Groq when `GROQ_API_KEY` exists, else Gemini |
| `GMAIL_APP_PASSWORD_API_KEY` | Gmail SMTP app password |
| `EMAIL_FROM` | From address for transactional email |
| `APP_URL` | Public deployment URL used in emailed setup/reset links |
| `ADMIN_BOOTSTRAP_TOKEN` | Secret required only by the administrator bootstrap CLI |
| `BLOB_READ_WRITE_TOKEN` | Vercel Blob read/write token for uploaded lesson resources |

Saved `gemini-2.5-flash` settings are automatically redirected to
`gemini-3.5-flash-lite`.

### Makenna AI tutor (in-house AI backend)

The Makenna Tutor assistant runs on the in-house **Makenna AI** backend instead of
third-party providers. The backend now lives in this project at
`src/app/api/makenna/chat/completions/route.ts` (OpenAI-compatible chat
completions) and delegates the actual generation to an underlying provider
(`MAKENNA_AI_BACKEND_PROVIDER`, Groq or Gemini).

To switch the tutor away from Gemini/Groq:

1. Set `MAKENNA_AI_API_KEY` to your MAKENNA AI backend key.
2. Optionally set `MAKENNA_AI_API_BASE_URL` (defaults to the in-project backend at
   `http://127.0.0.1:3000/api/makenna/chat/completions`) and `MAKENNA_AI_MODEL`
   (defaults to `makenna-tutor-1b`).
3. Optionally set `MAKENNA_AI_BACKEND_PROVIDER` (`groq` or `gemini`) to choose the
   underlying provider the in-house backend delegates to; when unset it follows the
   active AI provider.
4. Leave `AI_PROVIDER` unset (or set `AI_PROVIDER=makenna`) so the tutor
   auto-selects / explicitly selects the Makenna AI backend.
5. Restart the dev server and redeploy. The student tutor then serves through
   `generateMakennaAiJson` → `/api/makenna/chat/completions` → underlying provider.

The same backend powers AI Studio content generation via the `makenna` provider.
Run the live tutor check with `npm run test:ai-tutor:live` after configuring the key.

### Makenna AI evaluation & visibility

The developer **AI Evaluation** page (`/developer/ai-evaluation`) scores the last
14 days of stored tutor replies without a second model call. Each reply is checked
for safe output, grounding in approved lessons, age-appropriate length, hint-first
behaviour, usefulness and follow-up suggestions, then grouped by intent, age band
and day. The same page shows the active provider, the in-house backend's delegated
provider, model configuration status, call success rates and token usage.

The scoring rules are pure and unit-tested in `src/lib/ai/tutor-evaluation.ts`; the
report is assembled by `src/services/tutor-evaluation.ts`. No migration is required.

### Makenna AI offline deterministic tutor

When the device is offline, or the connection drops mid-request, the student tutor
answers from the lessons the child already saved on the device. The standalone
page is `/offline/tutor`; `/student/ai-tutor` falls back automatically.

The offline path uses no model, no provider key, no token budget and no server
request. It classifies the question with the same intent rules, retrieves matched
saved lesson sections, composes an age-banded hint/example/practice/summary/feedback
reply, applies the shared immutable safety screen and scores the result with the
Phase 6 evaluator before showing it. Offline chats stay on the device and are
never queued or replayed.

The engine is `src/lib/ai/offline-tutor.ts`, the local pack reader is
`src/lib/pwa/offline-tutor-pack.ts`, and the full behaviour is documented in
`docs/AI_OFFLINE.md`. No migration is required. Save a lesson for offline, open
Makenna AI once while connected, then visit `/offline/tutor` once to cache its
assets.


## Commands

- `npm run dev` — start the development server
- `npm run build` — production build
- `npm run start` — start the production server
- `npm run lint` — run ESLint
- `npm run db:migrate` — apply custom TiDB-safe Drizzle migrations
- `npm run db:seed` — seed roles, baseline reference data and the student learning catalog
- `npm run admin:bootstrap` — provision an administrator with the bootstrap secret
- `npm run admin:set-child-policy` — administrator-only eligibility override
- `npm run teacher:create -- --email= --name= --password= [--classes=basic4,basic5]` — provision a teacher and link school classes
- `npm run test:unit` — run the Vitest unit suite
- `npm run test:auth` / `npm run test:auth:http` — Phase 4 authentication checks
- `npm run test:parent` / `npm run test:parent:http` — Phase 5 parent-portal checks
- `npm run test:student` / `npm run test:student:http` — Phase 6 student-portal checks (see `docs/STUDENT_PORTAL.md`)
- `npm run test:pwa` / `npm run test:pwa:http` — Phase 12 manifest, service-worker, offline and cache-policy checks (see `docs/PWA.md`)
- `npm run test:pwa:lighthouse` — optional Lighthouse audit against the local production server

### Applying database migrations

After deploying a schema change, run `npm run db:migrate` with `DATABASE_URL` set
to the target database before using features that depend on it. For example,
the Game questions page requires migration `0023_game_questions`; deploying
application code alone does not apply that migration.

## Story Library

The child Story Library reads JSON, illustration images, and optional MP3 files
from `public/stories/`. Generate its 25 original stories and page narrations with
Python and an internet connection:

```powershell
python -m venv .venv
.\.venv\Scripts\pip.exe install -r requirements.txt
.\.venv\Scripts\python.exe scripts\generate_stories.py
```

The generator uses gTTS for British-English narration. The Story Reader falls back to
the browser's speech synthesis with a locally installed device voice if an MP3
cannot be played. Narration text is not sent to a hosted text-to-speech service;
when no local voice is installed, the reader uses timed progression instead.

Story Time adds a hands-free narrated carousel: **Play Story** slides each page in,
narrates it (MP3, then speech synthesis, then a timed fallback), highlights words as
they are spoken, and turns the page after a short quiet beat. A generated page-turn
chime follows the mute toggle, the illustration drifts slowly while narration plays,
and an end card offers the quiz or a replay. Word taps read a single word aloud.
Reduced-motion preferences disable the slide, zoom, and chime animations.

To extract Global Digital Library EPUB/ZIP books and import reader-ready stories
from EPUB, ZIP, or PDF files:

```powershell
.\.venv\Scripts\pip.exe install -r requirements.txt
.\.venv\Scripts\python.exe scripts\import_gdl_stories.py
```

The importer preserves the original EPUB and its attribution pages under
`public/stories/<story-id>/source/`, renders PDF pages to local images, and uses
RapidOCR to read image-only pages and license notices. On first use, RapidOCR
downloads its recognition models; story images are processed on this machine.
A book is added to the reader only when it has at least three readable pages,
a recognized CC BY 4.0 license, and verified quiz questions. Wordless
illustrations are not passed off as original text. The three supplied PDFs use
clearly labeled, reviewed picture-story adaptations; their attribution notes
identify the added narration and quiz. Other image-only books remain out of the
reader until readable text or a reviewed adaptation is available.

## Child activity continuity

Unfinished Learn Numbers, Count Objects, Practice, daily-mission, Story Reader,
and Discovery World sessions are saved to the signed-in child's preferences
and can be resumed from the child portal on another device. Story progress
includes the current page and quiz answers; Discovery World restores the active
topic, expedition, filters, and answers. Gesture-enabled activities display
touch tips beside the portal's page-help control, and saved session state is
validated before it is restored.

## Project structure

```
src/
  app/          # App Router pages, layouts, globals
  components/
    ui/         # shadcn/ui primitives
    shared/     # shared feature components
    layout/     # app layout components
    pwa/        # install prompt, splash, offline status and saved-lesson reader
  lib/
    db/         # database client
    auth/       # authentication layer
    security/   # security helpers
    validation/ # Zod schemas
    utils/      # utilities (cn)
  services/
  hooks/
  types/
database/
  migrations/
  seed/
public/
  icons/
  images/
  logo/
```

## Phase roadmap

1. Project Foundation (complete)
2. Database & design system (complete)
3. Landing & marketing pages (complete)
4. Authentication & roles (complete)
5. Parent portal & child profiles (complete)
6. Student portal, curriculum, lessons, quizzes, games, XP/badges & certificates (complete)
7. Super Administration portal, AI studio/review, analytics & hardening (complete)
8. Deployment (Vercel) (complete)
9. Assessment engine, server-authoritative grading and gamification (complete)
10. Parent and developer operations hardening (complete)
11. Production verification and release (complete)
12. PWA, offline learning, secure sync, responsive/accessibility polish (complete)
13. Classroom, local languages, offline packs and observability (complete)

## Phase 13 additions

Apply migration `0014` (`npm run db:migrate`) and re-run `npm run db:seed` for the new
`teacher` role before using the teacher portal.

- **Teacher classroom** (`/teacher/login`): teacher-role accounts, linked classes, class
  rosters with progress, and per-class lesson assignments shown on the student dashboard.
  Teacher accounts are provisioned out-of-band with `npm run teacher:create`.
- **Local languages**: each child has a language preference (English, Twi, Ga, Ewe, Hausa).
  Lesson title/description/section copy can be translated from the developer Lessons form;
  missing translations fall back to English field by field.
- **Read-aloud**: lessons and quiz questions can be read with the on-device Web Speech API,
  including offline. No audio is hosted or downloaded.
- **Offline subject packs**: download every published lesson in a subject from the subject page.
- **Parent data export**: download a JSON copy of one child's learning data from the child profile.
- **Weekly challenge**: an opt-in, age-group XP challenge controlled by the parent. Only first
  name, avatar and weekly XP are shared.
- **Observability**: sanitized browser errors, CSP violation reports and offline sync failures are
  collected at `/api/telemetry` and `/api/csp-report`, and reviewed under
  Developer → Client errors. Reports are pruned after 30 days by the retention cron.
