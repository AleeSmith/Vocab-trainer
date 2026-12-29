-- Tələbənin öz qrupu: ad, filial, müəllim və qrup yoldaşlarının adları.
-- roles.sql və decks.sql-dən SONRA işə salın (təkrar işə salmaq təhlükəsizdir).

create or replace function public.vocab_group_info() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'name', g.name,
    'branch', g.branch,
    'teacher', t.name,
    'members', (select coalesce(jsonb_agg(jsonb_build_object('name', m.name, 'me', m.id = p.id) order by m.name), '[]'::jsonb)
                from public.vocab_profiles m where m.group_id = g.id))
  from public.vocab_profiles p
  join public.vocab_groups g on g.id = p.group_id
  join public.vocab_profiles t on t.id = g.teacher_id and public.vocab_can_teach(t.id)
  where p.id = auth.uid();
$$;
revoke all on function public.vocab_group_info() from public, anon;
grant execute on function public.vocab_group_info() to authenticated;
