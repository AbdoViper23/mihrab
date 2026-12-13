<p align="center">
  <img src="public/brand/mihrab-horizontal.svg" alt="Mihrab · مِحراب" width="420">
</p>

<p align="center"><strong>Mosques, lessons, and Quran circles near you.</strong><br>
Built for the <strong>Ramadan Global Buildathon 2026</strong> (Moonshot track).</p>

---

## What it is

Mosques run their community on WhatsApp groups and paper schedules. Lesson times get lost in chat, recordings are buried in old messages, parents can't see how their child is doing in a Quran circle, and newcomers can't tell which lessons are near them.

**Mihrab** puts this in one place, in the shape people already know from social apps: a home feed from the mosques you follow, mosque profiles, an activity tab, and circles.

| For… | Mihrab gives you |
|---|---|
| **Anyone (no account needed)** | A home feed of recordings, new lessons, events and announcements. Explore lessons by topic, day, audience and distance, with "Near me". A full-screen map of mosques (OpenStreetMap data for Cairo, London, Toronto) with "Locate me" and directions. A video library of recorded lessons. |
| **Followers** | Follow a mosque and get **real-time notifications** when it posts a new lesson, a recording, an announcement, or an event. Save posts, share them, and add a lesson to your calendar (a weekly event in the mosque's time zone). |
| **Mosque admins** | Claim or create a mosque page, publish weekly lesson series, add sessions with recording links and PDFs, and post announcements and events. |
| **Teachers & friends** | Create a circle: a **learning circle** (teacher ↔ students and parents, with attendance, Quran progress, optional grades and teacher ↔ parent chat) or a **friends circle**. Invite by link or WhatsApp. |
| **Parents** | See each child's progress timeline and attendance, and message the teacher. |

Times are always right: a lesson is stored in the **mosque's time zone** and shown in the **viewer's** ("Thu 19:30 Cairo time · in 2 days"). The app is fully bilingual, **English and Arabic with full RTL**, and works on a 375 px phone. It also installs as a PWA.

## Try it (judges)

Open the deployed app, go to **Sign in**, and use the **"Try a demo account"** buttons. You don't need to type a password. Each button signs you in as one of these accounts:

| Account | Role | What to look at |
|---|---|---|
| `admin@mihrab.demo` | Admin of *Masjid Al-Noor* (Cairo) | **Manage** (sidebar on desktop, **Me → Mosques you manage** on a phone) → *Masjid Al-Noor*: add a lesson series (Lessons tab) or an event (Posts tab). Followers are notified instantly. |
| `teacher@mihrab.demo` | Teacher of *Kids Hifz — Saturdays* | **Circles** (sidebar, or **Me → My circles**) → the circle: record today's session (attendance + progress) and invite a parent. **Start a new circle** to see the friends / learning choice with its settings. |
| `parent@mihrab.demo` | Parent of *Yusuf* | **Circles** → Yusuf: progress timeline, attendance, and the chat with the teacher. |
| `user@mihrab.demo` | Member who follows 2 mosques | **Home** (Following feed), then **Activity** (the tab with the badge): unread notifications. Open a lesson and play its recording. |

Use the demo buttons. The accounts' password is kept in the deployment's secrets (`DEMO_PASSWORD`), never in this repository.

**Navigation:** on a phone, the bottom bar has **Home · Explore · Activity · Me**; Map is one tap away from Home's top bar and Explore. On desktop, a sidebar lists Home, Explore, Map, Library, Circles, Activity, Me and Manage.

**A two-minute demo path:** sign in as `user@` in one browser and `admin@` in another. As admin, open *Manage → Masjid Al-Noor → Lessons* and add a series. The member's **Activity** badge updates without a refresh, and the new lesson appears in their Home feed.

## Tech stack

| Layer | Tools |
|---|---|
| App | **Next.js 15** (App Router, Server Components, Server Actions), **TypeScript** (strict), React 19 |
| UI | **Tailwind CSS 4**, **shadcn/ui** (Radix), **Phosphor** icons, sonner toasts, **Readex Pro** (Latin + Arabic) |
| i18n | **next-intl**, with English + Arabic (RTL) message files per feature |
| Backend | **Supabase**: Postgres + **PostGIS**, Auth, Storage (`lesson-files`), **Realtime**. All access goes through **Row Level Security**. Notifications are created by database triggers. |
| Maps | **MapLibre GL** (react-map-gl) with **OpenFreeMap** tiles and **OpenStreetMap** mosque data (Overpass API import) |
| Forms and validation | zod + react-hook-form |
| Time zones | @date-fns/tz, tz-lookup |
| Tests | **Vitest** (unit), **PGlite + PostGIS** (in-memory Postgres: applies every migration and tests RLS policies) |
| Hosting | Replit Autoscale deployment |

More detail: [`docs/PRODUCT.md`](docs/PRODUCT.md) · [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) · [`docs/TASKS.md`](docs/TASKS.md) · [`docs/INTEGRATION.md`](docs/INTEGRATION.md) · brand kit in [`design/logo/kit`](design/logo/kit/GUIDELINES.md).

## Run it locally

Requirements: **Node 20+** and a Supabase project (the free tier is fine).

```bash
npm ci
cp .env.example .env.local      # then fill in the values (see below)
set -a; . ./.env.local; set +a  # scripts read env from the shell (on Replit, Secrets already do this)
npm run db:push                 # apply supabase/migrations to your project
npm run import:osm              # optional: import real mosques from OpenStreetMap
npm run seed                    # demo accounts + mosques, lessons, circle, notifications
npm run dev                     # http://localhost:3000
```

### Environment variables

| Name | Where | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | app | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | app | Supabase publishable (anon) key |
| `NEXT_PUBLIC_SITE_URL` | app | Public URL of the deployment, used for share links and link-preview images |
| `NEXT_PUBLIC_DEMO_MODE` | app | `true` shows the one-click demo sign-in buttons |
| `DEMO_PASSWORD` | server + seed | Password of the four demo accounts |
| `SUPABASE_SECRET_KEY` | **scripts only** | Used by `seed` and `import:osm`. It is never imported in `src/`. |
| `SUPABASE_PROJECT_REF`, `SUPABASE_DB_URL` | CLI | `db:types` and `db:push` |

In Supabase Auth, turn **off** "Confirm email". Then add your local and deployed URLs to the redirect URLs.

### Scripts

| Command | What it does |
|---|---|
| `npm run dev` / `build` / `start` | Next.js dev server, production build, production server |
| `npm run check` | Typecheck + lint + unit tests + database/RLS tests. It must pass before merging. |
| `npm run test` | Vitest unit tests (schedule/time-zone logic, schemas, notification text, …) |
| `npm run test:db` | Applies every migration to in-memory Postgres (PGlite + PostGIS) and runs the RLS tests |
| `npm run seed` | Idempotent demo data. It is safe to re-run. |
| `npm run import:osm` | Imports mosques for the demo cities from OpenStreetMap |
| `npm run db:types` | Regenerates `src/core/database.types.ts` |

## Project layout

```
src/app/            routes (Server Components) — /, /map, /library, /mosques/[slug], /lessons/[id], /circles, /me, /manage …
src/core/           framework-free domain logic + zod schemas (reusable by a future mobile app)
src/features/       feature UI + Server Actions (auth, mosques, lessons, circles, notifications, map …)
src/i18n/messages/  en/ and ar/ JSON per feature
supabase/           SQL migrations (schema, RLS, triggers, RPCs) + RLS tests
scripts/            seed + OpenStreetMap import (the only place the secret key is used)
design/logo/kit/    logo, icons and brand guidelines
```

## Attribution

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) (ODbL). Map tiles by [OpenFreeMap](https://openfreemap.org). Font: Readex Pro (SIL OFL). Icons: Phosphor (MIT).
