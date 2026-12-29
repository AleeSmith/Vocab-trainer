-- Şəxsi irəliləyiş hesaba bağlanır (cihazlar arasında eyni). accounts.sql-dən SONRA işə salın (təkrar işə salmaq təhlükəsizdir).
create table if not exists public.vocab_progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
-- RLS qaydası yoxdur: yalnız aşağıdakı funksiyalarla, hər kəs yalnız öz sətrini
alter table public.vocab_progress enable row level security;

create or replace function public.vocab_union_ids(a jsonb, b jsonb) returns jsonb
language sql immutable set search_path = '' as $$
  select coalesce(jsonb_agg(distinct v), '[]'::jsonb)
  from (select jsonb_array_elements(coalesce(a, '[]'::jsonb)) as v
        union all select jsonb_array_elements(coalesce(b, '[]'::jsonb))) x;
$$;

-- history: əvvəlki cavablardan bərpa olunan sözlər («write»-ın istiqaməti bilinmir, ona görə sayılmır)
create or replace function public.vocab_get_progress() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'userId', auth.uid(),
    'data', (select data from public.vocab_progress where user_id = auth.uid()),
    'history', (select jsonb_build_object(
        'learned', coalesce(jsonb_agg(distinct word_id), '[]'::jsonb),
        'enaz', coalesce(jsonb_agg(distinct word_id) filter (where kind = 'en2az'), '[]'::jsonb),
        'azen', coalesce(jsonb_agg(distinct word_id) filter (where kind = 'az2en'), '[]'::jsonb))
      from public.quiz_attempts where user_id = auth.uid() and is_correct))
  where auth.uid() is not null;
$$;

-- Öyrənilən sözlər yalnız artır: köhnə cihaz onları silə bilməz. Qalanında son yazılan qalır
create or replace function public.vocab_save_progress(p_data jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'login required' using errcode = '42501';
  end if;
  if jsonb_typeof(p_data) is distinct from 'object' or length(p_data::text) > 300000 then
    raise exception 'invalid progress';
  end if;
  insert into public.vocab_progress as p (user_id, data) values (auth.uid(), p_data)
  on conflict (user_id) do update set updated_at = now(), data = excluded.data || jsonb_build_object(
    'learned', public.vocab_union_ids(p.data->'learned', excluded.data->'learned'),
    'by', jsonb_build_object(
      'enaz', public.vocab_union_ids(p.data->'by'->'enaz', excluded.data->'by'->'enaz'),
      'azen', public.vocab_union_ids(p.data->'by'->'azen', excluded.data->'by'->'azen')),
    -- «Təkrar» kartları: silinmir, eyni sözdə son yazılan qalır
    'review', coalesce(p.data->'review', '{}'::jsonb) || coalesce(excluded.data->'review', '{}'::jsonb));
end $$;

revoke all on function public.vocab_union_ids(jsonb, jsonb) from public, anon, authenticated;
revoke all on function public.vocab_get_progress(), public.vocab_save_progress(jsonb) from public, anon;
grant execute on function public.vocab_get_progress(), public.vocab_save_progress(jsonb) to authenticated;
