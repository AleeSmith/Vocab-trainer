-- Aylıq reytinq. Supabase → SQL Editor-də bir dəfə işə salın.
-- quiz_attempts cədvəlində created_at (timestamptz) sütunu olmalıdır.
-- Xal: ay ərzində (Bakı vaxtı) doğru cavablanan hər fərqli söz = 10 xal.
-- Funksiya player_id-ləri qaytarmır: yalnız yer, ad, xal və "bu mənəm" işarəsi.

create or replace function public.get_leaderboard(p_player_id text)
returns table (place bigint, nickname text, points bigint, is_me boolean)
language sql
stable
security definer
set search_path = ''
as $$
  with scores as (
    select
      a.player_id,
      (array_agg(a.nickname order by a.created_at desc))[1] as nickname,
      count(distinct a.word_id) * 10 as points,
      max(a.created_at) as reached_at
    from public.quiz_attempts a
    where a.is_correct
      and a.created_at >=
        date_trunc('month', now() at time zone 'Asia/Baku') at time zone 'Asia/Baku'
    group by a.player_id
  ),
  ranked as (
    select
      rank() over (order by s.points desc) as place,
      row_number() over (order by s.points desc, s.reached_at) as position,
      s.*
    from scores s
  )
  select r.place, r.nickname, r.points, r.player_id = p_player_id
  from ranked r
  where r.position <= 10 or r.player_id = p_player_id
  order by r.position;
$$;

revoke all on function public.get_leaderboard(text) from public;
grant execute on function public.get_leaderboard(text) to anon, authenticated;
