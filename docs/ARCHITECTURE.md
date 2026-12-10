# Mihrab — System Architecture

> **Status:** decided for the hackathon (Dec 10–13, 2026) and designed to carry into production.
> **Read with:** [PRODUCT.md](PRODUCT.md) (what & why) · [TASKS.md](TASKS.md) (who does what) · [INTEGRATION.md](INTEGRATION.md) (how we merge) · [REPLIT_PROMPTS.md](REPLIT_PROMPTS.md) (agent prompts)

---

## 1. The shape of the system

```
            ┌───────────────────────────── Clients ─────────────────────────────┐
            │  Web + PWA (Next.js, now)                 Mobile app (Expo, ~Feb)   │
            │   ├─ Server Components  ── read ─┐        └─ supabase-js ──┐       │
            │   ├─ Server Actions     ── write ┤                         │       │
            │   └─ Client components (map, realtime badge) ──────────────┤       │
            └──────────────────────────────────┬─────────────────────────┴───────┘
                                               │  same keys, same RLS rules
                          ┌────────────────────▼────────────────────┐
                          │                Supabase                  │
                          │  Postgres 17 + PostGIS                   │
                          │   ├─ tables + Row Level Security  ◄── all permissions live here
                          │   ├─ triggers (notification fan-out, counters)
                          │   └─ RPCs (create_mosque, claim_mosque, accept_invite,
                          │            search_lessons, nearby_mosques, …)
                          │  Auth (email/password; Google later)     │
                          │  Storage (bucket: lesson-files)          │
                          │  Realtime (notifications → live badge)   │
                          └──────────────────────────────────────────┘
   External: OpenStreetMap (mosque import, one-off script) · OpenFreeMap tiles (map)
             · YouTube/SoundCloud/Drive (recordings are links, never hosted by us)
```

**Two ideas carry the whole design:**

1. **Permissions live in the database, not the app.**
   - Every table has Row Level Security.
   - The web app and the future mobile app call the same Supabase with the same rules, so we never write "can this parent see this child?" twice.
2. **Framework-free core.** All data access lives in `src/core/*` as plain functions that take a Supabase client, with no Next.js imports.
   - When the Expo app starts, `src/core` moves to `packages/core` and both apps import it.
   - Until then we keep **one Next.js app** (not a monorepo), because monorepo tooling and Replit Agent don't mix well under hackathon time pressure. The folder layout is already shaped like the future monorepo.

## 2. Stack

| Layer | Choice | Why |
|---|---|---|
| Web framework | **Next.js (latest stable, App Router) + TypeScript** | SSR for public mosque/lesson pages, so WhatsApp link previews and SEO work. Server Actions for writes. |
| UI | **Tailwind CSS + shadcn/ui + lucide-react** | Fast, consistent, easy for AI agents. Use **logical** Tailwind classes (`ms-*`, `me-*`, `ps-*`, `text-start`) so RTL works automatically. |
| Forms/validation | **zod + react-hook-form** | One zod schema per form in `src/core/schemas`, reused by mobile later. |
| Backend | **Supabase**: Postgres + PostGIS, Auth, Storage, Realtime | Auth, storage and realtime are ready-made, and RLS gives one permission layer for web and mobile. It's standard Postgres, so we can leave if we need to. |
| Supabase client | **@supabase/ssr** (web) · **@supabase/supabase-js** (scripts, mobile later) | Cookie-based sessions in Next.js. |
| Map | **MapLibre GL** via `react-map-gl/maplibre`, tiles from **OpenFreeMap** (`https://tiles.openfreemap.org/styles/liberty`) | Free, no API key. Production can switch to self-hosted Protomaps on R2. |
| Dates/times | **@date-fns/tz** (or `Intl`) | Lesson times are stored as *local time + mosque timezone* (see §6). |
| i18n | **next-intl**, **English + Arabic from day one**, locale in a cookie (no `/ar` URL prefix, so routes stay the same) | `<html lang dir>` comes from the locale (`dir="rtl"` for `ar`). Messages are split per feature (`src/i18n/messages/{en,ar}/<feature>.json`), so the two builders never edit the same file. Fonts via `next/font`: Inter + **IBM Plex Sans Arabic**. Dates and numbers use `Intl` with the active locale. |
| PWA | Next.js `app/manifest.ts` + icons | Installable. Web push comes later (P3). |
| Tests | **Vitest** for `src/core`, plus `supabase/tests/rls.test.mjs` (PGlite + PostGIS) for schema and permissions | The RLS suite runs in-process. No Docker is needed, so it works on Replit. |
| Hosting (hackathon) | **Replit Deployments** (Autoscale) + Supabase Free | See §10 for production. |

**Not used, on purpose:**
- Replit Database, Replit Auth, Express, Drizzle/Prisma (Supabase is the data layer).
- Firebase.
- Any AI for religious answers.

## 3. Repository layout and ownership

**A** = Track A (Mosque side). **B** = Track B (Discover + Circles). **A\*** = shared file owned by A: B asks, or opens a tiny PR.

```
mihrab/
├─ replit.md                       A*  rules for coding agents (read first)
├─ docs/                           A*  PRODUCT, ARCHITECTURE, TASKS, INTEGRATION, REPLIT_PROMPTS
├─ supabase/
│  ├─ migrations/                  see INTEGRATION.md §3 (additive, timestamped, per-owner)
│  │   └─ 20261210000001_init.sql  the contract: full schema + RLS + RPCs
│  └─ tests/rls.test.mjs           both add tests for their tables
├─ scripts/
│  ├─ import-osm-mosques.ts        B   one-off: Overpass → mosques (status 'unclaimed')
│  └─ seed-demo.ts                 B   demo data + judge accounts (uses SUPABASE_SECRET_KEY)
├─ public/                         A*  icons, og fallback
└─ src/
   ├─ app/
   │  ├─ layout.tsx, globals.css   A*  shell, nav, providers
   │  ├─ manifest.ts               A*
   │  ├─ page.tsx                  B   home = discover (search + topic chips + list)
   │  ├─ map/                      B
   │  ├─ (auth)/login, signup      A
   │  ├─ auth/callback/            A
   │  ├─ me/                       A   hub: my mosques (A) + <MyCircles/> (B's component)
   │  ├─ notifications/            A
   │  ├─ mosques/[slug]/           A   public mosque page (+ opengraph-image), /claim
   │  ├─ lessons/[id]/             A   public series page: schedule, sessions, library
   │  ├─ library/                  A   search recordings and files
   │  ├─ manage/                   A   mosque admin: new mosque, edit, lessons, sessions, posts
   │  ├─ circles/                  B   list, new, [id] (roster/sessions/invites), [id]/students/[studentId]
   │  └─ join/[code]/              B   accept invite
   ├─ core/                        ← framework-free; becomes packages/core
   │  ├─ database.types.ts         generated, never hand-edited (npm run db:types)
   │  ├─ client.ts                 A*  `export type DB = SupabaseClient<Database>`
   │  ├─ schemas/                  zod (each owner adds their own file)
   │  ├─ schedule.ts               A*  next occurrences of a lesson (tz-aware), unit tested
   │  ├─ mosques.ts, lessons.ts, library.ts, posts.ts, notifications.ts   A
   │  └─ discover.ts, circles.ts, students.ts, progress.ts, quran/surahs.ts  B
   ├─ features/<domain>/components/  owner of the domain (mosques, lessons, notifications = A;
   │                                 discover, map, circles = B)
   ├─ components/ui/               shadcn; either person may *add* components; don't restyle shared ones
   ├─ lib/supabase/                A*  server.ts, client.ts, middleware.ts (session refresh)
   └─ i18n/messages/{en,ar}/<feature>.json   one file per feature per language, owned by that feature's owner
```

**Rule of thumb:**
- A page reads through `src/core/*`.
- A page writes through a Server Action in `src/features/<domain>/actions.ts`, which calls `src/core/*`.
- Components never call `supabase.from()` directly. The only exceptions are the realtime subscription and the map's viewport fetch, and those also go through `src/core`.

## 4. Data model

The source of truth is [`supabase/migrations/20261210000001_init.sql`](../supabase/migrations/20261210000001_init.sql). This section is a summary.

```
auth.users ─1:1─ profiles
                   │
   ┌───────────────┼─────────────────────────────┐
   │               │                             │
mosque_members  mosque_follows              circle_members (role: owner|teacher|parent|student|member)
   │ (owner|admin) │                             │
   └──── mosques ──┘                          circles (type: learning|friends, mosque_id?, listed, settings)
           │  lat,lng → location (PostGIS)       │
           │  status: unclaimed|claimed|verified ├── circle_invites (code, role, student_id? for parents)
           │  osm_type/osm_id                    ├── circle_sessions ── attendance
           ├── lesson_series (topic, audience,   └── students (roster: display_name, user_id? for adults)
           │     days_of_week, start_time, tz)          ├── student_guardians (parent ↔ student)
           │     ├── lesson_sessions                    ├── progress_entries (surah/ayah ranges, ratings, grade?)
           │     └── resources (recording|file|link)    └── student_messages (teacher ↔ parent thread)
           ├── posts (announcement|event)
           └── mosque_claims
notifications (user_id, type, title, body, link, data, read_at)   ← written only by triggers/RPCs
```

**Key decisions:**
- **Children have no accounts.**
  - A teacher adds students to the roster by name.
  - For each child, the teacher creates a single-use **parent invite**.
  - The parent opens `/join/<code>`, signs in, and becomes that child's guardian.
  - This works even if the parent never joins, and a parent can't claim someone else's child.
- **Adult learners** join with a `student` invite and get a roster row linked to their account.
- **Roles belong to memberships, not to accounts.** One person can be a mosque owner, a teacher, and a parent at the same time.
- **Mosques start "unclaimed"** when they come from OpenStreetMap. A user claims one, and claiming is auto-approved for the hackathon. See §9 for production.
- **Recordings are links.**
  - Files (PDFs) go to the `lesson-files` bucket at `<mosque_id>/<series_id>/<filename>`.
  - Storage policies check that the uploader is an admin of the mosque in the first path segment.
- **`circles.settings`** switches features per circle: `{"attendance":true,"progress":true,"grades":false,"parent_notes":true}` for learning circles, `{"chat":true,"habit":null}` for friends circles (P3).

## 5. Permissions (enforced by RLS — tested in `supabase/tests/rls.test.mjs`)

| Data | Guest (anon) | Signed-in user | Mosque admin | Circle staff (owner/teacher) | Parent (guardian) | Adult student |
|---|---|---|---|---|---|---|
| mosques, lesson_series, sessions, resources, posts | read | read | **write** (own mosque) | – | – | – |
| mosque status / osm ids / follower_count | read | read | read only (server-controlled) | – | – | – |
| mosque_follows | – | own only | – | – | – | – |
| notifications | – | own only (mark read, delete) | – | – | – | – |
| circles | listed ones | listed + own | create linked circles | edit | read own circle | read own circle |
| circle_members | – | own row | – | all rows | self + teachers (never other parents) | self + teachers |
| students (roster) | – | – | – | **write** all in circle | own child only | own row only |
| attendance, progress_entries | – | – | – | **write** | read own child | read own |
| student_messages | – | – | – | read/write | read/write own child's thread | read/write own |
| circle_invites | – | – | – | **create/read/delete** | – | – |

**How it's built:**
- **Recursion:** every policy check that touches a membership table goes through a `SECURITY DEFINER` helper with a fixed `search_path`, so policies never recurse. The helpers are `is_mosque_admin`, `is_mosque_owner`, `is_circle_member`, `is_circle_staff`, `circle_type_of`, `is_guardian`, `is_staff_for_student` and `can_view_student`.
- **Cross-user writes** go only through definer RPCs or triggers, because the caller can't see the rows involved:
  - creating a mosque
  - claiming a mosque
  - adding an admin by email
  - creating a circle
  - accepting an invite
  - sending notifications
- **Column-level grants:**
  - Admins can't change `mosques.status`, so nobody can self-verify.
  - Users can only set `notifications.read_at`.
- **`notify_user` and `notify_mosque_followers`** can't be called by clients.

## 6a. Auth (hackathon: simplest possible)

- **Email + password, with "Confirm email" turned OFF in Supabase.** Signup is one screen (name, email, password), and you're logged in immediately. No magic links, because the built-in mailer sends only 2 emails/hour.
- **Guests browse everything public** without an account. Following, claiming, circles and joining by invite ask you to sign in and then bring you back (`/login?next=…`).
- **"Try a demo account" buttons** on `/login`:
  - The buttons are **Mosque admin · Teacher · Parent · Member**.
  - Each button calls a Server Action that signs in as a seeded account with `DEMO_PASSWORD`, a server-only secret that never reaches the browser.
  - They are shown only when `NEXT_PUBLIC_DEMO_MODE=true`. This is how judges test without typing anything.
  - Demo data can be vandalised. That's fine: `npm run seed` restores it.
- **Sessions:** `@supabase/ssr` cookies. Middleware refreshes the session. Server Components read the user with `supabase.auth.getUser()`.
- **Later (production):** Google sign-in, Supabase anonymous sign-in for "use without an account" (linked to an email later), and custom SMTP with email confirmation back on.

## 6. Time zones (get this right once)

- A lesson is "every Thursday 19:30 **in the mosque's time zone**".
- We store:
  - `lesson_series.days_of_week` (0 = Sunday)
  - `start_time` (local)
  - `mosques.timezone` (IANA, e.g. `Africa/Cairo`)
- `src/core/schedule.ts` computes the next occurrences as real instants, and the UI shows them in the viewer's time zone. Example: "Thu 19:30 (Cairo) · in 2 days".
- Never store "next lesson at" timestamps, because they go stale.
- The create-mosque form pre-fills the timezone from the browser (`Intl.DateTimeFormat().resolvedOptions().timeZone`).
- The OSM import gets it from the coordinates (`tz-lookup` or `geo-tz`).

## 7. Notifications

| Event | Trigger | Who gets it | `type` | `link` |
|---|---|---|---|---|
| New lesson series | insert `lesson_series` | mosque followers | `lesson.new` | `/lessons/<series_id>` |
| New announcement/event | insert `posts` | mosque followers | `post.new` | `/mosques/<slug>#post-<id>` |
| New recording | insert `resources` (kind = recording) | mosque followers | `recording.new` | `/lessons/<series_id>` |
| New progress entry | insert `progress_entries` | the student's guardians | `progress.new` | `/circles/<circle_id>/students/<student_id>` |
| New message | insert `student_messages` | staff + guardians + adult student, except the author | `message.new` | same as above |

- **The app never inserts notifications.** The triggers do, so the mobile app gets the same behaviour for free.
- **The UI** (owned by A) consists of:
  - `/notifications` (the list, mark as read)
  - a bell badge in the nav that subscribes to Supabase Realtime `INSERT` on `notifications` filtered by `user_id`
- **Later channels** (web push, Expo push, email) will be delivered by a worker that reads the same table. That needs no schema change, only a `delivered_at` column per channel.

## 8. Key flows

1. **Guest discovers a lesson**
   - Home `/` calls `search_lessons(q, topic, day, audience, lat?, lng?)` and renders the result cards.
   - A card opens `/lessons/[id]` (SSR, with OG tags).
   - The "Follow mosque" button prompts the guest to sign in, then inserts into `mosque_follows`.
2. **Map**
   - `/map` asks for the browser's location (falling back to the seeded demo city).
   - It calls `nearby_mosques(lat, lng, radius)`, or reads by viewport bbox from `mosques` using `lat`/`lng` filters.
   - A marker popup shows the mosque name, its next lessons, and a link to `/mosques/[slug]`.
3. **Mosque admin posts a lesson**
   - `/manage/mosques/[id]/lessons/new` runs a Server Action that inserts into `lesson_series`.
   - The trigger notifies followers, and their bell lights up live.
4. **Claim a mosque**
   - `/mosques/[slug]` shows "Is this your mosque? Claim it" while the mosque is unclaimed.
   - Claiming calls the `claim_mosque` RPC and sends the user to `/manage/mosques/[id]`.
5. **Learning circle**
   - The teacher creates the circle at `/circles/new` (`create_circle` RPC).
   - They add students and click "Invite parent" on Yusuf, which inserts a `circle_invites` row and shows a link to `/join/<code>` with a "Share to WhatsApp" button.
   - The parent signs up and opens the link, which runs `accept_invite`. They now see `/circles/[id]/students/[studentId]`.
   - The teacher records today's session (attendance + progress). The parent is notified and can reply in the thread.
6. **Share to WhatsApp**
   - The button opens `https://wa.me/?text=<encoded title + time + URL>`.
   - The URL is an SSR page with `generateMetadata` (OG title/description) and an `opengraph-image.tsx`, so the preview card looks good.

## 9. Security & privacy checklist

**Hackathon (must):**
- [ ] `SUPABASE_SECRET_KEY` lives only in Replit Secrets. It is used only in `scripts/*` and never imported under `src/`. The repo is public.
- [ ] RLS tests pass (`npm run test:db`) before every merge that touches `supabase/`.
- [ ] Judge accounts use strong passwords that are given only in the submission form.

**Before production launch (must):**
- [ ] **Claim review:**
  - Set `v_auto_approve := false` in `claim_mosque`.
  - Build an internal review screen (service role).
  - Add a **verified** badge flow (documents, a known contact, or community vouching).
- [ ] **Email:**
  - Custom SMTP (e.g. Resend). The built-in Supabase email is limited to **2 emails/hour**.
  - Turn "Confirm email" back on.
- [ ] **Rate-limit** RPCs that create rows (claims, invites, messages).
- [ ] **Children's data:**
  - Collect the minimum: a display name only, no photos, no birthdates.
  - Provide data export and delete for guardians.
  - Write a privacy policy page.
- [ ] **Reports:** a "report this page" flow for mosques and posts, plus an admin tool to unpublish.
- [ ] **Backups:** Supabase Pro daily backups, plus a migration dry-run on a staging project.

## 10. Environments, hosting and cost

| | Hackathon (now) | Production (after launch) |
|---|---|---|
| Web | Replit Deployment (Autoscale, scales to zero, a few seconds of cold start) | Vercel Pro ($20/mo per *deploying* seat; deploy from CI = 1 seat) **or** Cloudflare Workers via OpenNext ($5/mo) **or** a Replit Reserved VM if we win credits |
| DB/Auth/Storage | Supabase **Free**: 500 MB DB, 50k MAU, 1 GB storage. **Pauses after 1 week inactive**, and judging runs the week after submission: upgrade to Pro for that week or keep it warm. | Supabase **Pro $25/mo**: 8 GB DB, 100k MAU, 100 GB storage, never paused, daily backups |
| Files | Supabase Storage (`lesson-files`) | Same, or Cloudflare R2 (10 GB free, $0 egress). The `storage_path` column and the `src/core/library.ts` upload helper are the only things that change. |
| Map tiles | OpenFreeMap (free) | Protomaps PMTiles on R2 (≈ free) or MapTiler |
| Email | Confirmations off; judge accounts pre-created by the seed script | Resend (custom SMTP) |
| Projects | 1 Supabase project (it *is* the demo) | `mihrab-staging` + `mihrab-prod`. Migrations go to staging first. |

**Expected production cost: ~$30–50/month** up to tens of thousands of users. Prices were checked on the providers' pricing pages on 2026-12-10.

**Environment variables** (same names everywhere):

| Name | Where | Notes |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | app + scripts | |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | app + scripts | `sb_publishable_…` (replaces the legacy anon key) |
| `NEXT_PUBLIC_SITE_URL` | app | absolute URL for OG tags and share links |
| `SUPABASE_SECRET_KEY` | **scripts only** | `sb_secret_…`, bypasses RLS. Never import it in `src/`. |
| `SUPABASE_DB_URL` | CLI only | Session-pooler connection string (IPv4) for `supabase db push`. The direct connection is IPv6-only and may fail on Replit. |
| `SUPABASE_PROJECT_REF`, `SUPABASE_ACCESS_TOKEN` | CLI only | for `supabase gen types --project-id` (no Docker needed) |

**Supabase Auth settings (hackathon):**
- Turn off Email → "Confirm email".
- Site URL = the deployed URL.
- Redirect URLs:
  - `https://*.replit.dev/**`
  - `https://<app>.replit.app/**`
  - `http://localhost:3000/**`

**Next.js behind Replit's proxy:** Server Actions work without config when the proxy forwards `x-forwarded-host`. If you see *"Invalid Server Actions request"*, add the Replit domains to `experimental.serverActions.allowedOrigins`.

## 11. Road to production and mobile

**Phase 1 — Hackathon (Dec 10–13).** P1 + P2 from PRODUCT.md.

**Phase 2 — Harden (≈ 2–3 weeks)**
- Everything in the §9 "before production" list.
- Staging + prod projects, and a GitHub Action that runs typecheck, tests and `test:db` on every PR.
- Sentry for errors, plus basic analytics (PostHog or Plausible).
- Web push (VAPID) as the first delivery channel on top of `notifications`.
- Friends circles (P3): `circle_messages`, `habits`, `habit_checkins` (new migration).

**Phase 3 — Mobile (≈ Feb)**
1. Convert to a monorepo (pnpm workspaces + Turborepo): `apps/web`, `apps/mobile` (Expo Router), `packages/core` (move `src/core` as-is), `packages/i18n`.
2. Build the mobile app on supabase-js with the same RLS rules, plus Expo push tokens in a `push_tokens` table and a delivery worker (Supabase Edge Function + cron).
3. More languages: add `<locale>/*.json` message files. Arabic and RTL already ship from the hackathon.

**Phase 4 — Grow.** Volunteer shifts, donations (LaunchGood), mosque analytics, networks of mosques.

## 12. Definition of done (any feature)

- Works on a phone-width screen (375 px) and on desktop.
- Data access goes through `src/core`, and writes go through a Server Action. No secret key in `src/`.
- Strings live in the feature's `en/*.json`.
- `npm run check` passes (typecheck + lint + unit tests + `test:db`).
- Loading and empty states exist. Errors show a toast, not a crash.
- The demo path still works on the deployed URL (INTEGRATION.md §6).
