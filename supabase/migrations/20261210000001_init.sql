-- =============================================================================
-- Mihrab — initial schema (the contract between Track A and Track B)
-- =============================================================================
-- Rules:
--   * Never edit this file after it has been applied. Add a new timestamped
--     migration instead (see docs/INTEGRATION.md).
--   * Every table has RLS enabled. Permissions live HERE, not in the app, so the
--     web app and the future mobile app obey the same rules.
--   * Helper functions used inside policies are SECURITY DEFINER with a fixed
--     search_path, so policies never query their own table (no recursion).
--   * Writes that cross users (notifications, joining by code, claiming a mosque)
--     go through SECURITY DEFINER RPCs, never direct inserts.
-- =============================================================================

create extension if not exists postgis with schema extensions;

-- -----------------------------------------------------------------------------
-- Enums
-- -----------------------------------------------------------------------------
create type public.mosque_status     as enum ('unclaimed', 'claimed', 'verified');
create type public.mosque_role       as enum ('owner', 'admin');
create type public.claim_status      as enum ('pending', 'approved', 'rejected');
create type public.lesson_topic      as enum ('quran', 'tafsir', 'hadith', 'fiqh', 'aqeedah', 'seerah',
                                              'tajweed', 'arabic', 'family', 'general');
create type public.lesson_audience   as enum ('everyone', 'men', 'women', 'youth', 'kids');
create type public.lesson_level      as enum ('all', 'beginner', 'intermediate', 'advanced');
create type public.recurrence        as enum ('weekly', 'once');
create type public.resource_kind     as enum ('recording', 'file', 'link');
create type public.post_kind         as enum ('announcement', 'event');
create type public.circle_type       as enum ('learning', 'friends');
create type public.circle_role       as enum ('owner', 'teacher', 'parent', 'student', 'member');
create type public.attendance_status as enum ('present', 'absent', 'late', 'excused');
create type public.progress_kind     as enum ('memorization', 'revision');

-- -----------------------------------------------------------------------------
-- Profiles (1 row per auth user, created by trigger)
-- -----------------------------------------------------------------------------
create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  avatar_url   text,
  created_at   timestamptz not null default now()
);

create function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(nullif(new.raw_user_meta_data ->> 'display_name', ''),
                           nullif(new.raw_user_meta_data ->> 'full_name', ''), 'Member'));
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- -----------------------------------------------------------------------------
-- Mosques
-- -----------------------------------------------------------------------------
create table public.mosques (
  id             uuid primary key default gen_random_uuid(),
  slug           text not null unique,
  name           text not null check (length(name) between 2 and 160),
  description    text,
  address        text,
  city           text,
  country_code   text check (country_code is null or length(country_code) = 2),
  timezone       text not null default 'UTC',          -- IANA, e.g. 'Africa/Cairo'
  lat            double precision not null check (lat between -90 and 90),
  lng            double precision not null check (lng between -180 and 180),
  location       extensions.geography(Point, 4326),     -- maintained by trigger from lat/lng
  phone          text,
  website        text,
  whatsapp_url   text,
  cover_url      text,
  status         public.mosque_status not null default 'unclaimed',
  osm_type       text,                                  -- 'node' | 'way' | 'relation'
  osm_id         bigint,
  follower_count integer not null default 0,
  created_by     uuid references public.profiles (id) on delete set null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (osm_type, osm_id)
);
create index mosques_location_idx on public.mosques using gist (location);
create index mosques_lat_lng_idx  on public.mosques (lat, lng);

create function public.mosques_set_location()
returns trigger language plpgsql set search_path = public, extensions as $$
begin
  new.location   := extensions.st_setsrid(extensions.st_makepoint(new.lng, new.lat), 4326)::extensions.geography;
  new.updated_at := now();
  return new;
end $$;

create trigger mosques_set_location
  before insert or update of lat, lng, name, description, address, city, timezone,
                             phone, website, whatsapp_url, cover_url
  on public.mosques
  for each row execute function public.mosques_set_location();

create table public.mosque_members (
  mosque_id  uuid not null references public.mosques (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  role       public.mosque_role not null default 'admin',
  created_at timestamptz not null default now(),
  primary key (mosque_id, user_id)
);
create index mosque_members_user_idx on public.mosque_members (user_id);

create table public.mosque_claims (
  id          uuid primary key default gen_random_uuid(),
  mosque_id   uuid not null references public.mosques (id) on delete cascade,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  message     text,
  status      public.claim_status not null default 'pending',
  created_at  timestamptz not null default now(),
  reviewed_at timestamptz
);

create table public.mosque_follows (
  mosque_id  uuid not null references public.mosques (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (mosque_id, user_id)
);
create index mosque_follows_user_idx on public.mosque_follows (user_id);

-- -----------------------------------------------------------------------------
-- Lessons, sessions, resources (library), posts
-- -----------------------------------------------------------------------------
create table public.lesson_series (
  id               uuid primary key default gen_random_uuid(),
  mosque_id        uuid not null references public.mosques (id) on delete cascade,
  title            text not null check (length(title) between 2 and 200),
  description      text,
  teacher_name     text not null default '',
  topic            public.lesson_topic not null default 'general',
  audience         public.lesson_audience not null default 'everyone',
  level            public.lesson_level not null default 'all',
  recurrence       public.recurrence not null default 'weekly',
  days_of_week     smallint[] not null default '{}'   -- 0 = Sunday … 6 = Saturday (weekly)
                   check (days_of_week <@ array[0,1,2,3,4,5,6]::smallint[]),
  start_time       time not null,                      -- local time in mosques.timezone
  duration_minutes integer not null default 60 check (duration_minutes between 5 and 600),
  starts_on        date,                               -- the date for 'once'; optional start for 'weekly'
  ends_on          date,
  location_note    text,                               -- e.g. 'Main hall, sisters upstairs'
  is_active        boolean not null default true,
  created_by       uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  search           tsvector generated always as (
                     to_tsvector('simple', coalesce(title, '') || ' ' || coalesce(teacher_name, '')
                                           || ' ' || coalesce(description, ''))
                   ) stored,
  check (recurrence = 'once' or cardinality(days_of_week) > 0),
  check (recurrence = 'weekly' or starts_on is not null)
);
create index lesson_series_mosque_idx on public.lesson_series (mosque_id);
create index lesson_series_search_idx on public.lesson_series using gin (search);
create index lesson_series_days_idx   on public.lesson_series using gin (days_of_week);

create table public.lesson_sessions (
  id           uuid primary key default gen_random_uuid(),
  series_id    uuid not null references public.lesson_series (id) on delete cascade,
  session_date date not null,
  title        text,                                   -- e.g. 'Ep. 5 — Yusuf 1–10'
  summary      text,
  created_at   timestamptz not null default now(),
  unique (id, series_id)
);
create index lesson_sessions_series_idx on public.lesson_sessions (series_id, session_date desc);

create table public.resources (
  id           uuid primary key default gen_random_uuid(),
  series_id    uuid not null references public.lesson_series (id) on delete cascade,
  session_id   uuid,
  kind         public.resource_kind not null,
  title        text not null,
  url          text,                                   -- external link (YouTube, SoundCloud, Drive…)
  storage_path text,                                   -- object in bucket 'lesson-files'
  provider     text,                                   -- 'youtube' | 'soundcloud' | 'drive' | 'telegram' | 'other'
  created_by   uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at   timestamptz not null default now(),
  check (url is not null or storage_path is not null),
  check (url is null or url ~* '^https?://'),
  foreign key (session_id, series_id) references public.lesson_sessions (id, series_id) on delete cascade
);
create index resources_series_idx on public.resources (series_id, created_at desc);

create table public.posts (
  id         uuid primary key default gen_random_uuid(),
  mosque_id  uuid not null references public.mosques (id) on delete cascade,
  kind       public.post_kind not null default 'announcement',
  title      text not null,
  body       text,
  starts_at  timestamptz,                               -- events only
  ends_at    timestamptz,
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index posts_mosque_idx on public.posts (mosque_id, created_at desc);

-- -----------------------------------------------------------------------------
-- Notifications (the in-app feed; push/email channels read from here later)
-- -----------------------------------------------------------------------------
create table public.notifications (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  -- UI renders text from i18n using `type` + `data` (names are in data); title/body are the English fallback
  type       text not null,     -- 'lesson.new' | 'post.new' | 'recording.new' | 'progress.new' | 'message.new' | …
  title      text not null,
  body       text,
  link       text,              -- app route, e.g. '/lessons/<id>'
  actor_id   uuid references public.profiles (id) on delete set null,
  data       jsonb not null default '{}',
  read_at    timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);

-- -----------------------------------------------------------------------------
-- Circles (learning circles now; friends circles later)
-- -----------------------------------------------------------------------------
create table public.circles (
  id          uuid primary key default gen_random_uuid(),
  type        public.circle_type not null,
  name        text not null check (length(name) between 2 and 120),
  description text,
  owner_id    uuid not null references public.profiles (id) on delete cascade,
  mosque_id   uuid references public.mosques (id) on delete set null,
  listed      boolean not null default false,  -- shown publicly on the mosque page (still invite-only)
  settings    jsonb not null default
              '{"attendance": true, "progress": true, "grades": false, "parent_notes": true}',
  created_at  timestamptz not null default now(),
  check (not listed or mosque_id is not null)
);
create index circles_mosque_idx on public.circles (mosque_id);

create table public.circle_members (
  circle_id uuid not null references public.circles (id) on delete cascade,
  user_id   uuid not null references public.profiles (id) on delete cascade,
  role      public.circle_role not null,
  joined_at timestamptz not null default now(),
  primary key (circle_id, user_id)
);
create index circle_members_user_idx on public.circle_members (user_id);

-- The roster. A teacher adds students by name; a parent links to one later.
create table public.students (
  id           uuid primary key default gen_random_uuid(),
  circle_id    uuid not null references public.circles (id) on delete cascade,
  display_name text not null,
  user_id      uuid references public.profiles (id) on delete set null,  -- adult learner who is a user
  created_by   uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at   timestamptz not null default now(),
  unique (circle_id, user_id)
);
create index students_circle_idx on public.students (circle_id);

create table public.student_guardians (
  student_id uuid not null references public.students (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (student_id, user_id)
);
create index student_guardians_user_idx on public.student_guardians (user_id);

-- Invite codes. role='parent' invites are tied to one student and are single-use.
create table public.circle_invites (
  code       text primary key default substr(replace(gen_random_uuid()::text, '-', ''), 1, 12),
  circle_id  uuid not null references public.circles (id) on delete cascade,
  role       public.circle_role not null check (role <> 'owner'),
  student_id uuid references public.students (id) on delete cascade,
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  expires_at timestamptz,
  used_at    timestamptz,
  used_by    uuid references public.profiles (id) on delete set null,
  check ((role = 'parent') = (student_id is not null))
);

create table public.circle_sessions (
  id           uuid primary key default gen_random_uuid(),
  circle_id    uuid not null references public.circles (id) on delete cascade,
  session_date date not null default current_date,
  title        text,
  notes        text,
  created_by   uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at   timestamptz not null default now()
);
create index circle_sessions_circle_idx on public.circle_sessions (circle_id, session_date desc);

create table public.attendance (
  session_id uuid not null references public.circle_sessions (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  status     public.attendance_status not null,
  note       text,
  primary key (session_id, student_id)
);

create table public.progress_entries (
  id             uuid primary key default gen_random_uuid(),
  student_id     uuid not null references public.students (id) on delete cascade,
  session_id     uuid references public.circle_sessions (id) on delete set null,
  kind           public.progress_kind not null,
  surah_from     smallint not null check (surah_from between 1 and 114),
  ayah_from      smallint not null check (ayah_from >= 1),
  surah_to       smallint not null check (surah_to between 1 and 114),
  ayah_to        smallint not null check (ayah_to >= 1),
  tajweed_rating smallint check (tajweed_rating between 1 and 5),
  fluency_rating smallint check (fluency_rating between 1 and 5),
  grade          numeric(5, 2),                           -- only if circles.settings.grades
  note           text,
  created_by     uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at     timestamptz not null default now(),
  check ((surah_to, ayah_to) >= (surah_from, ayah_from))
);
create index progress_entries_student_idx on public.progress_entries (student_id, created_at desc);

-- Teacher <-> parent thread about one student.
create table public.student_messages (
  id         uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  author_id  uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  body       text not null check (length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index student_messages_student_idx on public.student_messages (student_id, created_at);

-- =============================================================================
-- Permission helpers (SECURITY DEFINER: they bypass RLS, so policies never recurse)
-- =============================================================================
create function public.is_mosque_admin(p_mosque uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.mosque_members
                 where mosque_id = p_mosque and user_id = auth.uid());
$$;

create function public.is_mosque_owner(p_mosque uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.mosque_members
                 where mosque_id = p_mosque and user_id = auth.uid() and role = 'owner');
$$;

create function public.is_circle_member(p_circle uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.circle_members
                 where circle_id = p_circle and user_id = auth.uid());
$$;

create function public.is_circle_staff(p_circle uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.circle_members
                 where circle_id = p_circle and user_id = auth.uid() and role in ('owner', 'teacher'));
$$;

create function public.circle_type_of(p_circle uuid)
returns public.circle_type language sql stable security definer set search_path = public as $$
  select type from public.circles where id = p_circle;
$$;

create function public.is_guardian(p_student uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.student_guardians
                 where student_id = p_student and user_id = auth.uid());
$$;

create function public.is_staff_for_student(p_student uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.students s
                 join public.circle_members m on m.circle_id = s.circle_id
                 where s.id = p_student and m.user_id = auth.uid() and m.role in ('owner', 'teacher'));
$$;

-- staff of the student's circle, a linked parent, or the (adult) student themself
create function public.can_view_student(p_student uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_staff_for_student(p_student)
      or public.is_guardian(p_student)
      or exists (select 1 from public.students where id = p_student and user_id = auth.uid());
$$;

-- =============================================================================
-- Notification helpers (internal: not callable by clients)
-- =============================================================================
create function public.notify_user(p_user uuid, p_type text, p_title text, p_body text,
                                   p_link text, p_data jsonb default '{}')
returns void language sql security definer set search_path = public as $$
  insert into public.notifications (user_id, type, title, body, link, actor_id, data)
  select p_user, p_type, p_title, p_body, p_link, auth.uid(), coalesce(p_data, '{}')
  where p_user is distinct from auth.uid();
$$;

create function public.notify_mosque_followers(p_mosque uuid, p_type text, p_title text,
                                               p_body text, p_link text, p_data jsonb default '{}')
returns void language sql security definer set search_path = public as $$
  insert into public.notifications (user_id, type, title, body, link, actor_id, data)
  select f.user_id, p_type, p_title, p_body, p_link, auth.uid(), coalesce(p_data, '{}')
  from public.mosque_follows f
  where f.mosque_id = p_mosque and f.user_id is distinct from auth.uid();
$$;

-- Fan-out triggers -------------------------------------------------------------
create function public.on_lesson_series_created()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_mosque text;
begin
  select name into v_mosque from public.mosques where id = new.mosque_id;
  perform public.notify_mosque_followers(new.mosque_id, 'lesson.new',
    'New lesson at ' || v_mosque, new.title, '/lessons/' || new.id,
    jsonb_build_object('series_id', new.id, 'mosque_id', new.mosque_id, 'mosque_name', v_mosque, 'title', new.title));
  return new;
end $$;
create trigger lesson_series_notify after insert on public.lesson_series
  for each row execute function public.on_lesson_series_created();

create function public.on_post_created()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_mosque record;
begin
  select name, slug into v_mosque from public.mosques where id = new.mosque_id;
  perform public.notify_mosque_followers(new.mosque_id, 'post.new',
    v_mosque.name || ': ' || new.title, left(coalesce(new.body, ''), 200),
    '/mosques/' || v_mosque.slug || '#post-' || new.id,
    jsonb_build_object('post_id', new.id, 'mosque_id', new.mosque_id, 'mosque_name', v_mosque.name, 'title', new.title));
  return new;
end $$;
create trigger posts_notify after insert on public.posts
  for each row execute function public.on_post_created();

create function public.on_recording_added()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_series record;
begin
  if new.kind <> 'recording' then return new; end if;
  select s.mosque_id, s.title into v_series from public.lesson_series s where s.id = new.series_id;
  perform public.notify_mosque_followers(v_series.mosque_id, 'recording.new',
    'New recording: ' || v_series.title, new.title, '/lessons/' || new.series_id,
    jsonb_build_object('series_id', new.series_id, 'resource_id', new.id, 'series_title', v_series.title, 'title', new.title));
  return new;
end $$;
create trigger resources_notify after insert on public.resources
  for each row execute function public.on_recording_added();

create function public.on_progress_added()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_name text; v_circle uuid;
begin
  select display_name, circle_id into v_name, v_circle from public.students where id = new.student_id;
  perform public.notify_user(g.user_id, 'progress.new', 'New progress for ' || v_name,
            coalesce(new.note, ''), '/circles/' || v_circle || '/students/' || new.student_id,
            jsonb_build_object('student_id', new.student_id, 'student_name', v_name))
  from public.student_guardians g where g.student_id = new.student_id;
  return new;
end $$;
create trigger progress_notify after insert on public.progress_entries
  for each row execute function public.on_progress_added();

create function public.on_student_message()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_name text; v_circle uuid; v_link text;
begin
  select display_name, circle_id into v_name, v_circle from public.students where id = new.student_id;
  v_link := '/circles/' || v_circle || '/students/' || new.student_id;
  -- everyone on the thread except the author: staff, guardians, the adult student
  perform public.notify_user(u.user_id, 'message.new', 'New message about ' || v_name,
            left(new.body, 200), v_link, jsonb_build_object('student_id', new.student_id, 'student_name', v_name))
  from (
    select m.user_id from public.circle_members m
      where m.circle_id = v_circle and m.role in ('owner', 'teacher')
    union select g.user_id from public.student_guardians g where g.student_id = new.student_id
    union select s.user_id from public.students s where s.id = new.student_id and s.user_id is not null
  ) u
  where u.user_id <> new.author_id;
  return new;
end $$;
create trigger student_messages_notify after insert on public.student_messages
  for each row execute function public.on_student_message();

create function public.on_follow_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    update public.mosques set follower_count = follower_count + 1 where id = new.mosque_id;
  else
    update public.mosques set follower_count = greatest(follower_count - 1, 0) where id = old.mosque_id;
  end if;
  return null;
end $$;
create trigger mosque_follows_count after insert or delete on public.mosque_follows
  for each row execute function public.on_follow_change();

-- Removing someone from a circle also removes their guardian links / adult-student link there.
create function public.on_circle_member_removed()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from public.student_guardians g using public.students s
   where g.student_id = s.id and s.circle_id = old.circle_id and g.user_id = old.user_id;
  update public.students set user_id = null where circle_id = old.circle_id and user_id = old.user_id;
  return old;
end $$;
create trigger circle_members_cleanup after delete on public.circle_members
  for each row execute function public.on_circle_member_removed();

-- =============================================================================
-- RPCs (called from the app with supabase.rpc(...))
-- =============================================================================
create function public.slugify(p text)
returns text language sql immutable as $$
  select coalesce(nullif(trim(both '-' from regexp_replace(lower(p), '[^a-z0-9]+', '-', 'g')), ''), 'mosque');
$$;

create function public.try_uuid(p text)
returns uuid language sql immutable as $$
  select case when p ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then p::uuid end;
$$;

-- Create a brand-new mosque page; the caller becomes its owner.
create function public.create_mosque(p_name text, p_lat double precision, p_lng double precision,
                                     p_timezone text default 'UTC', p_address text default null,
                                     p_city text default null, p_country_code text default null,
                                     p_description text default null)
returns public.mosques language plpgsql security definer set search_path = public as $$
declare v public.mosques;
begin
  if auth.uid() is null then raise exception 'not authenticated' using errcode = '42501'; end if;
  insert into public.mosques (slug, name, description, address, city, country_code, timezone,
                              lat, lng, status, created_by)
  values (public.slugify(p_name) || '-' || substr(md5(gen_random_uuid()::text), 1, 5),
          p_name, p_description, p_address, p_city, upper(p_country_code), p_timezone,
          p_lat, p_lng, 'claimed', auth.uid())
  returning * into v;
  insert into public.mosque_members (mosque_id, user_id, role) values (v.id, auth.uid(), 'owner');
  return v;
end $$;

-- Claim an unclaimed (imported) mosque.
-- HACKATHON: auto-approves. Before production launch, set v_auto_approve := false
-- and build the review flow (see docs/ARCHITECTURE.md §9).
create function public.claim_mosque(p_mosque uuid, p_message text default null)
returns public.mosque_claims language plpgsql security definer set search_path = public as $$
declare
  v_auto_approve boolean := true;
  v_status public.mosque_status;
  v public.mosque_claims;
begin
  if auth.uid() is null then raise exception 'not authenticated' using errcode = '42501'; end if;
  select status into v_status from public.mosques where id = p_mosque for update;
  if v_status is null then raise exception 'mosque not found' using errcode = 'P0002'; end if;
  if v_status <> 'unclaimed' or exists (select 1 from public.mosque_members where mosque_id = p_mosque) then
    raise exception 'mosque already claimed' using errcode = 'P0001';
  end if;

  insert into public.mosque_claims (mosque_id, user_id, message, status, reviewed_at)
  values (p_mosque, auth.uid(), p_message,
          case when v_auto_approve then 'approved'::public.claim_status else 'pending' end,
          case when v_auto_approve then now() end)
  returning * into v;

  if v_auto_approve then
    update public.mosques set status = 'claimed' where id = p_mosque;
    insert into public.mosque_members (mosque_id, user_id, role) values (p_mosque, auth.uid(), 'owner')
      on conflict do nothing;
  end if;
  return v;
end $$;

-- Owner adds another admin by email.
create function public.add_mosque_admin(p_mosque uuid, p_email text)
returns void language plpgsql security definer set search_path = public as $$
declare v_user uuid;
begin
  if not public.is_mosque_owner(p_mosque) then raise exception 'forbidden' using errcode = '42501'; end if;
  select id into v_user from auth.users where lower(email) = lower(trim(p_email));
  if v_user is null then raise exception 'no user with that email' using errcode = 'P0002'; end if;
  insert into public.mosque_members (mosque_id, user_id, role) values (p_mosque, v_user, 'admin')
    on conflict do nothing;
end $$;

-- Create a circle; the caller becomes its owner. Linking to a mosque requires being its admin.
create function public.create_circle(p_type public.circle_type, p_name text,
                                     p_description text default null, p_mosque uuid default null,
                                     p_settings jsonb default null, p_listed boolean default false)
returns public.circles language plpgsql security definer set search_path = public as $$
declare v public.circles;
begin
  if auth.uid() is null then raise exception 'not authenticated' using errcode = '42501'; end if;
  if p_mosque is not null and not public.is_mosque_admin(p_mosque) then
    raise exception 'only mosque admins can link a circle to the mosque' using errcode = '42501';
  end if;
  insert into public.circles (type, name, description, owner_id, mosque_id, listed, settings)
  values (p_type, p_name, p_description, auth.uid(), p_mosque,
          coalesce(p_listed, false) and p_mosque is not null,
          coalesce(p_settings,
                   case when p_type = 'learning'
                        then '{"attendance": true, "progress": true, "grades": false, "parent_notes": true}'::jsonb
                        else '{"chat": true, "habit": null}'::jsonb end))
  returning * into v;
  insert into public.circle_members (circle_id, user_id, role) values (v.id, auth.uid(), 'owner');
  return v;
end $$;

-- Accept an invite code. Returns the circle id.
--   role 'parent'  -> becomes a circle member + guardian of invite.student_id (single-use code)
--   role 'student' -> becomes a member + gets a roster row linked to their account
--   role 'teacher' / 'member' -> becomes a member
create function public.accept_invite(p_code text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_inv  public.circle_invites;
  v_name text;
begin
  if auth.uid() is null then raise exception 'not authenticated' using errcode = '42501'; end if;
  select * into v_inv from public.circle_invites where code = lower(trim(p_code)) for update;
  if v_inv.code is null then raise exception 'invalid code' using errcode = 'P0002'; end if;
  if v_inv.expires_at is not null and v_inv.expires_at < now() then
    raise exception 'code expired' using errcode = 'P0001';
  end if;
  if v_inv.role in ('parent', 'teacher') and v_inv.used_at is not null and v_inv.used_by is distinct from auth.uid() then
    raise exception 'code already used' using errcode = 'P0001';
  end if;

  -- never downgrade an existing owner/teacher; a teacher invite upgrades parent/student/member
  insert into public.circle_members (circle_id, user_id, role)
  values (v_inv.circle_id, auth.uid(), v_inv.role)
  on conflict (circle_id, user_id) do update set role = excluded.role
    where excluded.role = 'teacher' and circle_members.role in ('parent', 'student', 'member');

  if v_inv.role = 'parent' then
    insert into public.student_guardians (student_id, user_id)
    values (v_inv.student_id, auth.uid()) on conflict do nothing;
    update public.circle_invites set used_at = now(), used_by = auth.uid() where code = v_inv.code;
  elsif v_inv.role = 'teacher' then
    update public.circle_invites set used_at = now(), used_by = auth.uid() where code = v_inv.code;
  elsif v_inv.role = 'student' then
    select display_name into v_name from public.profiles where id = auth.uid();
    insert into public.students (circle_id, display_name, user_id, created_by)
    values (v_inv.circle_id, coalesce(nullif(v_name, ''), 'Student'), auth.uid(), auth.uid())
    on conflict (circle_id, user_id) do nothing;
  end if;
  return v_inv.circle_id;
end $$;

-- What does this code join? (for /join/[code] before accepting)
create function public.invite_preview(p_code text)
returns table (circle_id uuid, circle_name text, circle_type public.circle_type, role public.circle_role,
               student_name text, expired boolean, used boolean)
language sql stable security definer set search_path = public as $$
  select c.id, c.name, c.type, i.role, s.display_name,
         coalesce(i.expires_at < now(), false),
         i.role in ('parent', 'teacher') and i.used_at is not null
  from public.circle_invites i
  join public.circles c on c.id = i.circle_id
  left join public.students s on s.id = i.student_id
  where i.code = lower(trim(p_code));
$$;

-- Mosques near a point, nearest first.
create function public.nearby_mosques(p_lat double precision, p_lng double precision,
                                      p_radius_km double precision default 25, p_limit integer default 50)
returns table (id uuid, slug text, name text, city text, lat double precision, lng double precision,
               status public.mosque_status, follower_count integer, distance_km double precision)
language sql stable set search_path = public, extensions as $$
  select m.id, m.slug, m.name, m.city, m.lat, m.lng, m.status, m.follower_count,
         extensions.st_distance(m.location, extensions.st_makepoint(p_lng, p_lat)::extensions.geography) / 1000.0
  from public.mosques m
  where extensions.st_dwithin(m.location, extensions.st_makepoint(p_lng, p_lat)::extensions.geography,
                              p_radius_km * 1000)
  order by m.location operator(extensions.<->) extensions.st_makepoint(p_lng, p_lat)::extensions.geography
  limit least(coalesce(p_limit, 50), 200);
$$;

-- Lesson discovery. Every filter is optional. Pass lat/lng to sort by distance.
create function public.search_lessons(p_query text default null, p_topic public.lesson_topic default null,
                                      p_day smallint default null, p_audience public.lesson_audience default null,
                                      p_lat double precision default null, p_lng double precision default null,
                                      p_radius_km double precision default 50, p_limit integer default 50)
returns table (series_id uuid, title text, teacher_name text, topic public.lesson_topic,
               audience public.lesson_audience, level public.lesson_level, recurrence public.recurrence,
               days_of_week smallint[], start_time time, starts_on date, ends_on date,
               duration_minutes integer, location_note text, mosque_id uuid, mosque_slug text, mosque_name text, mosque_timezone text,
               lat double precision, lng double precision, distance_km double precision)
language sql stable set search_path = public, extensions as $$
  with origin as (
    select case when p_lat is not null and p_lng is not null
                then extensions.st_makepoint(p_lng, p_lat)::extensions.geography end as g
  )
  select s.id, s.title, s.teacher_name, s.topic, s.audience, s.level, s.recurrence,
         s.days_of_week, s.start_time, s.starts_on, s.ends_on, s.duration_minutes, s.location_note,
         m.id, m.slug, m.name, m.timezone, m.lat, m.lng,
         case when o.g is not null then extensions.st_distance(m.location, o.g) / 1000.0 end
  from public.lesson_series s
  join public.mosques m on m.id = s.mosque_id
  cross join origin o
  where s.is_active
    and (p_query is null or p_query = '' or s.search @@ websearch_to_tsquery('simple', p_query)
         or s.topic::text = lower(trim(p_query)) or m.name ilike '%' || p_query || '%')
    and (p_topic is null or s.topic = p_topic)
    and (p_audience is null or s.audience = p_audience)
    and (p_day is null or p_day = any (s.days_of_week)
         or (s.recurrence = 'once' and extract(dow from s.starts_on) = p_day))
    and (o.g is null or extensions.st_dwithin(m.location, o.g, coalesce(p_radius_km, 50) * 1000))
    and (s.ends_on is null or s.ends_on >= current_date)
    and (s.recurrence = 'weekly' or s.starts_on >= current_date)
  order by case when o.g is not null then extensions.st_distance(m.location, o.g) end nulls last,
           s.start_time
  limit least(coalesce(p_limit, 50), 200);
$$;

-- =============================================================================
-- Row Level Security
-- =============================================================================
alter table public.profiles          enable row level security;
alter table public.mosques           enable row level security;
alter table public.mosque_members    enable row level security;
alter table public.mosque_claims     enable row level security;
alter table public.mosque_follows    enable row level security;
alter table public.lesson_series     enable row level security;
alter table public.lesson_sessions   enable row level security;
alter table public.resources         enable row level security;
alter table public.posts             enable row level security;
alter table public.notifications     enable row level security;
alter table public.circles           enable row level security;
alter table public.circle_members    enable row level security;
alter table public.students          enable row level security;
alter table public.student_guardians enable row level security;
alter table public.circle_invites    enable row level security;
alter table public.circle_sessions   enable row level security;
alter table public.attendance        enable row level security;
alter table public.progress_entries  enable row level security;
alter table public.student_messages  enable row level security;

-- profiles: names are visible to signed-in users; you edit only yourself
create policy profiles_select on public.profiles for select to authenticated using (true);
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- mosques: public read; admins edit (insert only via create_mosque / claim_mosque)
create policy mosques_select on public.mosques for select to anon, authenticated using (true);
create policy mosques_update on public.mosques for update to authenticated
  using (public.is_mosque_admin(id)) with check (public.is_mosque_admin(id));
create policy mosques_delete on public.mosques for delete to authenticated
  using (public.is_mosque_owner(id) and osm_id is null);

-- mosque_members: you see your own rows; admins see the team; owner manages
create policy mosque_members_select on public.mosque_members for select to authenticated
  using (user_id = auth.uid() or public.is_mosque_admin(mosque_id));
create policy mosque_members_delete on public.mosque_members for delete to authenticated
  using (public.is_mosque_owner(mosque_id) and role <> 'owner');

-- mosque_claims: you see your own claims
create policy mosque_claims_select on public.mosque_claims for select to authenticated
  using (user_id = auth.uid());

-- mosque_follows: you manage your own follows
create policy mosque_follows_select on public.mosque_follows for select to authenticated
  using (user_id = auth.uid());
create policy mosque_follows_insert on public.mosque_follows for insert to authenticated
  with check (user_id = auth.uid());
create policy mosque_follows_delete on public.mosque_follows for delete to authenticated
  using (user_id = auth.uid());

-- lesson_series / posts: public read; mosque admins write
create policy lesson_series_select on public.lesson_series for select to anon, authenticated using (true);
create policy lesson_series_insert on public.lesson_series for insert to authenticated
  with check (public.is_mosque_admin(mosque_id));
create policy lesson_series_update on public.lesson_series for update to authenticated
  using (public.is_mosque_admin(mosque_id)) with check (public.is_mosque_admin(mosque_id));
create policy lesson_series_delete on public.lesson_series for delete to authenticated
  using (public.is_mosque_admin(mosque_id));

create policy posts_select on public.posts for select to anon, authenticated using (true);
create policy posts_insert on public.posts for insert to authenticated
  with check (public.is_mosque_admin(mosque_id));
create policy posts_update on public.posts for update to authenticated
  using (public.is_mosque_admin(mosque_id)) with check (public.is_mosque_admin(mosque_id));
create policy posts_delete on public.posts for delete to authenticated
  using (public.is_mosque_admin(mosque_id));

-- lesson_sessions / resources: public read; admins of the series' mosque write
create policy lesson_sessions_select on public.lesson_sessions for select to anon, authenticated using (true);
create policy lesson_sessions_write on public.lesson_sessions for all to authenticated
  using (public.is_mosque_admin((select s.mosque_id from public.lesson_series s where s.id = series_id)))
  with check (public.is_mosque_admin((select s.mosque_id from public.lesson_series s where s.id = series_id)));

create policy resources_select on public.resources for select to anon, authenticated using (true);
create policy resources_write on public.resources for all to authenticated
  using (public.is_mosque_admin((select s.mosque_id from public.lesson_series s where s.id = series_id)))
  with check (public.is_mosque_admin((select s.mosque_id from public.lesson_series s where s.id = series_id)));

-- notifications: only your own; you may mark read and delete
create policy notifications_select on public.notifications for select to authenticated
  using (user_id = auth.uid());
create policy notifications_update on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy notifications_delete on public.notifications for delete to authenticated
  using (user_id = auth.uid());

-- circles: members see their circles; listed mosque circles are publicly visible
create policy circles_select on public.circles for select to anon, authenticated
  using (listed or public.is_circle_member(id));
create policy circles_update on public.circles for update to authenticated
  using (public.is_circle_staff(id)) with check (public.is_circle_staff(id));
create policy circles_delete on public.circles for delete to authenticated
  using (owner_id = auth.uid());

-- circle_members: yourself; staff see everyone; members see the teachers;
-- in friends circles members see each other. Parents never see other parents.
create policy circle_members_select on public.circle_members for select to authenticated
  using (user_id = auth.uid()
         or public.is_circle_staff(circle_id)
         or (public.is_circle_member(circle_id)
             and (role in ('owner', 'teacher') or public.circle_type_of(circle_id) = 'friends')));
create policy circle_members_delete on public.circle_members for delete to authenticated
  using ((user_id = auth.uid() and role <> 'owner')
         or (public.is_circle_staff(circle_id) and role <> 'owner'));
create policy circle_members_update on public.circle_members for update to authenticated
  using (user_id <> auth.uid()
         and exists (select 1 from public.circles c where c.id = circle_id and c.owner_id = auth.uid()))
  with check (role <> 'owner');

-- students (roster): staff manage; parents and the adult student see their own row
create policy students_select on public.students for select to authenticated
  using (public.can_view_student(id) or public.is_circle_staff(circle_id));
create policy students_insert on public.students for insert to authenticated
  with check (public.is_circle_staff(circle_id));
create policy students_update on public.students for update to authenticated
  using (public.is_circle_staff(circle_id)) with check (public.is_circle_staff(circle_id));
create policy students_delete on public.students for delete to authenticated
  using (public.is_circle_staff(circle_id));

-- student_guardians: staff and the guardian see the link; created only by accept_invite
create policy student_guardians_select on public.student_guardians for select to authenticated
  using (user_id = auth.uid() or public.is_staff_for_student(student_id));
create policy student_guardians_delete on public.student_guardians for delete to authenticated
  using (user_id = auth.uid() or public.is_staff_for_student(student_id));

-- circle_invites: staff only (joining goes through accept_invite)
create policy circle_invites_select on public.circle_invites for select to authenticated
  using (public.is_circle_staff(circle_id));
create policy circle_invites_insert on public.circle_invites for insert to authenticated
  with check (public.is_circle_staff(circle_id)
              and (student_id is null
                   or exists (select 1 from public.students s
                              where s.id = student_id and s.circle_id = circle_invites.circle_id)));
create policy circle_invites_delete on public.circle_invites for delete to authenticated
  using (public.is_circle_staff(circle_id));

-- circle_sessions: members read; staff write
create policy circle_sessions_select on public.circle_sessions for select to authenticated
  using (public.is_circle_member(circle_id));
create policy circle_sessions_write on public.circle_sessions for all to authenticated
  using (public.is_circle_staff(circle_id)) with check (public.is_circle_staff(circle_id));

-- attendance / progress: whoever can view the student reads; staff write
create policy attendance_select on public.attendance for select to authenticated
  using (public.can_view_student(student_id));
create policy attendance_write on public.attendance for all to authenticated
  using (public.is_staff_for_student(student_id)) with check (public.is_staff_for_student(student_id));

create policy progress_select on public.progress_entries for select to authenticated
  using (public.can_view_student(student_id));
create policy progress_write on public.progress_entries for all to authenticated
  using (public.is_staff_for_student(student_id)) with check (public.is_staff_for_student(student_id));

-- student_messages: the thread is visible to staff, guardians and the adult student
create policy student_messages_select on public.student_messages for select to authenticated
  using (public.can_view_student(student_id));
create policy student_messages_insert on public.student_messages for insert to authenticated
  with check (author_id = auth.uid() and public.can_view_student(student_id));

-- =============================================================================
-- Grants (explicit, so we don't depend on project defaults)
-- =============================================================================
grant usage on schema public to anon, authenticated;

revoke all on all tables in schema public from anon, authenticated;

grant select on public.mosques, public.lesson_series, public.lesson_sessions, public.resources,
                public.posts, public.circles
  to anon, authenticated;

grant select on public.profiles, public.mosque_members, public.mosque_claims, public.mosque_follows,
                public.notifications, public.circle_members, public.students, public.student_guardians,
                public.circle_invites, public.circle_sessions, public.attendance,
                public.progress_entries, public.student_messages
  to authenticated;

-- column-limited updates: status / osm ids / follower_count / owner fields stay server-controlled
grant update (display_name, avatar_url) on public.profiles to authenticated;
grant update (name, description, address, city, country_code, timezone, lat, lng,
              phone, website, whatsapp_url, cover_url) on public.mosques to authenticated;
grant update (read_at) on public.notifications to authenticated;
grant update (name, description, listed, settings) on public.circles to authenticated;
grant update (role) on public.circle_members to authenticated;

grant delete on public.mosques, public.mosque_members, public.mosque_follows, public.notifications,
               public.circles, public.circle_members, public.student_guardians, public.circle_invites
  to authenticated;

grant insert on public.mosque_follows, public.circle_invites, public.student_messages to authenticated;

-- students.user_id is set only by accept_invite (prevents attaching strangers to a roster)
grant insert (circle_id, display_name), update (display_name), delete on public.students to authenticated;

grant insert, update, delete on public.lesson_series, public.lesson_sessions, public.resources,
                                public.posts, public.circle_sessions,
                                public.attendance, public.progress_entries
  to authenticated;

-- functions: lock everything down, then open what clients may call
revoke execute on all functions in schema public from public, anon, authenticated;

grant execute on function
  public.is_mosque_admin(uuid), public.is_mosque_owner(uuid), public.is_circle_member(uuid),
  public.is_circle_staff(uuid), public.circle_type_of(uuid), public.is_guardian(uuid),
  public.is_staff_for_student(uuid), public.can_view_student(uuid),
  public.nearby_mosques(double precision, double precision, double precision, integer),
  public.search_lessons(text, public.lesson_topic, smallint, public.lesson_audience,
                        double precision, double precision, double precision, integer),
  public.slugify(text), public.try_uuid(text), public.invite_preview(text)
  to anon, authenticated;

grant execute on function
  public.create_mosque(text, double precision, double precision, text, text, text, text, text),
  public.claim_mosque(uuid, text),
  public.add_mosque_admin(uuid, text),
  public.create_circle(public.circle_type, text, text, uuid, jsonb, boolean),
  public.accept_invite(text)
  to authenticated;

-- =============================================================================
-- Realtime: live notification badge
-- =============================================================================
alter publication supabase_realtime add table public.notifications;

-- =============================================================================
-- Storage: public bucket for lesson files (PDFs, slides). Path: <mosque_id>/<series_id>/<file>
-- =============================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('lesson-files', 'lesson-files', true, 20971520,
        array['application/pdf', 'image/png', 'image/jpeg',
              'application/vnd.openxmlformats-officedocument.presentationml.presentation',
              'application/vnd.openxmlformats-officedocument.wordprocessingml.document'])
on conflict (id) do update set file_size_limit = excluded.file_size_limit,
                               allowed_mime_types = excluded.allowed_mime_types;

create policy lesson_files_select on storage.objects for select to authenticated
  using (bucket_id = 'lesson-files'
         and public.is_mosque_admin(public.try_uuid((storage.foldername(name))[1])));

create policy lesson_files_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'lesson-files'
              and public.is_mosque_admin(public.try_uuid((storage.foldername(name))[1])));
create policy lesson_files_update on storage.objects for update to authenticated
  using (bucket_id = 'lesson-files'
         and public.is_mosque_admin(public.try_uuid((storage.foldername(name))[1])));
create policy lesson_files_delete on storage.objects for delete to authenticated
  using (bucket_id = 'lesson-files'
         and public.is_mosque_admin(public.try_uuid((storage.foldername(name))[1])));
