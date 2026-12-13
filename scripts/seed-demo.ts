/**
 * Idempotent demo data seed script for Mihrab (Task B0.3).
 *
 * Uses SUPABASE_SECRET_KEY (service role) to insert rows directly, including
 * membership, guardian, and author_id fields. Safe to run multiple times —
 * re-running produces the exact same row counts.
 *
 * Usage:
 *   npm run seed
 *
 * Required env vars:
 *   NEXT_PUBLIC_SUPABASE_URL
 *   SUPABASE_SECRET_KEY
 *   DEMO_PASSWORD
 */

import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import WebSocket from 'ws';
import type { Database } from '../src/core/database.types';

type LessonTopic =
  | 'quran'
  | 'tafsir'
  | 'hadith'
  | 'fiqh'
  | 'aqeedah'
  | 'seerah'
  | 'tajweed'
  | 'arabic'
  | 'family'
  | 'general';

type LessonAudience = 'everyone' | 'men' | 'women' | 'youth' | 'kids';
type LessonLevel = 'all' | 'beginner' | 'intermediate' | 'advanced';
type AttendanceStatus = 'present' | 'absent' | 'late' | 'excused';
type ProgressKind = 'memorization' | 'revision';

interface DemoUserSpec {
  key: 'admin' | 'teacher' | 'parent' | 'user';
  email: string;
  displayName: string;
}

interface MosqueSpec {
  key: 'alnoor' | 'alrahmah' | 'alhuda';
  slug: string;
  name: string;
  description: string;
  address: string;
  city: string;
  country_code: string;
  timezone: string;
  lat: number;
  lng: number;
}

interface SessionSpec {
  session_date: string;
  title: string;
  summary: string;
  recordingTitle: string;
  recordingUrl: string;
}

interface SeriesSpec {
  mosqueKey: MosqueSpec['key'];
  title: string;
  description: string;
  teacher_name: string;
  topic: LessonTopic;
  audience: LessonAudience;
  level: LessonLevel;
  days_of_week: number[];
  start_time: string;
  duration_minutes: number;
  location_note: string;
  sessions: SessionSpec[];
}

interface PostSpec {
  mosqueKey: MosqueSpec['key'];
  kind: 'announcement' | 'event';
  title: string;
  body: string;
  starts_at?: string;
  ends_at?: string;
}

const DEMO_USERS: readonly DemoUserSpec[] = [
  { key: 'admin', email: 'admin@mihrab.demo', displayName: 'Imam Kareem' },
  { key: 'teacher', email: 'teacher@mihrab.demo', displayName: 'Ustadh Tariq' },
  { key: 'parent', email: 'parent@mihrab.demo', displayName: 'Umm Yusuf' },
  { key: 'user', email: 'user@mihrab.demo', displayName: 'Omar Hassan' },
];

const MOSQUES: readonly MosqueSpec[] = [
  {
    key: 'alnoor',
    slug: 'masjid-al-noor-cairo',
    name: 'Masjid Al-Noor',
    description:
      'A welcoming neighborhood mosque in downtown Cairo hosting weekly tafsir, tajweed, and family circles.',
    address: '14 Al-Tahrir St, Downtown',
    city: 'Cairo',
    country_code: 'EG',
    timezone: 'Africa/Cairo',
    lat: 30.0444,
    lng: 31.2357,
  },
  {
    key: 'alrahmah',
    slug: 'masjid-al-rahmah-cairo',
    name: 'Masjid Al-Rahmah',
    description:
      'Community masjid in Nasr City with structured fiqh, hadith, and Arabic study circles.',
    address: '28 Abbas El-Akkad St, Nasr City',
    city: 'Cairo',
    country_code: 'EG',
    timezone: 'Africa/Cairo',
    lat: 30.0626,
    lng: 31.335,
  },
  {
    key: 'alhuda',
    slug: 'masjid-al-huda-toronto',
    name: 'Masjid Al-Huda',
    description:
      'Serving Greater Toronto families with evening lectures, weekend youth programs, and Quran circles.',
    address: '215 Dundas St E',
    city: 'Toronto',
    country_code: 'CA',
    timezone: 'America/Toronto',
    lat: 43.6532,
    lng: -79.3832,
  },
];

// Real public YouTube lectures. Every id was checked against YouTube oEmbed (HTTP 200).
const YT = {
  tafsirYusuf1: 'https://www.youtube.com/watch?v=r3ak4q52Cmg',
  tafsirYusuf2: 'https://www.youtube.com/watch?v=WVYhlIjH7dc',
  tafsirYusuf3: 'https://www.youtube.com/watch?v=5JAuXV-kXVs',
  tajweed1: 'https://www.youtube.com/watch?v=-XqlPjTbwME',
  tajweed2: 'https://www.youtube.com/watch?v=gbwEvXiDqtM',
  seerah1: 'https://www.youtube.com/watch?v=nIpG-3Fvk4c',
  seerah2: 'https://www.youtube.com/watch?v=_4VYHZ1vYZc',
  seerah3: 'https://www.youtube.com/watch?v=VOUp3ZZ9t3A',
  hadith1: 'https://www.youtube.com/watch?v=VYWlWSS8kYg',
  hadith2: 'https://www.youtube.com/watch?v=YgOylIvf-QI',
  fiqh1: 'https://www.youtube.com/watch?v=P29LMOHhpjE',
  fiqh2: 'https://www.youtube.com/watch?v=2ZEmsdEOpbk',
  aqeedah1: 'https://www.youtube.com/watch?v=DKMW5YcjsDs',
  aqeedah2: 'https://www.youtube.com/watch?v=fiVuJXwitws',
  arabic1: 'https://www.youtube.com/watch?v=9cG88mQDVBY',
  arabic2: 'https://www.youtube.com/watch?v=kWUrA4Y5s4o',
  family1: 'https://www.youtube.com/watch?v=dqQ_hTtIhQw',
  family2: 'https://www.youtube.com/watch?v=GTHrhNvVZxs',
  quran1: 'https://www.youtube.com/watch?v=A5oQnNP0DR8',
  quran2: 'https://www.youtube.com/watch?v=oEbnnz0UHug',
  juzDuhaa: 'https://www.youtube.com/watch?v=eOoCfnN3k5M',
  juzAsr: 'https://www.youtube.com/watch?v=mHhcKzlM2vk',
  kahf1: 'https://www.youtube.com/watch?v=1fgEjiJCI5E',
  kahf2: 'https://www.youtube.com/watch?v=Jmok-FO2bVg',
  kahf3: 'https://www.youtube.com/watch?v=e5n3X0nIQQ0',
  kidsFil: 'https://www.youtube.com/watch?v=8Y4L77zwN4U',
  kidsQuraysh: 'https://www.youtube.com/watch?v=zAM1-lHPXEQ',
  seerahHijrah: 'https://www.youtube.com/watch?v=utKZzIWZ0I4',
  seerahCharter: 'https://www.youtube.com/watch?v=VB7cY3ZGiqA',
  transactions1: 'https://www.youtube.com/watch?v=jpvkZSHZYBY',
  transactions2: 'https://www.youtube.com/watch?v=7l2WT8wm5zo',
  adhkar: 'https://www.youtube.com/watch?v=TtPk9vJkrXo',
  gratitude: 'https://www.youtube.com/watch?v=K4_HypaKssY',
};

const LESSON_SERIES: readonly SeriesSpec[] = [
  // Masjid Al-Noor (Cairo) — 5 series
  {
    mosqueKey: 'alnoor',
    title: 'Tafsir of Surah Yusuf',
    description:
      'Verse-by-verse reflection on Surah Yusuf focusing on patience, trust in Allah, and family resilience.',
    teacher_name: 'Sheikh Ahmad Al-Mansour',
    topic: 'tafsir',
    audience: 'everyone',
    level: 'all',
    days_of_week: [4], // Thursday
    start_time: '19:30',
    duration_minutes: 60,
    location_note: 'Main prayer hall (sisters balcony open)',
    sessions: [
      {
        session_date: '2026-11-26',
        title: 'Ep. 1 — The Dream of Yusuf (12:1–10)',
        summary: 'Introduction to Surah Yusuf and lessons from the opening verses.',
        recordingTitle: 'Tafsir Surah Yusuf — Ep. 1 Recording',
        recordingUrl: YT.tafsirYusuf1,
      },
      {
        session_date: '2026-12-03',
        title: 'Ep. 2 — Patience in Trial (12:11–22)',
        summary: 'Ya‘qub’s beautiful patience and the turning point in Yusuf’s journey.',
        recordingTitle: 'Tafsir Surah Yusuf — Ep. 2 Recording',
        recordingUrl: YT.tafsirYusuf2,
      },
      {
        session_date: '2026-12-10',
        title: 'Ep. 3 — Steadfastness & Integrity (12:23–35)',
        summary: 'Holding firm to faith under pressure.',
        recordingTitle: 'Tafsir Surah Yusuf — Ep. 3 Recording',
        recordingUrl: YT.tafsirYusuf3,
      },
    ],
  },
  {
    mosqueKey: 'alnoor',
    title: 'Foundations of Tajweed',
    description: 'Practical articulation points (makharij) and rules of noon sakinah and tanween.',
    teacher_name: 'Qari Mahmoud El-Sayed',
    topic: 'tajweed',
    audience: 'everyone',
    level: 'beginner',
    days_of_week: [1, 3], // Mon, Wed
    start_time: '18:15',
    duration_minutes: 45,
    location_note: 'Classroom B',
    sessions: [
      {
        session_date: '2026-12-02',
        title: 'Session 1 — Throat Letters & Makharij',
        summary: 'Overview of the five main articulation areas.',
        recordingTitle: 'Tajweed Session 1 — Makharij',
        recordingUrl: YT.tajweed1,
      },
      {
        session_date: '2026-12-07',
        title: 'Session 2 — Rules of Noon Sakinah',
        summary: 'Izhar, Idgham, Iqlab, and Ikhfa with Mushaf practice.',
        recordingTitle: 'Tajweed Session 2 — Noon Sakinah',
        recordingUrl: YT.tajweed2,
      },
    ],
  },
  {
    mosqueKey: 'alnoor',
    title: 'Stories from the Seerah for Youth',
    description: 'Interactive lessons from the Makkan and Madinan periods tailored for teens.',
    teacher_name: 'Ustadh Tariq Nabil',
    topic: 'seerah',
    audience: 'youth',
    level: 'all',
    days_of_week: [5], // Friday
    start_time: '17:00',
    duration_minutes: 50,
    location_note: 'Youth lounge, 2nd floor',
    sessions: [
      {
        session_date: '2026-11-27',
        title: 'Part 1 — The First Revelation',
        summary: 'Life in Makkah before prophethood and the cave of Hira.',
        recordingTitle: 'Seerah for Youth — Part 1',
        recordingUrl: YT.seerah1,
      },
      {
        session_date: '2026-12-04',
        title: 'Part 2 — The Companions in Dar Al-Arqam',
        summary: 'How the early Muslims built character and brotherhood.',
        recordingTitle: 'Seerah for Youth — Part 2',
        recordingUrl: YT.seerah2,
      },
    ],
  },
  {
    mosqueKey: 'alnoor',
    title: 'Sisters Quran Reflection Circle',
    description: 'Weekly reflection and recitation practice in Juz Amma and Juz Tabarak.',
    teacher_name: 'Ustadha Fatima Zahra',
    topic: 'quran',
    audience: 'women',
    level: 'all',
    days_of_week: [2], // Tuesday
    start_time: '10:30',
    duration_minutes: 60,
    location_note: 'Sisters hall',
    sessions: [
      {
        session_date: '2026-12-01',
        title: 'Surah Al-Mulk — Reflections on Creation',
        summary: 'Recitation review and key themes of Surah Al-Mulk.',
        recordingTitle: 'Surah Al-Mulk Reflection',
        recordingUrl: YT.quran1,
      },
      {
        session_date: '2026-12-08',
        title: 'Surah Al-Qalam — Character of the Prophet',
        summary: 'Discussion of verses 1–16 and practical takeaways.',
        recordingTitle: 'Surah Al-Qalam Reflection',
        recordingUrl: YT.quran2,
      },
    ],
  },
  {
    mosqueKey: 'alnoor',
    title: 'Forty Hadith of Imam Al-Nawawi',
    description: 'Core prophetic traditions covering sincerity, worship, and everyday ethics.',
    teacher_name: 'Sheikh Kareem Mansour',
    topic: 'hadith',
    audience: 'men',
    level: 'intermediate',
    days_of_week: [0], // Sunday
    start_time: '20:00',
    duration_minutes: 60,
    location_note: 'Main prayer hall',
    sessions: [
      {
        session_date: '2026-11-29',
        title: 'Hadith 1 — Actions are by Intentions',
        summary: 'Context, narrators, and practical rulings on niyyah.',
        recordingTitle: 'Nawawi 40 — Hadith 1',
        recordingUrl: YT.hadith1,
      },
      {
        session_date: '2026-12-06',
        title: 'Hadith 2 — Hadith of Jibril',
        summary: 'Islam, Iman, and Ihsan explained clearly.',
        recordingTitle: 'Nawawi 40 — Hadith 2',
        recordingUrl: YT.hadith2,
      },
    ],
  },

  // Masjid Al-Rahmah (Cairo) — 5 series
  {
    mosqueKey: 'alrahmah',
    title: 'Fiqh of Purification & Prayer',
    description: 'Step-by-step rulings of wudu, ghusl, and salah with Q&A.',
    teacher_name: 'Dr. Hassan El-Banna',
    topic: 'fiqh',
    audience: 'everyone',
    level: 'beginner',
    days_of_week: [1], // Monday
    start_time: '19:00',
    duration_minutes: 60,
    location_note: 'Main hall',
    sessions: [
      {
        session_date: '2026-11-30',
        title: 'Lesson 1 — Essentials of Wudu',
        summary: 'Obligatory acts and sunnahs of ablution.',
        recordingTitle: 'Fiqh of Worship — Lesson 1',
        recordingUrl: YT.fiqh1,
      },
      {
        session_date: '2026-12-07',
        title: 'Lesson 2 — Pillars of Salah',
        summary: 'Distinguishing pillars, obligations, and sunnahs in prayer.',
        recordingTitle: 'Fiqh of Worship — Lesson 2',
        recordingUrl: YT.fiqh2,
      },
    ],
  },
  {
    mosqueKey: 'alrahmah',
    title: 'Tafsir of Short Surahs (Juz Amma)',
    description: 'Deepening understanding of the surahs we recite every day in prayer.',
    teacher_name: 'Sheikh Ibrahim Khalil',
    topic: 'tafsir',
    audience: 'everyone',
    level: 'all',
    days_of_week: [4], // Thursday
    start_time: '20:15',
    duration_minutes: 50,
    location_note: 'Main hall',
    sessions: [
      {
        session_date: '2026-12-03',
        title: 'Surah Ad-Duhaa & Ash-Sharh',
        summary: 'Comfort, gratitude, and hope in times of difficulty.',
        recordingTitle: 'Juz Amma Tafsir — Ad-Duhaa',
        recordingUrl: YT.juzDuhaa,
      },
      {
        session_date: '2026-12-10',
        title: 'Surah Al-Asr — The Path to Success',
        summary: 'The four qualities that protect humanity from loss.',
        recordingTitle: 'Juz Amma Tafsir — Al-Asr',
        recordingUrl: YT.juzAsr,
      },
    ],
  },
  {
    mosqueKey: 'alrahmah',
    title: 'Arabic for Quran Readers',
    description: 'Essential Quranic vocabulary and basic grammar for non-specialists.',
    teacher_name: 'Ustadh Rami Adel',
    topic: 'arabic',
    audience: 'everyone',
    level: 'beginner',
    days_of_week: [3], // Wednesday
    start_time: '18:30',
    duration_minutes: 60,
    location_note: 'Library room',
    sessions: [
      {
        session_date: '2026-12-02',
        title: 'Lesson 1 — Root Letters & Patterns',
        summary: 'Recognizing three-letter roots across common Quranic words.',
        recordingTitle: 'Quranic Arabic — Lesson 1',
        recordingUrl: YT.arabic1,
      },
      {
        session_date: '2026-12-09',
        title: 'Lesson 2 — Nominal & Verbal Sentences',
        summary: 'Reading Surah Al-Fatihah with grammatical awareness.',
        recordingTitle: 'Quranic Arabic — Lesson 2',
        recordingUrl: YT.arabic2,
      },
    ],
  },
  {
    mosqueKey: 'alrahmah',
    title: 'Prophetic Parenting & Family Harmony',
    description: 'Practical guidance from the Sunnah on raising confident, compassionate children.',
    teacher_name: 'Dr. Nadia El-Masry',
    topic: 'family',
    audience: 'everyone',
    level: 'all',
    days_of_week: [6], // Saturday
    start_time: '16:30',
    duration_minutes: 60,
    location_note: 'Community hall',
    sessions: [
      {
        session_date: '2026-11-28',
        title: 'Part 1 — Mercy in the Home',
        summary: 'How the Prophet interacted with children and grandchildren.',
        recordingTitle: 'Prophetic Parenting — Part 1',
        recordingUrl: YT.family1,
      },
      {
        session_date: '2026-12-05',
        title: 'Part 2 — Building Daily Habits Together',
        summary: 'Gentle routines for prayer and Quran at home.',
        recordingTitle: 'Prophetic Parenting — Part 2',
        recordingUrl: YT.family2,
      },
    ],
  },
  {
    mosqueKey: 'alrahmah',
    title: 'Names & Attributes of Allah',
    description: 'Knowing Allah through His beautiful names and living by their meanings.',
    teacher_name: 'Sheikh Ibrahim Khalil',
    topic: 'aqeedah',
    audience: 'everyone',
    level: 'intermediate',
    days_of_week: [2], // Tuesday
    start_time: '19:45',
    duration_minutes: 55,
    location_note: 'Main hall',
    sessions: [
      {
        session_date: '2026-12-01',
        title: 'Ar-Rahman & Ar-Rahim',
        summary: 'Understanding divine mercy in scripture and daily life.',
        recordingTitle: 'Names of Allah — Ar-Rahman',
        recordingUrl: YT.aqeedah1,
      },
      {
        session_date: '2026-12-08',
        title: 'Al-Latif & Al-Khabir',
        summary: 'Trusting Allah’s subtle care and wisdom.',
        recordingTitle: 'Names of Allah — Al-Latif',
        recordingUrl: YT.aqeedah2,
      },
    ],
  },

  // Masjid Al-Huda (Toronto) — 5 series
  {
    mosqueKey: 'alhuda',
    title: 'Evening Tafsir: Surah Al-Kahf',
    description: 'Weekly reflection on the four stories of Surah Al-Kahf and modern trials.',
    teacher_name: 'Imam Bilal Siddiqui',
    topic: 'tafsir',
    audience: 'everyone',
    level: 'all',
    days_of_week: [4], // Thursday
    start_time: '19:30',
    duration_minutes: 60,
    location_note: 'Main Musalla',
    sessions: [
      {
        session_date: '2026-11-26',
        title: 'Part 1 — The Youth of the Cave',
        summary: 'Protecting faith in a challenging environment.',
        recordingTitle: 'Surah Al-Kahf — Part 1',
        recordingUrl: YT.kahf1,
      },
      {
        session_date: '2026-12-03',
        title: 'Part 2 — The Two Gardens',
        summary: 'Gratitude versus arrogance in blessings and wealth.',
        recordingTitle: 'Surah Al-Kahf — Part 2',
        recordingUrl: YT.kahf2,
      },
      {
        session_date: '2026-12-10',
        title: 'Part 3 — Musa and Al-Khidr',
        summary: 'Humility in seeking knowledge.',
        recordingTitle: 'Surah Al-Kahf — Part 3',
        recordingUrl: YT.kahf3,
      },
    ],
  },
  {
    mosqueKey: 'alhuda',
    title: 'Weekend Kids Quran & Stories',
    description: 'Fun, gentle Quran memorization and stories of the prophets for ages 6–10.',
    teacher_name: 'Ustadha Maryam Patel',
    topic: 'quran',
    audience: 'kids',
    level: 'beginner',
    days_of_week: [6], // Saturday
    start_time: '11:00',
    duration_minutes: 60,
    location_note: 'Room 102',
    sessions: [
      {
        session_date: '2026-11-28',
        title: 'Surah Al-Fil & Story of the Elephant',
        summary: 'Memorization practice and storytelling.',
        recordingTitle: 'Kids Quran — Surah Al-Fil',
        recordingUrl: YT.kidsFil,
      },
      {
        session_date: '2026-12-05',
        title: 'Surah Quraysh & Gratitude',
        summary: 'Reviewing Surah Al-Fil and learning Surah Quraysh.',
        recordingTitle: 'Kids Quran — Surah Quraysh',
        recordingUrl: YT.kidsQuraysh,
      },
    ],
  },
  {
    mosqueKey: 'alhuda',
    title: 'Living the Seerah in the West',
    description: 'Applying prophetic wisdom to work, community service, and citizenship.',
    teacher_name: 'Imam Bilal Siddiqui',
    topic: 'seerah',
    audience: 'everyone',
    level: 'all',
    days_of_week: [5], // Friday
    start_time: '20:00',
    duration_minutes: 55,
    location_note: 'Main Musalla',
    sessions: [
      {
        session_date: '2026-11-27',
        title: 'Building Community in Madinah',
        summary: 'The first steps of the Prophet upon arriving in Madinah.',
        recordingTitle: 'Living the Seerah — Madinah',
        recordingUrl: YT.seerahHijrah,
      },
      {
        session_date: '2026-12-04',
        title: 'The Charter of Madinah',
        summary: 'Justice, neighborliness, and shared civic responsibility.',
        recordingTitle: 'Living the Seerah — Charter',
        recordingUrl: YT.seerahCharter,
      },
    ],
  },
  {
    mosqueKey: 'alhuda',
    title: 'Fiqh of Everyday Transactions',
    description: 'Clear principles of halal income, contracts, and ethical finance.',
    teacher_name: 'Sheikh Yusuf Rahman',
    topic: 'fiqh',
    audience: 'everyone',
    level: 'intermediate',
    days_of_week: [2], // Tuesday
    start_time: '19:00',
    duration_minutes: 60,
    location_note: 'Multipurpose room',
    sessions: [
      {
        session_date: '2026-12-01',
        title: 'Principles of Fair Trade in Islam',
        summary: 'Honesty, clarity, and mutual consent in contracts.',
        recordingTitle: 'Fiqh of Transactions — Ep. 1',
        recordingUrl: YT.transactions1,
      },
      {
        session_date: '2026-12-08',
        title: 'Common Modern Questions & Q&A',
        summary: 'Practical scenarios for professionals and small businesses.',
        recordingTitle: 'Fiqh of Transactions — Ep. 2',
        recordingUrl: YT.transactions2,
      },
    ],
  },
  {
    mosqueKey: 'alhuda',
    title: 'Community Reflection & Dhikr',
    description: 'A calm Sunday morning gathering for remembrance, gratitude, and tea.',
    teacher_name: 'Imam Bilal Siddiqui',
    topic: 'general',
    audience: 'everyone',
    level: 'all',
    days_of_week: [0], // Sunday
    start_time: '09:30',
    duration_minutes: 45,
    location_note: 'Main Musalla',
    sessions: [
      {
        session_date: '2026-11-29',
        title: 'Morning Adhkar & Barakah in Time',
        summary: 'Starting the week with prophetic supplications.',
        recordingTitle: 'Sunday Reflection — Morning Adhkar',
        recordingUrl: YT.adhkar,
      },
      {
        session_date: '2026-12-06',
        title: 'Gratitude in Every Season',
        summary: 'Short reminder followed by community breakfast.',
        recordingTitle: 'Sunday Reflection — Gratitude',
        recordingUrl: YT.gratitude,
      },
    ],
  },
];

const POSTS: readonly PostSpec[] = [
  {
    mosqueKey: 'alnoor',
    kind: 'announcement',
    title: 'Winter Schedule Update — Isha & Evening Lessons',
    body: 'Starting this week, Isha iqamah is at 19:00 and all Thursday Tafsir lessons begin promptly at 19:30 in the main hall. Recordings will be uploaded to the lesson library each Friday.',
  },
  {
    mosqueKey: 'alrahmah',
    kind: 'announcement',
    title: 'New Sisters & Youth Study Rooms Now Open',
    body: 'Alhamdulillah, renovations on the second-floor study rooms are complete. Please check individual lesson pages for updated room notes.',
  },
  {
    mosqueKey: 'alnoor',
    kind: 'event',
    title: 'Community Fajr & Breakfast Gathering',
    body: 'Join neighbors and families after Fajr prayer this Saturday for a short reminder by Sheikh Ahmad followed by tea and warm ful & falafel.',
    starts_at: '2026-12-19T03:30:00Z',
    ends_at: '2026-12-19T05:30:00Z',
  },
];

async function ensureAuthUser(
  supabase: SupabaseClient,
  spec: DemoUserSpec,
  password: string,
): Promise<string> {
  // Check existing users first so createUser is skipped when present
  let page = 1;
  while (true) {
    const { data, error } = await supabase.auth.admin.listUsers({
      page,
      perPage: 200,
    });
    if (error) {
      throw new Error(`Failed listing users: ${error.message}`);
    }
    const existing = data.users.find(
      (u) => u.email?.toLowerCase() === spec.email.toLowerCase(),
    );
    if (existing) {
      return existing.id;
    }
    if (data.users.length < 200) break;
    page++;
  }

  const { data, error } = await supabase.auth.admin.createUser({
    email: spec.email,
    password,
    email_confirm: true,
    user_metadata: { display_name: spec.displayName },
  });

  if (error || !data.user) {
    throw new Error(`Failed creating user ${spec.email}: ${error?.message}`);
  }

  return data.user.id;
}

async function seedUserNotifications(
  supabase: SupabaseClient,
  userId: string,
  mosqueIds: string[],
): Promise<void> {
  const { data: mosques, error: mErr } = await supabase
    .from('mosques')
    .select('id, name, slug')
    .in('id', mosqueIds);
  if (mErr || !mosques) throw new Error(`Lookup followed mosques failed: ${mErr?.message}`);
  const mosqueById = new Map(mosques.map((m) => [m.id, m]));

  const { data: series, error: sErr } = await supabase
    .from('lesson_series')
    .select('id, title, mosque_id')
    .in('mosque_id', mosqueIds)
    .order('created_at', { ascending: false })
    .limit(2);
  if (sErr) throw new Error(`Lookup series for notifications failed: ${sErr.message}`);

  const { data: posts, error: pErr } = await supabase
    .from('posts')
    .select('id, title, body, mosque_id')
    .in('mosque_id', mosqueIds)
    .order('created_at', { ascending: false })
    .limit(1);
  if (pErr) throw new Error(`Lookup posts for notifications failed: ${pErr.message}`);

  const seriesIds = (series ?? []).map((s) => s.id);
  const { data: recordings, error: rErr } = seriesIds.length
    ? await supabase
        .from('resources')
        .select('id, title, series_id')
        .in('series_id', seriesIds)
        .eq('kind', 'recording')
        .order('created_at', { ascending: false })
        .limit(1)
    : { data: [], error: null };
  if (rErr) throw new Error(`Lookup recordings for notifications failed: ${rErr.message}`);

  const hour = 60 * 60 * 1000;
  const now = Date.now();
  type NotificationInsert = Database['public']['Tables']['notifications']['Insert'];
  const rows: NotificationInsert[] = [];

  const recording = recordings?.[0];
  const recordingSeries = recording ? series?.find((s) => s.id === recording.series_id) : null;
  if (recording && recordingSeries) {
    rows.push({
      user_id: userId,
      type: 'recording.new',
      title: `New recording: ${recordingSeries.title}`,
      body: recording.title,
      link: `/lessons/${recordingSeries.id}`,
      data: {
        series_id: recordingSeries.id,
        resource_id: recording.id,
        series_title: recordingSeries.title,
        title: recording.title,
      },
      created_at: new Date(now - 2 * hour).toISOString(),
    });
  }

  const post = posts?.[0];
  const postMosque = post ? mosqueById.get(post.mosque_id) : null;
  if (post && postMosque) {
    rows.push({
      user_id: userId,
      type: 'post.new',
      title: `${postMosque.name}: ${post.title}`,
      body: (post.body ?? '').slice(0, 200),
      link: `/mosques/${postMosque.slug}#post-${post.id}`,
      data: {
        post_id: post.id,
        mosque_id: postMosque.id,
        mosque_name: postMosque.name,
        title: post.title,
      },
      created_at: new Date(now - 5 * hour).toISOString(),
    });
  }

  (series ?? []).forEach((s, i) => {
    const mosque = mosqueById.get(s.mosque_id);
    if (!mosque) return;
    rows.push({
      user_id: userId,
      type: 'lesson.new',
      title: `New lesson at ${mosque.name}`,
      body: s.title,
      link: `/lessons/${s.id}`,
      data: { series_id: s.id, mosque_id: mosque.id, mosque_name: mosque.name, title: s.title },
      created_at: new Date(now - (26 + i * 24) * hour).toISOString(),
      // The older items are already read, so the bell shows a believable count.
      read_at: new Date(now - (20 + i * 24) * hour).toISOString(),
    });
  });

  for (const row of rows) {
    const { data: existing, error: findErr } = await supabase
      .from('notifications')
      .select('id')
      .eq('user_id', userId)
      .eq('type', row.type)
      .eq('link', row.link ?? '')
      .limit(1);
    if (findErr) throw new Error(`Lookup notifications failed: ${findErr.message}`);
    if (existing && existing.length > 0) continue;

    const { error: insErr } = await supabase.from('notifications').insert(row);
    if (insErr) throw new Error(`Insert notification "${row.type}" failed: ${insErr.message}`);
  }
}

async function main(): Promise<void> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  const demoPassword = process.env.DEMO_PASSWORD;

  if (!supabaseUrl || !secretKey || !demoPassword) {
    console.error(
      'Missing required env vars. Please set NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY, and DEMO_PASSWORD in Replit Secrets.',
    );
    process.exit(1);
  }

  const supabase = createClient(supabaseUrl, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    realtime: { transport: WebSocket as unknown as typeof globalThis.WebSocket },
  });

  // 1. Auth users
  console.log('1/7 Seeding demo auth users...');
  const userIds: Record<DemoUserSpec['key'], string> = {
    admin: '',
    teacher: '',
    parent: '',
    user: '',
  };
  for (const spec of DEMO_USERS) {
    userIds[spec.key] = await ensureAuthUser(supabase, spec, demoPassword);
  }

  // Ensure profiles exist with expected display names
  for (const spec of DEMO_USERS) {
    const { error } = await supabase.from('profiles').upsert(
      { id: userIds[spec.key], display_name: spec.displayName },
      { onConflict: 'id' },
    );
    if (error) throw new Error(`Profile upsert failed for ${spec.email}: ${error.message}`);
  }

  // 2. Claimed mosques + mosque_members
  console.log('2/7 Seeding 3 claimed mosques...');
  const mosqueIds: Record<MosqueSpec['key'], string> = {
    alnoor: '',
    alrahmah: '',
    alhuda: '',
  };

  for (const m of MOSQUES) {
    const { data, error } = await supabase
      .from('mosques')
      .upsert(
        {
          slug: m.slug,
          name: m.name,
          description: m.description,
          address: m.address,
          city: m.city,
          country_code: m.country_code,
          timezone: m.timezone,
          lat: m.lat,
          lng: m.lng,
          status: 'claimed',
          created_by: userIds.admin,
        },
        { onConflict: 'slug' },
      )
      .select('id')
      .single();

    if (error || !data) {
      throw new Error(`Mosque upsert failed for ${m.slug}: ${error?.message}`);
    }
    mosqueIds[m.key] = data.id;

    const { error: memberErr } = await supabase.from('mosque_members').upsert(
      {
        mosque_id: data.id,
        user_id: userIds.admin,
        role: 'owner',
      },
      { onConflict: 'mosque_id,user_id' },
    );
    if (memberErr) {
      throw new Error(`Mosque member upsert failed for ${m.slug}: ${memberErr.message}`);
    }
  }

  // Make teacher@ an admin of Masjid Al-Noor so the linked circle matches ownership rules
  {
    const { error } = await supabase.from('mosque_members').upsert(
      {
        mosque_id: mosqueIds.alnoor,
        user_id: userIds.teacher,
        role: 'admin',
      },
      { onConflict: 'mosque_id,user_id' },
    );
    if (error) throw new Error(`Teacher mosque_members upsert failed: ${error.message}`);
  }

  // 3. Lesson series, sessions, and YouTube recordings
  console.log('3/7 Seeding lesson series, sessions, and recordings...');
  for (const s of LESSON_SERIES) {
    const mosqueId = mosqueIds[s.mosqueKey];

    const { data: existingSeries, error: findErr } = await supabase
      .from('lesson_series')
      .select('id')
      .eq('mosque_id', mosqueId)
      .eq('title', s.title)
      .maybeSingle();
    if (findErr) throw new Error(`Lookup lesson_series failed: ${findErr.message}`);

    let seriesId = existingSeries?.id;
    if (!seriesId) {
      const { data: inserted, error: insertErr } = await supabase
        .from('lesson_series')
        .insert({
          mosque_id: mosqueId,
          title: s.title,
          description: s.description,
          teacher_name: s.teacher_name,
          topic: s.topic,
          audience: s.audience,
          level: s.level,
          recurrence: 'weekly',
          days_of_week: s.days_of_week,
          start_time: s.start_time,
          duration_minutes: s.duration_minutes,
          location_note: s.location_note,
          is_active: true,
          created_by: userIds.admin,
        })
        .select('id')
        .single();
      if (insertErr || !inserted) {
        throw new Error(`Insert lesson_series "${s.title}" failed: ${insertErr?.message}`);
      }
      seriesId = inserted.id;
    }

    for (const sess of s.sessions) {
      const { data: existingSess, error: sessFindErr } = await supabase
        .from('lesson_sessions')
        .select('id')
        .eq('series_id', seriesId)
        .eq('session_date', sess.session_date)
        .eq('title', sess.title)
        .maybeSingle();
      if (sessFindErr) throw new Error(`Lookup lesson_sessions failed: ${sessFindErr.message}`);

      let sessionId = existingSess?.id;
      if (!sessionId) {
        const { data: insertedSess, error: sessInsErr } = await supabase
          .from('lesson_sessions')
          .insert({
            series_id: seriesId,
            session_date: sess.session_date,
            title: sess.title,
            summary: sess.summary,
          })
          .select('id')
          .single();
        if (sessInsErr || !insertedSess) {
          throw new Error(`Insert lesson_session "${sess.title}" failed: ${sessInsErr?.message}`);
        }
        sessionId = insertedSess.id;
      }

      const { data: existingRes, error: resFindErr } = await supabase
        .from('resources')
        .select('id, url')
        .eq('series_id', seriesId)
        .eq('session_id', sessionId)
        .eq('title', sess.recordingTitle)
        .maybeSingle();
      if (resFindErr) throw new Error(`Lookup resources failed: ${resFindErr.message}`);

      if (!existingRes) {
        const { error: resInsErr } = await supabase.from('resources').insert({
          series_id: seriesId,
          session_id: sessionId,
          kind: 'recording',
          title: sess.recordingTitle,
          url: sess.recordingUrl,
          provider: 'youtube',
          created_by: userIds.admin,
        });
        if (resInsErr) {
          throw new Error(`Insert resource "${sess.recordingTitle}" failed: ${resInsErr.message}`);
        }
      } else if (existingRes.url !== sess.recordingUrl) {
        // Earlier seeds used placeholder video ids that don't exist; repair them in place.
        const { error: resUpdErr } = await supabase
          .from('resources')
          .update({ url: sess.recordingUrl, provider: 'youtube' })
          .eq('id', existingRes.id);
        if (resUpdErr) {
          throw new Error(`Update resource "${sess.recordingTitle}" failed: ${resUpdErr.message}`);
        }
      }
    }
  }

  // 4. Posts (2 announcements + 1 event)
  console.log('4/7 Seeding announcements and events...');
  for (const post of POSTS) {
    const mosqueId = mosqueIds[post.mosqueKey];
    const { data: existingPost, error: findErr } = await supabase
      .from('posts')
      .select('id')
      .eq('mosque_id', mosqueId)
      .eq('title', post.title)
      .maybeSingle();
    if (findErr) throw new Error(`Lookup posts failed: ${findErr.message}`);

    if (!existingPost) {
      const { error: insErr } = await supabase.from('posts').insert({
        mosque_id: mosqueId,
        kind: post.kind,
        title: post.title,
        body: post.body,
        starts_at: post.starts_at ?? null,
        ends_at: post.ends_at ?? null,
        created_by: userIds.admin,
      });
      if (insErr) throw new Error(`Insert post "${post.title}" failed: ${insErr.message}`);
    }
  }

  // 5. Follows for user@ (2 mosques)
  console.log('5/7 Seeding mosque follows for user@mihrab.demo...');
  for (const key of ['alnoor', 'alrahmah'] as const) {
    const { error } = await supabase.from('mosque_follows').upsert(
      {
        mosque_id: mosqueIds[key],
        user_id: userIds.user,
      },
      { onConflict: 'mosque_id,user_id' },
    );
    if (error) throw new Error(`Mosque follow upsert failed: ${error.message}`);
  }

  // 5b. Starter notifications for user@.
  // The follows above are created *after* the lessons/posts/recordings, so the
  // fan-out triggers never notified user@. Give the demo account a realistic
  // inbox (same type/data shape the triggers produce) so the bell works on
  // first login. Idempotent: each (type, link) is inserted at most once.
  console.log('5b/7 Seeding starter notifications for user@mihrab.demo...');
  await seedUserNotifications(supabase, userIds.user, [mosqueIds.alnoor, mosqueIds.alrahmah]);

  // 6. Learning circle "Kids Hifz — Saturdays" linked to Masjid Al-Noor
  console.log('6/7 Seeding learning circle, roster, sessions, attendance & progress...');
  const circleName = 'Kids Hifz — Saturdays';
  const { data: existingCircle, error: circleFindErr } = await supabase
    .from('circles')
    .select('id')
    .eq('owner_id', userIds.teacher)
    .eq('name', circleName)
    .maybeSingle();
  if (circleFindErr) throw new Error(`Lookup circle failed: ${circleFindErr.message}`);

  let circleId = existingCircle?.id;
  if (!circleId) {
    const { data: insertedCircle, error: circleInsErr } = await supabase
      .from('circles')
      .insert({
        type: 'learning',
        name: circleName,
        description:
          'Saturday morning Juz Amma memorization and revision circle for children ages 7–11.',
        owner_id: userIds.teacher,
        mosque_id: mosqueIds.alnoor,
        listed: true,
        settings: {
          attendance: true,
          progress: true,
          grades: false,
          parent_notes: true,
        },
      })
      .select('id')
      .single();
    if (circleInsErr || !insertedCircle) {
      throw new Error(`Insert circle failed: ${circleInsErr?.message}`);
    }
    circleId = insertedCircle.id;
  }

  // Circle members (teacher = owner, parent = parent)
  for (const member of [
    { user_id: userIds.teacher, role: 'owner' },
    { user_id: userIds.parent, role: 'parent' },
  ]) {
    const { error } = await supabase.from('circle_members').upsert(
      {
        circle_id: circleId,
        user_id: member.user_id,
        role: member.role,
      },
      { onConflict: 'circle_id,user_id' },
    );
    if (error) throw new Error(`Circle member upsert failed: ${error.message}`);
  }

  // 5 students
  const studentNames = ['Yusuf', 'Maryam', 'Hamza', 'Aisha', 'Bilal'] as const;
  const studentIds: Record<(typeof studentNames)[number], string> = {
    Yusuf: '',
    Maryam: '',
    Hamza: '',
    Aisha: '',
    Bilal: '',
  };

  for (const name of studentNames) {
    const { data: existingStudent, error: findErr } = await supabase
      .from('students')
      .select('id')
      .eq('circle_id', circleId)
      .eq('display_name', name)
      .maybeSingle();
    if (findErr) throw new Error(`Lookup student ${name} failed: ${findErr.message}`);

    if (existingStudent) {
      studentIds[name] = existingStudent.id;
    } else {
      const { data: insertedStudent, error: insErr } = await supabase
        .from('students')
        .insert({
          circle_id: circleId,
          display_name: name,
          created_by: userIds.teacher,
        })
        .select('id')
        .single();
      if (insErr || !insertedStudent) {
        throw new Error(`Insert student ${name} failed: ${insErr?.message}`);
      }
      studentIds[name] = insertedStudent.id;
    }
  }

  // Link parent@ as guardian of Yusuf
  {
    const { error } = await supabase.from('student_guardians').upsert(
      {
        student_id: studentIds.Yusuf,
        user_id: userIds.parent,
      },
      { onConflict: 'student_id,user_id' },
    );
    if (error) throw new Error(`student_guardians upsert failed: ${error.message}`);
  }

  // 3 circle_sessions with attendance & realistic Juz Amma progress
  interface CircleSessionSeed {
    session_date: string;
    title: string;
    notes: string;
    attendance: Record<(typeof studentNames)[number], AttendanceStatus>;
    progress: Array<{
      student: (typeof studentNames)[number];
      kind: ProgressKind;
      surah_from: number;
      ayah_from: number;
      surah_to: number;
      ayah_to: number;
      tajweed_rating: number;
      fluency_rating: number;
      note: string;
    }>;
  }

  const circleSessions: readonly CircleSessionSeed[] = [
    {
      session_date: '2026-11-21',
      title: 'Week 1 — Starting Surah An-Naba',
      notes: 'Focused on clear madd and ghunnah in Juz Amma.',
      attendance: {
        Yusuf: 'present',
        Maryam: 'present',
        Hamza: 'present',
        Aisha: 'late',
        Bilal: 'present',
      },
      progress: [
        {
          student: 'Yusuf',
          kind: 'memorization',
          surah_from: 78,
          ayah_from: 1,
          surah_to: 78,
          ayah_to: 10,
          tajweed_rating: 4,
          fluency_rating: 4,
          note: 'Mashallah, strong focus on the opening of An-Naba.',
        },
        {
          student: 'Maryam',
          kind: 'memorization',
          surah_from: 87,
          ayah_from: 1,
          surah_to: 87,
          ayah_to: 12,
          tajweed_rating: 5,
          fluency_rating: 5,
          note: 'Very smooth recitation of Al-A‘la.',
        },
        {
          student: 'Hamza',
          kind: 'revision',
          surah_from: 93,
          ayah_from: 1,
          surah_to: 94,
          ayah_to: 8,
          tajweed_rating: 4,
          fluency_rating: 4,
          note: 'Good revision of Ad-Duhaa and Ash-Sharh.',
        },
        {
          student: 'Aisha',
          kind: 'memorization',
          surah_from: 97,
          ayah_from: 1,
          surah_to: 97,
          ayah_to: 5,
          tajweed_rating: 4,
          fluency_rating: 3,
          note: 'Completed Al-Qadr; practice ayah 4 slowly at home.',
        },
        {
          student: 'Bilal',
          kind: 'revision',
          surah_from: 105,
          ayah_from: 1,
          surah_to: 107,
          ayah_to: 7,
          tajweed_rating: 4,
          fluency_rating: 4,
          note: 'Confident recitation of Al-Fil through Al-Ma‘un.',
        },
      ],
    },
    {
      session_date: '2026-11-28',
      title: 'Week 2 — Continuing Juz Amma',
      notes: 'Paired recitation practice before individual check-ins.',
      attendance: {
        Yusuf: 'present',
        Maryam: 'present',
        Hamza: 'absent',
        Aisha: 'present',
        Bilal: 'present',
      },
      progress: [
        {
          student: 'Yusuf',
          kind: 'memorization',
          surah_from: 78,
          ayah_from: 11,
          surah_to: 78,
          ayah_to: 20,
          tajweed_rating: 4,
          fluency_rating: 5,
          note: 'Memorized ayahs 11–20 cleanly. Keep reviewing 1–10 together.',
        },
        {
          student: 'Maryam',
          kind: 'memorization',
          surah_from: 87,
          ayah_from: 13,
          surah_to: 87,
          ayah_to: 19,
          tajweed_rating: 5,
          fluency_rating: 5,
          note: 'Finished Surah Al-A‘la with excellent tajweed.',
        },
        {
          student: 'Aisha',
          kind: 'memorization',
          surah_from: 99,
          ayah_from: 1,
          surah_to: 99,
          ayah_to: 8,
          tajweed_rating: 4,
          fluency_rating: 4,
          note: 'Great improvement in fluency on Az-Zalzalah.',
        },
        {
          student: 'Bilal',
          kind: 'memorization',
          surah_from: 102,
          ayah_from: 1,
          surah_to: 102,
          ayah_to: 8,
          tajweed_rating: 3,
          fluency_rating: 4,
          note: 'Good effort on At-Takathur; watch the qalqalah endings.',
        },
      ],
    },
    {
      session_date: '2026-12-05',
      title: 'Week 3 — Revision & Next Portion',
      notes: 'Reviewed previous two weeks and started new ayahs.',
      attendance: {
        Yusuf: 'present',
        Maryam: 'present',
        Hamza: 'present',
        Aisha: 'present',
        Bilal: 'excused',
      },
      progress: [
        {
          student: 'Yusuf',
          kind: 'revision',
          surah_from: 78,
          ayah_from: 1,
          surah_to: 78,
          ayah_to: 20,
          tajweed_rating: 5,
          fluency_rating: 4,
          note: 'Solid full revision of An-Naba 1–20. Ready for ayahs 21–30 next Saturday.',
        },
        {
          student: 'Maryam',
          kind: 'revision',
          surah_from: 87,
          ayah_from: 1,
          surah_to: 87,
          ayah_to: 19,
          tajweed_rating: 5,
          fluency_rating: 5,
          note: 'Consistent and calm recitation of the full surah.',
        },
        {
          student: 'Hamza',
          kind: 'memorization',
          surah_from: 95,
          ayah_from: 1,
          surah_to: 95,
          ayah_to: 8,
          tajweed_rating: 4,
          fluency_rating: 4,
          note: 'Caught up nicely with Surah At-Tin.',
        },
        {
          student: 'Aisha',
          kind: 'revision',
          surah_from: 97,
          ayah_from: 1,
          surah_to: 97,
          ayah_to: 5,
          tajweed_rating: 5,
          fluency_rating: 5,
          note: 'Al-Qadr is now completely fluent.',
        },
      ],
    },
  ];

  for (const cs of circleSessions) {
    const { data: existingCs, error: findErr } = await supabase
      .from('circle_sessions')
      .select('id')
      .eq('circle_id', circleId)
      .eq('session_date', cs.session_date)
      .eq('title', cs.title)
      .maybeSingle();
    if (findErr) throw new Error(`Lookup circle_session failed: ${findErr.message}`);

    let sessionId = existingCs?.id;
    if (!sessionId) {
      const { data: insertedCs, error: insErr } = await supabase
        .from('circle_sessions')
        .insert({
          circle_id: circleId,
          session_date: cs.session_date,
          title: cs.title,
          notes: cs.notes,
          created_by: userIds.teacher,
        })
        .select('id')
        .single();
      if (insErr || !insertedCs) {
        throw new Error(`Insert circle_session failed: ${insErr?.message}`);
      }
      sessionId = insertedCs.id;
    }

    // Attendance for all 5 students
    const attendanceRows = studentNames.map((name) => ({
      session_id: sessionId,
      student_id: studentIds[name],
      status: cs.attendance[name],
    }));
    const { error: attErr } = await supabase
      .from('attendance')
      .upsert(attendanceRows, { onConflict: 'session_id,student_id' });
    if (attErr) throw new Error(`Attendance upsert failed: ${attErr.message}`);

    // Progress entries (idempotent by student_id + session_id + kind + surah_from + ayah_from)
    for (const p of cs.progress) {
      const studentId = studentIds[p.student];
      const { data: existingProg, error: pFindErr } = await supabase
        .from('progress_entries')
        .select('id')
        .eq('student_id', studentId)
        .eq('session_id', sessionId)
        .eq('kind', p.kind)
        .eq('surah_from', p.surah_from)
        .eq('ayah_from', p.ayah_from)
        .maybeSingle();
      if (pFindErr) throw new Error(`Lookup progress_entries failed: ${pFindErr.message}`);

      if (!existingProg) {
        const { error: pInsErr } = await supabase.from('progress_entries').insert({
          student_id: studentId,
          session_id: sessionId,
          kind: p.kind,
          surah_from: p.surah_from,
          ayah_from: p.ayah_from,
          surah_to: p.surah_to,
          ayah_to: p.ayah_to,
          tajweed_rating: p.tajweed_rating,
          fluency_rating: p.fluency_rating,
          note: p.note,
          created_by: userIds.teacher,
        });
        if (pInsErr) throw new Error(`Insert progress_entry failed: ${pInsErr.message}`);
      }
    }
  }

  // 7. 2-message teacher <-> parent thread for Yusuf
  console.log('7/7 Seeding teacher ↔ parent message thread for Yusuf...');
  const messages = [
    {
      author_id: userIds.teacher,
      body: 'Assalamu alaikum! Yusuf recited An-Naba 1–20 very steadily today. Five minutes of daily revision after Maghrib will make ayahs 21–30 easy next Saturday, inshaAllah.',
    },
    {
      author_id: userIds.parent,
      body: 'Wa alaikum assalam Ustadh Tariq, jazakAllah khair! We will review An-Naba together after Maghrib this week.',
    },
  ];

  for (const msg of messages) {
    const { data: existingMsg, error: mFindErr } = await supabase
      .from('student_messages')
      .select('id')
      .eq('student_id', studentIds.Yusuf)
      .eq('author_id', msg.author_id)
      .eq('body', msg.body)
      .maybeSingle();
    if (mFindErr) throw new Error(`Lookup student_messages failed: ${mFindErr.message}`);

    if (!existingMsg) {
      const { error: mInsErr } = await supabase.from('student_messages').insert({
        student_id: studentIds.Yusuf,
        author_id: msg.author_id,
        body: msg.body,
      });
      if (mInsErr) throw new Error(`Insert student_message failed: ${mInsErr.message}`);
    }
  }

  // Print summary row counts for idempotency verification
  const tables = [
    'profiles',
    'mosques',
    'mosque_members',
    'mosque_follows',
    'notifications',
    'lesson_series',
    'lesson_sessions',
    'resources',
    'posts',
    'circles',
    'circle_members',
    'students',
    'student_guardians',
    'circle_sessions',
    'attendance',
    'progress_entries',
    'student_messages',
  ] as const;

  console.log('\nSeed complete. Current row counts:');
  for (const table of tables) {
    const { count, error } = await supabase
      .from(table)
      .select('*', { count: 'exact', head: true });
    if (error) {
      console.log(`  ${table}: (count error: ${error.message})`);
    } else {
      console.log(`  ${table}: ${count}`);
    }
  }
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
