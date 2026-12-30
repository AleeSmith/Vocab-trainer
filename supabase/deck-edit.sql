-- Dəstənin adını və tək sözü redaktə etmək. decks.sql-dən SONRA işə salın (təkrar işə salmaq təhlükəsizdir).
-- Eyni adlı dəstə / eyni ingiliscə söz artıq varsa, false qaytarır və heç nə dəyişmir.
create or replace function public.vocab_rename_deck(p_deck uuid, p_name text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare title text := left(trim(coalesce(p_name, '')), 40);
begin
  perform public.vocab_own_deck(p_deck);
  if title = '' then raise exception 'name required'; end if;
  update public.vocab_decks set name = title where id = p_deck;
  return true;
exception when unique_violation then
  return false;
end $$;

create or replace function public.vocab_update_word(p_word int, p_en text, p_az text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare new_en text := left(trim(coalesce(p_en, '')), 80); new_az text := left(trim(coalesce(p_az, '')), 200);
begin
  perform public.vocab_own_deck((select deck_id from public.vocab_deck_words where id = p_word));
  if new_en = '' or new_az = '' then raise exception 'word required'; end if;
  update public.vocab_deck_words set en = new_en, az = new_az where id = p_word;
  return true;
exception when unique_violation then
  return false;
end $$;

revoke all on function public.vocab_rename_deck(uuid, text), public.vocab_update_word(int, text, text) from public, anon;
grant execute on function public.vocab_rename_deck(uuid, text), public.vocab_update_word(int, text, text) to authenticated;
