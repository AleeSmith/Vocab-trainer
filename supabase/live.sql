-- Canlı sinif oyunu: müəllim PIN açır, tələbələr qoşulub eyni anda cavablayır.
-- roles.sql-dən SONRA işə salın (təkrar işə salmaq təhlükəsizdir). Cədvəllərə yalnız funksiyalarla giriş var.
create table if not exists public.vocab_games (
  id uuid primary key default gen_random_uuid(),
  host uuid not null references auth.users(id) on delete cascade,
  pin text not null,
  state text not null default 'lobby' check (state in ('lobby', 'question', 'reveal', 'ended')),
  current int not null default 0,
  questions jsonb not null,            -- [{"q": "...", "options": [...], "answer": "..."}]
  seconds int not null default 20,
  asked_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index if not exists vocab_games_pin on public.vocab_games (pin) where state <> 'ended';
create table if not exists public.vocab_game_players (
  game_id uuid not null references public.vocab_games(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  score int not null default 0,
  primary key (game_id, user_id)
);
create table if not exists public.vocab_game_answers (
  game_id uuid not null references public.vocab_games(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  q int not null,
  correct boolean not null,
  points int not null,
  primary key (game_id, user_id, q)
);
alter table public.vocab_games enable row level security;
alter table public.vocab_game_players enable row level security;
alter table public.vocab_game_answers enable row level security;

-- p_words: [{"en","az"}], 4-50 söz. p_kind: en2az və ya az2en
create or replace function public.vocab_game_create(p_words jsonb, p_kind text default 'en2az', p_seconds int default 20)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  qs jsonb; gid uuid; code text; q_field text := 'en'; a_field text := 'az';
begin
  if not public.vocab_is_teacher() then
    raise exception 'not a teacher' using errcode = '42501';
  end if;
  if p_kind = 'az2en' then q_field := 'az'; a_field := 'en'; end if;
  if jsonb_typeof(p_words) <> 'array' then raise exception 'words required'; end if;
  with words as (
    select left(trim(w->>q_field), 100) as q, left(trim(w->>a_field), 100) as a, row_number() over (order by random()) as n
    from jsonb_array_elements(p_words) w
    where coalesce(trim(w->>'en'), '') <> '' and coalesce(trim(w->>'az'), '') <> ''
    limit 200
  )
  select jsonb_agg(jsonb_build_object('q', x.q, 'answer', x.a, 'options', (
      select jsonb_agg(v order by random()) from (
        select x.a as v
        union all
        (select d.a from (select distinct a from words where lower(a) <> lower(x.a)) d order by random() limit 3)
      ) o)) order by x.n)
    into qs
    from (select * from words order by n limit 50) x;
  if coalesce(jsonb_array_length(qs), 0) < 4 then raise exception 'at least 4 words required'; end if;
  delete from public.vocab_games where host = auth.uid() and (state <> 'ended' or created_at < now() - interval '30 days');
  loop
    code := lpad((floor(random() * 1000000))::int::text, 6, '0');
    exit when not exists (select 1 from public.vocab_games where pin = code and state <> 'ended');
  end loop;
  insert into public.vocab_games (host, pin, questions, seconds)
  values (auth.uid(), code, qs, least(greatest(coalesce(p_seconds, 20), 5), 120)) returning id into gid;
  return jsonb_build_object('id', gid, 'pin', code);
end $$;

create or replace function public.vocab_game_join(p_pin text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare gid uuid;
begin
  if auth.uid() is null then raise exception 'login' using errcode = '42501'; end if;
  select id into gid from public.vocab_games
    where pin = trim(p_pin) and state <> 'ended' and created_at > now() - interval '6 hours' and host <> auth.uid();
  if gid is null then raise exception 'no such game'; end if;
  insert into public.vocab_game_players (game_id, user_id) values (gid, auth.uid()) on conflict do nothing;
  return jsonb_build_object('id', gid);
end $$;

-- Aparıcı növbəti mərhələyə keçirir. p_state/p_current: iki dəfə basılanda bir mərhələ ötürülməsin
create or replace function public.vocab_game_advance(p_game uuid, p_state text, p_current int) returns void
language plpgsql security definer set search_path = '' as $$
declare g public.vocab_games;
begin
  select * into g from public.vocab_games where id = p_game for update;
  if not found or g.host is distinct from auth.uid() then
    raise exception 'not your game' using errcode = '42501';
  end if;
  if g.state <> p_state or g.current <> p_current then return; end if;
  if g.state = 'lobby' then
    update public.vocab_games set state = 'question', asked_at = now() where id = p_game;
  elsif g.state = 'question' then
    update public.vocab_games set state = 'reveal' where id = p_game;
  elsif g.state = 'reveal' and g.current + 1 < jsonb_array_length(g.questions) then
    update public.vocab_games set state = 'question', current = g.current + 1, asked_at = now() where id = p_game;
  elsif g.state = 'reveal' then
    update public.vocab_games set state = 'ended' where id = p_game;
  end if;
end $$;

-- Düzgün cavab 500 xal, tez cavaba 500-ə qədər əlavə
create or replace function public.vocab_game_answer(p_game uuid, p_current int, p_answer text) returns void
language plpgsql security definer set search_path = '' as $$
declare g public.vocab_games; spent numeric; ok boolean; pts int; added int;
begin
  select * into g from public.vocab_games where id = p_game for share;
  if not found or not exists (select 1 from public.vocab_game_players where game_id = p_game and user_id = auth.uid()) then
    raise exception 'not in game' using errcode = '42501';
  end if;
  spent := extract(epoch from clock_timestamp() - g.asked_at);
  if g.state <> 'question' or g.current <> p_current or spent > g.seconds + 2 then return; end if;
  ok := p_answer = g.questions->g.current->>'answer';
  pts := case when ok then 500 + round(500 * greatest(0, 1 - spent / g.seconds))::int else 0 end;
  insert into public.vocab_game_answers (game_id, user_id, q, correct, points)
  values (p_game, auth.uid(), p_current, ok, pts) on conflict do nothing;
  get diagnostics added = row_count;
  if added = 1 then
    update public.vocab_game_players set score = score + pts where game_id = p_game and user_id = auth.uid();
  end if;
end $$;

-- Oyunun vəziyyəti. Doğru cavab yalnız «reveal» mərhələsində göndərilir
create or replace function public.vocab_game_state(p_game uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare g public.vocab_games; is_host boolean; mine public.vocab_game_answers; q jsonb;
begin
  select * into g from public.vocab_games where id = p_game;
  is_host := g.host = auth.uid();
  if g.id is null or auth.uid() is null or not (is_host or exists (
      select 1 from public.vocab_game_players where game_id = p_game and user_id = auth.uid())) then
    raise exception 'not in game' using errcode = '42501';
  end if;
  q := g.questions->g.current;
  select * into mine from public.vocab_game_answers where game_id = p_game and user_id = auth.uid() and vocab_game_answers.q = g.current;
  return jsonb_build_object(
    'state', g.state, 'current', g.current, 'total', jsonb_array_length(g.questions), 'host', is_host,
    'pin', g.pin, 'seconds', g.seconds,
    'left', case when g.state = 'question' then greatest(0, ceil(g.seconds - extract(epoch from now() - g.asked_at))) end,
    'question', case when g.state in ('question', 'reveal') then jsonb_build_object('q', q->>'q', 'options', q->'options') end,
    'answer', case when g.state = 'reveal' then q->>'answer' end,
    'answered', mine.q is not null,
    'gained', case when g.state = 'reveal' then coalesce(mine.points, 0) end,
    'answeredCount', (select count(*) from public.vocab_game_answers a where a.game_id = p_game and a.q = g.current),
    'players', (select count(*) from public.vocab_game_players where game_id = p_game),
    'names', case when g.state = 'lobby' then (
      select coalesce(jsonb_agg(p.name order by p.name), '[]') from public.vocab_game_players x
      join public.vocab_profiles p on p.id = x.user_id where x.game_id = p_game) end,
    'score', (select score from public.vocab_game_players where game_id = p_game and user_id = auth.uid()),
    'place', (select 1 + count(*) from public.vocab_game_players o join public.vocab_game_players me
                on me.game_id = o.game_id and me.user_id = auth.uid() where o.game_id = p_game and o.score > me.score),
    'board', case when g.state in ('reveal', 'ended') then (
      select coalesce(jsonb_agg(jsonb_build_object('name', t.name, 'score', t.score) order by t.score desc, t.name), '[]')
      from (select p.name, x.score from public.vocab_game_players x join public.vocab_profiles p on p.id = x.user_id
            where x.game_id = p_game order by x.score desc, p.name limit 5) t) end);
end $$;

revoke all on function public.vocab_game_create(jsonb, text, int), public.vocab_game_join(text),
  public.vocab_game_advance(uuid, text, int), public.vocab_game_answer(uuid, int, text), public.vocab_game_state(uuid) from public, anon;
grant execute on function public.vocab_game_create(jsonb, text, int), public.vocab_game_join(text),
  public.vocab_game_advance(uuid, text, int), public.vocab_game_answer(uuid, int, text), public.vocab_game_state(uuid) to authenticated;
