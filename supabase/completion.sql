-- Tələbə profilində dəstələr üzrə tamamlanma (müəllim və admin üçün).
-- roles.sql və progress.sql-dən SONRA işə salın (təkrar işə salmaq təhlükəsizdir).
-- Mənbə ana səhifədəki faizlərlə eynidir: hesabdakı irəliləyiş + doğru cavablar. Yalnız əsas bazanın sözləri qaytarılır.

-- İcazə vocab_student_report ilə eynidir: admin və ya tələbənin öz qrupunun müəllimi
create or replace function public.vocab_student_completion(p_user uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (public.is_vocab_admin() or (public.vocab_is_teacher() and exists (
    select 1 from public.vocab_profiles p
    join public.vocab_groups g on g.id = p.group_id and g.teacher_id = auth.uid()
    where p.id = p_user))) then
    raise exception 'not your student' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'enaz', public.vocab_done_ids(p_user, 'enaz', 'en2az'),
    'azen', public.vocab_done_ids(p_user, 'azen', 'az2en'));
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
revoke all on function public.vocab_student_completion(uuid) from public, anon;
grant execute on function public.vocab_student_completion(uuid) to authenticated;
