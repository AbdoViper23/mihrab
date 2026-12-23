-- Chat: where each person stopped reading, reply quotes, and live teacher–parent threads.
--
-- 1. chat_reads: one last-read pointer per person per conversation. thread_id is a circle id
--    (the circle's group chat) or a student id (the private teacher–parent thread).
--    Drives the unread badges, the inbox counts and the "new messages" divider.
-- 2. circle_messages.reply_to: a message can quote an earlier message of the same circle.
-- 3. student_messages joins Realtime, so the private thread updates live.
-- 4. The "new message" notification opens the chat screen directly.

-- =============================================================================
-- 1. READ POINTERS
-- =============================================================================
create table public.chat_reads (
  user_id      uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  thread_id    uuid not null,
  last_read_at timestamptz not null default now(),
  primary key (user_id, thread_id)
);

alter table public.chat_reads enable row level security;

create policy chat_reads_select on public.chat_reads
  for select to authenticated
  using (user_id = auth.uid());

-- Only for a conversation you can actually read.
create policy chat_reads_insert on public.chat_reads
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and (public.is_circle_member(thread_id) or public.can_view_student(thread_id))
  );

create policy chat_reads_update on public.chat_reads
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

grant select, insert, update on public.chat_reads to authenticated;

-- Mark a conversation read up to now (never moves the pointer backwards).
create function public.mark_chat_read(p_thread uuid)
returns void language sql volatile security invoker set search_path = public as $$
  insert into public.chat_reads (user_id, thread_id, last_read_at)
  values (auth.uid(), p_thread, now())
  on conflict (user_id, thread_id)
  do update set last_read_at = greatest(public.chat_reads.last_read_at, excluded.last_read_at);
$$;
revoke all on function public.mark_chat_read(uuid) from public;
grant execute on function public.mark_chat_read(uuid) to authenticated;

-- Unread group-chat messages per circle I belong to: messages from others after my pointer
-- (or after I joined, for a chat I never opened, so old history doesn't count as new).
create function public.circle_chat_unread()
returns table (circle_id uuid, unread integer)
language sql stable security invoker set search_path = public as $$
  select m.circle_id,
         (select count(*)::int
            from public.circle_messages x
           where x.circle_id = m.circle_id
             and x.author_id <> auth.uid()
             and x.created_at > coalesce(r.last_read_at, m.joined_at)) as unread
    from public.circle_members m
    left join public.chat_reads r
      on r.user_id = auth.uid() and r.thread_id = m.circle_id
   where m.user_id = auth.uid();
$$;
revoke all on function public.circle_chat_unread() from public;
grant execute on function public.circle_chat_unread() to authenticated;

-- =============================================================================
-- 2. REPLY QUOTES
-- =============================================================================
alter table public.circle_messages
  add column reply_to uuid references public.circle_messages (id) on delete set null;

-- Same rules as before, plus: a reply quotes a message of the same circle.
drop policy circle_messages_insert on public.circle_messages;
create policy circle_messages_insert on public.circle_messages
  for insert to authenticated
  with check (
    author_id = auth.uid()
    and (
      (public.circle_type_of(circle_id) = 'friends' and public.is_circle_member(circle_id))
      or public.is_circle_staff(circle_id)
    )
    and (reply_to is null or public.circle_id_of_message(reply_to) = circle_id)
  );

-- =============================================================================
-- 3. LIVE TEACHER–PARENT THREADS
-- =============================================================================
alter publication supabase_realtime add table public.student_messages;

-- =============================================================================
-- 4. NOTIFICATION OPENS THE CHAT
-- =============================================================================
create or replace function public.on_student_message()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_name text; v_circle uuid; v_link text;
begin
  select display_name, circle_id into v_name, v_circle from public.students where id = new.student_id;
  v_link := '/circles/' || v_circle || '/students/' || new.student_id || '/chat';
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
