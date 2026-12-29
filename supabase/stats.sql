-- Statistika qrafikləri üçün gündəlik məlumat. roles.sql-dən SONRA işə salın (təkrar işə salmaq təhlükəsizdir).
-- Yalnız mövcud quiz_attempts məlumatından hesablanır, yeni cədvəl yoxdur.

-- Daxili: istifadəçilər dəsti üçün son p_days gün. learned = həmin günə qədər ilk dəfə doğru cavablanan sözlərin yığılmış sayı.
create or replace function public.vocab_timeline(p_users uuid[], p_days int) returns jsonb
language sql stable security definer set search_path = '' as $$
  with days as (
    select generate_series((now() at time zone 'Asia/Baku')::date - (least(greatest(coalesce(p_days, 30), 1), 180) - 1),
                           (now() at time zone 'Asia/Baku')::date, interval '1 day')::date as day
  ), a as (
    select user_id, word_id, is_correct, (created_at at time zone 'Asia/Baku')::date as day
    from public.quiz_attempts where user_id = any (p_users)
  ), firsts as (
    select user_id, word_id, min(day) as day from a where is_correct group by user_id, word_id
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'day', d.day,
    'answers', (select count(*) from a where a.day = d.day),
    'correct', (select count(*) from a where a.day = d.day and a.is_correct),
    'learned', (select count(*) from firsts f where f.day <= d.day)) order by d.day), '[]'::jsonb)
  from days d;
$$;
revoke all on function public.vocab_timeline(uuid[], int) from public, anon, authenticated;

create or replace function public.vocab_my_timeline(p_days int default 30) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'login' using errcode = '42501'; end if;
  return public.vocab_timeline(array[auth.uid()], p_days);
end $$;

-- Müəllim yalnız öz qrupundakı tələbəni görür; admin hamını
create or replace function public.vocab_student_timeline(p_user uuid, p_days int default 30) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (public.is_vocab_admin() or (public.vocab_is_teacher() and exists (
    select 1 from public.vocab_profiles p
    join public.vocab_groups g on g.id = p.group_id and g.teacher_id = auth.uid()
    where p.id = p_user))) then
    raise exception 'not your student' using errcode = '42501';
  end if;
  return public.vocab_timeline(array[p_user], p_days);
end $$;

-- Qrupun ümumi göstəricisi: yalnız qrupun müəllimi (və ya admin)
create or replace function public.vocab_group_timeline(p_group uuid, p_days int default 30) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (public.is_vocab_admin() or (public.vocab_is_teacher() and exists (
    select 1 from public.vocab_groups g where g.id = p_group and g.teacher_id = auth.uid()))) then
    raise exception 'not your group' using errcode = '42501';
  end if;
  return public.vocab_timeline(array(select id from public.vocab_profiles where group_id = p_group), p_days);
end $$;

revoke all on function public.vocab_my_timeline(int), public.vocab_student_timeline(uuid, int),
  public.vocab_group_timeline(uuid, int) from public, anon;
grant execute on function public.vocab_my_timeline(int), public.vocab_student_timeline(uuid, int),
  public.vocab_group_timeline(uuid, int) to authenticated;
