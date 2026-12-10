# Mihrab — Tasks (2 builders, Dec 10–13)

**Deadline:** Sun 13 Dec, 11:59 PM EST (Mon 14 Dec, 04:59 UTC). **Our target is to submit by Sun 13 Dec, 20:00 UTC**, leaving buffer for the upload and anything that breaks.

| | Track A — "Mosque side" | Track B — "Discover + Circles" |
|---|---|---|
| Who | **Dev A** (repo owner, deploy owner, schema owner) | **Dev B** |
| Owns | Foundation, auth, shell, mosque pages, lessons, library, posts, follow, notifications | OSM import, seed data, discover home, map, search, circles, students, progress, parent view |
| Demo story parts | 2. Mosque admin · 3. Newcomer gets a notification and plays a recording | 3. Newcomer finds the lesson on the map/search · 4. Teacher and parent |

**Where files live:** folder ownership is in [ARCHITECTURE.md §3](ARCHITECTURE.md#3-repository-layout-and-ownership).

**How we merge:** [INTEGRATION.md](INTEGRATION.md). Each task below has an **acceptance** line. A task isn't done until that line is true on the deployed URL.

---

## Day 0 — Thu 10 Dec: walking skeleton

### A0 · Foundation (Dev A, first, about 3–4 h) — everyone depends on this
- [ ] **A0.1** Create a public GitHub repo `mihrab` with `docs/`, `supabase/`, `replit.md` as the first commit. Import it into Replit (Dev A's Repl).
- [ ] **A0.2** Create the Supabase project `mihrab` (Free).
  - Apply `supabase/migrations/20261210000001_init.sql`: `npx supabase db push --db-url "$SUPABASE_DB_URL"`, or paste it into the SQL editor.
  - Turn off "Confirm email".
  - Set the Site URL and Redirect URLs (ARCHITECTURE §10).
  - **acceptance:** tables visible in the dashboard, and the `lesson-files` bucket exists.
- [ ] **A0.3** Scaffold the Next.js app (Prompt A0 in REPLIT_PROMPTS.md):
  - Tailwind, shadcn/ui, next-intl (**en + ar, RTL**), `@supabase/ssr`, Vitest
  - folder layout exactly as in ARCHITECTURE §3
  - `npm run check`
  - `npm run test:db` (devDeps `@electric-sql/pglite`, `@electric-sql/pglite-postgis`)
  - `npm run db:types`
- [ ] **A0.35** i18n:
  - next-intl with a locale cookie (`en` default, `ar`)
  - `<html lang dir>` from the locale
  - EN/ع switch in the header
  - IBM Plex Sans Arabic font
  - **acceptance:** switching to Arabic flips the whole shell to RTL, and every string comes from `{en,ar}/*.json`.
- [ ] **A0.4** Auth (ARCHITECTURE §6a): `/signup` (display name, email, password), `/login` with the 4 "Try a demo account" buttons (`NEXT_PUBLIC_DEMO_MODE`), logout, session refresh middleware.
  - `src/lib/supabase/{server,client,middleware}.ts`
  - **acceptance:** sign up → you're logged in, and a profile row exists.
- [ ] **A0.5** App shell:
  - top nav with logo, Discover, Map, My stuff (`/me`), a bell placeholder, and an avatar menu
  - mobile bottom nav
  - placeholder pages for every route in ARCHITECTURE §3
  - stub `src/features/circles/components/my-circles.tsx` that B will replace
- [ ] **A0.6** `src/core/client.ts`, generated `database.types.ts`, and `src/core/schedule.ts` with unit tests: weekly/once lessons, next 3 occurrences, mosque tz ≠ viewer tz.
- [ ] **A0.7** Replit Deployment from `main`, with the secrets set.
  - **acceptance:** the live URL shows the shell, and signup works there.
- [ ] **A0.8** Merge to `main` and tell B "skeleton is in".

### B0 · Data + map prep (Dev B, in parallel — needs only the Supabase project and secrets from A0.2)
- [ ] **B0.1** `scripts/import-osm-mosques.ts`:
  - Query Overpass for `amenity=place_of_worship` + `religion=muslim` in 3 demo cities: **Cairo, London, and one city near the judges, such as Toronto or Chicago**.
  - Upsert into `mosques` with `status='unclaimed'`, `osm_type`, `osm_id`, a name fallback ("Mosque near <street>"), and the timezone from the coordinates.
  - Slug = `slugify(name)-<5 chars>`.
  - **acceptance:** ≥ 50 mosques per city in the DB, and re-running creates no duplicates.
- [ ] **B0.2** `src/core/quran/surahs.ts`: 114 surahs `{ number, nameArabic, nameEnglish, ayahCount }`, with a unit test asserting 114 entries and a total of **6236** ayahs.
- [ ] **B0.3** `scripts/seed-demo.ts`. It must be idempotent (safe to re-run) and use the secret key. It creates:
  - **Judge accounts** (password in Replit Secrets as `DEMO_PASSWORD`):
    - `admin@mihrab.demo`: owner of "Masjid Al-Noor" (claimed, Cairo)
    - `teacher@mihrab.demo`: owner of the learning circle "Kids Hifz — Saturdays"
    - `parent@mihrab.demo`: guardian of student "Yusuf"
    - `user@mihrab.demo`: follows 2 mosques
  - **Content:**
    - 3 claimed mosques with 4–6 lesson series each, spread over topics, days and audiences
    - 2–3 sessions per series with real YouTube links to public lectures
    - 2 announcements and 1 event
    - the circle with 5 students, 3 sessions, attendance, progress for each, and a short teacher↔parent thread
  - **acceptance:** logging in as each judge account shows meaningful data.
- [ ] **B0.4** Map spike in isolation: `src/features/map/components/mosque-map.tsx` (client component, MapLibre + OpenFreeMap, markers from props, popup slot).

---

## Day 1 — Fri 11 Dec

### Track A
- [ ] **A1** Public mosque page `/mosques/[slug]`, built SSR:
  - header with name, verified/claimed badge, address and follower count
  - "This week" schedule, from series and `schedule.ts`
  - lesson series list, announcements, and listed circles
  - "Claim this mosque" when unclaimed
  - `generateMetadata` and `opengraph-image.tsx`
  - **acceptance:** a WhatsApp/Telegram preview shows the title and image.
- [ ] **A2** Create and claim:
  - `/manage/mosques/new`: form with a map pin picker (reuse B's `mosque-map`), browser timezone prefill, and the `create_mosque` RPC
  - claim button → `claim_mosque` → redirect to `/manage/mosques/[id]`
- [ ] **A3** Manage mosque at `/manage/mosques/[id]`:
  - edit info
  - list series with create/edit/deactivate (form: title, teacher, topic, audience, level, weekly days + time or one-off date, duration, location note)
  - **acceptance:** a new series shows on the public page immediately.
- [ ] **A4** Lesson page `/lessons/[id]`:
  - SSR
  - details and next 3 occurrences in the viewer's tz
  - sessions list, newest first, with embedded recordings (YouTube iframe; other providers as link cards) and files
  - "Follow mosque" and "Share to WhatsApp"
  - OG metadata

### Track B
- [ ] **B1** Discover home `/`:
  - hero with search box
  - topic chips, day picker (Today, Tomorrow, Mon…Sun) and audience filter
  - "Near me" toggle (geolocation, falling back to the demo city)
  - results from `search_lessons`, shown as lesson cards: title, teacher, mosque, next occurrence, distance
  - cards link to `/lessons/[id]`
  - **acceptance:** "tafsir" + Thursday returns the seeded Tafsir lessons.
- [ ] **B2** Map `/map`:
  - full-screen map, viewport-based mosque fetch, cluster or limit markers
  - popup with the name, the next 2 lessons, and a "View mosque" link
  - "Locate me" button
  - unclaimed mosques use a grey marker
- [ ] **B3** Circles base:
  - `/circles` (my circles), and `/circles/new` (learning or friends; optional link to a mosque if you're its admin; settings toggles) via `create_circle`
  - replace the `<MyCircles/>` stub
- [ ] **B4** Roster and invites at `/circles/[id]`:
  - teacher view: students list (add/rename/remove)
  - "Invite parent" per student → creates a parent invite → copy link + Share to WhatsApp
  - "Invite co-teacher" / "Invite adult student" codes
  - `/join/[code]`: sign-in gate, then `accept_invite`, then redirect into the circle

**Fri night:** Checkpoint 1 (INTEGRATION.md §5).

---

## Day 2 — Sat 12 Dec

### Track A
- [ ] **A5** Sessions and library management on `/manage/lessons/[id]`:
  - add a session (date, title, summary)
  - attach a recording link, with the provider auto-detected from the URL
  - upload a PDF to `lesson-files/<mosque_id>/<series_id>/…`
  - **acceptance:** followers get `recording.new`.
- [ ] **A6** Library `/library`: search resources by text, topic, mosque and teacher, with recent-first cards.
- [ ] **A7** Posts: announcements and events on the manage page, shown on the mosque page with `#post-<id>` anchors.
- [ ] **A8** Follow and notifications:
  - follow/unfollow button
  - `/notifications` list (mark one / all as read)
  - bell badge with unread count via Realtime
  - **acceptance:** with two browsers, admin posts a lesson → the follower's bell updates without a refresh.
- [ ] **A9** `/me` hub: my mosques (manage links), followed mosques, `<MyCircles/>`.

### Track B
- [ ] **B5** Session recording (teacher) on `/circles/[id]`:
  - "Today's session": a roster with attendance toggles
  - a progress entry per student: kind, surah/ayah from → to with the surah picker from `surahs.ts` limiting ayah to `ayahCount`, tajweed and fluency 1–5, optional grade if `settings.grades`, and a note
  - one Save
- [ ] **B6** Student page `/circles/[id]/students/[studentId]`, used by teacher, parent and adult student:
  - progress timeline, e.g. "An-Naba 1–10 · memorization · tajweed 4/5"
  - attendance summary (x/y present)
  - message thread with a composer
- [ ] **B7** Parent home: in `<MyCircles/>` and `/circles`, a parent sees **their children** as cards (child name, circle, last progress, unread messages) instead of the teacher view.

**Sat night: Checkpoint 2 + FEATURE FREEZE.** After this, only bug fixes, copy, seed data and polish.

### Cut line — decide at Sat 14:00 UTC
If behind, drop in this order (the demo still works):
1. B: messages thread (B6). Keep the teacher note on progress entries.
2. A: `/library` search page (the library stays on each lesson page).
3. B: attendance UI (keep progress).
4. A: PDF upload (links only).
5. A: events (announcements only).

**Never cut:**
- search/map → lesson → follow → notification → recording
- teacher records progress → parent sees it

---

## Day 3 — Sun 13 Dec: ship

- [ ] **S1** (A) PWA: `manifest.ts`, icons 192/512, theme colour, "Add to Home Screen" works on Android Chrome.
- [ ] **S2** (B) Re-run `seed-demo.ts` on the live DB. Check every judge account end-to-end.
- [ ] **S3** (both) Bug bash: run the smoke test (INTEGRATION.md §6) on the deployed URL, on a phone and a laptop. Fix only what breaks the demo path.
- [ ] **S4** (A) `README.md`:
  - what it is, who it's for, why
  - screenshots
  - stack, plus "Tools used: Claude Code, Replit Agent, ChatGPT"
  - how to run
  - the judge accounts section, pointing to the submission form, with no passwords in the repo
- [ ] **S5** (both) Record the ≤ 4 min demo following PRODUCT.md "Demo story". Upload to YouTube (unlisted).
- [ ] **S6** (A) Submit:
  - live link, repo, judge login, video, notes, tools used
  - **Moonshot** track
  - share publicly for the Best Social Reach award
- [ ] **S7** (A) Keep the live link up through judging week: Supabase Pro for the month, or check every 2–3 days that it isn't paused.

---

## After the hackathon

See ARCHITECTURE §11. Start with the §9 production checklist; nothing goes to real mosques before it's done.
