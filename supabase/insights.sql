-- Ətraflı şagird hesabatı, tapşırıqlar və keçilən suallar.
-- decks.sql-dən SONRA işə salın (təkrar işə salmaq təhlükəsizdir).

-- «Keç» ilə ötürülən suallar. Cavab cədvəlinə yazılmır ki, dəqiqlik və xal dəyişməsin
create table if not exists public.vocab_skips (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  word_id int not null,
  word_en text not null,
  created_at timestamptz not null default now()
);
create index if not exists vocab_skips_user on public.vocab_skips (user_id, created_at);

-- Tapşırıq: qrupa (student_id boşdur) və ya qrupdakı bir şagirdə dəstə və son tarix
create table if not exists public.vocab_assignments (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references auth.users(id) on delete cascade,
  group_id uuid not null references public.vocab_groups(id) on delete cascade,
  student_id uuid references auth.users(id) on delete cascade,
  deck_id uuid references public.vocab_decks(id) on delete cascade,
  deck text not null,
  total int not null default 0,
  due date not null,
  created_at timestamptz not null default now()
);
create index if not exists vocab_assignments_group on public.vocab_assignments (group_id);

-- RLS qaydası yoxdur: yalnız aşağıdakı funksiyalarla
alter table public.vocab_skips enable row level security;
alter table public.vocab_assignments enable row level security;

create index if not exists vocab_attempts_user on public.quiz_attempts (user_id, created_at);

create or replace function public.vocab_add_skip(p_word int, p_en text) returns void
language sql security definer set search_path = '' as $$
  insert into public.vocab_skips (user_id, word_id, word_en)
  select auth.uid(), p_word, left(coalesce(p_en, ''), 80) where auth.uid() is not null;
$$;

-- Bir şagirdin bir tapşırıqda düz cavabladığı fərqli sözlər (tapşırıq verildikdən sonra)
create or replace function public.vocab_assignment_done(p_assignment uuid, p_user uuid) returns int
language sql stable security definer set search_path = '' as $$
  select count(distinct q.word_id)::int
  from public.vocab_assignments a
  join public.quiz_attempts q on q.user_id = p_user and q.is_correct and q.created_at >= a.created_at
  where a.id = p_assignment and case
    when a.deck_id is null then q.deck = a.deck
    else exists (select 1 from public.vocab_deck_words w where w.deck_id = a.deck_id and w.id = q.word_id)
  end;
$$;

-- Müəllim dəstəsinin ölçüsü dəyişə bilər, ona görə hər dəfə sayılır
create or replace function public.vocab_assignment_total(p_assignment uuid) returns int
language sql stable security definer set search_path = '' as $$
  select case when a.deck_id is null then a.total
    else (select count(*)::int from public.vocab_deck_words w where w.deck_id = a.deck_id) end
  from public.vocab_assignments a where a.id = p_assignment;
$$;

create or replace function public.vocab_own_group(p_group uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (public.vocab_is_teacher() and exists (
    select 1 from public.vocab_groups where id = p_group and teacher_id = auth.uid())) then
    raise exception 'not your group' using errcode = '42501';
  end if;
end $$;

create or replace function public.vocab_create_assignment(
  p_group uuid, p_student uuid, p_deck text, p_deck_id uuid, p_total int, p_due date) returns uuid
language plpgsql security definer set search_path = '' as $$
declare aid uuid; title text := left(trim(coalesce(p_deck, '')), 80);
begin
  perform public.vocab_own_group(p_group);
  if p_student is not null and not exists (
    select 1 from public.vocab_profiles where id = p_student and group_id = p_group) then
    raise exception 'not your student' using errcode = '42501';
  end if;
  if p_deck_id is not null then
    perform public.vocab_own_deck(p_deck_id);
    select '★ ' || name into title from public.vocab_decks where id = p_deck_id;
    -- Tapşırılan dəstəni qrup görməlidir
    insert into public.vocab_deck_groups (deck_id, group_id) values (p_deck_id, p_group) on conflict do nothing;
  end if;
  if title = '' or p_due is null then
    raise exception 'deck and date required';
  end if;
  insert into public.vocab_assignments (teacher_id, group_id, student_id, deck_id, deck, total, due)
  values (auth.uid(), p_group, p_student, p_deck_id, title, greatest(coalesce(p_total, 0), 0), p_due)
  returning id into aid;
  return aid;
end $$;

create or replace function public.vocab_delete_assignment(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.vocab_own_group((select group_id from public.vocab_assignments where id = p_id));
  delete from public.vocab_assignments where id = p_id;
end $$;

-- Müəllim paneli: qrupun tapşırıqları və hər şagirdin irəliləyişi
create or replace function public.vocab_group_assignments(p_group uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.vocab_own_group(p_group);
  return (select coalesce(jsonb_agg(jsonb_build_object(
      'id', a.id, 'deck', a.deck, 'due', a.due, 'total', public.vocab_assignment_total(a.id),
      'students', (select coalesce(jsonb_agg(jsonb_build_object(
          'name', p.name, 'done', public.vocab_assignment_done(a.id, p.id)) order by p.name), '[]'::jsonb)
        from public.vocab_profiles p
        where p.group_id = a.group_id and (a.student_id is null or p.id = a.student_id)))
    order by a.due desc, a.created_at desc), '[]'::jsonb)
    from public.vocab_assignments a where a.group_id = p_group);
end $$;

-- Tələbənin öz tapşırıqları; vaxtı bir həftədən çox keçənlər göstərilmir
create or replace function public.vocab_my_assignments() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', a.id, 'deck', a.deck, 'due', a.due,
      'total', public.vocab_assignment_total(a.id),
      'done', public.vocab_assignment_done(a.id, p.id)) order by a.due, a.created_at), '[]'::jsonb)
  from public.vocab_profiles p
  join public.vocab_assignments a on a.group_id = p.group_id and (a.student_id is null or a.student_id = p.id)
  where p.id = auth.uid() and a.due >= (now() at time zone 'Asia/Baku')::date - 7;
$$;

-- Ətraflı hesabat. p_user boşdursa özünün; p_days boşdursa bütün vaxt
create or replace function public.vocab_insights(p_user uuid default null, p_days int default 30) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  uid uuid := coalesce(p_user, auth.uid());
  today date := (now() at time zone 'Asia/Baku')::date;
  since timestamptz;
  gid uuid;
  result jsonb;
begin
  if auth.uid() is null or not (uid = auth.uid() or public.is_vocab_admin() or (public.vocab_is_teacher() and exists (
    select 1 from public.vocab_profiles p
    join public.vocab_groups g on g.id = p.group_id and g.teacher_id = auth.uid()
    where p.id = uid))) then
    raise exception 'not your student' using errcode = '42501';
  end if;
  since := case when p_days is null then '-infinity'::timestamptz
    else ((today - greatest(p_days, 1) + 1)::timestamp at time zone 'Asia/Baku') end;
  select group_id into gid from public.vocab_profiles where id = uid;

  with mine as (
    select q.word_id, q.word_en, q.deck, q.is_correct, q.kind, q.selected_option, q.created_at,
           q.response_time_ms as ms, (q.created_at at time zone 'Asia/Baku') as local
    from public.quiz_attempts q where q.user_id = uid
  ),
  period as (select * from mine where created_at >= since),
  -- Hər söz üzrə bütün vaxtın vəziyyəti
  words as (
    select word_id, min(word_en) as en, min(deck) as deck, max(created_at) as seen,
      count(*) as answers, count(*) filter (where not is_correct) as wrong,
      bool_or(is_correct) as known,
      count(distinct local::date) filter (where is_correct) >= 2
        and (array_agg(is_correct order by created_at desc))[1] as mastered,
      (array_agg(is_correct order by created_at desc))[1] as last_ok
    from mine group by word_id
  ),
  states as (
    select *, case when mastered then 'mastered'
      when not last_ok or wrong * 2 > answers then 'hard' else 'learning' end as state
    from words
  ),
  days as (select distinct local::date as day from mine),
  runs as (
    select count(*) as length, max(day) as last
    from (select day, day - (row_number() over (order by day))::int as run from days) d group by run
  ),
  -- 10 dəqiqədən uzun fasilə yeni sessiya sayılır
  marked as (
    select created_at, case when created_at - lag(created_at) over (order by created_at) > interval '10 minutes'
      or lag(created_at) over (order by created_at) is null then 1 else 0 end as starts
    from period
  ),
  sessions as (
    select extract(epoch from max(created_at) - min(created_at)) / 60 as minutes
    from (select created_at, sum(starts) over (order by created_at) as n from marked) m group by n
  ),
  hard as (
    select w.word_id, w.en, w.answers, w.wrong,
      (select avg(m.ms) from mine m where m.word_id = w.word_id and m.ms between 1 and 60000) as ms,
      (select coalesce(jsonb_agg(x.selected_option), '[]'::jsonb) from (
        select selected_option from mine m where m.word_id = w.word_id and not m.is_correct and m.selected_option <> ''
        group by selected_option order by max(created_at) desc limit 3) x) as given,
      -- Son 3 cavab əvvəlkilərlə müqayisə olunur
      (select case when count(*) filter (where n > 3) = 0 then 0
         else sign(avg(is_correct::int) filter (where n <= 3) - avg(is_correct::int) filter (where n > 3)) end
       from (select is_correct, row_number() over (order by created_at desc) as n
             from mine m where m.word_id = w.word_id) t) as trend
    from words w
    where w.wrong > 0 and exists (select 1 from period p where p.word_id = w.word_id)
    order by w.wrong desc, w.answers limit 10
  )
  select jsonb_build_object(
    'name', (select name from public.vocab_profiles where id = uid),
    'group', (select jsonb_build_object('id', g.id, 'name', g.name, 'branch', g.branch)
              from public.vocab_groups g where g.id = gid),
    'lastActive', (select max(created_at) from mine),
    'totals', (select jsonb_build_object(
        'answers', count(*), 'correct', count(*) filter (where is_correct),
        'words', count(distinct word_id) filter (where is_correct),
        'ms', percentile_cont(0.5) within group (order by ms) filter (where ms between 1 and 60000),
        'activeDays', count(distinct local::date)) from period),
    'week', (select jsonb_build_object(
        'answers', count(*) filter (where local::date > today - 7),
        'correct', count(*) filter (where local::date > today - 7 and is_correct),
        'prevAnswers', count(*) filter (where local::date <= today - 7 and local::date > today - 14),
        'prevCorrect', count(*) filter (where local::date <= today - 7 and local::date > today - 14 and is_correct),
        'ms', percentile_cont(0.5) within group (order by ms) filter (where local::date > today - 7 and ms between 1 and 60000),
        'prevMs', percentile_cont(0.5) within group (order by ms) filter (
          where local::date <= today - 7 and local::date > today - 14 and ms between 1 and 60000)) from mine),
    'streak', (select jsonb_build_object(
        'current', coalesce(max(length) filter (where last >= today - 1), 0),
        'best', coalesce(max(length), 0)) from runs),
    'sessions', (select jsonb_build_object('count', count(*), 'minutes', round(coalesce(sum(minutes), 0)))
                 from sessions),
    'skips', (select count(*) from public.vocab_skips where user_id = uid and created_at >= since),
    'weeks', (select jsonb_agg(jsonb_build_object(
        'from', w.start,
        'answers', (select count(*) from mine m where m.local::date between w.start and w.start + 6),
        'correct', (select count(*) from mine m where m.local::date between w.start and w.start + 6 and m.is_correct),
        'groupAnswers', (select count(*) from public.quiz_attempts q join public.vocab_profiles p on p.id = q.user_id
          where p.group_id = gid and (q.created_at at time zone 'Asia/Baku')::date between w.start and w.start + 6),
        'groupCorrect', (select count(*) from public.quiz_attempts q join public.vocab_profiles p on p.id = q.user_id
          where p.group_id = gid and q.is_correct
            and (q.created_at at time zone 'Asia/Baku')::date between w.start and w.start + 6))
        order by w.start)
      from (select today - 6 - 7 * i as start from generate_series(0, 6) i) w),
    'kinds', (select coalesce(jsonb_agg(to_jsonb(k)), '[]'::jsonb) from (
        select kind, count(*) as answers, count(*) filter (where is_correct) as correct,
          percentile_cont(0.5) within group (order by ms) filter (where ms between 1 and 60000) as ms
        from period where kind is not null group by kind order by kind) k),
    'unknownKind', (select count(*) from period where kind is null),
    'heat', (select coalesce(jsonb_agg(to_jsonb(h)), '[]'::jsonb) from (
        select extract(isodow from local)::int as day, extract(hour from local)::int / 2 as slot, count(*) as answers
        from period group by 1, 2) h),
    'states', (select jsonb_build_object(
        'mastered', count(*) filter (where state = 'mastered'),
        'learning', count(*) filter (where state = 'learning'),
        'hard', count(*) filter (where state = 'hard')) from states),
    'decks', (select coalesce(jsonb_agg(to_jsonb(d)), '[]'::jsonb) from (
        select deck, count(*) as practiced, count(*) filter (where known) as known,
          count(*) filter (where mastered) as mastered from words group by deck order by deck) d),
    'stale', (select coalesce(jsonb_agg(jsonb_build_object('id', word_id, 'en', en)), '[]'::jsonb) from (
        select word_id, en from words where known and seen < now() - interval '7 days' order by seen limit 100) s),
    'hardest', (select coalesce(jsonb_agg(jsonb_build_object('id', word_id, 'en', en, 'answers', answers,
        'wrong', wrong, 'ms', round(ms), 'given', given, 'trend', trend)
        order by wrong desc, answers), '[]'::jsonb) from hard),
    -- Müəllim sözlərinin tərcüməsi proqramın söz bazasında yoxdur
    'teacherWords', (select coalesce(jsonb_object_agg(w.id, w.az), '{}'::jsonb)
        from public.vocab_deck_words w where w.id in (select word_id from words)),
    'rank', (select jsonb_build_object('place', r.place, 'size', r.size) from (
        select id, rank() over (order by points desc) as place, count(*) over () as size from (
          select p.id, count(distinct q.word_id) as points from public.vocab_profiles p
          left join public.quiz_attempts q on q.user_id = p.id and q.is_correct and q.word_id < 1000000
            and q.created_at >= date_trunc('month', now() at time zone 'Asia/Baku') at time zone 'Asia/Baku'
          where p.group_id = gid group by p.id) s) r
      where r.id = uid and gid is not null),
    'assignments', (select coalesce(jsonb_agg(jsonb_build_object('deck', a.deck, 'due', a.due,
        'total', public.vocab_assignment_total(a.id), 'done', public.vocab_assignment_done(a.id, uid))
        order by a.due desc), '[]'::jsonb)
      from public.vocab_assignments a where a.group_id = gid and (a.student_id is null or a.student_id = uid))
  ) into result;
  return result;
end $$;

revoke all on function public.vocab_own_group(uuid), public.vocab_assignment_done(uuid, uuid),
  public.vocab_assignment_total(uuid) from public, anon, authenticated;
revoke all on function public.vocab_add_skip(int, text),
  public.vocab_create_assignment(uuid, uuid, text, uuid, int, date), public.vocab_delete_assignment(uuid),
  public.vocab_group_assignments(uuid), public.vocab_my_assignments(), public.vocab_insights(uuid, int)
  from public, anon;
grant execute on function public.vocab_add_skip(int, text),
  public.vocab_create_assignment(uuid, uuid, text, uuid, int, date), public.vocab_delete_assignment(uuid),
  public.vocab_group_assignments(uuid), public.vocab_my_assignments(), public.vocab_insights(uuid, int)
  to authenticated;

-- Proqramın işlətmədiyi köhnə funksiya: açıq açarla cavab yazmağa imkan verirdi
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p
    where p.pronamespace = 'public'::regnamespace and p.proname = 'record_quiz_attempt'
  loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
  end loop;
end $$;
