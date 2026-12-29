-- Reytinq + hamıya açıq profil statistikası. decks.sql-dən SONRA işə salın (təkrar işə salmaq təhlükəsizdir).
-- Yalnız reytinqdə görünən tələbələr qaytarılır; e-poçt və istifadəçi ID-si verilmir.
-- Sıralama get_leaderboard() ilə eynidir.
create or replace function public.vocab_leaderboard_profiles() returns jsonb
language sql stable security definer set search_path = '' as $$
  with scores as (
    select a.user_id, count(distinct a.word_id) * 10 as points, max(a.created_at) as reached_at
    from public.quiz_attempts a
    join public.vocab_profiles s on s.id = a.user_id and s.role = 'student'
      and not exists (select 1 from public.vocab_admins x where x.user_id = a.user_id)
    where a.word_id < 1000000 and a.is_correct
      and a.created_at >= date_trunc('month', now() at time zone 'Asia/Baku') at time zone 'Asia/Baku'
    group by a.user_id
  ),
  ranked as (
    select rank() over (order by s.points desc) as place,
           row_number() over (order by s.points desc, s.reached_at) as position,
           s.*
    from scores s
  )
  select coalesce(jsonb_agg(jsonb_build_object(
      'place', r.place, 'nickname', p.name, 'points', r.points,
      'is_me', coalesce(r.user_id = auth.uid(), false),
      'joined', p.created_at, 'branch', g.branch, 'group', g.name,
      'words', t.words, 'answers', t.answers, 'correct', t.correct, 'days', t.days)
    order by r.position), '[]'::jsonb)
  from ranked r
  join public.vocab_profiles p on p.id = r.user_id
  left join public.vocab_groups g on g.id = p.group_id
  cross join lateral (
    select count(distinct word_id) filter (where is_correct and word_id < 1000000) as words,
           count(*) as answers,
           count(*) filter (where is_correct) as correct,
           count(distinct (created_at at time zone 'Asia/Baku')::date) as days
    from public.quiz_attempts where user_id = r.user_id) t
  where r.position <= 10 or r.user_id = auth.uid();
$$;
revoke all on function public.vocab_leaderboard_profiles() from public;
grant execute on function public.vocab_leaderboard_profiles() to anon, authenticated;
