-- Rollar (admin, müəllim, tələbə) və müəllim qrupları.
-- accounts.sql-dən SONRA bütöv işə salın (təkrar işə salmaq təhlükəsizdir).
-- accounts.sql-i və ya bu faylı yenidən salsanız, decks.sql və view-as.sql-i də yenidən salın.

create table if not exists public.vocab_groups (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references auth.users(id) on delete cascade,
  code text not null unique,
  created_at timestamptz not null default now()
);
-- Bir müəllimin bir neçə adlı qrupu ola bilər
alter table public.vocab_groups drop constraint if exists vocab_groups_teacher_id_key;
alter table public.vocab_groups add column if not exists name text not null default 'Qrup';
-- RLS qaydası yoxdur: API ilə birbaşa oxumaq və yazmaq olmur, yalnız aşağıdakı funksiyalar
alter table public.vocab_groups enable row level security;

alter table public.vocab_profiles
  add column if not exists role text not null default 'student'
    check (role in ('student', 'teacher')),
  add column if not exists group_id uuid references public.vocab_groups(id) on delete set null;

-- Müəllim imkanları: müəllimlər və adminlər
create or replace function public.vocab_can_teach(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.vocab_profiles where id = p_user and role = 'teacher')
      or exists (select 1 from public.vocab_admins where user_id = p_user);
$$;
revoke all on function public.vocab_can_teach(uuid) from public, anon, authenticated;

-- Daxil olan istifadəçi müəllimdirmi (və ya admin)
create or replace function public.vocab_is_teacher() returns boolean
language sql stable security definer set search_path = '' as $$
  select public.vocab_can_teach(auth.uid());
$$;

create or replace function public.vocab_my_info() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'isAdmin', public.is_vocab_admin(),
    'role', p.role,
    'teacher', (select t.name from public.vocab_groups g
                join public.vocab_profiles t on t.id = g.teacher_id and public.vocab_can_teach(t.id)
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
end $$;

-- Tələbə müəllimin verdiyi kodla qrupa qoşulur; səhv kodda null qaytarır
create or replace function public.vocab_join_group(p_code text) returns text
language plpgsql security definer set search_path = '' as $$
declare found_id uuid; teacher_name text;
begin
  select g.id, t.name into found_id, teacher_name
  from public.vocab_groups g
  join public.vocab_profiles t on t.id = g.teacher_id and public.vocab_can_teach(t.id)
  where g.code = upper(trim(p_code)) and g.teacher_id <> auth.uid();
  if found_id is null then return null; end if;
  update public.vocab_profiles set group_id = found_id where id = auth.uid();
  return teacher_name;
end $$;

create or replace function public.vocab_leave_group() returns void
language sql security definer set search_path = '' as $$
  update public.vocab_profiles set group_id = null where id = auth.uid();
$$;

-- Hər söz üzrə vəziyyət. «Möhkəm»: ən azı 2 ayrı gündə doğru və sonuncu cavab da doğru
create or replace function public.vocab_word_stats(p_user uuid)
returns table (word_id int, deck text, known boolean, mastered boolean)
language sql stable security definer set search_path = '' as $$
  select a.word_id::int, min(a.deck), bool_or(a.is_correct),
    count(distinct (a.created_at at time zone 'Asia/Baku')::date) filter (where a.is_correct) >= 2
      and (array_agg(a.is_correct order by a.created_at desc))[1]
  from public.quiz_attempts a where a.user_id = p_user
  group by a.word_id;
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
        'mastered', (select count(*) from public.vocab_word_stats(p.id) w where w.mastered),
        'days7', count(distinct (created_at at time zone 'Asia/Baku')::date) filter (
          where (created_at at time zone 'Asia/Baku')::date > (now() at time zone 'Asia/Baku')::date - 7),
        'points', count(distinct word_id) filter (where is_correct and created_at >=
          date_trunc('month', now() at time zone 'Asia/Baku') at time zone 'Asia/Baku') * 10)
      from public.quiz_attempts where user_id = p.id),
    'kinds', (select coalesce(jsonb_agg(to_jsonb(k)), '[]'::jsonb)
      from (
        select kind, count(*) as answers, count(*) filter (where is_correct) as correct
        from public.quiz_attempts where user_id = p.id and kind is not null group by kind order by kind
      ) k),
    'decks', (select coalesce(jsonb_agg(to_jsonb(d) order by d.deck), '[]'::jsonb)
      from (
        select w.deck, count(*) as practiced,
               count(*) filter (where w.known) as known,
               count(*) filter (where w.mastered) as mastered
        from public.vocab_word_stats(p.id) w group by w.deck
      ) d),
    'daily', (select jsonb_agg(jsonb_build_object('day', d.day, 'answers', d.answers) order by d.day)
      from (
        select g::date as day, count(a.created_at) as answers
        from generate_series((now() at time zone 'Asia/Baku')::date - 13,
                             (now() at time zone 'Asia/Baku')::date, interval '1 day') g
        left join public.quiz_attempts a
          on a.user_id = p.id and (a.created_at at time zone 'Asia/Baku')::date = g::date
        group by g
      ) d),
    'hardest', (select coalesce(jsonb_agg(to_jsonb(h) || jsonb_build_object('given', (
          select coalesce(jsonb_agg(x.selected_option), '[]'::jsonb) from (
            select selected_option from public.quiz_attempts
            where user_id = p.id and word_en = h.word and not is_correct and selected_option <> ''
            group by selected_option order by max(created_at) desc limit 3) x))), '[]'::jsonb)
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
  if not (public.is_vocab_admin() or (public.vocab_is_teacher() and exists (
    select 1 from public.vocab_profiles p
    join public.vocab_groups g on g.id = p.group_id and g.teacher_id = auth.uid()
    where p.id = p_user))) then
    raise exception 'not your student' using errcode = '42501';
  end if;
  return public.vocab_report(p_user);
end $$;

-- Qrupu yalnız müəllimin özü idarə edir
create or replace function public.vocab_create_group(p_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare gid uuid; title text := left(trim(coalesce(p_name, '')), 40);
begin
  if not public.vocab_is_teacher() then
    raise exception 'not a teacher' using errcode = '42501';
  end if;
  if title = '' then
    raise exception 'name required';
  end if;
  insert into public.vocab_groups (teacher_id, name, code)
  values (auth.uid(), title, upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)))
  returning id into gid;
  return gid;
end $$;

create or replace function public.vocab_delete_group(p_group uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.vocab_groups
  where id = p_group and teacher_id = auth.uid() and public.vocab_is_teacher();
  if not found then
    raise exception 'not your group' using errcode = '42501';
  end if;
end $$;

-- Boş tələbə: heç bir fəal müəllimin qrupunda deyil. Adminlər tələbə siyahısına düşmür
create or replace function public.vocab_is_free(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.vocab_profiles p
    where p.id = p_user and p.role = 'student'
      and not exists (select 1 from public.vocab_admins x where x.user_id = p.id)
      and not exists (
        select 1 from public.vocab_groups g
        join public.vocab_profiles t on t.id = g.teacher_id and public.vocab_can_teach(t.id)
        where g.id = p.group_id));
$$;

-- Müəllim boş tələbəni, ya da öz başqa qrupundakı tələbəni əlavə edir
create or replace function public.vocab_add_student(p_group uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not (public.vocab_is_teacher() and exists (
    select 1 from public.vocab_groups where id = p_group and teacher_id = auth.uid())) then
    raise exception 'not your group' using errcode = '42501';
  end if;
  update public.vocab_profiles p set group_id = p_group
  where p.id = p_user and p.role = 'student'
    and (public.vocab_is_free(p.id) or exists (
      select 1 from public.vocab_groups g where g.id = p.group_id and g.teacher_id = auth.uid()));
  if not found then
    raise exception 'not available' using errcode = '42501';
  end if;
end $$;

create or replace function public.vocab_remove_student(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.vocab_profiles p set group_id = null
  from public.vocab_groups g
  where p.id = p_user and g.id = p.group_id and g.teacher_id = auth.uid()
    and public.vocab_is_teacher();
  if not found then
    raise exception 'not your student' using errcode = '42501';
  end if;
end $$;

-- Müəllim paneli: qruplar, seçilmiş qrupun tələbələri və əlavə edilə bilənlər
drop function if exists public.vocab_teacher_stats();
create or replace function public.vocab_teacher_stats(p_group uuid default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare gid uuid;
begin
  if not public.vocab_is_teacher() then
    raise exception 'not a teacher' using errcode = '42501';
  end if;
  select id into gid from public.vocab_groups
  where teacher_id = auth.uid() and (p_group is null or id = p_group)
  order by created_at, id limit 1;
  return jsonb_build_object(
    'groups', (select coalesce(jsonb_agg(jsonb_build_object(
          'id', g.id, 'name', g.name,
          'size', (select count(*) from public.vocab_profiles p where p.group_id = g.id))
        order by g.created_at, g.id), '[]'::jsonb)
      from public.vocab_groups g where g.teacher_id = auth.uid()),
    'group', gid,
    'code', (select code from public.vocab_groups where id = gid),
    'students', (select coalesce(jsonb_agg(to_jsonb(s) order by s.answers desc, s.name), '[]'::jsonb)
      from (
        select p.id, p.name,
               count(a.user_id) as answers,
               count(*) filter (where a.is_correct) as correct,
               count(distinct a.word_id) filter (where a.is_correct) as words,
               count(distinct a.word_id) filter (where a.is_correct and a.created_at >=
                 date_trunc('month', now() at time zone 'Asia/Baku') at time zone 'Asia/Baku') * 10 as points,
               max(a.created_at) as last_active,
               (select count(*) from public.vocab_word_stats(p.id) w where w.mastered) as mastered,
               count(distinct (a.created_at at time zone 'Asia/Baku')::date) filter (
                 where (a.created_at at time zone 'Asia/Baku')::date > (now() at time zone 'Asia/Baku')::date - 7) as days7,
               count(*) filter (where a.created_at > now() - interval '7 days') as recent,
               count(*) filter (where a.created_at > now() - interval '7 days' and a.is_correct) as recent_correct,
               count(*) filter (where a.created_at <= now() - interval '7 days'
                 and a.created_at > now() - interval '14 days') as previous,
               count(*) filter (where a.created_at <= now() - interval '7 days'
                 and a.created_at > now() - interval '14 days' and a.is_correct) as previous_correct
        from public.vocab_profiles p
        left join public.quiz_attempts a on a.user_id = p.id
        where p.group_id = gid
        group by p.id
      ) s),
    'available', (select coalesce(jsonb_agg(to_jsonb(f) order by f.name), '[]'::jsonb)
      from (
        -- E-poçtun yalnız əvvəli: eyni adlıları ayırmaq üçün
        select p.id, p.name, left(au.email, 3) || '***@' || split_part(au.email, '@', 2) as hint
        from public.vocab_profiles p
        join auth.users au on au.id = p.id
        where public.vocab_is_free(p.id)
      ) f),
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

drop function if exists public.vocab_my_group();
revoke all on function public.vocab_report(uuid), public.vocab_word_stats(uuid), public.vocab_is_free(uuid)
  from public, anon, authenticated;
revoke all on function public.vocab_is_teacher(), public.vocab_my_info(),
  public.vocab_set_role(uuid, text), public.vocab_join_group(text), public.vocab_leave_group(),
  public.vocab_my_report(), public.vocab_student_report(uuid), public.vocab_teacher_stats(uuid),
  public.vocab_create_group(text), public.vocab_delete_group(uuid),
  public.vocab_add_student(uuid, uuid), public.vocab_remove_student(uuid)
  from public, anon;
grant execute on function public.vocab_is_teacher(), public.vocab_my_info(),
  public.vocab_set_role(uuid, text), public.vocab_join_group(text), public.vocab_leave_group(),
  public.vocab_my_report(), public.vocab_student_report(uuid), public.vocab_teacher_stats(uuid),
  public.vocab_create_group(text), public.vocab_delete_group(uuid),
  public.vocab_add_student(uuid, uuid), public.vocab_remove_student(uuid)
  to authenticated;
revoke all on function public.vocab_owner() from public, anon;
grant execute on function public.vocab_owner() to authenticated;
