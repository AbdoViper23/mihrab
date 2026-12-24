-- The teacher–parent "new message" notification opens the chat screen directly
-- (/circles/<id>/students/<student>/chat) instead of the student page.
--
-- Kept separate from 20261224120000 on purpose: apply it only AFTER the app version that serves
-- the /chat route is deployed, or notifications created in between link to a page that does
-- not exist yet. (The app accepts both the old and the new link.)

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
