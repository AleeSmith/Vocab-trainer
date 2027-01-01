-- İrəliləyişin həcm həddi 300 000-dən 1 000 000-a qalxır: bazada söz sayı 3134 oldu.
-- progress.sql-dən SONRA işə salın (təkrar işə salmaq olar). Mövcud məlumata toxunmur.
-- Öyrənilən sözlər yalnız artır: köhnə cihaz onları silə bilməz. Qalanında son yazılan qalır
create or replace function public.vocab_save_progress(p_data jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'login required' using errcode = '42501';
  end if;
  if jsonb_typeof(p_data) is distinct from 'object' or length(p_data::text) > 1000000 then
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
