-- Task B8: Circle chat, fixed emoji reactions, and consistency heatmaps.
-- Additive migration — does NOT modify 20261210000001_init.sql.

-- =============================================================================
-- 1. CIRCLE MESSAGES
-- =============================================================================

create table public.circle_messages (
  id         uuid primary key default gen_random_uuid(),
  circle_id  uuid not null references public.circles (id) on delete cascade,
  author_id  uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  body       text not null check (length(trim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index circle_messages_circle_created_idx
  on public.circle_messages (circle_id, created_at desc);

alter table public.circle_messages enable row level security;

create policy circle_messages_select on public.circle_messages
  for select to authenticated
  using (public.is_circle_member(circle_id));

create policy circle_messages_insert on public.circle_messages
  for insert to authenticated
  with check (
    author_id = auth.uid()
    and (
      (public.circle_type_of(circle_id) = 'friends' and public.is_circle_member(circle_id))
      or public.is_circle_staff(circle_id)
    )
  );

create policy circle_messages_delete on public.circle_messages
  for delete to authenticated
  using (author_id = auth.uid() or public.is_circle_staff(circle_id));

alter publication supabase_realtime add table public.circle_messages;

-- =============================================================================
-- 2. CIRCLE MESSAGE REACTIONS (fixed allowlist)
-- =============================================================================

create table public.circle_message_reactions (
  message_id uuid not null references public.circle_messages (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  reaction   text not null check (reaction in ('👍', '❤️', '🤲', '✅')),
  created_at timestamptz not null default now(),
  primary key (message_id, user_id, reaction)
);
create index circle_message_reactions_message_idx
  on public.circle_message_reactions (message_id);

create function public.circle_id_of_message(p_message_id uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select circle_id from public.circle_messages where id = p_message_id;
$$;
revoke all on function public.circle_id_of_message(uuid) from public;
grant execute on function public.circle_id_of_message(uuid) to authenticated;

alter table public.circle_message_reactions enable row level security;

create policy circle_message_reactions_select on public.circle_message_reactions
  for select to authenticated
  using (public.is_circle_member(public.circle_id_of_message(message_id)));

create policy circle_message_reactions_insert on public.circle_message_reactions
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and public.is_circle_member(public.circle_id_of_message(message_id))
  );

create policy circle_message_reactions_delete on public.circle_message_reactions
  for delete to authenticated
  using (user_id = auth.uid());

alter publication supabase_realtime add table public.circle_message_reactions;

-- =============================================================================
-- 3. CIRCLE MEMBERS HEATMAP PRIVACY COLUMN
-- =============================================================================

alter table public.circle_members
  add column heatmap_visible boolean not null default false;

create function public.member_role_of(p_circle_id uuid, p_user_id uuid)
returns public.circle_role language sql stable security definer set search_path = public as $$
  select role from public.circle_members
   where circle_id = p_circle_id and user_id = p_user_id;
$$;
revoke all on function public.member_role_of(uuid, uuid) from public;
grant execute on function public.member_role_of(uuid, uuid) to authenticated;

-- Prevent any direct client update from changing their own role while allowing
-- them to toggle heatmap_visible (SECURITY DEFINER RPCs like accept_invite run
-- as the function owner, not 'authenticated').
create function public.guard_circle_member_self_role()
returns trigger language plpgsql as $$
begin
  if current_user = 'authenticated'
     and auth.uid() is not null
     and new.user_id = auth.uid()
     and new.role is distinct from old.role then
    return null;
  end if;
  return new;
end $$;

create trigger circle_members_guard_self_role
  before update on public.circle_members
  for each row execute function public.guard_circle_member_self_role();

create policy circle_members_update_self_heatmap on public.circle_members
  for update to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and role = public.member_role_of(circle_id, auth.uid())
  );

grant update (heatmap_visible) on public.circle_members to authenticated;

-- =============================================================================
-- 4. CIRCLE HEATMAP CHECK-INS
-- =============================================================================

create table public.circle_heatmap_checkins (
  circle_id    uuid not null references public.circles (id) on delete cascade,
  user_id      uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  checkin_date date not null,
  created_at   timestamptz not null default now(),
  primary key (circle_id, user_id, checkin_date)
);
create index circle_heatmap_checkins_user_date_idx
  on public.circle_heatmap_checkins (user_id, checkin_date desc);
create index circle_heatmap_checkins_circle_date_idx
  on public.circle_heatmap_checkins (circle_id, checkin_date desc);

create function public.is_circle_heatmap_enabled(p_circle_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((settings ->> 'heatmap')::boolean, false)
    from public.circles
   where id = p_circle_id;
$$;
revoke all on function public.is_circle_heatmap_enabled(uuid) from public;
grant execute on function public.is_circle_heatmap_enabled(uuid) to authenticated;

create function public.is_member_heatmap_visible(p_circle_id uuid, p_user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(heatmap_visible, false)
    from public.circle_members
   where circle_id = p_circle_id and user_id = p_user_id;
$$;
revoke all on function public.is_member_heatmap_visible(uuid, uuid) from public;
grant execute on function public.is_member_heatmap_visible(uuid, uuid) to authenticated;

alter table public.circle_heatmap_checkins enable row level security;

create policy circle_heatmap_checkins_select on public.circle_heatmap_checkins
  for select to authenticated
  using (
    user_id = auth.uid()
    or (
      public.is_circle_member(circle_id)
      and public.is_member_heatmap_visible(circle_id, user_id)
    )
  );

create policy circle_heatmap_checkins_insert on public.circle_heatmap_checkins
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and public.is_circle_member(circle_id)
    and public.is_circle_heatmap_enabled(circle_id)
  );

create policy circle_heatmap_checkins_delete on public.circle_heatmap_checkins
  for delete to authenticated
  using (
    user_id = auth.uid()
    and public.is_circle_member(circle_id)
  );

-- =============================================================================
-- 5. AGGREGATE RPC FOR CIRCLE-WIDE HEATMAP
-- =============================================================================

create function public.get_circle_heatmap(
  p_circle_id uuid,
  p_from      date,
  p_to        date
)
returns table (checkin_date date, contributor_count int)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_circle_member(p_circle_id) then
    raise exception 'forbidden';
  end if;

  if not public.is_circle_heatmap_enabled(p_circle_id) then
    return;
  end if;

  return query
    select c.checkin_date, count(distinct c.user_id)::int as contributor_count
      from public.circle_heatmap_checkins c
     where c.circle_id = p_circle_id
       and c.checkin_date between p_from and p_to
     group by c.checkin_date
     order by c.checkin_date asc;
end $$;
revoke all on function public.get_circle_heatmap(uuid, date, date) from public;
grant execute on function public.get_circle_heatmap(uuid, date, date) to authenticated;

-- =============================================================================
-- 6. EXPLICIT GRANTS (authenticated only; no anon access)
-- =============================================================================

grant select, insert, delete on public.circle_messages to authenticated;
grant select, insert, delete on public.circle_message_reactions to authenticated;
grant select, insert, delete on public.circle_heatmap_checkins to authenticated;
