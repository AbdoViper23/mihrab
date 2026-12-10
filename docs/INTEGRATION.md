# Mihrab — Integration Plan (Dev A + Dev B on Replit)

**The goal:** two people with two AI agents working at full speed, and `main` always deployable.

The trick is to **split by domain, not by layer**:
- Each of you owns whole features, from database to UI, in your own folders.
- The few shared surfaces are fixed **contracts**, written down below.

---

## 1. Setup (once)

1. **One GitHub repo, two Repls.**
   - Dev A creates the public repo `mihrab`.
   - Each of you imports it into **your own Repl** (replit.com/import → GitHub).
   - **Never** work in one shared multiplayer Repl: two agents editing the same files at once will corrupt each other's work.
2. **One Supabase project** for the hackathon. It's the shared dev DB *and* the demo DB.
   - Dev A invites Dev B to the Supabase org.
3. **Same secrets in both Repls** (Tools → Secrets). Names are in ARCHITECTURE §10.
   - Only the scripts use `SUPABASE_SECRET_KEY`.
   - The deployment's secrets are set separately: Publishing → settings.
4. **Deploys:** only Dev A's Repl deploys, and only from `main`.
5. **Talk:** one chat channel (WhatsApp, Discord or Slack). Post in it every time you:
   - merge to `main`
   - push a migration
   - change a contract

## 2. Branches and merging

- **Branches:** `a/<short-name>` and `b/<short-name>`, e.g. `a/mosque-page`, `b/map`. One branch per task (or 2 small tasks).
- **Start of every task:**
  - Git pane → Pull `main` → create your branch.
  - Tell the agent which task ID it's on (TASKS.md).
- **Before merging:**
  1. Pull `main` into your branch and fix conflicts in your branch, not on `main`.
  2. Run `npm run check`.
  3. Click through your feature in the Replit preview.
- **Merge:** open a PR on GitHub and merge it yourself once `check` is green.
  - The other person skims it within ~30 min; post-merge fixes are fine.
  - Use squash merges to keep history readable. Judges read the commit history.
- **Cadence:** merge **at least twice a day** (around midday and before sleeping). Small PRs beat a giant Saturday merge.
- **Commit messages:** `feat(mosques): public mosque page with OG image`, `fix(map): …`, `chore(seed): …`.

## 3. Database changes (the most dangerous shared surface)

- **Never edit an applied migration.** `20261210000001_init.sql` is frozen.
- **New change = new file:** `supabase/migrations/<YYYYMMDDHHMMSS>_<a|b>_<what>.sql`, e.g. `20261211143000_b_circle_color.sql`.
- **Additive only:** new tables, new columns with defaults, new policies, new functions.
  - No drops, renames or type changes during the hackathon. If you really need one, agree on it in chat first.
- **Order:**
  1. Write the migration.
  2. Add tests to `supabase/tests/rls.test.mjs` for any new table, policy or RPC.
  3. Run `npm run test:db` (it runs all migrations in a real in-memory Postgres).
  4. Apply it to Supabase: `npm run db:push`.
  5. Run `npm run db:types` and commit the regenerated `src/core/database.types.ts`.
  6. Post in chat: *"migration X pushed, pull main after my merge"*.
- **`database.types.ts` conflicts:** never merge it by hand. Take either side, then run `npm run db:types` again.
- **Policies:** never disable RLS to "make it work". If a query returns nothing, the policy is usually right and the query is wrong. Check which user you're logged in as.

## 4. Contracts (do not change without telling the other person)

### 4.1 Routes

Other people's links and notification links depend on these:

| Route | Owner | Used by |
|---|---|---|
| `/mosques/[slug]` | A | B's map popups and discover cards |
| `/lessons/[id]` (id = `lesson_series.id`) | A | B's discover cards, notifications |
| `/manage/mosques/[id]` | A | after claim/create |
| `/circles/[id]` | B | A's `/me` hub |
| `/circles/[id]/students/[studentId]` | B | `progress.new` / `message.new` notification links (hard-coded in SQL) |
| `/join/[code]` | B | invite links |
| `/login?next=<path>` | A | any sign-in gate (B's `/join`, follow button) |

### 4.2 Shared code

| Thing | Owner | Contract |
|---|---|---|
| `src/core/schedule.ts` | A | `nextOccurrences(series, mosqueTimezone, opts?: { from?: Date; count?: number }): Date[]` and `formatOccurrence(date, viewerTz, mosqueTz): string`. B uses it in discover cards and map popups. |
| `src/features/map/components/mosque-map.tsx` | B | `<MosqueMap markers={{id,lat,lng,label,status}[]} center? zoom? onMarkerClick? onMapClick?(lat,lng) renderPopup?(id) />`. A uses it for the pin picker. |
| `src/features/circles/components/my-circles.tsx` | B | `<MyCircles />`, a server component that fetches its own data. A renders it on `/me`. |
| `src/features/lessons/components/lesson-card.tsx` | A | `<LessonCard lesson={SearchLessonsRow} />`. B renders it on discover. Until A ships it, B can use a local card and swap later. |
| `src/features/share/whatsapp-button.tsx` | A | `<WhatsAppShareButton text url />`. B uses it for invites. |
| Notifications | DB triggers | Nobody inserts notifications from app code. A new type = a new trigger in a migration + a row in ARCHITECTURE §7. |
| `src/lib/supabase/*`, `app/layout.tsx`, nav | A | B asks in chat, or opens a tiny PR touching only that. |

### 4.3 Shared-file hotspots and how to avoid conflicts

- **i18n:** one file per feature *per language* (`src/i18n/messages/en/discover.json` + `ar/discover.json`, …). Never one big `en.json`. Every PR adds both languages; Arabic can be machine-drafted and fixed later, but it must not be missing.
- **RTL:** check every new page in Arabic before merging. Use logical classes only. Icons that point (arrows, chevrons) get `rtl:rotate-180`.
- **`package.json` and the lockfile:** if they conflict, accept `main`'s version, re-add your dependency with `npm install <pkg>`, and commit.
- **`components/ui/*` (shadcn):** adding a new component is fine. Don't restyle an existing one; wrap it inside your own feature instead.
- **Nav links:** A adds all routes during A0.5, so B never needs to touch the nav.

## 5. Checkpoints

| When | What |
|---|---|
| **Thu night — Skeleton** | A's foundation is on `main` and deployed. B has merged B0 (scripts, surahs, map component). Both pull `main`. **Seed runs on the live DB.** |
| **Fri night — Checkpoint 1** | Both merge. Deploy. Run the smoke test (§6) steps 1–6. List what's broken and assign it. |
| **Sat 14:00 UTC — Cut-line call** | 10-min call: apply the cut list from TASKS.md if behind. |
| **Sat night — Checkpoint 2 + freeze** | Both merge. Deploy. Run the full smoke test. **Feature freeze.** |
| **Sun midday — Release candidate** | Bug fixes are merged. Re-seed. Full smoke test on phone + laptop. Record the demo from this build. |
| **Sun 20:00 UTC — Submit** | Dev A submits. No merges after the demo is recorded unless something is broken. |

## 6. Smoke test (the demo path) — run on the deployed URL

**Setup:** use two browsers (or one normal + one incognito) so you're logged in as two people at once.

1. **Guest:** open `/` → search "tafsir", pick Thursday → results appear with mosque, time and distance.
2. **Guest:** open `/map` → markers appear around the demo city → a popup shows the next lessons → "View mosque" opens `/mosques/[slug]`.
3. **Guest:** open a lesson → schedule in your time zone → a recording plays → "Share to WhatsApp" opens with the right text and URL.
4. **user@** (browser 1): log in → follow Masjid Al-Noor. **admin@** (browser 2): log in → `/manage` → add a lesson series. **user@**'s bell shows **1** without a refresh → click it → land on the lesson.
5. **admin@:** add a session with a YouTube link → **user@** gets "New recording".
6. **Unclaimed mosque** on the map → "Claim" (as a fresh signup) → lands on the manage page.
7. **teacher@:** `/circles` → Kids Hifz → today's session → attendance and progress for Yusuf → Save.
8. **parent@:** bell shows "New progress for Yusuf" → student page shows the entry → reply in the thread → **teacher@** is notified.
9. **Fresh signup** → open a parent invite link → becomes guardian → sees **only** that child.
10. **Phone:** everything above is usable at 375 px, and "Add to Home Screen" works.
11. **Arabic:** switch to ع → repeat steps 1, 3 and 8 → the layout is RTL, nothing is in English, and no text overlaps.

## 7. When something breaks

- **"It works on my Repl but not deployed":**
  - check the deployment secrets (they're separate)
  - check the Supabase Redirect URLs (the deployed domain must be listed)
  - check `NEXT_PUBLIC_SITE_URL`
- **A query returns empty:** you're probably anon, or not a member. Check RLS with `npm run test:db` and with the matrix in ARCHITECTURE §5.
- **"Invalid Server Actions request":** add the Replit domains to `experimental.serverActions.allowedOrigins` (ARCHITECTURE §10).
- **`db push` can't connect:** use the **Session pooler** connection string, not the direct (IPv6) one.
- **Agent went off the rails:**
  - `git reset --hard origin/<your-branch>` in the shell, or use Replit's checkpoint rollback.
  - Restart the task with a narrower prompt.
  - Don't let the agent "fix" things outside your folders.
