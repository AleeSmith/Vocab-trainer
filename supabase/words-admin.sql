-- Admin söz bazasına söz əlavə edir. words.sql-dən SONRA işə salın (təkrar işə salmaq olar).

-- p_words: [{"en": "...", "az": "..."}]. Bazada olan söz əlavə edilmir, siyahıda qaytarılır.
-- Bölmələr 50 sözlükdür: "Nouns 1-50", "Nouns 51-100"...
create or replace function public.vocab_admin_add_words(p_category text, p_words jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  w record; new_id int; sec text; hi int;
  added int := 0; existing text[] := '{}';
begin
  if not public.is_vocab_admin() then
    raise exception 'not an admin' using errcode = '42501';
  end if;
  if p_category is null or p_category not in ('Nouns', 'Adverbs', 'Phrases', 'Adjectives', 'Verbs', 'Essential Words') then
    raise exception 'invalid category' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtext('vocab_words')); -- eyni anda iki əlavə bölməni qarışdırmasın
  for w in
    select left(trim(x->>'en'), 80) as en, left(trim(x->>'az'), 200) as az
    from jsonb_array_elements(p_words) with ordinality t(x, n) order by n limit 500
  loop
    continue when coalesce(w.en, '') = '' or coalesce(w.az, '') = '';
    insert into public.vocab_words (en, az) values (w.en, w.az)
    on conflict (lower(en)) do nothing returning id into new_id;
    if new_id is null then
      existing := existing || w.en;
      continue;
    end if;
    -- Kateqoriyanın sonuncu bölməsi: əlavə edilmiş və hələ dolmayıbsa, ora yazılır
    select s.section, split_part(right(s.section, length(p_category) * -1 - 1), '-', 2)::int into sec, hi
    from public.vocab_word_sections s
    where left(s.section, length(p_category) + 1) = p_category || ' '
    group by s.section
    order by 2 desc limit 1;
    if sec is null or (select count(*) >= 50 or min(legacy_id) <= 1779 from public.vocab_word_sections where section = sec) then
      hi := coalesce(hi, 0);
      sec := p_category || ' ' || (hi + 1) || '-' || (hi + 50);
    end if;
    insert into public.vocab_word_sections (legacy_id, word_id, section) values (new_id, new_id, sec);
    added := added + 1;
    new_id := null;
  end loop;
  return jsonb_build_object('added', added, 'existing', to_jsonb(existing));
end $$;

-- Yalnız sonradan əlavə edilən söz silinir; ilkin 1779 söz toxunulmazdır
create or replace function public.vocab_admin_delete_word(p_word int) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_vocab_admin() then
    raise exception 'not an admin' using errcode = '42501';
  end if;
  delete from public.vocab_words where id = p_word and id > 1779;
end $$;

-- Saytın ilkin siyahısında olmayan, sonradan əlavə edilmiş sözlər
create or replace function public.vocab_added_words() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', w.id, 'deck', s.section, 'en', w.en, 'az', w.az) order by w.id), '[]'::jsonb)
  from public.vocab_words w join public.vocab_word_sections s on s.legacy_id = w.id
  where w.id > 1779;
$$;

revoke all on function public.vocab_admin_add_words(text, jsonb), public.vocab_admin_delete_word(int),
  public.vocab_added_words() from public, anon;
grant execute on function public.vocab_admin_add_words(text, jsonb), public.vocab_admin_delete_word(int),
  public.vocab_added_words() to authenticated;
