-- Rollar (admin, müəllim, tələbə) və müəllim qrupları.
-- accounts.sql-dən SONRA bütöv işə salın (təkrar işə salmaq təhlükəsizdir).
-- accounts.sql-i yenidən işə salsanız, bu faylı da yenidən salın.

create table if not exists public.vocab_groups (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null unique references auth.users(id) on delete cascade,
  code text not null unique,
  created_at timestamptz not null default now()
);
-- RLS qaydası yoxdur: API ilə birbaşa oxumaq və yazmaq olmur, yalnız aşağıdakı funksiyalar
alter table public.vocab_groups enable row level security;

alter table public.vocab_profiles
  add column if not exists role text not null default 'student'
    check (role in ('student', 'teacher')),
  add column if not exists group_id uuid references public.vocab_groups(id) on delete set null;

-- Müəllimin qrupu (rol geri alınıbsa, boş)
create or replace function public.vocab_my_group() returns uuid
language sql stable security definer set search_path = '' as $$
  select g.id from public.vocab_groups g
  join public.vocab_profiles p on p.id = g.teacher_id and p.role = 'teacher'
  where g.teacher_id = auth.uid();
$$;

create or replace function public.vocab_my_info() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'isAdmin', public.is_vocab_admin(),
    'role', p.role,
    'code', (select code from public.vocab_groups where id = public.vocab_my_group()),
    'teacher', (select t.name from public.vocab_groups g
                join public.vocab_profiles t on t.id = g.teacher_id and t.role = 'teacher'
                where g.id = p.group_id))
  from public.vocab_profiles p where p.id = auth.uid();
$$;

-- Baş admin: rolu dəyişdirilə bilməz; admin təyin etmək və çıxarmaq yalnız ona aiddir.
-- Bir dəfə SQL Editor-da təyin edilir:
--   update public.vocab_admins set is_owner = true where user_id = (select id from auth.users where email = '...');
alter table public.vocab_admins add column if not exists is_owner boolean not null default false;
create unique index if not exists vocab_admins_one_owner on public.vocab_admins (is_owner) where is_owner;

-- Panel üçün: baş adminin ID-si (yalnız adminlərə)
create or replace function public.vocab_owner() returns uuid
language sql stable security definer set search_path = '' as $$
  select user_id from public.vocab_admins where is_owner and public.is_vocab_admin();
$$;

create or replace function public.vocab_set_role(p_user uuid, p_role text) returns void
language plpgsql security definer set search_path = '' as $$
declare is_boss boolean;
begin
  if not public.is_vocab_admin() then
    raise exception 'not an admin' using errcode = '42501';
  end if;
  select exists (select 1 from public.vocab_admins where user_id = auth.uid() and is_owner) into is_boss;
  -- Öz rolunu və baş adminin rolunu heç kim dəyişə bilməz
  if p_user = auth.uid() or exists (select 1 from public.vocab_admins where user_id = p_user and is_owner) then
    raise exception 'protected role' using errcode = '42501';
  end if;
  if not is_boss and (p_role = 'admin' or exists (select 1 from public.vocab_admins where user_id = p_user)) then
    raise exception 'owner only' using errcode = '42501';
  end if;
  if p_role = 'admin' then
    insert into public.vocab_admins (user_id) values (p_user) on conflict do nothing;
    return;
  end if;
  delete from public.vocab_admins where user_id = p_user;
  update public.vocab_profiles set role = p_role where id = p_user;
  if p_role = 'teacher' then
    insert into public.vocab_groups (teacher_id, code)
    values (p_user, upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)))
    on conflict (teacher_id) do nothing;
  end if;
end $$;

-- Tələbə müəllimin verdiyi kodla qrupa qoşulur; səhv kodda null qaytarır
create or replace function public.vocab_join_group(p_code text) returns text
language plpgsql security definer set search_path = '' as $$
declare found_id uuid; teacher_name text;
begin
  select g.id, t.name into found_id, teacher_name
  from public.vocab_groups g
  join public.vocab_profiles t on t.id = g.teacher_id and t.role = 'teacher'
  where g.code = upper(trim(p_code)) and g.teacher_id <> auth.uid();
  if found_id is null then return null; end if;
  update public.vocab_profiles set group_id = found_id where id = auth.uid();
  return teacher_name;
end $$;

create or replace function public.vocab_leave_group() returns void
language sql security definer set search_path = '' as $$
  update public.vocab_profiles set group_id = null where id = auth.uid();
$$;

-- Bir istifadəçinin hesabatı. Birbaşa çağırılmır (icazə yoxdur)
create or replace function public.vocab_report(p_user uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'name', p.name,
    'totals', (select jsonb_build_object(
        'answers', count(*),
        'correct', count(*) filter (where is_correct),
        'words', count(distinct word_id) filter (where is_correct),
        'points', count(distinct word_id) filter (where is_correct and created_at >=
          date_trunc('month', now() at time zone 'Asia/Baku') at time zone 'Asia/Baku') * 10)
      from public.quiz_attempts where user_id = p.id),
    'daily', (select jsonb_agg(jsonb_build_object('day', d.day, 'answers', d.answers) order by d.day)
      from (
        select g::date as day, count(a.created_at) as answers
        from generate_series((now() at time zone 'Asia/Baku')::date - 13,
                             (now() at time zone 'Asia/Baku')::date, interval '1 day') g
        left join public.quiz_attempts a
          on a.user_id = p.id and (a.created_at at time zone 'Asia/Baku')::date = g::date
        group by g
      ) d),
    'hardest', (select coalesce(jsonb_agg(to_jsonb(h)), '[]'::jsonb)
      from (
        select word_en as word, count(*) as answers, count(*) filter (where not is_correct) as wrong
        from public.quiz_attempts where user_id = p.id group by word_en
        having count(*) filter (where not is_correct) > 0
        order by 3 desc, 2 limit 10
      ) h))
  from public.vocab_profiles p where p.id = p_user;
$$;

create or replace function public.vocab_my_report() returns jsonb
language sql stable security definer set search_path = '' as $$
  select public.vocab_report(auth.uid());
$$;

-- Müəllim yalnız öz qrupundakı tələbəni görür; admin hamını
create or replace function public.vocab_student_report(p_user uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (public.is_vocab_admin() or exists (
    select 1 from public.vocab_profiles
    where id = p_user and group_id = public.vocab_my_group())) then
    raise exception 'not your student' using errcode = '42501';
  end if;
  return public.vocab_report(p_user);
end $$;

create or replace function public.vocab_teacher_stats() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare gid uuid := public.vocab_my_group();
begin
  if gid is null then
    raise exception 'not a teacher' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'code', (select code from public.vocab_groups where id = gid),
    'students', (select coalesce(jsonb_agg(to_jsonb(s) order by s.answers desc, s.name), '[]'::jsonb)
      from (
        select p.id, p.name,
               count(a.user_id) as answers,
               count(*) filter (where a.is_correct) as correct,
               count(distinct a.word_id) filter (where a.is_correct) as words,
               count(distinct a.word_id) filter (where a.is_correct and a.created_at >=
                 date_trunc('month', now() at time zone 'Asia/Baku') at time zone 'Asia/Baku') * 10 as points,
               max(a.created_at) as last_active
        from public.vocab_profiles p
        left join public.quiz_attempts a on a.user_id = p.id
        where p.group_id = gid
        group by p.id
      ) s),
    'hardest', (select coalesce(jsonb_agg(to_jsonb(h)), '[]'::jsonb)
      from (
        select a.word_en as word, count(*) as answers, count(*) filter (where not a.is_correct) as wrong
        from public.quiz_attempts a
        join public.vocab_profiles p on p.id = a.user_id and p.group_id = gid
        group by a.word_en
        having count(*) filter (where not a.is_correct) > 0
        order by 3 desc, 2 limit 15
      ) h));
end $$;

-- Reytinqdə yalnız tələbələr
create or replace function public.get_leaderboard()
returns table (place bigint, nickname text, points bigint, is_me boolean)
language sql stable security definer set search_path = '' as $$
  with scores as (
    select a.user_id, count(distinct a.word_id) * 10 as points, max(a.created_at) as reached_at
    from public.quiz_attempts a
    join public.vocab_profiles s on s.id = a.user_id and s.role = 'student'
      and not exists (select 1 from public.vocab_admins x where x.user_id = a.user_id)
    where a.is_correct
      and a.created_at >= date_trunc('month', now() at time zone 'Asia/Baku') at time zone 'Asia/Baku'
    group by a.user_id
  ),
  ranked as (
    select rank() over (order by s.points desc) as place,
           row_number() over (order by s.points desc, s.reached_at) as position,
           s.*
    from scores s
  )
  select r.place, p.name, r.points, coalesce(r.user_id = auth.uid(), false)
  from ranked r join public.vocab_profiles p on p.id = r.user_id
  where r.position <= 10 or r.user_id = auth.uid()
  order by r.position;
$$;

-- Admin panelinə id və rol əlavə olunur
create or replace function public.vocab_admin_stats() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_vocab_admin() then
    raise exception 'not an admin' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'totals', (select jsonb_build_object(
        'users', (select count(*) from public.vocab_profiles),
        'answers', count(*),
        'correct', count(*) filter (where is_correct),
        'active7', count(distinct user_id) filter (where created_at > now() - interval '7 days'),
        'guests', count(distinct player_id) filter (where user_id is null),
        'guestAnswers', count(*) filter (where user_id is null))
      from public.quiz_attempts),
    'daily', (select jsonb_agg(jsonb_build_object('day', d.day, 'answers', d.answers) order by d.day)
      from (
        select g::date as day, count(a.created_at) as answers
        from generate_series((now() at time zone 'Asia/Baku')::date - 13,
                             (now() at time zone 'Asia/Baku')::date, interval '1 day') g
        left join public.quiz_attempts a
          on (a.created_at at time zone 'Asia/Baku')::date = g::date
        group by g
      ) d),
    'users', (select coalesce(jsonb_agg(to_jsonb(u) order by u.answers desc), '[]'::jsonb)
      from (
        select p.id, p.name, p.role,
               exists (select 1 from public.vocab_admins x where x.user_id = p.id) as is_admin,
               au.email, au.created_at as registered, au.last_sign_in_at as last_sign_in,
               au.raw_app_meta_data->>'provider' as provider,
               count(a.user_id) as answers,
               count(*) filter (where a.is_correct) as correct,
               count(distinct a.word_id) filter (where a.is_correct) as words,
               count(distinct a.word_id) filter (where a.is_correct and a.created_at >=
                 date_trunc('month', now() at time zone 'Asia/Baku') at time zone 'Asia/Baku') * 10 as points,
               max(a.created_at) as last_active
        from public.vocab_profiles p
        join auth.users au on au.id = p.id
        left join public.quiz_attempts a on a.user_id = p.id
        group by p.id, au.id
      ) u),
    'hardest', (select coalesce(jsonb_agg(to_jsonb(h)), '[]'::jsonb)
      from (
        select word_en as word, count(*) as answers, count(*) filter (where not is_correct) as wrong
        from public.quiz_attempts group by word_en
        having count(*) filter (where not is_correct) > 0
        order by 3 desc, 2 limit 15
      ) h),
    'modes', (select coalesce(jsonb_agg(to_jsonb(m)), '[]'::jsonb)
      from (
        select mode, count(*) as answers, count(*) filter (where is_correct) as correct,
               round(avg(response_time_ms) filter (where selected_option <> '')) as avg_ms
        from public.quiz_attempts where mode is not null group by mode order by mode
      ) m)
  );
end $$;

revoke all on function public.vocab_report(uuid) from public, anon, authenticated;
revoke all on function public.vocab_my_group(), public.vocab_my_info(),
  public.vocab_set_role(uuid, text), public.vocab_join_group(text), public.vocab_leave_group(),
  public.vocab_my_report(), public.vocab_student_report(uuid), public.vocab_teacher_stats()
  from public, anon;
grant execute on function public.vocab_my_group(), public.vocab_my_info(),
  public.vocab_set_role(uuid, text), public.vocab_join_group(text), public.vocab_leave_group(),
  public.vocab_my_report(), public.vocab_student_report(uuid), public.vocab_teacher_stats()
  to authenticated;
revoke all on function public.vocab_owner() from public, anon;
grant execute on function public.vocab_owner() to authenticated;
