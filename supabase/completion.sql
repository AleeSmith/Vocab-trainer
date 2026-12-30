-- Tələbələrin tamamlama faizi (müəllim və admin üçün). roles.sql və progress.sql-dən SONRA işə salın (təkrar işə salmaq təhlükəsizdir).
-- p_group verilibsə: həmin qrup (öz qrupu olan müəllim və ya admin). Verilməyibsə: bütün tələbələr (yalnız admin).
-- Yalnız əsas bazanın sözləri sayılır. Mənbə ana səhifədəki faizlərlə eynidir: hesabdakı irəliləyiş + doğru cavablar.
create or replace function public.vocab_completion(p_group uuid default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (public.is_vocab_admin() or (p_group is not null and public.vocab_is_teacher()
      and exists (select 1 from public.vocab_groups g where g.id = p_group and g.teacher_id = auth.uid()))) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
        'id', p.id, 'name', p.name, 'group', g.name,
        'enaz', public.vocab_done_ids(p.id, 'enaz', 'en2az'),
        'azen', public.vocab_done_ids(p.id, 'azen', 'az2en'))
      order by p.name, p.id), '[]'::jsonb)
    from public.vocab_profiles p
    left join public.vocab_groups g on g.id = p.group_id
    where case when p_group is null
      then p.role = 'student' and not exists (select 1 from public.vocab_admins a where a.user_id = p.id)
      else p.group_id = p_group end);
end $$;

-- Bir istiqamətdə tamamlanan sözlər. Birbaşa çağırılmır (icazə yoxdur)
create or replace function public.vocab_done_ids(p_user uuid, p_side text, p_kind text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(x.id), '[]'::jsonb)
  from (
    -- Brauzerdən gələn məlumat: yalnız massivdəki ədədlər götürülür
    select case when jsonb_typeof(v) = 'number' then (v #>> '{}')::numeric end as id
    from public.vocab_progress s,
      jsonb_array_elements(case when jsonb_typeof(s.data->'by'->p_side) = 'array' then s.data->'by'->p_side else '[]'::jsonb end) v
    where s.user_id = p_user
    union
    select a.word_id::numeric from public.quiz_attempts a
    where a.user_id = p_user and a.is_correct and a.kind = p_kind
  ) x
  where x.id > 0 and x.id < 1000000;
$$;

revoke all on function public.vocab_done_ids(uuid, text, text) from public, anon, authenticated;
revoke all on function public.vocab_completion(uuid) from public, anon;
grant execute on function public.vocab_completion(uuid) to authenticated;
