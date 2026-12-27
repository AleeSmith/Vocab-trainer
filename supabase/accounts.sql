-- Hesablar, aylıq reytinq və admin panel.
-- Supabase → SQL Editor-də bütöv işə salın (təkrar işə salmaq təhlükəsizdir).
-- Parollar burada saxlanmır: onları Supabase Auth şifrələnmiş (hash) halda özü saxlayır.
-- Bundan sonra roles.sql faylını da işə salın.

alter table public.quiz_attempts
  add column if not exists user_id uuid references auth.users(id) on delete set null,
  add column if not exists mode text,
  add column if not exists kind text check (kind in ('en2az', 'az2en', 'write', 'cloze')),
  add column if not exists response_time_ms int,
  add column if not exists created_at timestamptz default now();

create table if not exists public.vocab_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now()
);
alter table public.vocab_profiles enable row level security;
drop policy if exists vocab_profiles_own on public.vocab_profiles;
create policy vocab_profiles_own on public.vocab_profiles
  for select to authenticated using (id = auth.uid());
grant select on public.vocab_profiles to authenticated;

-- Admin siyahısı: heç bir RLS qaydası yoxdur, yəni API ilə oxumaq və yazmaq olmur
create table if not exists public.vocab_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.vocab_admins enable row level security;

create or replace function public.vocab_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.vocab_profiles (id, name)
  values (new.id, left(coalesce(nullif(trim(new.raw_user_meta_data->>'name'), ''), 'İstifadəçi'), 40))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists vocab_new_user on auth.users;
create trigger vocab_new_user after insert on auth.users
  for each row execute function public.vocab_new_user();

insert into public.vocab_profiles (id, name)
select id, left(coalesce(nullif(trim(raw_user_meta_data->>'name'), ''), 'İstifadəçi'), 40)
from auth.users on conflict (id) do nothing;

-- user_id və vaxtı brauzer yox, baza yazır (saxtalaşdırmaq olmur)
create or replace function public.vocab_stamp_attempt() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.user_id := auth.uid();
    new.created_at := now();
  elsif current_user in ('anon', 'authenticated') then
    new.user_id := old.user_id;
  end if;
  return new;
end $$;
drop trigger if exists vocab_stamp_attempt on public.quiz_attempts;
create trigger vocab_stamp_attempt before insert or update on public.quiz_attempts
  for each row execute function public.vocab_stamp_attempt();

drop policy if exists vocab_member_insert on public.quiz_attempts;
create policy vocab_member_insert on public.quiz_attempts
  for insert to authenticated with check (true);
grant insert on public.quiz_attempts to authenticated;

-- Yeni hesab bu brauzerdəki qonaq nəticələrini bir dəfə özünə bağlayır
create or replace function public.vocab_claim_history(p_guest_id text) returns int
language plpgsql security definer set search_path = '' as $$
declare moved int := 0;
begin
  if auth.uid() is null
     or exists (select 1 from public.quiz_attempts where user_id = auth.uid()) then
    return 0;
  end if;
  update public.quiz_attempts set user_id = auth.uid()
  where player_id = p_guest_id and user_id is null;
  get diagnostics moved = row_count;
  return moved;
end $$;

-- Aylıq reytinq (Bakı vaxtı): yalnız hesabı olanlar, hər fərqli doğru söz = 10 xal
drop function if exists public.get_leaderboard(text);
create or replace function public.get_leaderboard()
returns table (place bigint, nickname text, points bigint, is_me boolean)
language sql stable security definer set search_path = '' as $$
  with scores as (
    select a.user_id, count(distinct a.word_id) * 10 as points, max(a.created_at) as reached_at
    from public.quiz_attempts a
    where a.user_id is not null and a.is_correct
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

create or replace function public.is_vocab_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.vocab_admins where user_id = auth.uid());
$$;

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
        select p.name, au.email, au.created_at as registered, au.last_sign_in_at as last_sign_in,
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

revoke all on function public.vocab_claim_history(text), public.get_leaderboard(),
  public.is_vocab_admin(), public.vocab_admin_stats() from public, anon;
grant execute on function public.get_leaderboard() to anon, authenticated;
grant execute on function public.vocab_claim_history(text), public.is_vocab_admin(),
  public.vocab_admin_stats() to authenticated;

-- ADMIN TƏYİNİ: saytda qeydiyyatdan keçəndən SONRA e-poçtunuzu yazıb bu sətri ayrıca işə salın:
-- insert into public.vocab_admins select id from auth.users where email = 'SIZIN-EPOCT' on conflict do nothing;

-- Cavablar açıq açarla oxunmasın (tətbiq yalnız yazır)
drop policy if exists "Allow anonymous read" on public.quiz_attempts;
