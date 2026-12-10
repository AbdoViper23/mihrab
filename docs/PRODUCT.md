# Mihrab-مِحراب , Muslim Community Platform

> One place that connects Muslims with their mosques, their teachers, and each other.
> Built for the **Ramadan Global Buildathon 2026** (Moonshot track), and planned to continue to production after it.

> **Docs:** [ARCHITECTURE](ARCHITECTURE.md) · [TASKS](TASKS.md) · [INTEGRATION](INTEGRATION.md) · [REPLIT_PROMPTS](REPLIT_PROMPTS.md)

---

## 1. The problem

Mosques run their community on WhatsApp groups, Telegram channels and paper schedules.

- Lesson times get lost in chat noise.
- Recordings and lesson material are buried in old messages and hard to find again.
- Parents have no clear view of how their child is doing in a Quran circle.
- Someone new to an area can't easily find out which lessons are near them, or when.

## 2. What we're building

A community platform, **not** religious social media. It is about 70% organizing real-world community life and 30% social. We don't want a feed full of posts and likes.

It connects:

- **A Muslim with their friends**: small circles that do good deeds together.
- **A mosque with its people**: schedules, announcements, recordings, notifications.
- **A teacher with students and parents**: attendance, progress, notes.
- **People with what's happening near them**: a map, and search by topic and day.

## 3. Core concepts

### Account
- Anyone can **browse as a guest** without signing up: mosques, lessons, the map and the library.
- Signing up unlocks following mosques, joining circles and creating circles.
- One account can hold many roles at once. The same person can be a mosque admin, a teacher of one circle, a member of a friends circle, and the parent in another circle.
  - **Roles belong to the membership, not the account.**

### Mosque
- A public page for a mosque: about, location, schedule, announcements, lesson library, and its circles.
- It has one or more **admins**, who post lesson series, events and announcements.
- **Followers** get notified when something new is posted.
- Mosques are **verified** before they get an official badge, so nobody can impersonate a mosque. For the hackathon this is a manual flag.

### Lesson series and the library
- A series is one recurring lesson. Example: *Tafsir of Surah Yusuf, every Thursday after Isha*.
- Each series records:
  - Sheikh / teacher
  - Topic (Tafsir, Hadith, Fiqh, Seerah, Tajweed, Kids, …)
  - Level and audience
  - Time and place
- After each session, the admin attaches **recording links** (YouTube, SoundCloud, Drive, …) and **files** (PDFs).
- Together these build an organized, searchable archive.
- **We do not host video.** We store links only; hosting video would cost too much.

### Circle (the flexible group)
Any user can create a circle and choose what it is. The creator becomes its admin. Joining is **by invite only**.

| Circle type | What the creator can turn on |
|---|---|
| **Friends circle** | Chat, a shared daily habit with streaks (e.g. read 1 page of Quran), a shared group goal (e.g. 150 pages this week together) |
| **Learning circle** (creator = teacher) | Attendance, progress and grades, notes to parents, materials |

- A circle can be **standalone**: a teacher without a mosque, or a group of friends.
- A circle can also be **linked to a mosque**, and then it shows on the mosque's page.

### Children and parents
- **Children don't have accounts.**
- The teacher adds each child to the circle's roster by name.
- A parent (mother or father) joins the learning circle **on behalf of their child** through a one-time invite link the teacher sends for that child.
- The parent sees that child's attendance, progress and the teacher's notes, and can reply to the teacher.
- The teacher sees only their own students. A parent sees only their own children.

### Quran progress, not just grades
For Quran circles, the teacher records progress by **surah and ayah range**: what was memorized, what was revised, and a rating for tajweed and consistency, plus a free-text note. A single number can't capture memorization.

## 4. Features by priority

**Hackathon scope = P1 (must) + P2 (should).** P3 only if P1 and P2 are done and polished.

### P1 — Core loop (must be in the demo)
- [ ] Sign up / log in (email + password, no email confirmation), one-click demo accounts, plus guest browsing
- [ ] Arabic + English with RTL, language switch in the header
- [ ] Create a mosque page: info, location, admins
- [ ] Lesson series and one-off events / announcements
- [ ] Follow a mosque, with an in-app notifications feed
- [ ] Discover:
  - a map of mosques
  - search and filter lessons by topic, day and audience
- [ ] Lesson library: recordings (links) and files per series, searchable
- [ ] "Share to WhatsApp" button on every lesson and announcement
- [ ] Seeded demo data: several mosques, lessons and recordings, plus a judge test account for each role

### P2 — Learning circles (strongest second story)
- [ ] Teacher creates a learning circle (standalone or linked to a mosque)
- [ ] Teacher adds students by name, then sends each child's parent a one-time invite link; the parent signs in and is linked to that child only
- [ ] Per session: attendance, plus Quran progress (surah/ayah, memorization, revision, rating) and a note
- [ ] Parent view: child's progress history and teacher notes
- [ ] Teacher → parent instructions, and the parent can reply

### P3 — Friends and personal (first thing after the hackathon)
- [ ] Friends circles: invite friends, chat
- [ ] Shared daily habit with a streak, and a group goal (everyone contributes to one total)
- [ ] Personal Quran journey: memorization and revision tracking, optionally shared with a circle
- [ ] Ask & Learn: Q&A inside private circles only; the circle admin or teacher marks an answer as **approved**
- [ ] Web push notifications, add to calendar (.ics)
- [ ] Mobile apps
- [ ] Proper mosque verification flow

### P4 — Long-term vision
- [ ] Volunteer opportunities and shifts posted by mosques
- [ ] Donations, possibly with the LaunchGood API
- [ ] Analytics for mosques (followers, attendance)
- [ ] More languages (Urdu, Turkish, Indonesian, French…)
- [ ] Networks of mosques and academies

## 5. Product principles (decisions already made)

1. **No public chat.** Chat and Q&A live only inside private, invite-only circles that have an admin. In open spaces, wrong religious answers can't be moderated.
2. **No unreviewed AI answers to religious questions.** Approved answers come from teachers or trusted sources.
3. **Streaks encourage, they don't punish.** A missed day is not a measure of someone's faith. Keep the tone gentle.
4. **Be a bridge to WhatsApp, not an enemy of it.** Mosques won't leave WhatsApp overnight. We make sharing to it one tap, and become the organized home that the shared links point to.
5. **Easy for a non-technical mosque admin.** One person on a phone must be able to run the whole mosque page.
6. **Privacy for children.** Minimal data, visible only to the child's parent and teacher.
7. **Arabic + English from day one.** Full RTL for Arabic. A language switch sits in the header, and the choice is remembered. Judges and the team are global, so English is the default; Arabic speakers are the core users.

## 6. Hackathon facts

- **Deadline:** Sun 13 Dec 2026, 11:59 PM EST (= Mon 14 Dec, 04:59 UTC).
  - Commit history must show the project started this week, from a blank repo.
- **Track:** Moonshot.
  - Track description: *"An idea too big for one week, where a working first step shows the way."*
  - Judges ask: *"Does one hard part really work, and is the idea worth chasing?"*
- **All judges score 1–5 on:**
  - Useful
  - Works
  - Clear demo
  - Creative
  - The track question
- **Submit:**
  - A live link
  - A public repo
  - A judge test account (email and password)
  - A YouTube demo of 4 minutes or less (unlisted is fine)
  - Short notes on who it's for and why
  - The tools used, including AI tools
- **Bonus awards:** Best Design, and Best Social Reach (share publicly and report the numbers).

### Demo story (≈4 min)
1. **The problem (20s):** a messy mosque WhatsApp group, with a lost recording.
2. **Mosque admin (60s):** creates a mosque page, posts a weekly Tafsir series, attaches last week's recording.
3. **A newcomer (60s):** opens the map, searches "Tafsir, Thursday", finds the lesson, follows the mosque, gets the notification, plays the recording from the library.
4. **Teacher and parent (60s):** the teacher records today's hifz progress; the parent sees it and the teacher's note.
5. **The vision (40s):**
   - Friends circles with shared goals, then volunteering, donations and a network of mosques.
   - *This week we built the first step.*

## 7. Open questions
- How a mosque gets verified in production (documents? a known contact? community vouching?).
- Exactly which progress fields a Quran teacher wants. Ask 1–2 real teachers.
- Whether a mosque can make some of its lessons follower-only or private.
