-- Müəllim söz dəstələri və filiallar. roles.sql-dən SONRA işə salın (təkrar işə salmaq təhlükəsizdir).

alter table public.vocab_groups
  add column if not exists branch text not null default 'Elmlər' check (branch in ('Elmlər', '28 May'));

create table if not exists public.vocab_decks (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  unique (teacher_id, name)
);
-- Söz ID-ləri 1000000-dan başlayır ki, əsas sözlərlə qarışmasın
create table if not exists public.vocab_deck_words (
  id int generated always as identity (start with 1000000) primary key,
  deck_id uuid not null references public.vocab_decks(id) on delete cascade,
  en text not null,
  az text not null
);
create unique index if not exists vocab_deck_words_en on public.vocab_deck_words (deck_id, lower(en));
create table if not exists public.vocab_deck_groups (
  deck_id uuid not null references public.vocab_decks(id) on delete cascade,
  group_id uuid not null references public.vocab_groups(id) on delete cascade,
  primary key (deck_id, group_id)
);
-- RLS qaydası yoxdur: yalnız aşağıdakı funksiyalarla
alter table public.vocab_decks enable row level security;
alter table public.vocab_deck_words enable row level security;
alter table public.vocab_deck_groups enable row level security;

drop function if exists public.vocab_create_group(text);
create or replace function public.vocab_create_group(p_name text, p_branch text default 'Elmlər') returns uuid
language plpgsql security definer set search_path = '' as $$
declare gid uuid; title text := left(trim(coalesce(p_name, '')), 40);
begin
  if not public.vocab_is_teacher() then
    raise exception 'not a teacher' using errcode = '42501';
  end if;
  if title = '' then
    raise exception 'name required';
  end if;
  insert into public.vocab_groups (teacher_id, name, branch, code)
  values (auth.uid(), title, p_branch, upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)))
  returning id into gid;
  return gid;
end $$;

-- Dəstə yalnız onu yaradan müəllimindir
create or replace function public.vocab_own_deck(p_deck uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (public.vocab_is_teacher() and exists (
    select 1 from public.vocab_decks where id = p_deck and teacher_id = auth.uid())) then
    raise exception 'not your deck' using errcode = '42501';
  end if;
end $$;

create or replace function public.vocab_create_deck(p_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare did uuid; title text := left(trim(coalesce(p_name, '')), 40);
begin
  if not public.vocab_is_teacher() then
    raise exception 'not a teacher' using errcode = '42501';
  end if;
  if title = '' then
    raise exception 'name required';
  end if;
  insert into public.vocab_decks (teacher_id, name) values (auth.uid(), title) returning id into did;
  return did;
end $$;

create or replace function public.vocab_delete_deck(p_deck uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.vocab_own_deck(p_deck);
  delete from public.vocab_decks where id = p_deck;
end $$;

-- [{"en": "...", "az": "..."}]; dəstədə olan söz yenidən yazılsa, tərcüməsi yenilənir
create or replace function public.vocab_add_words(p_deck uuid, p_words jsonb) returns int
language plpgsql security definer set search_path = '' as $$
declare added int;
begin
  perform public.vocab_own_deck(p_deck);
  insert into public.vocab_deck_words (deck_id, en, az)
  select distinct on (lower(en)) p_deck, en, az
  from (select left(trim(w->>'en'), 80) as en, left(trim(w->>'az'), 200) as az, n
        from jsonb_array_elements(p_words) with ordinality t(w, n)) x
  where en <> '' and az <> ''
  order by lower(en), n desc
  on conflict (deck_id, lower(en)) do update set az = excluded.az;
  get diagnostics added = row_count;
  return added;
end $$;

create or replace function public.vocab_remove_word(p_word int) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.vocab_own_deck((select deck_id from public.vocab_deck_words where id = p_word));
  delete from public.vocab_deck_words where id = p_word;
end $$;

-- Dəstəni görən qruplar; yalnız müəllimin öz qrupları qəbul edilir
create or replace function public.vocab_set_deck_groups(p_deck uuid, p_groups uuid[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.vocab_own_deck(p_deck);
  delete from public.vocab_deck_groups where deck_id = p_deck;
  insert into public.vocab_deck_groups (deck_id, group_id)
  select p_deck, id from public.vocab_groups where id = any(p_groups) and teacher_id = auth.uid();
end $$;

create or replace function public.vocab_teacher_decks() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.vocab_is_teacher() then
    raise exception 'not a teacher' using errcode = '42501';
  end if;
  return (select coalesce(jsonb_agg(jsonb_build_object(
      'id', d.id, 'name', d.name,
      'words', (select coalesce(jsonb_agg(jsonb_build_object('id', w.id, 'en', w.en, 'az', w.az) order by w.id), '[]'::jsonb)
                from public.vocab_deck_words w where w.deck_id = d.id),
      'groups', (select coalesce(jsonb_agg(g.group_id), '[]'::jsonb)
                 from public.vocab_deck_groups g where g.deck_id = d.id))
    order by d.created_at, d.id), '[]'::jsonb)
    from public.vocab_decks d where d.teacher_id = auth.uid());
end $$;

-- Daxil olmuş istifadəçinin gördüyü müəllim sözləri: öz qrupuna verilənlər, müəllimə isə öz dəstələri
create or replace function public.vocab_my_words() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', w.id, 'deck', '★ ' || d.name, 'en', w.en, 'az', w.az)
                            order by d.name, w.id), '[]'::jsonb)
  from public.vocab_deck_words w
  join public.vocab_decks d on d.id = w.deck_id
  join public.vocab_profiles t on t.id = d.teacher_id and public.vocab_can_teach(t.id)
  where d.teacher_id = auth.uid() or exists (
    select 1 from public.vocab_deck_groups g
    join public.vocab_profiles p on p.group_id = g.group_id
    where g.deck_id = d.id and p.id = auth.uid());
$$;

revoke all on function public.vocab_own_deck(uuid) from public, anon, authenticated;
revoke all on function public.vocab_create_group(text, text), public.vocab_create_deck(text),
  public.vocab_delete_deck(uuid), public.vocab_add_words(uuid, jsonb), public.vocab_remove_word(int),
  public.vocab_set_deck_groups(uuid, uuid[]), public.vocab_teacher_decks(), public.vocab_my_words()
  from public, anon;
grant execute on function public.vocab_create_group(text, text), public.vocab_create_deck(text),
  public.vocab_delete_deck(uuid), public.vocab_add_words(uuid, jsonb), public.vocab_remove_word(int),
  public.vocab_set_deck_groups(uuid, uuid[]), public.vocab_teacher_decks(), public.vocab_my_words()
  to authenticated;

-- Müəllim sözləri aylıq xal və reytinqə daxil deyil; qrup siyahısında filial da göstərilir
do $$
declare f record; old text; new text;
begin
  for f in select * from (values
    ('public.vocab_report(uuid)', 'filter (where is_correct and created_at >=',
                                  'filter (where word_id < 1000000 and is_correct and created_at >='),
    ('public.vocab_teacher_stats(uuid)', 'filter (where a.is_correct and a.created_at >=',
                                         'filter (where a.word_id < 1000000 and a.is_correct and a.created_at >='),
    ('public.vocab_teacher_stats(uuid)', '''name'', g.name,', '''name'', g.name, ''branch'', g.branch,'),
    ('public.vocab_admin_stats()', 'filter (where a.is_correct and a.created_at >=',
                                   'filter (where a.word_id < 1000000 and a.is_correct and a.created_at >='),
    ('public.get_leaderboard()', 'where a.is_correct', 'where a.word_id < 1000000 and a.is_correct')
  ) as t(fn, a, b)
  loop
    old := pg_get_functiondef(f.fn::regprocedure);
    if position(f.b in old) > 0 then continue; end if;
    new := replace(old, f.a, f.b);
    if new = old then raise exception 'pattern not found in %', f.fn; end if;
    execute new;
  end loop;
end $$;
