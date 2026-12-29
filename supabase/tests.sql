-- Müəllim testləri. roles.sql və decks.sql-dən SONRA işə salın (təkrar işə salmaq təhlükəsizdir).
-- Cədvəllərdə RLS qaydası yoxdur: API ilə birbaşa oxumaq/yazmaq olmur, yalnız aşağıdakı funksiyalar.
-- Test sözləri test yaradılanda köçürülür (snapshot), ona görə dəstə sonradan dəyişsə də test dəyişmir.

create table if not exists public.vocab_tests (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  words jsonb not null,            -- [{"id": 1, "en": "...", "az": "..."}]
  deadline timestamptz,
  created_at timestamptz not null default now()
);
create table if not exists public.vocab_test_targets (
  test_id uuid not null references public.vocab_tests(id) on delete cascade,
  group_id uuid references public.vocab_groups(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  check ((group_id is null) <> (user_id is null))
);
create unique index if not exists vocab_test_targets_group on public.vocab_test_targets (test_id, group_id) where group_id is not null;
create unique index if not exists vocab_test_targets_user on public.vocab_test_targets (test_id, user_id) where user_id is not null;
create table if not exists public.vocab_test_results (
  test_id uuid not null references public.vocab_tests(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  score int not null,
  total int not null,
  answers jsonb not null,          -- [{"id": 1, "correct": true}]
  submitted_at timestamptz not null default now(),
  primary key (test_id, user_id)
);
alter table public.vocab_tests enable row level security;
alter table public.vocab_test_targets enable row level security;
alter table public.vocab_test_results enable row level security;

-- Test yalnız onu yaradan müəllimindir
create or replace function public.vocab_own_test(p_test uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (public.vocab_is_teacher() and exists (
    select 1 from public.vocab_tests where id = p_test and teacher_id = auth.uid())) then
    raise exception 'not your test' using errcode = '42501';
  end if;
end $$;

-- Testə təyin olunmuş tələbələr: seçilmiş qrupların üzvləri və ayrıca seçilmiş tələbələr
create or replace function public.vocab_test_audience(p_test uuid) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select p.id from public.vocab_profiles p
  where p.group_id in (select group_id from public.vocab_test_targets where test_id = p_test and group_id is not null)
     or p.id in (select user_id from public.vocab_test_targets where test_id = p_test and user_id is not null);
$$;

-- p_words: [{"en","az"}], 1-50 söz. p_group: qrup (boş ola bilər), p_students: ayrıca tələbələr.
create or replace function public.vocab_create_test(
  p_title text, p_words jsonb, p_groups uuid[] default '{}', p_students uuid[] default '{}', p_deadline timestamptz default null
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  tid uuid; title text := left(trim(coalesce(p_title, '')), 80); snap jsonb;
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
  -- Yalnız öz qrupların və öz qruplarındakı tələbələr
  if exists (select 1 from unnest(coalesce(p_groups, '{}')) g
             where not exists (select 1 from public.vocab_groups where id = g and teacher_id = auth.uid())) then
    raise exception 'not your group' using errcode = '42501';
  end if;
  if exists (select 1 from unnest(coalesce(p_students, '{}')) u
             where not exists (select 1 from public.vocab_profiles p join public.vocab_groups g on g.id = p.group_id
                               where p.id = u and g.teacher_id = auth.uid())) then
    raise exception 'not your student' using errcode = '42501';
  end if;
  insert into public.vocab_tests (teacher_id, title, words, deadline)
  values (auth.uid(), title, snap, p_deadline) returning id into tid;
  insert into public.vocab_test_targets (test_id, group_id) select tid, g from unnest(coalesce(p_groups, '{}')) g on conflict do nothing;
  insert into public.vocab_test_targets (test_id, user_id) select tid, u from unnest(coalesce(p_students, '{}')) u on conflict do nothing;
  return tid;
end $$;

create or replace function public.vocab_delete_test(p_test uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.vocab_own_test(p_test);
  delete from public.vocab_tests where id = p_test;
end $$;

-- Müəllimin testləri: neçə nəfərə təyin olunub, neçəsi bitirib, orta nəticə
create or replace function public.vocab_teacher_tests() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.vocab_is_teacher() then
    raise exception 'not a teacher' using errcode = '42501';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', t.id, 'title', t.title, 'deadline', t.deadline, 'created_at', t.created_at,
      'words', jsonb_array_length(t.words),
      'assigned', (select count(*) from public.vocab_test_audience(t.id)),
      'done', (select count(*) from public.vocab_test_results r where r.test_id = t.id),
      'avg', (select round(avg(r.score * 100.0 / nullif(r.total, 0))) from public.vocab_test_results r where r.test_id = t.id)
    ) order by t.created_at desc)
    from public.vocab_tests t where t.teacher_id = auth.uid()), '[]');
end $$;

-- Müəllim üçün nəticələr: kim bitirib, bal, ən çox səhv edilən sözlər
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
        'score', r.score, 'total', r.total, 'submitted_at', r.submitted_at) order by p.name)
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

-- Tələbə: ona təyin olunmuş testlər
create or replace function public.vocab_my_tests() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', t.id, 'title', t.title, 'deadline', t.deadline, 'words', jsonb_array_length(t.words),
    'done', r.test_id is not null, 'score', r.score, 'total', r.total,
    'expired', t.deadline is not null and t.deadline < now()) order by t.created_at desc), '[]')
  from public.vocab_tests t
  left join public.vocab_test_results r on r.test_id = t.id and r.user_id = auth.uid()
  where auth.uid() in (select public.vocab_test_audience(t.id));
$$;

-- Variantların seçimi və sırası üçün gizli dəyər (cədvəl API ilə oxunmur)
alter table public.vocab_tests add column if not exists salt uuid not null default gen_random_uuid();

-- Tələbə: testin sualları. Tərcümə cütləri GÖNDƏRİLMİR, yalnız söz və qarışdırılmış variantlar.
-- Yanlış variantlar test+söz üzrə sabitdir: səhifəni yeniləmək və ya tələbələrin tutuşdurması doğru cavabı açmır
create or replace function public.vocab_get_test(p_test uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare t public.vocab_tests; finished boolean; late boolean;
begin
  select * into t from public.vocab_tests where id = p_test;
  if not found or auth.uid() is null or not (auth.uid() in (select public.vocab_test_audience(p_test))) then
    raise exception 'not assigned' using errcode = '42501';
  end if;
  finished := exists (select 1 from public.vocab_test_results where test_id = p_test and user_id = auth.uid());
  late := t.deadline is not null and t.deadline < now();
  return jsonb_build_object('id', t.id, 'title', t.title, 'deadline', t.deadline, 'expired', late, 'done', finished,
    'words', case when finished or late then '[]'::jsonb else (
      select jsonb_agg(jsonb_build_object('id', (w->>'id')::int, 'en', w->>'en', 'options', (
        select jsonb_agg(o.az order by md5(t.salt::text || auth.uid()::text || (w->>'id') || o.az))
        from (
          select w->>'az' as az
          union all
          (select d.az from (
             -- əvvəl testin öz sözləri; 4-dən az fərqli tərcümə olanda ümumi sözlərlə tamamlanır
             select distinct on (lower(c.az)) c.az, c.spare from (
               select x->>'az' as az, 0 as spare from jsonb_array_elements(t.words) x
               union all
               select f, 1 from unnest(array['kitab','gözəl','sürətli','düşünmək','şəhər','açar','yaxın','dəyişmək']) f
             ) c
             where lower(c.az) <> lower(w->>'az')
             order by lower(c.az), c.spare
           ) d
           order by d.spare, md5(t.salt::text || (w->>'id') || d.az)
           limit 3)
        ) o)) order by (w->>'id')::int)
      from jsonb_array_elements(t.words) w) end);
end $$;

-- Tələbə: cavablar [{"id": 1, "answer": "..."}]. Bal, son tarix və təkrar təhvil serverdə yoxlanılır.
-- Doğru cavablar (review) yalnız təhvil veriləndən sonra qaytarılır
create or replace function public.vocab_submit_test(p_test uuid, p_answers jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare t public.vocab_tests; graded jsonb; sc int;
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
      lower(trim(coalesce((select a->>'answer' from jsonb_array_elements(coalesce(p_answers, '[]')) a where (a->>'id')::int = (w->>'id')::int limit 1), '')))
      = lower(trim(w->>'az'))))
    into graded from jsonb_array_elements(t.words) w;
  select count(*) into sc from jsonb_array_elements(graded) g where (g->>'correct')::boolean;
  insert into public.vocab_test_results (test_id, user_id, score, total, answers)
  values (p_test, auth.uid(), sc, jsonb_array_length(t.words), graded);
  return jsonb_build_object('score', sc, 'total', jsonb_array_length(t.words), 'review', (
    select jsonb_agg(jsonb_build_object('en', w->>'en', 'az', w->>'az', 'correct', (g->>'correct')::boolean) order by (w->>'id')::int)
    from jsonb_array_elements(t.words) w join jsonb_array_elements(graded) g on g->>'id' = w->>'id'));
end $$;

revoke all on function public.vocab_own_test(uuid), public.vocab_test_audience(uuid) from public, anon, authenticated;
revoke all on function public.vocab_create_test(text, jsonb, uuid[], uuid[], timestamptz), public.vocab_delete_test(uuid),
  public.vocab_teacher_tests(), public.vocab_test_results_of(uuid), public.vocab_my_tests(),
  public.vocab_get_test(uuid), public.vocab_submit_test(uuid, jsonb) from public, anon;
grant execute on function public.vocab_create_test(text, jsonb, uuid[], uuid[], timestamptz), public.vocab_delete_test(uuid),
  public.vocab_teacher_tests(), public.vocab_test_results_of(uuid), public.vocab_my_tests(),
  public.vocab_get_test(uuid), public.vocab_submit_test(uuid, jsonb) to authenticated;
