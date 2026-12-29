-- Baş admin üçün rol dəyişdirici: saytı tələbə, müəllim və ya admin kimi yoxlamaq.
-- decks.sql-dən SONRA bütöv işə salın (təkrar işə salmaq təhlükəsizdir).
-- accounts.sql və ya roles.sql-i yenidən salsanız, bu faylı da yenidən salın.

-- null = admin (adi vəziyyət)
alter table public.vocab_admins
  add column if not exists view_as text check (view_as in ('student', 'teacher'));

create or replace function public.is_vocab_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.vocab_admins where user_id = auth.uid() and view_as is null);
$$;

create or replace function public.vocab_is_teacher() returns boolean
language sql stable security definer set search_path = '' as $$
  select public.vocab_can_teach(auth.uid()) and not exists (
    select 1 from public.vocab_admins where user_id = auth.uid() and view_as = 'student');
$$;

create or replace function public.vocab_my_info() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'isAdmin', public.is_vocab_admin(),
    'role', coalesce(x.view_as, p.role),
    'canSwitch', coalesce(x.is_owner, false),
    'viewAs', coalesce(x.view_as, case when x.user_id is not null then 'admin' end),
    'teacher', (select t.name from public.vocab_groups g
                join public.vocab_profiles t on t.id = g.teacher_id and public.vocab_can_teach(t.id)
                where g.id = p.group_id))
  from public.vocab_profiles p
  left join public.vocab_admins x on x.user_id = p.id
  where p.id = auth.uid();
$$;

-- Yalnız baş admin; hansı rolda olmasından asılı olmayaraq geri qayıda bilir
create or replace function public.vocab_set_view(p_role text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.vocab_admins set view_as = nullif(p_role, 'admin')
  where user_id = auth.uid() and is_owner;
  if not found then
    raise exception 'owner only' using errcode = '42501';
  end if;
end $$;
revoke all on function public.vocab_set_view(text) from public, anon;
grant execute on function public.vocab_set_view(text) to authenticated;
