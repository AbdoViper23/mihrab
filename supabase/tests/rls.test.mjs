// RLS + schema tests. Runs every migration in supabase/migrations against a real
// Postgres (PGlite + PostGIS, in-process, no Docker) with Supabase's auth/storage stubbed.
//   npm run test:db
// Add a test here whenever you add a table, policy or RPC.
import { PGlite } from '@electric-sql/pglite'
import { postgis } from '@electric-sql/pglite-postgis'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'migrations')
const files = fs.readdirSync(dir).filter(f => f.endsWith('.sql')).sort()
const db = new PGlite({ extensions: { postgis } })

// ---- Supabase stubs -------------------------------------------------------
await db.exec(`
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  create schema extensions; grant usage on schema extensions to anon, authenticated;
  create schema auth; grant usage on schema auth to anon, authenticated;
  create table auth.users (id uuid primary key default gen_random_uuid(), email text unique,
                           raw_user_meta_data jsonb default '{}');
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  grant execute on function auth.uid() to anon, authenticated;
  create schema storage; grant usage on schema storage to anon, authenticated;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
  alter table storage.objects enable row level security;
  grant select, insert, update, delete on storage.objects to authenticated;
  create function storage.foldername(name text) returns text[] language sql immutable as
    $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
  grant execute on function storage.foldername(text) to anon, authenticated;
  create publication supabase_realtime;
`)
for (const f of files) {
  try { await db.exec(fs.readFileSync(path.join(dir, f), 'utf8')) }
  catch (e) { console.log('✘ migration failed:', f, '\n   ', e.message); process.exit(1) }
  console.log('✔ applied', f)
}

// ---- helpers ---------------------------------------------------------------
let failures = 0
const users = {}
async function mkUser(key, email, name) {
  const r = await db.query(`insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning id`,
    [email, { display_name: name }])
  users[key] = r.rows[0].id
}
async function as(who, sql, params = []) {
  await db.exec('reset role')
  if (who === 'anon') {
    await db.exec(`select set_config('request.jwt.claim.sub', '', false)`)
    await db.exec('set role anon')
  } else {
    await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [users[who]])
    await db.exec('set role authenticated')
  }
  try { return await db.query(sql, params) } finally { await db.exec('reset role') }
}
async function ok(name, fn) {
  try { await fn(); console.log('✔', name) } catch (e) { failures++; console.log('✘', name, '\n   ', e.message) }
}
async function fails(name, fn, re) {
  try { await fn(); failures++; console.log('✘', name, '(expected an error)') }
  catch (e) {
    if (re && !re.test(e.message)) { failures++; console.log('✘', name, 'wrong error:', e.message) }
    else console.log('✔', name, '→', e.message.split('\n')[0])
  }
}
function eq(a, b, msg) { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${msg}: got ${JSON.stringify(a)}, want ${JSON.stringify(b)}`) }

for (const [k, e, n] of [['admin', 'admin@x.dev', 'Imam Admin'], ['follower', 'f@x.dev', 'Follower'],
  ['stranger', 's@x.dev', 'Stranger'], ['teacher', 't@x.dev', 'Teacher T'], ['parent', 'p@x.dev', 'Parent P'],
  ['parent2', 'p2@x.dev', 'Parent Two'], ['adult', 'a@x.dev', 'Adult Learner']]) await mkUser(k, e, n)

await ok('profiles auto-created', async () => {
  const r = await db.query(`select display_name from profiles where id = $1`, [users.admin]); eq(r.rows[0].display_name, 'Imam Admin', 'name')
})

// ---- Mosques ---------------------------------------------------------------
let mosque, imported
await ok('create_mosque makes caller owner', async () => {
  const r = await as('admin', `select * from create_mosque('Al-Noor Mosque', 30.0444, 31.2357, 'Africa/Cairo', null, 'Cairo', 'eg')`)
  mosque = r.rows[0]; eq(mosque.status, 'claimed', 'status'); eq(mosque.country_code, 'EG', 'cc')
  if (!mosque.slug.startsWith('al-noor-mosque-')) throw new Error('slug ' + mosque.slug)
  if (!mosque.location) throw new Error('location not set')
})
await ok('service role imports an unclaimed OSM mosque', async () => {
  const r = await db.query(`insert into mosques (slug, name, lat, lng, osm_type, osm_id) values ('masjid-osm-1','Masjid OSM',30.05,31.24,'node',123) returning *`)
  imported = r.rows[0]
})
await ok('anon can read mosques', async () => {
  const r = await as('anon', `select count(*)::int c from mosques`); eq(r.rows[0].c, 2, 'count')
})
await fails('anon cannot insert mosque directly', () => as('anon', `insert into mosques (slug,name,lat,lng) values ('x','xx',1,1)`), /permission denied/)
await fails('user cannot insert mosque directly', () => as('stranger', `insert into mosques (slug,name,lat,lng) values ('x','xx',1,1)`), /permission denied/)
await ok('stranger update of mosque affects 0 rows', async () => {
  const r = await as('stranger', `update mosques set name = 'Hacked' where id = $1`, [mosque.id]); eq(r.affectedRows, 0, 'rows')
})
await fails('admin cannot self-verify (status column)', () => as('admin', `update mosques set status = 'verified' where id = $1`, [mosque.id]), /permission denied/)
await ok('admin can edit name', async () => {
  const r = await as('admin', `update mosques set description = 'Welcome' where id = $1`, [mosque.id]); eq(r.affectedRows, 1, 'rows')
})
await ok('claim_mosque on unclaimed works', async () => {
  await as('teacher', `select claim_mosque($1, 'I am the imam')`, [imported.id])
  const r = await db.query(`select status from mosques where id = $1`, [imported.id]); eq(r.rows[0].status, 'claimed', 'status')
  const m = await as('teacher', `select is_mosque_owner($1) o`, [imported.id]); eq(m.rows[0].o, true, 'owner')
})
await fails('claim_mosque on claimed fails', () => as('stranger', `select claim_mosque($1)`, [imported.id]), /already claimed/)
await ok('nearby_mosques sorts by distance', async () => {
  const r = await as('anon', `select name, round(distance_km::numeric,1) d from nearby_mosques(30.0444, 31.2357, 10, 10)`)
  eq(r.rows.map(x => x.name), ['Al-Noor Mosque', 'Masjid OSM'], 'order')
})
await ok('add_mosque_admin by owner', async () => {
  await as('admin', `select add_mosque_admin($1, 'T@x.dev')`, [mosque.id])
  const r = await as('teacher', `select is_mosque_admin($1) a`, [mosque.id]); eq(r.rows[0].a, true, 'admin')
})
await fails('add_mosque_admin by non-owner', () => as('teacher', `select add_mosque_admin($1, 's@x.dev')`, [mosque.id]), /forbidden/)

// ---- Follow + fan-out --------------------------------------------------------
let series
await ok('follow mosque bumps follower_count', async () => {
  await as('follower', `insert into mosque_follows (mosque_id, user_id) values ($1, $2)`, [mosque.id, users.follower])
  const r = await as('anon', `select follower_count from mosques where id = $1`, [mosque.id]); eq(r.rows[0].follower_count, 1, 'count')
})
await fails('cannot follow on behalf of someone else', () => as('stranger', `insert into mosque_follows (mosque_id, user_id) values ($1, $2)`, [mosque.id, users.follower]), /row-level security/)
await ok('admin creates weekly series → follower notified', async () => {
  const r = await as('admin', `insert into lesson_series (mosque_id, title, teacher_name, topic, days_of_week, start_time)
                               values ($1, 'Tafsir of Surah Yusuf', 'Sheikh Ahmad', 'tafsir', '{4}', '19:30') returning *`, [mosque.id])
  series = r.rows[0]
  const n = await as('follower', `select type, title, link from notifications`)
  eq(n.rows.length, 1, 'notif count'); eq(n.rows[0].type, 'lesson.new', 'type'); eq(n.rows[0].link, '/lessons/' + series.id, 'link')
  const self = await as('admin', `select count(*)::int c from notifications`); eq(self.rows[0].c, 0, 'actor not notified')
})
await fails('stranger cannot create series', () => as('stranger', `insert into lesson_series (mosque_id, title, days_of_week, start_time) values ($1,'Nope','{1}','10:00')`, [mosque.id]), /row-level security/)
await fails('weekly series needs days', () => as('admin', `insert into lesson_series (mosque_id, title, start_time) values ($1,'No days','10:00')`, [mosque.id]), /check constraint/)
await ok('session + recording → follower notified; anon reads library', async () => {
  const s = await as('admin', `insert into lesson_sessions (series_id, session_date, title) values ($1, '2026-12-10', 'Ep. 1') returning id`, [series.id])
  await as('admin', `insert into resources (series_id, session_id, kind, title, url, provider) values ($1,$2,'recording','Ep. 1 audio','https://youtu.be/x','youtube')`, [series.id, s.rows[0].id])
  const n = await as('follower', `select type from notifications order by id`); eq(n.rows.map(x => x.type), ['lesson.new', 'recording.new'], 'types')
  const lib = await as('anon', `select title from resources where series_id = $1`, [series.id]); eq(lib.rows.length, 1, 'library')
})
await fails('stranger cannot add resource', () => as('stranger', `insert into resources (series_id, kind, title, url) values ($1,'link','x','https://x')`, [series.id]), /row-level security/)
await ok('post → follower notified', async () => {
  await as('admin', `insert into posts (mosque_id, kind, title, body) values ($1, 'announcement', 'Iftar on Friday', 'All welcome')`, [mosque.id])
  const n = await as('follower', `select count(*)::int c from notifications where type = 'post.new'`); eq(n.rows[0].c, 1, 'post notif')
})
await ok('follower marks notification read; cannot change title', async () => {
  const r = await as('follower', `update notifications set read_at = now()`); eq(r.affectedRows, 3, 'rows')
})
await fails('follower cannot edit notification title', () => as('follower', `update notifications set title = 'x'`), /permission denied/)
await fails('client cannot call notify_user', () => as('stranger', `select notify_user($1, 'x', 'spam', null, null)`, [users.follower]), /permission denied/)

// ---- Search ------------------------------------------------------------------
await ok('search_lessons: text + topic + day + distance', async () => {
  const r = await as('anon', `select title, mosque_name, round(distance_km::numeric,2) d from search_lessons('yusuf', 'tafsir', 4::smallint, null, 30.05, 31.24, 20)`)
  eq(r.rows.length, 1, 'hits'); eq(r.rows[0].mosque_name, 'Al-Noor Mosque', 'mosque')
  const none = await as('anon', `select * from search_lessons(null, null, 2::smallint)`); eq(none.rows.length, 0, 'wrong day')
  const all = await as('anon', `select * from search_lessons()`); eq(all.rows.length, 1, 'no filters')
  const byMosque = await as('anon', `select * from search_lessons('noor')`); eq(byMosque.rows.length, 1, 'by mosque name')
})

// ---- Circles -----------------------------------------------------------------
let circle, student, adultCircle
await ok('teacher creates standalone learning circle', async () => {
  const r = await as('teacher', `select * from create_circle('learning', 'Kids Hifz — Sat')`)
  circle = r.rows[0]; eq(circle.settings.progress, true, 'settings default')
})
await fails('non-admin cannot link circle to a mosque', () => as('stranger', `select * from create_circle('learning','X', null, $1)`, [mosque.id]), /only mosque admins/)
await ok('mosque admin creates listed circle visible to anon', async () => {
  await as('admin', `select * from create_circle('learning','Adult Tajweed', null, $1, null, true)`, [mosque.id])
  const r = await as('anon', `select name from circles`); eq(r.rows.map(x => x.name), ['Adult Tajweed'], 'listed only')
})
await ok('teacher adds student; parent invite; parent accepts', async () => {
  const s = await as('teacher', `insert into students (circle_id, display_name) values ($1, 'Yusuf (8)') returning *`, [circle.id]); student = s.rows[0]
  const inv = await as('teacher', `insert into circle_invites (circle_id, role, student_id) values ($1, 'parent', $2) returning code`, [circle.id, student.id])
  const cid = await as('parent', `select accept_invite($1) c`, [inv.rows[0].code.toUpperCase()]); eq(cid.rows[0].c, circle.id, 'circle id')
  const g = await as('parent', `select is_guardian($1) g`, [student.id]); eq(g.rows[0].g, true, 'guardian')
  // used again by someone else
  await as('parent2', `select accept_invite($1)`, [inv.rows[0].code]).then(() => { throw new Error('reuse allowed') }, e => { if (!/already used/.test(e.message)) throw e })
})
await fails('parent invite must reference a student in the same circle', async () => {
  const other = await as('admin', `select id from circles where name = 'Adult Tajweed'`)
  await as('admin', `insert into circle_invites (circle_id, role, student_id) values ($1, 'parent', $2)`, [other.rows[0].id, student.id])
}, /row-level security/)
await fails('stranger cannot create invite', () => as('stranger', `insert into circle_invites (circle_id, role) values ($1, 'member')`, [circle.id]), /row-level security/)
await ok('second family: parent2 cannot see Yusuf', async () => {
  const s2 = await as('teacher', `insert into students (circle_id, display_name) values ($1, 'Maryam (7)') returning id`, [circle.id])
  const inv = await as('teacher', `insert into circle_invites (circle_id, role, student_id) values ($1, 'parent', $2) returning code`, [circle.id, s2.rows[0].id])
  await as('parent2', `select accept_invite($1)`, [inv.rows[0].code])
  const r = await as('parent2', `select display_name from students`); eq(r.rows.map(x => x.display_name), ['Maryam (7)'], 'only own child')
  const t = await as('teacher', `select count(*)::int c from students where circle_id = $1`, [circle.id]); eq(t.rows[0].c, 2, 'teacher sees all')
})
await ok('parents see the teacher but not each other', async () => {
  const r = await as('parent', `select role from circle_members where circle_id = $1 order by role`, [circle.id])
  eq(r.rows.map(x => x.role), ['owner', 'parent'], 'owner + self only')
})
await ok('session + attendance + progress → parent notified', async () => {
  const s = await as('teacher', `insert into circle_sessions (circle_id, title) values ($1, 'Week 1') returning id`, [circle.id])
  await as('teacher', `insert into attendance (session_id, student_id, status) values ($1, $2, 'present')`, [s.rows[0].id, student.id])
  await as('teacher', `insert into progress_entries (student_id, session_id, kind, surah_from, ayah_from, surah_to, ayah_to, tajweed_rating, note)
                       values ($1, $2, 'memorization', 78, 1, 78, 10, 4, 'Great focus today')`, [student.id, s.rows[0].id])
  const n = await as('parent', `select type, link from notifications`); eq(n.rows.map(x => x.type), ['progress.new'], 'parent notif')
  const n2 = await as('parent2', `select count(*)::int c from notifications`); eq(n2.rows[0].c, 0, 'other parent not notified')
  const p = await as('parent', `select surah_from, note from progress_entries`); eq(p.rows.length, 1, 'parent sees progress')
  const p2 = await as('parent2', `select count(*)::int c from progress_entries`); eq(p2.rows[0].c, 0, 'other parent sees none')
})
await fails('parent cannot write progress', () => as('parent', `insert into progress_entries (student_id, kind, surah_from, ayah_from, surah_to, ayah_to) values ($1,'revision',1,1,1,7)`, [student.id]), /row-level security/)
await fails('progress range must go forward', () => as('teacher', `insert into progress_entries (student_id, kind, surah_from, ayah_from, surah_to, ayah_to) values ($1,'revision',2,10,2,5)`, [student.id]), /check constraint/)
await ok('parent ↔ teacher thread with notifications', async () => {
  await as('parent', `insert into student_messages (student_id, body) values ($1, 'JazakAllah khair, he practised at home')`, [student.id])
  const t = await as('teacher', `select type from notifications where type = 'message.new'`); eq(t.rows.length, 1, 'teacher notified')
  await as('teacher', `insert into student_messages (student_id, body) values ($1, 'Please review An-Naba 1-10 daily')`, [student.id])
  const p = await as('parent', `select count(*)::int c from notifications where type = 'message.new'`); eq(p.rows[0].c, 1, 'parent notified')
  const thread = await as('parent', `select count(*)::int c from student_messages`); eq(thread.rows[0].c, 2, 'thread')
  const other = await as('parent2', `select count(*)::int c from student_messages`); eq(other.rows[0].c, 0, 'private')
})
await fails('parent2 cannot post in Yusuf thread', () => as('parent2', `insert into student_messages (student_id, body) values ($1, 'hi')`, [student.id]), /row-level security/)
await ok('adult student joins by code and sees own progress only', async () => {
  const r = await as('admin', `select id from circles where name = 'Adult Tajweed'`); adultCircle = r.rows[0].id
  const inv = await as('admin', `insert into circle_invites (circle_id, role) values ($1, 'student') returning code`, [adultCircle])
  await as('adult', `select accept_invite($1)`, [inv.rows[0].code])
  const s = await as('adult', `select display_name, user_id from students`); eq(s.rows.length, 1, 'own row'); eq(s.rows[0].display_name, 'Adult Learner', 'name')
  await as('admin', `insert into progress_entries (student_id, kind, surah_from, ayah_from, surah_to, ayah_to) values ($1,'revision',1,1,1,7)`, [s.rows[0].user_id && (await db.query('select id from students where user_id=$1', [users.adult])).rows[0].id])
  const p = await as('adult', `select count(*)::int c from progress_entries`); eq(p.rows[0].c, 1, 'adult sees own progress')
})
await ok('members of a circle cannot read invites', async () => {
  const r = await as('parent', `select count(*)::int c from circle_invites`); eq(r.rows[0].c, 0, 'invites hidden')
})
await ok('accept_invite does not downgrade the owner', async () => {
  const inv = await as('teacher', `insert into circle_invites (circle_id, role) values ($1, 'member') returning code`, [circle.id])
  await as('teacher', `select accept_invite($1)`, [inv.rows[0].code])
  const r = await as('teacher', `select role from circle_members where circle_id=$1 and user_id=$2`, [circle.id, users.teacher]); eq(r.rows[0].role, 'owner', 'role')
})
await fails('owner cannot be promoted/demoted via update', () => as('teacher', `update circle_members set role='owner' where user_id=$1 and circle_id=$2`, [users.parent, circle.id]), /row-level security/)
await ok('stranger sees nothing private', async () => {
  for (const t of ['students', 'progress_entries', 'attendance', 'student_messages', 'circle_sessions', 'circle_members', 'student_guardians']) {
    const r = await as('stranger', `select count(*)::int c from ${t}`); eq(r.rows[0].c, 0, t)
  }
  const c = await as('stranger', `select count(*)::int c from circles`); eq(c.rows[0].c, 1, 'only listed circle')
})

// ---- Storage -----------------------------------------------------------------
await ok('admin uploads into own mosque folder', async () => {
  await as('admin', `insert into storage.objects (bucket_id, name) values ('lesson-files', $1)`, [`${mosque.id}/${series.id}/notes.pdf`])
})
await fails('stranger cannot upload to mosque folder', () => as('stranger', `insert into storage.objects (bucket_id, name) values ('lesson-files', $1)`, [`${mosque.id}/${series.id}/x.pdf`]), /row-level security/)

// ---- Unfollow ------------------------------------------------------------------
await ok('unfollow decrements count', async () => {
  await as('follower', `delete from mosque_follows where mosque_id = $1`, [mosque.id])
  const r = await as('anon', `select follower_count from mosques where id = $1`, [mosque.id]); eq(r.rows[0].follower_count, 0, 'count')
})

// ---- Review fixes --------------------------------------------------------------
await fails('staff cannot attach a stranger to a roster (students.user_id)', () => as('teacher', `insert into students (circle_id, display_name, user_id) values ($1, 'x', $2)`, [circle.id, users.stranger]), /permission denied/)
await fails('resource cannot point at another series\' session', async () => {
  const other = await as('admin', `select * from create_mosque('Other', 1, 1)`)
  const s2 = await as('admin', `insert into lesson_series (mosque_id, title, days_of_week, start_time) values ($1,'Other s','{1}','10:00') returning id`, [other.rows[0].id])
  const sess = await db.query(`select id from lesson_sessions where series_id = $1 limit 1`, [series.id])
  await as('admin', `insert into resources (series_id, session_id, kind, title, url) values ($1,$2,'link','x','https://x')`, [s2.rows[0].id, sess.rows[0].id])
}, /foreign key/)
await fails('javascript: urls rejected', () => as('admin', `insert into resources (series_id, kind, title, url) values ($1,'link','x','javascript:alert(1)')`, [series.id]), /check constraint/)
await ok('claimed OSM mosque cannot be deleted', async () => {
  const r = await as('teacher', `delete from mosques where id = $1`, [imported.id]); eq(r.affectedRows, 0, 'rows')
})
await ok('removed parent loses access to the child', async () => {
  await mkUser('parent3', 'p3@x.dev', 'Parent Three')
  const s3 = await as('teacher', `insert into students (circle_id, display_name) values ($1, 'Omar') returning id`, [circle.id])
  const inv = await as('teacher', `insert into circle_invites (circle_id, role, student_id) values ($1, 'parent', $2) returning code`, [circle.id, s3.rows[0].id])
  await as('parent3', `select accept_invite($1)`, [inv.rows[0].code])
  const before = await as('parent3', `select count(*)::int c from students`); eq(before.rows[0].c, 1, 'before')
  await as('teacher', `delete from circle_members where circle_id = $1 and user_id = $2`, [circle.id, users.parent3])
  const after = await as('parent3', `select count(*)::int c from students`); eq(after.rows[0].c, 0, 'after')
})
await ok('teacher invite upgrades an existing parent and is single-use', async () => {
  const inv = await as('teacher', `insert into circle_invites (circle_id, role) values ($1, 'teacher') returning code`, [circle.id])
  await as('parent', `select accept_invite($1)`, [inv.rows[0].code])
  const r = await as('parent', `select is_circle_staff($1) s`, [circle.id]); eq(r.rows[0].s, true, 'upgraded')
  await as('parent2', `select accept_invite($1)`, [inv.rows[0].code]).then(() => { throw new Error('reuse allowed') }, e => { if (!/already used/.test(e.message)) throw e })
})
await ok('invite_preview works for anon', async () => {
  const inv = await as('teacher', `insert into circle_invites (circle_id, role) values ($1, 'member') returning code`, [circle.id])
  const r = await as('anon', `select circle_name, role from invite_preview($1)`, [inv.rows[0].code]); eq(r.rows[0].circle_name, 'Kids Hifz — Sat', 'name')
})
await ok('search matches topic name; past one-off lessons hidden', async () => {
  await as('admin', `insert into lesson_series (mosque_id, title, topic, days_of_week, start_time) values ($1,'Weekly Halaqa','fiqh','{2}','18:00')`, [mosque.id])
  await as('admin', `insert into lesson_series (mosque_id, title, recurrence, starts_on, start_time) values ($1,'Old Eid talk','once','2020-01-01','10:00')`, [mosque.id])
  const f = await as('anon', `select title from search_lessons('fiqh')`); eq(f.rows.map(x => x.title), ['Weekly Halaqa'], 'topic')
  const o = await as('anon', `select count(*)::int c from search_lessons('eid')`); eq(o.rows[0].c, 0, 'past once')
})
await fails('owner cannot demote themself', async () => {
  const r = await as('teacher', `update circle_members set role = 'teacher' where circle_id = $1 and user_id = $2`, [circle.id, users.teacher])
  if (r.affectedRows === 0) throw new Error('blocked')
}, /blocked/)
await ok('bad storage path is a clean denial', async () => {
  await as('stranger', `insert into storage.objects (bucket_id, name) values ('lesson-files', 'not-a-uuid/x.pdf')`).then(() => { throw new Error('allowed') }, e => { if (!/row-level security/.test(e.message)) throw e })
})

// ---- B8: Circle chat, reactions & consistency heatmaps ----------------------
let friendsCircle, friendsMsgId, learningMsgId
await ok('friends circle: non-staff member can send/read messages and react with 👍', async () => {
  const fc = await as('teacher', `select * from create_circle('friends', 'Fajr Friends', 'Daily Quran', null, '{"heatmap": true}'::jsonb)`)
  friendsCircle = fc.rows[0]
  const inv = await as('teacher', `insert into circle_invites (circle_id, role) values ($1, 'member') returning code`, [friendsCircle.id])
  await as('follower', `select accept_invite($1)`, [inv.rows[0].code])

  const m = await as('follower', `insert into circle_messages (circle_id, body) values ($1, 'Assalamu alaikum everyone!') returning id`, [friendsCircle.id])
  friendsMsgId = m.rows[0].id
  const read = await as('teacher', `select body from circle_messages where circle_id = $1`, [friendsCircle.id])
  eq(read.rows.map(x => x.body), ['Assalamu alaikum everyone!'], 'teacher reads friend message')

  await as('follower', `insert into circle_message_reactions (message_id, reaction) values ($1, '👍')`, [friendsMsgId])
  const rx = await as('teacher', `select reaction from circle_message_reactions where message_id = $1`, [friendsMsgId])
  eq(rx.rows.map(x => x.reaction), ['👍'], 'reaction visible to members')
})
await ok('learning circle: staff can send messages; parent/student can react and delete own reaction', async () => {
  const m = await as('teacher', `insert into circle_messages (circle_id, body) values ($1, 'Reminder: bring mushaf Saturday') returning id`, [circle.id])
  learningMsgId = m.rows[0].id
  const read = await as('parent2', `select body from circle_messages where circle_id = $1`, [circle.id])
  eq(read.rows.length, 1, 'parent2 reads staff message')

  await as('parent2', `insert into circle_message_reactions (message_id, reaction) values ($1, '👍'), ($1, '🤲')`, [learningMsgId])
  const del = await as('parent2', `delete from circle_message_reactions where message_id = $1 and reaction = '👍'`, [learningMsgId])
  eq(del.affectedRows, 1, 'parent2 deleted own reaction')
  const left = await as('teacher', `select reaction from circle_message_reactions where message_id = $1`, [learningMsgId])
  eq(left.rows.map(x => x.reaction), ['🤲'], 'remaining reaction')
})
await fails('learning circle: non-staff parent cannot send circle message', () =>
  as('parent2', `insert into circle_messages (circle_id, body) values ($1, 'Hello class')`, [circle.id]), /row-level security/)
await fails('learning circle: adult student cannot send circle message', () =>
  as('adult', `insert into circle_messages (circle_id, body) values ($1, 'Hello class')`, [adultCircle]), /row-level security/)
await fails('disallowed reaction emoji is rejected by CHECK constraint', () =>
  as('parent2', `insert into circle_message_reactions (message_id, reaction) values ($1, '🔥')`, [learningMsgId]), /check constraint/)
await ok('non-member cannot read messages, reactions, or check-ins', async () => {
  const m = await as('stranger', `select count(*)::int c from circle_messages`); eq(m.rows[0].c, 0, 'messages hidden')
  const r = await as('stranger', `select count(*)::int c from circle_message_reactions`); eq(r.rows[0].c, 0, 'reactions hidden')
  const h = await as('stranger', `select count(*)::int c from circle_heatmap_checkins`); eq(h.rows[0].c, 0, 'checkins hidden')
})
await fails('non-member cannot call get_circle_heatmap', () =>
  as('stranger', `select * from get_circle_heatmap($1, '2026-12-01', '2026-12-31')`, [friendsCircle.id]), /forbidden/)
await fails('anon cannot call get_circle_heatmap', () =>
  as('anon', `select * from get_circle_heatmap($1, '2026-12-01', '2026-12-31')`, [friendsCircle.id]), /permission denied/)

// ---- Chat: read pointers, reply quotes, notification link ------------------
await ok('chat unread: counts others\' messages after my pointer; mark_chat_read clears it', async () => {
  // The teacher (owner) joined before the follower's message, so it is 1 unread for them.
  const before = await as('teacher', `select unread from circle_chat_unread() where circle_id = $1`, [friendsCircle.id])
  eq(before.rows[0]?.unread, 1, 'teacher has 1 unread')
  const mine = await as('follower', `select unread from circle_chat_unread() where circle_id = $1`, [friendsCircle.id])
  eq(mine.rows[0]?.unread, 0, 'own messages never unread')
  await as('teacher', `select mark_chat_read($1)`, [friendsCircle.id])
  const after = await as('teacher', `select unread from circle_chat_unread() where circle_id = $1`, [friendsCircle.id])
  eq(after.rows[0]?.unread, 0, 'cleared')
  await as('teacher', `select mark_chat_read($1)`, [friendsCircle.id]) // idempotent upsert
  const r = await as('teacher', `select count(*)::int c from chat_reads`); eq(r.rows[0].c, 1, 'one pointer row')
})
await ok('chat_reads are private, and only for conversations you can read', async () => {
  const r = await as('follower', `select count(*)::int c from chat_reads`); eq(r.rows[0].c, 0, 'teacher pointer hidden')
  await as('parent', `select mark_chat_read($1)`, [student.id]) // guardian of the student thread
  await as('stranger', `select mark_chat_read($1)`, [friendsCircle.id]).then(
    () => { throw new Error('stranger allowed') },
    (e) => { if (!/row-level security/.test(e.message)) throw e },
  )
})
await ok('reply quotes a message of the same circle', async () => {
  const m = await as('teacher', `insert into circle_messages (circle_id, body, reply_to) values ($1, 'Wa alaikum assalam', $2) returning reply_to`, [friendsCircle.id, friendsMsgId])
  eq(m.rows[0].reply_to, friendsMsgId, 'reply_to stored')
})
await fails('reply cannot quote a message from another circle', () =>
  as('teacher', `insert into circle_messages (circle_id, body, reply_to) values ($1, 'x', $2)`, [friendsCircle.id, learningMsgId]), /row-level security/)
await ok('messages can carry a client-picked id (optimistic send), and a retry cannot duplicate', async () => {
  const id = '11111111-2222-4333-8444-555555555555'
  await as('follower', `insert into circle_messages (id, circle_id, body) values ($1, $2, 'optimistic')`, [id, friendsCircle.id])
  await as('follower', `insert into circle_messages (id, circle_id, body) values ($1, $2, 'optimistic')`, [id, friendsCircle.id])
    .then(() => { throw new Error('duplicate allowed') }, (e) => { if (!/duplicate key/.test(e.message)) throw e })
  const sid = '66666666-7777-4888-9999-aaaaaaaaaaaa'
  await as('parent', `insert into student_messages (id, student_id, body) values ($1, $2, 'optimistic thread')`, [sid, student.id])
  const r = await as('teacher', `select body from student_messages where id = $1`, [sid]); eq(r.rows[0]?.body, 'optimistic thread', 'thread message stored')
})
await ok('new teacher–parent message notification opens the chat screen', async () => {
  await as('teacher', `insert into student_messages (student_id, body) values ($1, 'See you Saturday')`, [student.id])
  const n = await as('parent', `select link from notifications where type = 'message.new' order by created_at desc limit 1`)
  if (!n.rows[0]?.link.endsWith(`/students/${student.id}/chat`)) throw new Error(`link: ${n.rows[0]?.link}`)
})
await fails('check-in rejected when settings.heatmap is false/missing', () =>
  as('teacher', `insert into circle_heatmap_checkins (circle_id, checkin_date) values ($1, '2026-12-13')`, [circle.id]), /row-level security/)
await ok('check-in privacy: hidden while heatmap_visible=false, visible when true, always counted in aggregate', async () => {
  // User A (follower) and User B (teacher) are both in friendsCircle (heatmap=true)
  await as('follower', `insert into circle_heatmap_checkins (circle_id, checkin_date) values ($1, '2026-12-13')`, [friendsCircle.id])
  await as('teacher', `insert into circle_heatmap_checkins (circle_id, checkin_date) values ($1, '2026-12-13')`, [friendsCircle.id])

  // User A sees own check-in, not User B's (both default heatmap_visible = false)
  const aBefore = await as('follower', `select user_id from circle_heatmap_checkins where circle_id = $1`, [friendsCircle.id])
  eq(aBefore.rows.map(x => x.user_id), [users.follower], 'follower sees only own checkin')

  // User B does not see User A's check-in yet
  const bBefore = await as('teacher', `select user_id from circle_heatmap_checkins where circle_id = $1`, [friendsCircle.id])
  eq(bBefore.rows.map(x => x.user_id), [users.teacher], 'teacher sees only own checkin while private')

  // Aggregate RPC counts BOTH contributors even while private
  const aggBefore = await as('teacher', `select checkin_date::text d, contributor_count from get_circle_heatmap($1, '2026-12-01', '2026-12-31')`, [friendsCircle.id])
  eq(aggBefore.rows, [{ d: '2026-12-13', contributor_count: 2 }], 'aggregate counts private checkins')

  // User A opts in to sharing heatmap_visible = true
  const upd = await as('follower', `update circle_members set heatmap_visible = true where circle_id = $1 and user_id = $2`, [friendsCircle.id, users.follower])
  eq(upd.affectedRows, 1, 'member updated own heatmap_visible')

  // Now User B sees User A's check-in as well
  const bAfter = await as('teacher', `select count(*)::int c from circle_heatmap_checkins where circle_id = $1`, [friendsCircle.id])
  eq(bAfter.rows[0].c, 2, 'teacher sees shared checkin')

  // Aggregate RPC still counts both
  const aggAfter = await as('follower', `select checkin_date::text d, contributor_count from get_circle_heatmap($1, '2026-12-01', '2026-12-31')`, [friendsCircle.id])
  eq(aggAfter.rows, [{ d: '2026-12-13', contributor_count: 2 }], 'aggregate still counts both')

  // Member cannot self-promote role while updating circle_members
  const esc = await as('follower', `update circle_members set role = 'teacher' where circle_id = $1 and user_id = $2`, [friendsCircle.id, users.follower])
  eq(esc.affectedRows, 0, 'self role promotion blocked')
})

// ---- Edit / delete a circle ----------------------------------------------------
await ok('circle edit: staff can rename and change settings; a parent cannot', async () => {
  // (`parent` was promoted to co-teacher earlier in this file; parent2 is still a plain parent.)
  const role = await db.query(`select role from circle_members where circle_id = $1 and user_id = $2`, [circle.id, users.parent2])
  eq(role.rows[0]?.role, 'parent', 'parent2 is a parent member')
  const denied = await as('parent2', `update circles set name = 'Hacked' where id = $1`, [circle.id])
  eq(denied.affectedRows, 0, 'parent update blocked')
  const done = await as('teacher', `update circles set name = 'Kids Hifz — Saturdays', settings = settings || '{"grades": true}'::jsonb where id = $1`, [circle.id])
  eq(done.affectedRows, 1, 'owner updated')
  const r = await as('teacher', `select name, settings->>'grades' g from circles where id = $1`, [circle.id])
  eq([r.rows[0].name, r.rows[0].g], ['Kids Hifz — Saturdays', 'true'], 'updated values')
})
await ok('circle delete: only the owner; chat and check-ins go with it', async () => {
  const notOwner = await as('follower', `delete from circles where id = $1`, [friendsCircle.id])
  eq(notOwner.affectedRows, 0, 'member delete blocked')
  const gone = await as('teacher', `delete from circles where id = $1`, [friendsCircle.id])
  eq(gone.affectedRows, 1, 'owner deleted')
  const left = await db.query(`select (select count(*) from circle_messages where circle_id = $1)::int m,
                                      (select count(*) from circle_heatmap_checkins where circle_id = $1)::int c,
                                      (select count(*) from circle_members where circle_id = $1)::int mem`, [friendsCircle.id])
  eq(left.rows[0], { m: 0, c: 0, mem: 0 }, 'cascaded rows')
})

const noRls = await db.query(`select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity`)
await ok('every public table has RLS', async () => eq(noRls.rows.map(r => r.relname), [], 'tables without RLS'))
const openDefiner = await db.query(`select proname from pg_proc where pronamespace = 'public'::regnamespace and prosecdef
  and has_function_privilege('anon', oid, 'execute')
  and proname not in ('is_mosque_admin','is_mosque_owner','is_circle_member','is_circle_staff','circle_type_of',
                      'is_guardian','is_staff_for_student','can_view_student','invite_preview')`)
await ok('no unexpected SECURITY DEFINER function is callable by anon', async () => eq(openDefiner.rows.map(r => r.proname), [], 'functions'))

const bucket = await db.query(`select file_size_limit, allowed_mime_types from storage.buckets where id = 'lesson-files'`)
await ok('lesson-files bucket takes 50 MB lesson audio (mp3/m4a) and still takes documents', async () => {
  const b = bucket.rows[0]
  eq(Number(b?.file_size_limit), 52428800, 'file_size_limit')
  for (const mime of ['audio/mpeg', 'audio/mp4', 'application/pdf']) {
    if (!b.allowed_mime_types.includes(mime)) throw new Error(`missing ${mime}`)
  }
  if (b.allowed_mime_types.some(m => m.startsWith('video/'))) throw new Error('video must go to YouTube, not the bucket')
})

console.log(failures ? `\n${failures} FAILED` : '\nALL PASSED')
process.exit(failures ? 1 : 0)
