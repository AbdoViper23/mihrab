# Mihrab — social-app UI redesign (design)

Date: 2026-12-13 · Branch: `ui/social-redesign` (stacked on `perf/fast-navigation`) · Status: approved by the owner (2026-12-13) — sans titles (no serif), recommendations accepted

## Intent

The owner rejected the current UI ("same design", generic) and wants Mihrab to look and behave like a mainstream social app — the Instagram / Facebook / TikTok stereotype that people already know (Jakob's law) — "but for mosques". It ships for the Ramadan Global Buildathon today, so the redesign must reach the demo paths judges use, in English and Arabic, on phones and desktop.

The look was chosen from four clickable mockups (`design/concepts/index.html`). The approved reference is **`design/concepts/concept-final.html`**:

- **Home feed** = concept A ("Clean", Instagram-like).
- **Mosque profile** = concept C's dark hero on top (back + name bar, avatar framed by the dotted mihrab arch with the gold dot, name + verified, area, three centred stats, gold Follow + round WhatsApp / Directions buttons, centred bio), then concept D from the content tabs down (Posts / Lessons / Recordings / Circles; timetable-style "This week"; recordings; circles).
- **Activity** = concept D (type-icon column, small avatar, bold actor name, time, unread dot; New / Earlier).
- **Explore, Me, tab bar** = concept A.

## Goals

- Every screen judges see uses the new system: shell/navigation, home feed, explore, mosque profile, lesson page, activity, me, library, map, auth. Circles and manage pages get the new tokens and headers, keeping their current structure.
- Instant-feeling navigation (keep the perf branch's fixes; skeletons only where loads take > 1 s).
- Full parity in Arabic (RTL) and English; 375 px phones up to desktop.

## Non-goals

- No likes, comments or view counts (needs new tables; out of scope for a UI-only branch). Post actions are the ones that work today: Watch, Save (local, per device), Share, Add to calendar (events, .ics download), Remind me / Follow.
- No schema or migration changes. New reads only, in `src/core`.
- No dark mode for the whole app (only the profile hero is dark).

## Anti-goals (would make it a failure even if it works)

- Looking like "the old design with new colours" — the owner must see the mockup on screen.
- Fake data (counts, durations) presented as real.
- A slower app than `perf/fast-navigation`.

## Design system (from the research and the mockups)

- **Font:** Readex Pro (`next/font/google`, subsets latin + arabic, weights 400/500/600) for all UI in both languages. Optional serif titles (Newsreader / Noto Naskh Arabic) only if the owner picks "serif titles" in the mockup.
- **Icons:** Phosphor (`@phosphor-icons/react`, SSR entry for server components) replaces lucide-react in redesigned screens. Regular at rest, Fill when active/toggled; 24 px (26 px in the tab bar); one family, one weight. Mirror only directional icons in RTL.
- **Colour:** white canvas `#FFFFFF`; ink navy `#1B2A4A`; secondary `#687083`; hairlines `#EFEFEF`; gold `#D4A017` only as rings, badges, fills with navy content (never text/thin icons on white — 2.4:1); profile hero `#0B1220` / `#131D33` with ivory `#F7F3EA` text and the gold Follow button. Colour otherwise comes from content (YouTube thumbnails).
- **Shape/space:** 4/8 pt grid; media 0 radius edge-to-edge on mobile, 12 inside columns; avatars and pills full; buttons 8; inputs 10. No shadows except the profile hero → page transition and popovers.
- **Avatars:** mosque monogram (initials on a navy-tinted circle); story ring gold gradient when the mosque posted in the last 7 days, grey otherwise.

## Information architecture

| Tab (mobile bottom bar, no labels) | Route | Content |
|---|---|---|
| Home | `/` | Stories row (followed mosques; for guests, most-followed claimed mosques) · Following / For you · feed |
| Explore | `/explore` | Today's discover page (search, topic chips, day picker, near-me, results), plus entries to Map and Library |
| Activity | `/notifications` | Concept D list, realtime badge |
| Me | `/me` (guest → `/login`) | Concept A "me": following, circles, manage, settings (language) |

- `/` with the old discover query params (`q`, `topic`, `day`, `audience`, `lat`, `lng`) redirects to `/explore?…` so existing links keep working.
- Desktop (≥ md): Instagram-web layout — left sidebar with logo and labelled items (same 4 + Map, Library), centred content column (~630 px); on xl a right rail with "This week near you" and suggested mosques.
- Mosque profile `/mosques/[slug]`, lesson `/lessons/[id]`, library `/library`, map `/map` keep their routes.

## Data (read-only, `src/core/feed.ts`)

- `getFeed(db, { mosqueIds | null, limit })` → merged, time-sorted items of 4 kinds from existing tables: recordings (`resources` kind=recording + series + mosque), new lesson series, posts (announcement/event). ≤ 3 parallel queries; RLS applies.
- `getStoryMosques(db, userId | null)` → followed mosques (or top claimed by follower_count for guests) with `fresh` = any series/post/recording in the last 7 days.
- YouTube thumbnail from the recording URL (`i.ytimg.com/vi/<id>/hqdefault.jpg`) via `next/image` remotePatterns.

## Constraints

- Repo rules (`replit.md`): strings in both `en` and `ar` JSON; logical direction classes only; reads in `src/core` (no Next imports) with tests for pure logic; writes via existing Server Actions; every page has loading / empty / error states; works at 375 px.
- `npm run check` and `npm run build` pass; en/ar key parity.
- Fewer than 10 commits on the branch in total.

## Decisions settled after the builder check (builder's calls, owner may override)

1. **Add to calendar / Remind me** become one real action: download an `.ics` file. A lesson series gets a weekly `RRULE` in the mosque's time zone (`TZID`), an event gets a single `VEVENT`. Built as a pure, unit-tested `src/core/ics.ts`. No fake "reminder" toggles.
2. **Save** keeps a snapshot (kind, title, thumbnail, link, mosque, saved-at) in `localStorage` per device. "Me" gets a **Saved** section listing them, so the button has a visible result. The top-bar shortcut in concept A's home opens that section.
3. **Explore** = today's discover feature set (search, topic chips, day picker, audience, near me, results), restyled in concept A's language, with a row of suggested mosques and two entry tiles (Map, Library) on top. `/` with old discover params redirects to `/explore?…`.
4. **For you** = latest items from claimed/verified mosques (not the OSM-imported unclaimed ones), limit 30. **Following** = followed mosques. Guests see For you only, with a sign-in prompt in place of Following.
5. **Commits:** the branch's own commits (excluding the 2 from `perf/fast-navigation`) stay ≤ 6.
6. **Order if time runs short:** shell + home + mosque profile + lesson page + activity + explore first; then me (with Saved), library, map, auth; circles and manage get tokens/headers only.
7. **Serif titles:** owner chose the recommendation — no serif; Readex Pro everywhere.

## Owner's additions at approval

- **Map entry points must be obvious** so people find nearby mosques: a Map tile on Explore, a "Near me" control in Explore's filters, a map button in the home top bar, the Map item in the desktop sidebar, and a Directions button on the mosque profile. `/map` itself becomes full-screen with floating controls (search, city chips, "Locate me").
- **Circles are fully redesigned, not just re-tokened:** the circles list (my circles as social cards), the create flow (choose **friends circle** vs **learning circle (teacher ↔ students/parents)**, then the existing settings as clear toggles — chat on/off, attendance, progress, **grades** on/off, parent notes — mapped to `circles.settings`), circle detail tabs (members/roster, today's session, progress, chat when enabled), the student page and the join page. Uses the existing `create_circle` RPC and actions; no schema changes.
- "The whole UI ready": every route gets the new system, including manage pages (new headers, cards, tabs, inputs) and auth.

## Left to the builder

Component breakdown, exact skeletons, how far to migrate remaining lucide icons in deep admin forms (may stay lucide where untouched), desktop right-rail contents ordering, and animation details.
