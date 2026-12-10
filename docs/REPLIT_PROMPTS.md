# Mihrab — Prompts for Replit Agent

## How to use these prompts

- **One prompt = one task (or two small ones).** Paste it into Replit Agent on your own branch. Give it the next one only when the acceptance line is true.
- **Every prompt starts with the same preamble.** It makes the agent read the docs instead of inventing its own stack.
- **If the agent asks to use Replit DB / Replit Auth / Express / Drizzle: say no.** Point it to `replit.md`.
- **After each prompt, check the diff in the Git pane.** If it touched files outside your folders, revert them.

### Preamble (put this at the top of every prompt)

```
Before doing anything, read replit.md, docs/ARCHITECTURE.md, docs/TASKS.md and
docs/INTEGRATION.md, and the SQL in supabase/migrations/. Follow them exactly.
I am Dev <A|B>; only touch the folders my track owns (ARCHITECTURE §3). Use Supabase for
everything backend — do NOT use Replit Database, Replit Auth, Express, Drizzle or Prisma.
When you finish, run `npm run check`, show me what you changed, and list anything you
could not do or had to assume.
```

---

## Dev A prompts

### A0 — Scaffold + foundation (A0.3–A0.6)

```
<preamble, Dev A>

Task A0.3–A0.6 from docs/TASKS.md. The repo already contains docs/, supabase/ and replit.md —
keep them. Scaffold the app in the repo root:

1. Next.js (latest stable, App Router, TypeScript strict, src/ dir, ESLint), Tailwind, shadcn/ui
   (init + button, input, label, textarea, select, card, badge, dialog, sheet, dropdown-menu,
   tabs, toast/sonner, avatar, skeleton, switch, checkbox), lucide-react, zod, react-hook-form,
   next-intl (English + Arabic from day one; locale stored in a cookie, no URL prefix; messages split
   per feature in src/i18n/messages/{en,ar}/<feature>.json; <html lang dir> from the locale, dir=rtl
   for ar; EN/ع switch in the header; next/font Inter + IBM Plex Sans Arabic),
   @supabase/ssr, @supabase/supabase-js, @date-fns/tz, date-fns, vitest, tsx, supabase (CLI, dev dep),
   @electric-sql/pglite and @electric-sql/pglite-postgis (dev deps).
2. Create the folder layout from ARCHITECTURE §3 with placeholder pages for every route
   (each shows its title and "Coming soon").
3. package.json scripts:
   "dev": "next dev -H 0.0.0.0 -p 3000",
   "build": "next build", "start": "next start -H 0.0.0.0 -p 3000",
   "typecheck": "tsc --noEmit", "test": "vitest run",
   "test:db": "node supabase/tests/rls.test.mjs",
   "check": "npm run typecheck && npm run lint && npm run test && npm run test:db",
   "db:push": "supabase db push --db-url \"$SUPABASE_DB_URL\"",
   "db:types": "supabase gen types typescript --project-id \"$SUPABASE_PROJECT_REF\" --schema public > src/core/database.types.ts",
   "seed": "tsx scripts/seed-demo.ts"
4. src/lib/supabase/server.ts, client.ts, middleware.ts using @supabase/ssr with
   NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY; root middleware.ts refreshes
   the session. src/core/client.ts exports `type DB = SupabaseClient<Database>`.
   Run `npm run db:types` to create src/core/database.types.ts.
5. Auth (ARCHITECTURE §6a): /signup (display name → user metadata `display_name`, email, password),
   /login (supports ?next=), logout action. Email confirmation is OFF in Supabase, so signup logs you in.
   On /login, when NEXT_PUBLIC_DEMO_MODE=true, show "Try a demo account" buttons (Mosque admin,
   Teacher, Parent, Member) → Server Action signs in as admin@/teacher@/parent@/user@mihrab.demo with
   process.env.DEMO_PASSWORD (server-only, never sent to the browser).
6. App shell (app/layout.tsx): top nav on desktop (logo "Mihrab", Discover "/", Map "/map",
   Library "/library", My stuff "/me", bell icon placeholder linking to /notifications, avatar menu
   with logout or a "Sign in" button), bottom tab bar on mobile. Use logical Tailwind classes only.
   Calm, modern look: white/stone background, deep green primary (#0F5132-ish), one accent.
7. Create a stub src/features/circles/components/my-circles.tsx exporting `MyCircles` that renders
   "Your circles will appear here" (Dev B will replace it).
8. src/core/schedule.ts per INTEGRATION §4.2: nextOccurrences(series, mosqueTimezone, {from,count})
   for weekly (days_of_week 0=Sun, start_time local to mosque tz, respects starts_on/ends_on) and
   once (starts_on + start_time), returning real Date instants; formatOccurrence(date, viewerTz,
   mosqueTz) like "Thu 19:30 (Cairo time) · in 2 days". Vitest tests incl. a mosque in Africa/Cairo
   viewed from America/Toronto, and a weekly series with ends_on in the past (returns []).

Acceptance: `npm run check` passes; signing up on the preview creates a row in public.profiles;
all routes render; layout works at 375px; switching to Arabic flips everything to RTL with no
English left in the shell.
```

### A1+A4 — Public mosque page + lesson page

```
<preamble, Dev A>

Tasks A1 and A4 from docs/TASKS.md.
- src/core/mosques.ts: getMosqueBySlug(db, slug), getMosqueWeek(db, mosqueId) (series + posts + listed circles).
- src/core/lessons.ts: getSeries(db, id) with mosque, sessions (newest first) and resources.
- /mosques/[slug]: server-rendered. Header (name, status badge: verified/claimed/unclaimed, city,
  follower_count), "This week" schedule built with schedule.ts, series list, announcements (#post-<id>),
  listed circles, and a "Is this your mosque? Claim it" card when status = 'unclaimed' (button can
  link to /mosques/[slug]/claim — A2 implements it). generateMetadata + opengraph-image.tsx
  (mosque name, city, "Lessons & schedule on Mihrab").
- /lessons/[id]: server-rendered. Title, teacher, topic/audience/level badges, next 3 occurrences in
  the viewer's tz (client component for tz), location note, sessions list with recordings (YouTube →
  responsive iframe via youtube-nocookie; other providers → link card with provider icon) and files
  (public URL from the lesson-files bucket). Buttons: Follow mosque (stub OK, A8 finishes it) and
  WhatsApp share. generateMetadata + OG image.
- src/features/share/whatsapp-button.tsx: <WhatsAppShareButton text url /> → https://wa.me/?text=...
- src/features/lessons/components/lesson-card.tsx: <LessonCard lesson={row of search_lessons} />
  (B will use it on the home page).
Acceptance: with seeded data, both pages render for a guest, OG tags present in page source,
WhatsApp button opens wa.me with title + time + absolute URL (NEXT_PUBLIC_SITE_URL).
```

### A2+A3 — Create/claim mosque + manage lessons

```
<preamble, Dev A>

Tasks A2 and A3 from docs/TASKS.md.
- /manage/mosques/new: form (name, address, city, country, description) + map pin picker using
  Dev B's <MosqueMap onMapClick> from src/features/map/components/mosque-map.tsx (if it isn't on
  main yet, use lat/lng inputs and leave a TODO), timezone prefilled from
  Intl.DateTimeFormat().resolvedOptions().timeZone. Submit via Server Action → supabase.rpc('create_mosque').
- /mosques/[slug]/claim: sign-in gate (/login?next=...), short message field, rpc('claim_mosque'),
  redirect to /manage/mosques/[id]. Handle the "already claimed" error nicely.
- /manage/mosques/[id]: only for admins (check is_mosque_admin via rpc; otherwise 404). Tabs:
  Info (edit allowed columns only — see grants in the migration), Lessons (list + create/edit/deactivate
  series: title, teacher_name, topic, audience, level, recurrence weekly (day checkboxes + time) or
  once (date + time), duration, location_note, ends_on), Posts (A7 later), Admins (owner only:
  add by email via rpc('add_mosque_admin')).
- zod schemas in src/core/schemas/mosques.ts and lessons.ts; Server Actions in
  src/features/mosques/actions.ts and src/features/lessons/actions.ts.
Acceptance: as a new user I can create a mosque and a weekly lesson and see it on /mosques/[slug];
as a different user I get 404 on /manage/mosques/[id]; claiming an unclaimed seeded mosque works.
```

### A5+A6+A7 — Sessions, library, posts

```
<preamble, Dev A>

Tasks A5, A6, A7 from docs/TASKS.md.
- /manage/lessons/[id]: add/edit sessions (date, title, summary). For each session: attach a
  recording link (detect provider from URL: youtube, soundcloud, drive, telegram, other) or upload a
  PDF to Storage bucket 'lesson-files' at `${mosque_id}/${series_id}/${uuid}-${filename}` (max 20 MB,
  pdf/pptx/docx only) and save a resources row with storage_path. Delete resource.
- src/core/library.ts: searchLibrary(db, {q, topic, mosqueId, teacher}) over resources joined to
  series + mosque; /library page with search + filters and resource cards (title, series, teacher,
  mosque, date, play/open).
- Posts tab on /manage/mosques/[id]: create announcement (title, body) or event (+ starts_at/ends_at);
  list/delete. Show on /mosques/[slug].
Acceptance: adding a recording creates a 'recording.new' notification for followers (check the
notifications table); the PDF opens from the lesson page; /library finds it by title.
```

### A8+A9 — Follow, notifications, /me

```
<preamble, Dev A>

Tasks A8 and A9 from docs/TASKS.md.
- Follow/unfollow button (client) on mosque and lesson pages: insert/delete mosque_follows for the
  current user; guests are sent to /login?next=<current path>. Optimistic UI.
- src/core/notifications.ts: listNotifications(db, {limit, before}), unreadCount(db), markRead(db, ids|'all').
- /notifications: list grouped by day, unread highlighted, click → mark read → go to `link`.
  "Mark all as read".
- Bell in the nav: unread count badge; client component subscribes to Supabase Realtime
  postgres_changes INSERT on public.notifications with filter user_id=eq.<uid> and increments live;
  shows a toast with the title.
- /me: my mosques (from mosque_members, link to manage), followed mosques, <MyCircles />.
Acceptance (two browsers): user@ follows Al-Noor; admin@ creates a lesson; user@'s bell goes to 1
without refresh and the toast appears; clicking lands on /lessons/[id].
```

### S1+S4 — PWA + README

```
<preamble, Dev A>

Tasks S1 and S4. app/manifest.ts (name Mihrab, short_name Mihrab, start_url "/", display standalone,
theme/background colours from our palette, icons 192 & 512 + maskable — generate simple icons: a
mihrab arch shape on green). Apple touch icon + meta. README.md: what/who/why (from docs/PRODUCT.md),
3 screenshots placeholders, stack, "Built with: Claude Code, Replit Agent, ChatGPT", local setup and
env vars (no secrets), how to run tests, link to docs/. Do not put any passwords in the README.
```

---

## Dev B prompts

### B0 — OSM import, surahs, seed, map component

```
<preamble, Dev B>

Tasks B0.1–B0.4 from docs/TASKS.md. These are scripts and isolated components; don't touch app routes.
1. scripts/import-osm-mosques.ts (run with tsx): query the Overpass API
   (https://overpass-api.de/api/interpreter, POST, one request per city, polite User-Agent "mihrab-import")
   for nwr["amenity"="place_of_worship"]["religion"="muslim"] within bounding boxes for Cairo, London
   and Toronto; use `out center;` for ways/relations. Map to mosques rows: name (name:en || name ||
   "Mosque near <addr:street>"), lat/lng, address/city from addr:* tags, country_code, timezone from
   coordinates (use the `tz-lookup` package), osm_type, osm_id, status 'unclaimed',
   slug = slugify(name) + '-' + 5 random chars. Upsert on (osm_type, osm_id) using supabase-js with
   SUPABASE_SECRET_KEY. Log counts. Re-running must not create duplicates.
   Add a comment + README note: map data © OpenStreetMap contributors (ODbL) — attribution required.
2. src/core/quran/surahs.ts: all 114 surahs {number, nameArabic, nameEnglish (transliteration),
   ayahCount}. Vitest: 114 entries, numbers 1..114, total ayahs === 6236, Al-Baqarah has 286.
3. scripts/seed-demo.ts: idempotent demo data per TASKS B0.3. Create auth users with
   supabase.auth.admin.createUser({email, password: process.env.DEMO_PASSWORD, email_confirm: true,
   user_metadata:{display_name}}) (skip if exists). Use the RPCs while impersonating where ownership
   matters, or insert with the secret key and add mosque_members / circle_members rows directly.
   Content: 3 claimed mosques (Cairo ×2, Toronto ×1) with 4–6 lesson_series each across topics and
   days, 2–3 sessions per series with real public YouTube lecture links, 2 announcements + 1 event,
   follows for user@, learning circle "Kids Hifz — Saturdays" owned by teacher@ linked to Al-Noor with
   5 students, parent@ as guardian of "Yusuf", 3 circle_sessions with attendance and progress
   (realistic Juz Amma ranges) and a 2-message teacher↔parent thread.
4. src/features/map/components/mosque-map.tsx: client component, react-map-gl/maplibre + maplibre-gl,
   style https://tiles.openfreemap.org/styles/liberty, props per docs/INTEGRATION.md §4.2. Green
   markers for claimed/verified, grey for unclaimed; selected marker shows renderPopup(id).
   Attribution control visible. Load with next/dynamic ssr:false where used.
Acceptance: import gives ≥50 mosques per city with no duplicates on re-run; `npm run seed` twice
gives the same row counts; surahs test passes; a scratch page renders the map with markers.
```

### B1+B2 — Discover home + map page

```
<preamble, Dev B>

Tasks B1 and B2 from docs/TASKS.md.
- src/core/discover.ts: searchLessons(db, filters) → supabase.rpc('search_lessons', ...);
  mosquesInView(db, bbox, limit) → select from mosques with lat/lng between bbox (limit 300);
  nearbyMosques(db, lat, lng, radiusKm) → rpc('nearby_mosques').
- / (home, server component + client filters synced to URL search params so results are shareable):
  hero "Find lessons at mosques near you", search input, topic chips (enum lesson_topic), day picker
  (Today, Tomorrow, then weekdays → p_day 0–6 in the viewer's tz), audience select, "Near me" toggle
  (browser geolocation; if denied, use Cairo 30.0444, 31.2357 and say so). Results use A's
  <LessonCard> if it exists on main, else a local card with the same props. Empty state with
  suggestions. Show next occurrence via schedule.ts.
- /map: full-height <MosqueMap>, fetch mosques for the current viewport on moveend (debounced),
  "Locate me" button, popup: name, status, next 2 lessons (from search_lessons filtered client-side by
  mosque or a small core helper), "View mosque" → /mosques/[slug]. Legend for grey = unclaimed
  ("Unclaimed — is this your mosque?").
Acceptance: guest searches "tafsir" + Thursday and sees the seeded lessons with distances; the map
shows markers in Cairo and Toronto and popups link to mosque pages; works at 375px.
```

### B3+B4 — Circles, roster, invites, join

```
<preamble, Dev B>

Tasks B3 and B4 from docs/TASKS.md.
- src/core/circles.ts and src/core/students.ts (getMyCircles, getCircle, listStudents, addStudent,
  renameStudent, removeStudent, createInvite, listInvites, acceptInvite → rpc('accept_invite')).
- /circles: my circles grouped by my role (teaching / my children / member). /circles/new: type
  (learning | friends), name, description, optional "link to my mosque" (only mosques where I'm admin;
  then "show on mosque page" = listed), settings switches (attendance, progress, grades, parent notes)
  → rpc('create_circle').
- /circles/[id] for staff: tabs Students (add by name, rename, remove; per-student "Invite parent"
  → creates circle_invites row with role 'parent' + student_id → dialog with the link
  `${NEXT_PUBLIC_SITE_URL}/join/<code>`, copy button and A's <WhatsAppShareButton>), Invites
  (co-teacher / adult student codes, revoke). Non-staff members see a read-only overview.
- /join/[code]: if signed out → /login?next=/join/<code> (and a "Create account" link with the same
  next); if signed in → call accept_invite → redirect to /circles/[id] (parents → the child's
  student page). Friendly errors for invalid / used / expired codes.
- Replace the <MyCircles/> stub with the real component (compact list for /me).
Acceptance: teacher@ creates a circle, adds "Ali", sends a parent invite; a fresh signup opens the
link and lands on Ali's page; that parent cannot see any other student.
```

### B5+B6+B7 — Sessions, progress, student page, parent home

```
<preamble, Dev B>

Tasks B5, B6, B7 from docs/TASKS.md.
- src/core/progress.ts: createSession, saveAttendance(sessionId, rows), addProgress(entry),
  getStudentTimeline(studentId) (progress + attendance merged by date), listMessages, sendMessage.
- /circles/[id] "Today's session" (staff): creates/gets today's circle_session; table of students with
  attendance toggle (present/absent/late/excused) and an "Add progress" row: kind
  (memorization/revision), surah from/to pickers from src/core/quran/surahs.ts (ayah inputs limited to
  ayahCount), tajweed + fluency 1–5 stars, grade only if circle.settings.grades, note. One Save button.
  Respect circle.settings (hide attendance if off, etc.).
- /circles/[id]/students/[studentId] (staff, guardian, adult student — RLS decides): header with child
  name + circle, attendance summary (x of y present), progress timeline ("An-Naba 1–10 · Memorization ·
  Tajweed ★★★★☆" + note), message thread with composer (student_messages). Mark related notifications
  read when the page opens.
- Parent experience: in /circles and <MyCircles/>, a guardian sees a card per child (name, circle,
  last progress, unread message count) linking to the student page.
Acceptance: teacher@ records today for Yusuf → parent@ gets "New progress for Yusuf" and sees it;
parent replies → teacher@ is notified; parent2 cannot open Yusuf's page (shows not found).
```

---

## Utility prompts (both)

### Fix a bug without collateral damage
```
<preamble>
Bug: <what I did> → <what happened> → <what I expected>. Error text: <paste>.
Find the root cause before changing code. Change as little as possible, only inside my folders.
If the cause is a database permission (RLS), do NOT loosen the policy; tell me which policy blocks
it and why. Add a test that would have caught it. Run npm run check.
```

### Add a database change
```
<preamble>
I need: <describe>. Follow docs/INTEGRATION.md §3 exactly: create a NEW file
supabase/migrations/<UTC timestamp>_<a|b>_<name>.sql (additive only, RLS enabled on new tables,
policies using the existing helper functions, explicit grants), add tests to
supabase/tests/rls.test.mjs, run npm run test:db, then tell me to run db:push and db:types.
Do not modify existing migrations.
```

### Pre-merge self-review
```
Review the diff of this branch against main as a strict reviewer. Check: files outside my folders
(ARCHITECTURE §3), secret key used in src/, direct notifications inserts, physical direction classes
(ml-/mr-/left-/right-/text-left), hard-coded strings, missing loading/empty/error states, broken
contracts in INTEGRATION §4. List problems; fix only the real ones; run npm run check.
```
