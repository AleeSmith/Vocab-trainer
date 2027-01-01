-- İstifadəçi öz adını dəyişir (Tənzimləmələr səhifəsi). SQL Editor-da bir dəfə işə salın.
-- Yalnız ad dəyişir: rol və qrupa toxunmaq olmur.
create or replace function public.vocab_set_name(p_name text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  clean text := left(trim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g')), 40);
begin
  if auth.uid() is null then
    raise exception 'login required' using errcode = '42501';
  end if;
  if length(clean) < 2 then
    raise exception 'name too short' using errcode = '22023';
  end if;
  update public.vocab_profiles set name = clean where id = auth.uid();
  return clean;
end $$;

revoke all on function public.vocab_set_name(text) from public, anon;
grant execute on function public.vocab_set_name(text) to authenticated;
