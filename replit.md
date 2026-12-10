# Mihrab — rules for coding agents

Read these files before changing anything. They are the source of truth, and this file only summarizes them:

- `docs/ARCHITECTURE.md`: stack, folder layout and ownership, data model, permissions
- `docs/TASKS.md`: task IDs and their acceptance criteria
- `docs/INTEGRATION.md`: branches, migrations, contracts
- `supabase/migrations/*.sql`: the real database schema

## Overview

Mihrab is a Muslim community platform. It connects:

- mosques with their followers: lesson schedules, announcements, a library of recordings, notifications
- teachers with students and parents: Quran progress, attendance, notes

There is a map and search to discover lessons nearby. The app ships in **English and Arabic** (full RTL) from day one.

## Stack

These choices are fixed:

- **Next.js** (App Router) + TypeScript (strict)
- **Tailwind + shadcn/ui** + lucide-react
- **Supabase**:
  - Postgres + PostGIS
  - Auth (email/password)
  - Storage (bucket `lesson-files`)
  - Realtime
- **@supabase/ssr** in the app; **@supabase/supabase-js** with the secret key in `scripts/` only
- zod + react-hook-form
- next-intl (en + ar, locale cookie, RTL)
- MapLibre (react-map-gl/maplibre) with OpenFreeMap tiles
- @date-fns/tz
- Vitest
- PGlite for DB tests (`npm run test:db`)

## Never do these

- Do not use Replit Database, Replit Auth, Express, Drizzle, Prisma, Firebase or any other ORM or backend.
- Do not create database tables from app code. Do not edit an existing file in `supabase/migrations/`. Schema changes go in a **new** migration file (see `docs/INTEGRATION.md` §3).
- Do not disable Row Level Security. Do not bypass it with the secret key in `src/`.
  - `SUPABASE_SECRET_KEY` may only appear in `scripts/`.
- Do not insert into `notifications` from app code. Database triggers create notifications.
- Do not hand-edit `src/core/database.types.ts`. Regenerate it with `npm run db:types`.
- Do not hard-code user-facing strings. Put them in **both** `src/i18n/messages/en/<feature>.json` and `ar/<feature>.json`.
- Do not use physical direction classes (`ml-`, `mr-`, `pl-`, `pr-`, `left-`, `right-`, `text-left`). Use logical ones (`ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`, `text-start`).
- Do not touch files outside the folders your task owns (`docs/ARCHITECTURE.md` §3). If you need a change elsewhere, stop and say so.

## Conventions

- **Reads:**
  - Server components call functions in `src/core/<domain>.ts`.
  - Those functions take `db: DB` (a typed Supabase client) as their first argument.
  - They have **no Next.js imports**, because they will be reused by a mobile app.
- **Writes:**
  - Use Server Actions in `src/features/<domain>/actions.ts`.
  - Validate with the zod schema from `src/core/schemas/<domain>.ts`.
  - Then call `src/core`.
  - Return `{ ok: true, data } | { ok: false, error }`.
- **RPCs:** for create/claim/join, call the SQL RPCs: `create_mosque`, `claim_mosque`, `add_mosque_admin`, `create_circle`, `accept_invite`, `search_lessons` and `nearby_mosques`. Do not re-implement them.
- **My circles:** query through `circle_members` where `user_id` = me. A plain `select * from circles` also returns public listed circles.
- **Recordings:** save recording links with `resources.kind = 'recording'`. That is what notifies followers.
- **Scripts with the secret key:** they have no `auth.uid()`, so RPCs like `create_mosque` fail there. Insert rows directly, including `mosque_members`, `circle_members`, `student_guardians` and `author_id`.
- **Notifications:** render their text from i18n using `type` + `data` (e.g. `data.mosque_name`, `data.title`, `data.student_name`). `title`/`body` are only the English fallback.
- **Join page:** `/join/[code]` shows what you're joining via `rpc('invite_preview')` before calling `accept_invite`.
- **Lesson times:** they are local to `mosques.timezone`. Use `src/core/schedule.ts` to compute and format them.
- **UI states:** every page needs a loading state, an empty state and an error toast. Pages must work at 375px width.
- **Commits:** keep them small, with conventional messages, e.g. `feat(map): …`.

## Commands

- `npm run dev`: dev server (binds 0.0.0.0)
- `npm run check`: typecheck + lint + unit tests + DB tests. **It must pass before every merge.**
- `npm run test:db`: applies all migrations to an in-memory Postgres and runs `supabase/tests/rls.test.mjs`
- `npm run db:push`: apply new migrations to Supabase
- `npm run db:types`: regenerate `src/core/database.types.ts`
- `npm run seed`: `tsx scripts/seed-demo.ts`
