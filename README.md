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
- OpenAI / Gemini API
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
| `GEMINI_API_KEY` | AI (Gemini) API key |
| `GMAIL_APP_PASSWORD_API_KEY` | Gmail SMTP app password |
| `EMAIL_FROM` | From address for transactional email |
| `APP_URL` | Public deployment URL used in emailed setup/reset links |
| `ADMIN_BOOTSTRAP_TOKEN` | Secret required only by the administrator bootstrap CLI |
| `BLOB_READ_WRITE_TOKEN` | Vercel Blob read/write token for uploaded lesson resources |

## Commands

- `npm run dev` — start the development server
- `npm run build` — production build
- `npm run start` — start the production server
- `npm run lint` — run ESLint
- `npm run db:migrate` — apply custom TiDB-safe Drizzle migrations
- `npm run db:seed` — seed roles, baseline reference data and the student learning catalog
- `npm run admin:bootstrap` — provision an administrator with the bootstrap secret
- `npm run admin:set-child-policy` — administrator-only eligibility override
- `npm run test:auth` / `npm run test:auth:http` — Phase 4 authentication checks
- `npm run test:parent` / `npm run test:parent:http` — Phase 5 parent-portal checks
- `npm run test:student` / `npm run test:student:http` — Phase 6 student-portal checks (see `docs/STUDENT_PORTAL.md`)
- `npm run test:pwa` / `npm run test:pwa:http` — Phase 12 manifest, service-worker, offline and cache-policy checks (see `docs/PWA.md`)
- `npm run test:pwa:lighthouse` — optional Lighthouse audit against the local production server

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
