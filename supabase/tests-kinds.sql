-- Testlərdə sual növləri, taymer və sürət xalı. tests.sql-dən SONRA işə salın (təkrar işə salmaq təhlükəsizdir).
-- Növlər: en2az, az2en, write (ingiliscə yazmaq), tf (doğru/yanlış), listen (dinləyib tərcüməni seçmək)
alter table public.vocab_tests add column if not exists kinds text[] not null default '{en2az}';
alter table public.vocab_tests add column if not exists seconds int not null default 0; -- sual başına, 0 = taymersiz
alter table public.vocab_test_results add column if not exists points int not null default 0;
alter table public.vocab_test_results add column if not exists took int; -- saniyə, serverdə ölçülür
create table if not exists public.vocab_test_starts (
  test_id uuid not null references public.vocab_tests(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  started_at timestamptz not null default now(),
  primary key (test_id, user_id)
);
alter table public.vocab_test_starts enable row level security;

-- Sualın növü test+söz üzrə sabitdir
create or replace function public.vocab_test_kind(p_salt uuid, p_kinds text[], p_qid text) returns text
language sql immutable set search_path = '' as $$
  select p_kinds[1 + (('x' || substr(md5(p_salt::text || 'k' || p_qid), 1, 6))::bit(24)::int % cardinality(p_kinds))];
$$;

-- p_n yanlış variant: əvvəl testin öz sözləri, çatmayanda ümumi sözlər
create or replace function public.vocab_distractors(p_words jsonb, p_field text, p_correct text, p_salt uuid, p_qid text, p_n int)
returns setof text language sql immutable set search_path = '' as $$
  select d.v from (
    select distinct on (lower(c.v)) c.v, c.spare from (
      select x->>p_field as v, 0 as spare from jsonb_array_elements(p_words) x
      union all
      select f, 1 from unnest(case p_field
        when 'az' then array['kitab','gözəl','sürətli','düşünmək','şəhər','açar','yaxın','dəyişmək']
        else array['book','nice','quick','think','city','key','near','change'] end) f
    ) c
    where lower(c.v) <> lower(p_correct)
    order by lower(c.v), c.spare
  ) d
  order by d.spare, md5(p_salt::text || p_qid || d.v)
  limit p_n;
$$;

-- Doğru/yanlış sualında göstərilən tərcümə
create or replace function public.vocab_tf_shown(p_words jsonb, p_word jsonb, p_salt uuid) returns text
language sql immutable set search_path = '' as $$
  select case when (('x' || substr(md5(p_salt::text || 't' || (p_word->>'id')), 1, 2))::bit(8)::int % 2) = 0 then p_word->>'az'
    else (select v from public.vocab_distractors(p_words, 'az', p_word->>'az', p_salt, p_word->>'id', 1) v) end;
$$;

-- Yazılı cavabın müqayisəsi: böyük-kiçik hərf, artıq boşluq, «to » nəzərə alınmır
create or replace function public.vocab_norm_en(p text) returns text
language sql immutable set search_path = '' as $$
  select regexp_replace(trim(regexp_replace(lower(coalesce(p, '')), '\s+', ' ', 'g')), '^to ', '');
$$;

-- «depend (on)», «broaden/expand» kimi yazılışların qəbul edilən formaları
create or replace function public.vocab_en_variants(p text) returns setof text
language sql immutable set search_path = '' as $$
  select distinct public.vocab_norm_en(v) from (
    select part from unnest(array[p] || regexp_split_to_array(p, '[/;]')) part
  ) x, unnest(array[x.part, regexp_replace(x.part, '\([^)]*\)', '', 'g'), regexp_replace(x.part, '[()]', '', 'g')]) v;
$$;

-- Köhnə 5 parametrli variant silinir; yeni parametrlərin standart dəyəri olduğu üçün köhnə çağırışlar da işləyir
drop function if exists public.vocab_create_test(text, jsonb, uuid[], uuid[], timestamptz);
create or replace function public.vocab_create_test(
  p_title text, p_words jsonb, p_groups uuid[] default '{}', p_students uuid[] default '{}', p_deadline timestamptz default null,
  p_kinds text[] default '{en2az}', p_seconds int default 0
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  tid uuid; title text := left(trim(coalesce(p_title, '')), 80); snap jsonb; kinds text[];
begin
  if not public.vocab_is_teacher() then
    raise exception 'not a teacher' using errcode = '42501';
  end if;
  if title = '' then raise exception 'title required'; end if;
  if jsonb_typeof(p_words) <> 'array' then raise exception 'words required'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', n, 'en', left(trim(w->>'en'), 100), 'az', left(trim(w->>'az'), 100)) order by n), '[]')
    into snap
    from (select w, row_number() over () as n from jsonb_array_elements(p_words) w
          where coalesce(trim(w->>'en'), '') <> '' and coalesce(trim(w->>'az'), '') <> '' limit 50) s;
  if jsonb_array_length(snap) < 1 then raise exception 'words required'; end if;
  if coalesce(cardinality(p_groups), 0) + coalesce(cardinality(p_students), 0) = 0 then
    raise exception 'target required';
  end if;
  if exists (select 1 from unnest(coalesce(p_groups, '{}')) g
             where not exists (select 1 from public.vocab_groups where id = g and teacher_id = auth.uid())) then
    raise exception 'not your group' using errcode = '42501';
  end if;
  if exists (select 1 from unnest(coalesce(p_students, '{}')) u
             where not exists (select 1 from public.vocab_profiles p join public.vocab_groups g on g.id = p.group_id
                               where p.id = u and g.teacher_id = auth.uid())) then
    raise exception 'not your student' using errcode = '42501';
  end if;
  select coalesce(array_agg(distinct k), '{en2az}') into kinds
    from unnest(p_kinds) k where k in ('en2az', 'az2en', 'write', 'tf', 'listen');
  insert into public.vocab_tests (teacher_id, title, words, deadline, kinds, seconds)
  values (auth.uid(), title, snap, p_deadline, kinds, least(greatest(coalesce(p_seconds, 0), 0), 120)) returning id into tid;
  insert into public.vocab_test_targets (test_id, group_id) select tid, g from unnest(coalesce(p_groups, '{}')) g on conflict do nothing;
  insert into public.vocab_test_targets (test_id, user_id) select tid, u from unnest(coalesce(p_students, '{}')) u on conflict do nothing;
  return tid;
end $$;

-- Tələbənin sualları: hər növ yalnız özünə lazım olanı göndərir
create or replace function public.vocab_get_test(p_test uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare t public.vocab_tests; finished boolean; late boolean;
begin
  select * into t from public.vocab_tests where id = p_test;
  if not found or auth.uid() is null or not (auth.uid() in (select public.vocab_test_audience(p_test))) then
    raise exception 'not assigned' using errcode = '42501';
  end if;
  finished := exists (select 1 from public.vocab_test_results where test_id = p_test and user_id = auth.uid());
  late := t.deadline is not null and t.deadline < now();
  if not finished and not late then
    insert into public.vocab_test_starts (test_id, user_id) values (p_test, auth.uid()) on conflict do nothing;
  end if;
  return jsonb_build_object('id', t.id, 'title', t.title, 'deadline', t.deadline, 'expired', late, 'done', finished, 'seconds', t.seconds,
    'words', case when finished or late then '[]'::jsonb else (
      select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', (w->>'id')::int, 'kind', k.kind,
        'en', case when k.kind in ('en2az', 'tf', 'listen') then w->>'en' end,
        'az', case when k.kind in ('az2en', 'write') then w->>'az'
                   when k.kind = 'tf' then public.vocab_tf_shown(t.words, w, t.salt) end,
        'options', case when k.kind in ('en2az', 'az2en', 'listen') then (
          select jsonb_agg(o.v order by md5(t.salt::text || auth.uid()::text || (w->>'id') || o.v))
          from (
            select w->>k.field as v
            union all
            select d from public.vocab_distractors(t.words, k.field, w->>k.field, t.salt, w->>'id', 3) d
          ) o) end)) order by (w->>'id')::int)
      from jsonb_array_elements(t.words) w
      cross join lateral (
        select public.vocab_test_kind(t.salt, t.kinds, w->>'id') as kind,
               case when public.vocab_test_kind(t.salt, t.kinds, w->>'id') = 'az2en' then 'en' else 'az' end as field
      ) k) end);
end $$;

create or replace function public.vocab_submit_test(p_test uuid, p_answers jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare t public.vocab_tests; graded jsonb; sc int; n int; took int; pts int;
begin
  select * into t from public.vocab_tests where id = p_test;
  if not found or auth.uid() is null or not (auth.uid() in (select public.vocab_test_audience(p_test))) then
    raise exception 'not assigned' using errcode = '42501';
  end if;
  if t.deadline is not null and t.deadline < now() then raise exception 'deadline passed'; end if;
  if exists (select 1 from public.vocab_test_results where test_id = p_test and user_id = auth.uid()) then
    raise exception 'already submitted';
  end if;
  select jsonb_agg(jsonb_build_object('id', (w->>'id')::int, 'correct',
      case public.vocab_test_kind(t.salt, t.kinds, w->>'id')
        when 'az2en' then lower(trim(given.a)) = lower(trim(w->>'en'))
        -- eyni tərcüməli başqa söz də qəbul edilir
        when 'write' then public.vocab_norm_en(given.a) <> '' and exists (
          select 1 from jsonb_array_elements(t.words) x
          where lower(x->>'az') = lower(w->>'az')
            and public.vocab_norm_en(given.a) in (select public.vocab_en_variants(x->>'en')))
        when 'tf' then given.a = (public.vocab_tf_shown(t.words, w, t.salt) = w->>'az')::text
        else lower(trim(given.a)) = lower(trim(w->>'az'))
      end))
    into graded
    from jsonb_array_elements(t.words) w
    cross join lateral (
      select coalesce((select a->>'answer' from jsonb_array_elements(coalesce(p_answers, '[]')) a
                       where (a->>'id')::int = (w->>'id')::int limit 1), '') as a
    ) given;
  select count(*) into sc from jsonb_array_elements(graded) g where (g->>'correct')::boolean;
  n := jsonb_array_length(t.words);
  select extract(epoch from now() - started_at)::int into took
    from public.vocab_test_starts where test_id = p_test and user_id = auth.uid();
  -- Hər doğru cavab 1000 xal; taymerli testdə tez bitirənə 500-ə qədər əlavə
  pts := sc * 1000 + case when t.seconds > 0 and took is not null
    then round(sc * 500 * greatest(0, 1 - took::numeric / (n * t.seconds)))::int else 0 end;
  insert into public.vocab_test_results (test_id, user_id, score, total, answers, points, took)
  values (p_test, auth.uid(), sc, n, graded, pts, took);
  return jsonb_build_object('score', sc, 'total', n, 'points', pts, 'review', (
    select jsonb_agg(jsonb_build_object('en', w->>'en', 'az', w->>'az', 'correct', (g->>'correct')::boolean) order by (w->>'id')::int)
    from jsonb_array_elements(t.words) w join jsonb_array_elements(graded) g on g->>'id' = w->>'id'));
end $$;

-- Müəllim nəticələri: xal və vaxt əlavə olunur (podium üçün)
create or replace function public.vocab_test_results_of(p_test uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare t public.vocab_tests;
begin
  perform public.vocab_own_test(p_test);
  select * into t from public.vocab_tests where id = p_test;
  return jsonb_build_object(
    'title', t.title, 'deadline', t.deadline,
    'students', coalesce((
      select jsonb_agg(jsonb_build_object(
        'user_id', p.id, 'name', p.name, 'done', r.test_id is not null,
        'score', r.score, 'total', r.total, 'points', r.points, 'took', r.took, 'submitted_at', r.submitted_at) order by p.name)
      from public.vocab_test_audience(p_test) a
      join public.vocab_profiles p on p.id = a
      left join public.vocab_test_results r on r.test_id = p_test and r.user_id = a), '[]'),
    'missed', coalesce((
      select jsonb_agg(m order by (m->>'wrong')::int desc, m->>'en')
      from (
        select jsonb_build_object('en', w->>'en', 'az', w->>'az', 'wrong', count(*) filter (where not (x->>'correct')::boolean), 'answered', count(*)) as m
        from jsonb_array_elements(t.words) w
        join public.vocab_test_results r on r.test_id = p_test
        cross join lateral jsonb_array_elements(r.answers) x
        where (x->>'id')::int = (w->>'id')::int
        group by w->>'en', w->>'az'
        having count(*) filter (where not (x->>'correct')::boolean) > 0
        order by count(*) filter (where not (x->>'correct')::boolean) desc, w->>'en'
        limit 10) q), '[]'));
end $$;

revoke all on function public.vocab_test_kind(uuid, text[], text), public.vocab_distractors(jsonb, text, text, uuid, text, int),
  public.vocab_tf_shown(jsonb, jsonb, uuid), public.vocab_norm_en(text), public.vocab_en_variants(text) from public, anon, authenticated;
revoke all on function public.vocab_create_test(text, jsonb, uuid[], uuid[], timestamptz, text[], int) from public, anon;
grant execute on function public.vocab_create_test(text, jsonb, uuid[], uuid[], timestamptz, text[], int) to authenticated;
